// ---------- helpers ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = (key, subs) => subs ? chrome.i18n.getMessage(key, subs) : chrome.i18n.getMessage(key);

function badge(tabId, text, title, color = '#3b82f6') {
  chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setBadgeText({ tabId, text });
  if (title) chrome.action.setTitle({ tabId, title });
}

async function ensureOffscreen() {
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (ctx.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['BLOBS'],
    justification: 'Stitch screenshots and assemble the PDF file'
  });
}
const off = (type, extra = {}) => chrome.runtime.sendMessage({ target: 'offscreen', type, ...extra });

// ---------- toolbar click: inject selection overlay ----------
chrome.action.onClicked.addListener(async tab => {
  try {
    badge(tab.id, '');
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  } catch (e) {
    badge(tab.id, 'ERR', t('scanUnavailable') + e.message, '#dc2626');
  }
});

// ---------- capture session (driven by the content script) ----------
// The content script scrolls the page for real (like GoFullPage & co.), and for every scroll
// position asks us for a screenshot of the visible viewport. The debugger's device-scale
// override makes each of those screenshots S times sharper than the screen, without
// changing the page layout. The offscreen document crops the chosen width and stitches.
let session = null;

chrome.debugger.onDetach.addListener(src => {
  if (session && session.tabId === src.tabId) session.detached = true;
});

async function cleanup() {
  if (!session) return;
  const target = { tabId: session.tabId };
  try { await chrome.debugger.sendCommand(target, 'Emulation.clearDeviceMetricsOverride'); } catch (_) {}
  try { await chrome.debugger.detach(target); } catch (_) {}
  session = null;
}

const handlers = {
  async ping() { return { ok: true }; },       // keeps the service worker alive during long scans

  async begin(msg, tabId) {
    await cleanup();
    await ensureOffscreen();
    const ob = await off('begin', { x: msg.x, w: msg.w, S: msg.S, pageMode: msg.pageMode });
    if (!ob || ob.error) throw new Error(t('prepFailed') + (ob && ob.error));
    session = { tabId, S: msg.S };
    await chrome.debugger.attach({ tabId }, '1.3');
    await chrome.debugger.sendCommand({ tabId }, 'Emulation.setDeviceMetricsOverride',
      { width: 0, height: 0, deviceScaleFactor: msg.S, mobile: false });
    await sleep(900);                      // let the infobar + new DPR settle
    badge(tabId, '0%', t('scanning'));
    return { ok: true };
  },

  async calibrate_base(msg, tabId) {
    if (!session || session.detached) throw new Error(t('debuggerDetached'));
    const r = await chrome.debugger.sendCommand({ tabId }, 'Page.captureScreenshot',
      { format: 'jpeg', quality: 100, fromSurface: true });
    const res = await off('calibrate_base', { data: r.data });
    if (!res || res.error) throw new Error(t('calibFailedPrefix') + (res && res.error));
    return { ok: true };
  },

  async calibrate(msg, tabId) {
    if (!session || session.detached) throw new Error(t('debuggerDetached'));
    const r = await chrome.debugger.sendCommand({ tabId }, 'Page.captureScreenshot',
      { format: 'jpeg', quality: 100, fromSurface: true });
    const res = await off('calibrate', { data: r.data, ax: msg.ax, bxr: msg.bxr, top: msg.top, h: msg.h, x: msg.x, w: msg.w });
    if (!res || res.error) throw new Error(t('calibFailedPrefix') + (res && res.error));
    return { ok: true, ...res };
  },

  async slice(msg, tabId) {
    if (!session || session.detached) throw new Error(t('debuggerDetachedBar'));
    const r = await chrome.debugger.sendCommand({ tabId }, 'Page.captureScreenshot',
      { format: 'jpeg', quality: 100, fromSurface: true });
    const info = await off('slice', { data: r.data, y0: msg.y });
    if (!info || info.error) throw new Error(t('stitchFailed') + (info && info.error));
    badge(tabId, Math.min(99, Math.round(msg.progress * 100)) + '%', t('scanning'));
    return { ok: true, ...info };
  },

  async end(msg, tabId) {
    await cleanup();
    badge(tabId, 'PDF', t('buildingPdf'));
    const res = await off('finish');
    if (!res || res.error || !res.url) throw new Error(t('pdfFailed') + (res && res.error || t('noResponse')));
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const name = (msg.title || 'page').replace(/[\\/:*?"<>|\n\r\t]+/g, '_').trim().slice(0, 80) || 'page';
    try {
      await chrome.downloads.download({ url: res.url, filename: `${name} ${stamp}.pdf`, saveAs: false });
    } catch (e) {                                   // odd characters in the title -> plain name
      await chrome.downloads.download({ url: res.url, filename: `page ${stamp}.pdf`, saveAs: false });
    }
    badge(tabId, '✓', t('pdfSaved'), '#16a34a');
    return { ok: true, pages: res.pages, bytes: res.bytes };
  },

  async abort(msg, tabId) {
    await cleanup();
    try { await off('reset'); } catch (_) {}
    badge(tabId, 'ERR', msg.error || t('stopped'), '#dc2626');
    return { ok: true };
  }
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target || !sender.tab || !handlers[msg.type]) return false;
  handlers[msg.type](msg, sender.tab.id)
    .then(sendResponse)
    .catch(async e => {
      console.error(e);
      await cleanup();
      badge(sender.tab.id, 'ERR', t('errorPrefix') + (e.message || e), '#dc2626');
      sendResponse({ ok: false, error: String(e.message || e) });
    });
  return true;
});
