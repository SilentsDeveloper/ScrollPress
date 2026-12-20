(() => {
  if (window.__scrollpressCleanup) { window.__scrollpressCleanup(); return; }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const DEFAULTS = { scale: 'auto', pageMode: 'long', hideFixed: true, speed: 'slow' };
  const MIN_W = 40;

  // i18n: English by default, Persian when the browser UI language is fa.
  const t = (key, subs) => subs ? chrome.i18n.getMessage(key, subs) : chrome.i18n.getMessage(key);
  const RTL = t('@@bidi_dir') === 'rtl';
  const faDigits = s => RTL ? String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(s);

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
*{box-sizing:border-box;font-family:Tahoma,"Segoe UI","Vazirmatn",system-ui,sans-serif}
.dim{position:fixed;top:0;bottom:0;background:rgba(0,0,0,.55);pointer-events:none}
#dl{left:0}
#dr{right:0}
.handle{position:fixed;top:0;bottom:0;width:28px;margin-left:-14px;cursor:ew-resize;pointer-events:auto;touch-action:none}
.handle::before{content:"";position:absolute;top:0;bottom:0;left:12px;width:4px;background:#3b82f6;box-shadow:0 0 0 1px rgba(255,255,255,.8)}
.lab{position:absolute;top:calc(50% + 44px);left:34px;background:#111827;color:#fff;font-size:11px;padding:2px 6px;border-radius:6px;white-space:nowrap;pointer-events:none;direction:ltr}
#hr .lab{left:auto;right:34px}
.handle:focus{outline:none}
.handle:focus .knob{box-shadow:0 0 0 3px #fff,0 2px 10px rgba(0,0,0,.45)}
input[type=number]{width:84px;font-size:13px;border-radius:8px;border:1px solid #374151;background:#1f2937;color:#f9fafb;padding:4px 8px}
.knob{position:absolute;top:50%;left:0;width:28px;height:64px;margin-top:-32px;background:#3b82f6;border:2px solid #fff;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px;letter-spacing:-2px}
#chip{position:fixed;top:10px;transform:translateX(-50%);background:#3b82f6;color:#fff;font-size:13px;padding:4px 12px;border-radius:8px;white-space:nowrap;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.35)}
#bar{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);background:#111827;color:#f9fafb;border-radius:12px;padding:10px 14px;box-shadow:0 8px 30px rgba(0,0,0,.4);width:min(760px,calc(100vw - 24px));font-size:13px;line-height:1.8;pointer-events:auto}
.hint{color:#cbd5e1}
.row{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-top:6px}
label{display:flex;gap:6px;align-items:center}
select,button{font-size:13px;border-radius:8px;border:1px solid #374151;background:#1f2937;color:#f9fafb;padding:4px 8px}
button{cursor:pointer;background:#3b82f6;border-color:#3b82f6;font-weight:bold;padding:6px 16px}
button.sec{background:#1f2937;border-color:#374151;font-weight:normal}
#msg{color:#fbbf24}
</style>
<div class="dim" id="dl"></div><div class="dim" id="dr"></div>
<div id="chip"></div>
<div class="handle" id="hl" tabindex="0"><span class="lab" id="labl"></span><div class="knob">⋮⋮</div></div>
<div class="handle" id="hr" tabindex="0"><span class="lab" id="labr"></span><div class="knob">⋮⋮</div></div>
<div id="bar">
  <div class="hint">${t('hintMain')}</div>
  <div class="row">
    <label>${t('edgeLeft')} <input type="number" id="inL" step="1"> px</label>
    <label>${t('edgeRight')} <input type="number" id="inR" step="1"> px</label>
    <span class="hint">${t('fineTune')}</span>
  </div>
  <div class="row">
    <label>${t('quality')}
      <select id="scale">
        <option value="auto">${t('qAuto')}</option>
        <option value="2">${t('q2')}</option>
        <option value="3">${t('q3')}</option>
        <option value="4">${t('q4')}</option>
      </select></label>
    <label>${t('paging')}
      <select id="pageMode">
        <option value="long">${t('pLong')}</option>
        <option value="a4">${t('pA4')}</option>
      </select></label>
    <label>${t('scrollSpeed')}
      <select id="speed">
        <option value="normal">${t('sNormal')}</option>
        <option value="slow">${t('sSlow')}</option>
        <option value="veryslow">${t('sVerySlow')}</option>
      </select></label>
    <label><input type="checkbox" id="hideFixed"> ${t('hideFixed')}</label>
  </div>
  <div class="row">
    <button id="go">${t('makePdf')}</button>
    <button id="cancel" class="sec">${t('cancel')}</button>
    <span id="msg"></span>
  </div>
</div>`;
  document.documentElement.appendChild(host);
  const $ = id => root.getElementById(id);
  $('bar').style.direction = $('chip').style.direction = RTL ? 'rtl' : 'ltr';

  chrome.storage.local.get('spOpts').then(({ spOpts }) => {
    const o = { ...DEFAULTS, ...(spOpts || {}) };
    $('scale').value = o.scale; $('pageMode').value = o.pageMode; $('hideFixed').checked = o.hideFixed; $('speed').value = o.speed;
  });

  const docW = () => Math.max(document.documentElement.scrollWidth, window.innerWidth);

  // handle positions in PAGE coordinates
  let L, R;
  (function init() {
    const W = window.innerWidth;
    L = W * 0.2; R = W * 0.8;
    const main = document.querySelector('article, main, [role=main]');
    if (main) {
      const r = main.getBoundingClientRect();
      if (r.width > 300 && r.width < W - 20) { L = r.left + window.scrollX; R = r.right + window.scrollX; }
    }
  })();

  function render() {
    const sx = window.scrollX;
    const l = L - sx, r = R - sx;
    $('dl').style.width = Math.max(0, l) + 'px';
    $('dr').style.width = Math.max(0, window.innerWidth - r) + 'px';
    $('hl').style.left = l + 'px';
    $('hr').style.left = r + 'px';
    const chip = $('chip');
    chip.textContent = t('widthChip', [faDigits(Math.round(R - L))]);
    chip.style.left = ((l + r) / 2) + 'px';
    $('labl').textContent = 'x=' + Math.round(L);
    $('labr').textContent = 'x=' + Math.round(R);
    if (root.activeElement !== $('inL')) $('inL').value = Math.round(L);
    if (root.activeElement !== $('inR')) $('inR').value = Math.round(R);
  }

  function setEdge(which, x) {
    x = Math.round(x);
    if (which === 'L') L = Math.max(0, Math.min(x, R - MIN_W));
    else R = Math.min(docW(), Math.max(x, L + MIN_W));
    render();
  }
  render();

  function bindHandle(el, which) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.focus();
      el.setPointerCapture(e.pointerId);
      // keep the grab offset, so the line does not jump to the cursor
      const off = (which === 'L' ? L : R) - (e.clientX + window.scrollX);
      const move = ev => setEdge(which, ev.clientX + window.scrollX + off);
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
    el.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowRight' ? 1 : -1);
      setEdge(which, (which === 'L' ? L : R) + step);
    });
  }
  bindHandle($('hl'), 'L');
  bindHandle($('hr'), 'R');
  $('inL').addEventListener('input', e => { if (e.target.value !== '') setEdge('L', Number(e.target.value)); });
  $('inR').addEventListener('input', e => { if (e.target.value !== '') setEdge('R', Number(e.target.value)); });
  window.addEventListener('scroll', render, { passive: true });
  window.addEventListener('resize', render);

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); teardown(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(); }
  };
  window.addEventListener('keydown', onKey, true);

  function teardown() {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', render);
    window.removeEventListener('resize', render);
    host.remove();
    window.__scrollpressCleanup = undefined;
  }
  window.__scrollpressCleanup = teardown;
  $('cancel').onclick = teardown;
  $('go').onclick = run;

  // ---- lazy-load handling ----
  function unlazy() {
    for (const img of document.images) {
      if (img.loading === 'lazy') img.loading = 'eager';
      const cur = img.getAttribute('src');
      if (!cur || cur.startsWith('data:')) {
        for (const a of ['data-src', 'data-lazy-src', 'data-original', 'data-lazy', 'data-url']) {
          const v = img.getAttribute(a);
          if (v) { img.src = v; break; }
        }
      }
      const ss = img.getAttribute('data-srcset') || img.getAttribute('data-lazy-srcset');
      if (ss && !img.getAttribute('srcset')) img.srcset = ss;
    }
    document.querySelectorAll('source[data-srcset]').forEach(el => {
      if (!el.getAttribute('srcset')) el.srcset = el.getAttribute('data-srcset');
    });
  }

  const withTimeout = (p, ms) => Promise.race([p, sleep(ms)]);

  async function waitImages(onlyNearViewport, timeoutMs) {
    const end = Date.now() + timeoutMs;
    const pick = () => [...document.images].filter(i => {
      if (!(i.currentSrc || i.getAttribute('src'))) return false;
      if (onlyNearViewport) {
        const r = i.getBoundingClientRect();
        if (r.bottom < -window.innerHeight || r.top > window.innerHeight * 2) return false;
      }
      return true;
    });
    while (Date.now() < end) {
      if (pick().every(i => i.complete)) break;
      await sleep(150);
    }
    await withTimeout(Promise.all(pick().map(i => (i.decode ? i.decode().catch(() => {}) : null))), 4000);
  }

  function toast(text, ok) {
    const h = document.createElement('div');
    h.style.cssText = 'all:initial;position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:2147483647;';
    const r = h.attachShadow({ mode: 'open' });
    r.innerHTML = `<div style="direction:${RTL ? 'rtl' : 'ltr'};font:14px/1.8 Tahoma,system-ui,sans-serif;color:#fff;background:${ok ? '#15803d' : '#b91c1c'};padding:10px 16px;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:min(640px,90vw);cursor:pointer">${text}<br><small style="opacity:.8">${t('clickToClose')}</small></div>`;
    r.firstChild.onclick = () => h.remove();
    document.documentElement.appendChild(h);
    if (ok) setTimeout(() => h.remove(), 12000);
  }
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  const SLICE_DELAY = { normal: 200, slow: 450, veryslow: 1000 };
  const send = m => chrome.runtime.sendMessage(m);

  // ---- keep the selection glued to the CONTENT, not just to coordinates ----
  function collectAnchors() {
    const out = [], vh = window.innerHeight;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width < 30 || r.height < 16 || r.bottom < 0 || r.top > vh) continue;
      const pos = getComputedStyle(el).position;
      if (pos === 'fixed' || pos === 'sticky') continue;
      out.push({ el, left: r.left + window.scrollX, right: r.right + window.scrollX });
      if (out.length >= 500) break;
    }
    return out;
  }
  const median = a => { if (!a.length) return 0; a = a.slice().sort((p, q) => p - q); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  function shiftFor(anchors, edge, key) {
    const now = anchors.filter(a => a.el.isConnected).map(a => {
      const r = a.el.getBoundingClientRect();
      return { before: a[key], after: (key === 'left' ? r.left : r.right) + window.scrollX };
    });
    const near = now.filter(n => Math.abs(n.before - edge) <= 80);
    const use = near.length >= 3 ? near : now;
    return use.length >= 3 ? median(use.map(n => n.after - n.before)) : 0;
  }

  function autoScale(x, w) {
    let ratio = 0;
    for (const img of document.images) {
      const r = img.getBoundingClientRect();
      if (r.width < 50 || !img.naturalWidth) continue;
      const left = r.left + window.scrollX;
      if (left + r.width < x || left > x + w) continue;
      ratio = Math.max(ratio, img.naturalWidth / r.width);
    }
    return ratio ? Math.min(4, Math.max(2, Math.ceil(ratio))) : 3;
  }

  async function settle(delay) {
    unlazy();
    await raf(); await raf();
    await sleep(delay);
    await waitImages(true, 6000);
    await raf();
  }

  async function run() {
    const opts = { scale: $('scale').value, pageMode: $('pageMode').value, hideFixed: $('hideFixed').checked, speed: $('speed').value };
    chrome.storage.local.set({ spOpts: opts });
    const orig = { x: window.scrollX, y: window.scrollY };
    const x0 = Math.max(0, L);
    const selW = R - L;
    teardown();
    const anchors = collectAnchors();           // remember where real page elements are right now

    let cancelled = false;
    const onEsc = e => { if (e.key === 'Escape') { cancelled = true; e.preventDefault(); } };
    window.addEventListener('keydown', onEsc, true);

    const restore = [];                 // [el, prop, oldValue, oldPriority]
    const setStyle = (el, prop, val) => {
      restore.push([el, prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]);
      el.style.setProperty(prop, val, 'important');
    };
    const liveH = () => Math.ceil(Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0));
    let began = false;
    const keepAlive = setInterval(() => { try { chrome.runtime.sendMessage({ type: 'ping' }); } catch (_) {} }, 8000);
    let outcome = null;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      unlazy();
      await waitImages(true, 5000);

      const vw = document.documentElement.clientWidth;
      const x = Math.min(x0, Math.max(0, vw - 40));
      const w = Math.max(40, Math.min(selW, vw - x));
      let S = opts.scale === 'auto' ? autoScale(x, w) : Number(opts.scale);
      S = Math.max(1, Math.min(Math.round(S), Math.floor(16000 / Math.max(window.innerWidth, w))));

      // sticky headers would repeat on every slice -> back to normal flow
      const fixedEls = [];
      for (const el of document.querySelectorAll('body *')) {
        const pos = getComputedStyle(el).position;
        if (pos === 'sticky') setStyle(el, 'position', 'static');
        else if (pos === 'fixed') fixedEls.push(el);
      }
      const hideFixed = () => fixedEls.forEach(el => setStyle(el, 'visibility', 'hidden'));
      if (opts.hideFixed) hideFixed();
      await sleep(300);

      let r = await send({ type: 'begin', x, w, S, pageMode: opts.pageMode });
      if (!r || !r.ok) throw new Error((r && r.error) || t('failedToStart'));
      began = true;

      // Did the page layout move since the user picked the edges (scrollbar gone, header removed...)?
      await raf(); await raf(); await sleep(250);
      const shL = shiftFor(anchors, x0, 'left'), shR = shiftFor(anchors, x0 + selW, 'right');
      const xa = x0 + (Math.abs(shL) >= 0.4 ? shL : 0);
      const ra = x0 + selW + (Math.abs(shR) >= 0.4 ? shR : 0);
      const cw = document.documentElement.clientWidth;
      const xF = Math.max(0, Math.min(xa, cw - 40));
      const wF = Math.max(40, Math.min(ra - xa, cw - xF));

      // Calibration: measure how CSS pixels map to screenshot pixels (page zoom, display
      // scaling, scrollbar side...) instead of assuming it. Two shots: markers black / white.
      const bLeft = Math.max(120, cw - 60);
      const markers = [20, bLeft].map(left => {
        const m = document.createElement('div');
        m.style.cssText = `position:fixed!important;left:${left}px!important;top:20px!important;width:40px!important;height:40px!important;margin:0!important;padding:0!important;border:0!important;background:#000!important;z-index:2147483647!important;visibility:visible!important;opacity:1!important;transform:none!important;display:block!important;`;
        document.documentElement.appendChild(m);
        return m;
      });
      await raf(); await raf(); await sleep(300);
      const base = await send({ type: 'calibrate_base' });                         // shot 1: markers black
      if (!base || !base.ok) { markers.forEach(m => m.remove()); throw new Error((base && base.error) || t('calibrationFailed')); }
      markers.forEach(m => m.style.setProperty('background', '#fff', 'important'));
      await raf(); await raf(); await sleep(300);
      const cal = await send({ type: 'calibrate', ax: 20, bxr: bLeft + 40, top: 20, h: 40, x: xF, w: wF });   // shot 2: white
      markers.forEach(m => m.remove());
      if (!cal || !cal.ok) throw new Error((cal && cal.error) || t('calibrationFailed'));
      if (!cal.found) throw new Error(t('markerNotFound'));
      const info = { scale: cal.scale, nominal: S, w: wF, x: xF, shL, shR };

      // Single pass, real scrolling. The page height is read LIVE on every step,
      // so lazy/infinite pages that grow (or shrink) while we scroll are handled.
      const delay = SLICE_DELAY[opts.speed] || SLICE_DELAY.slow;
      let y = 0, first = true, lastY = -1, stalls = 0, endChecks = 0;
      for (let i = 0; i < 20000; i++) {
        if (cancelled) throw new Error(t('canceledEsc'));
        window.scrollTo({ top: y, left: 0, behavior: 'instant' });
        await settle(delay);
        const actualY = window.scrollY;                       // exact (can be fractional)
        const H = liveH();
        r = await send({ type: 'slice', y: actualY, progress: H ? actualY / H : 0 });
        if (!r || !r.ok) throw new Error((r && r.error) || t('shotFailed'));
        if (first && !opts.hideFixed) hideFixed();
        first = false;

        const covered = Math.floor(r.cssH);
        const reachedEnd = actualY + covered >= liveH() - 1;
        if (reachedEnd) {
          // at the bottom: give lazy/infinite content a moment to extend the page
          const before = liveH();
          await sleep(delay * 2); unlazy(); await waitImages(true, 6000);
          if (liveH() <= before + 1 || ++endChecks > 40) break;      // really the end
          y = actualY + Math.floor(covered * 0.7);                     // page grew -> go on
          continue;
        }
        stalls = actualY <= lastY ? stalls + 1 : 0;                    // scroll position not advancing
        if (stalls >= 3) break;
        lastY = actualY;
        y = Math.max(actualY + 1, actualY + Math.floor(covered * 0.7));   // ~30% overlap -> exact alignment by pixel matching
      }
      r = await send({ type: 'end', title: document.title });
      began = false;
      if (!r || !r.ok) throw new Error((r && r.error) || t('pdfFailed'));
      const pages = `${faDigits(r.pages)} ${t(r.pages === 1 ? 'pageOne' : 'pageMany')}`;
      const detail = t('successDetail', [
        faDigits(info.x.toFixed(1)), faDigits((info.x + info.w).toFixed(1)), faDigits(info.w.toFixed(1)),
        faDigits(info.scale.toFixed(3)), faDigits(info.nominal),
        faDigits(info.shL.toFixed(1)), faDigits(info.shR.toFixed(1))
      ]);
      outcome = { ok: true, text: `${t('successToast', [pages, faDigits((r.bytes / 1048576).toFixed(1))])}<br><small>${detail}</small>` };
    } catch (e) {
      console.error('[ScrollPress]', e);
      if (began) { try { await send({ type: 'abort', error: String(e.message || e) }); } catch (_) {} }
      outcome = { ok: false, text: t('errorPrefix') + String((e && e.message) || e) };
    } finally {
      clearInterval(keepAlive);
      window.removeEventListener('keydown', onEsc, true);
      for (const [el, p, v, pr] of restore.reverse()) {
        if (v) el.style.setProperty(p, v, pr); else el.style.removeProperty(p);
      }
      window.scrollTo({ left: orig.x, top: orig.y, behavior: 'instant' });
      if (outcome) toast(outcome.text, outcome.ok);
    }
  }
})();
