// Offscreen document: crops + stitches screenshots, and STREAMS the PDF to disk (OPFS)
// so memory stays small even for 200 000 px tall pages.
const enc = new TextEncoder();
const tr = key => chrome.i18n.getMessage(key);
let state = null;   // stitching state
let pdf = null;     // streaming PDF writer state

async function decodeRGBA(b64) {
  const bytes = b64ToBytes(b64);
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
  const cv = new OffscreenCanvas(bmp.width, bmp.height);
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(bmp, 0, 0);
  const out = { W: bmp.width, H: bmp.height, data: cx.getImageData(0, 0, bmp.width, bmp.height).data };
  bmp.close();
  return out;
}

const b64ToBytes = s => {
  const bin = atob(s); const n = bin.length; const u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  return u;
};

function jpegInfo(b) {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xFF) { i++; continue; }
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], c: b[i + 9] };
    }
    if (m === 0x01 || (m >= 0xD0 && m <= 0xD9)) { i += 2; continue; }
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return { w: 0, h: 0, c: 3 };
}

// ---------- streaming PDF writer ----------
async function pdfWrite(d) {
  const b = typeof d === 'string' ? enc.encode(d) : d;
  await pdf.writable.write(b);
  pdf.offset += b.length;
}
async function pdfBegin() {
  const root = await navigator.storage.getDirectory();
  try { await root.removeEntry('scrollpress.pdf'); } catch (_) {}
  const fh = await root.getFileHandle('scrollpress.pdf', { create: true });
  const writable = await fh.createWritable();
  pdf = { fh, writable, offset: 0, offsets: [], nextId: 3, pages: [] };
  await pdfWrite('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
}
async function pdfAddImage(bytes, info) {
  const id = pdf.nextId++;
  pdf.offsets[id] = pdf.offset;
  await pdfWrite(`${id} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${info.w} /Height ${info.h} /ColorSpace /${info.c === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
  await pdfWrite(bytes);
  await pdfWrite('\nendstream\nendobj\n');
  return id;
}
async function pdfFinish() {
  const PT = 0.75, f = v => (Math.round(v * 100) / 100).toString();
  const pages = pdf.pages.filter(Boolean);
  const pageIds = [];
  for (const p of pages) {
    const pageId = pdf.nextId++, contentId = pdf.nextId++;
    pageIds.push(pageId);
    const wpt = p.w * PT, hpt = p.h * PT;
    const xobj = p.tiles.map((t, k) => `/Im${k} ${t.id} 0 R`).join(' ');
    let content = '';
    p.tiles.forEach((t, k) => {
      content += `q ${f(wpt)} 0 0 ${f(t.h * PT)} 0 ${f(hpt - (t.y + t.h) * PT)} cm /Im${k} Do Q\n`;
    });
    pdf.offsets[pageId] = pdf.offset;
    await pdfWrite(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(wpt)} ${f(hpt)}] /Contents ${contentId} 0 R /Resources << /XObject << ${xobj} >> >> >>\nendobj\n`);
    pdf.offsets[contentId] = pdf.offset;
    await pdfWrite(`${contentId} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
  }
  pdf.offsets[1] = pdf.offset;
  await pdfWrite('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  pdf.offsets[2] = pdf.offset;
  await pdfWrite(`2 0 obj\n<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] >>\nendobj\n`);
  const total = pdf.nextId;
  const xrefPos = pdf.offset;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let n = 1; n < total; n++) x += String(pdf.offsets[n]).padStart(10, '0') + ' 00000 n \n';
  await pdfWrite(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  await pdf.writable.close();
  const file = await pdf.fh.getFile();
  const url = URL.createObjectURL(file);
  const out = { url, pages: pageIds.length, bytes: file.size };
  pdf = null;
  setTimeout(() => URL.revokeObjectURL(url), 30 * 60 * 1000);
  return out;
}

// ---------- stitching with image registration ----------
// Each screenshot is cropped to the chosen width. The vertical position of a new slice is
// NOT taken from scrollY alone: we look for the shared band of pixels between the previous
// and the new slice and align them exactly (like phone "scrolling screenshot" features).
// All coordinates below are in device pixels ("px"), page-css = px / S.

function newTile() {
  const st = state;
  const top = st.nextTop;
  const pageIndex = Math.floor(top / st.pagePx);
  const pageTop = pageIndex * st.pagePx;
  const pageEnd = pageTop + st.pagePx;
  const hPx = Math.min(st.maxTilePx, pageEnd - top);
  const canvas = new OffscreenCanvas(st.wPx, hPx);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, st.wPx, hPx);
  st.tile = { top, hPx, pageIndex, pageTop, pageHpx: st.pagePx, canvas, ctx };
}

async function flushTile() {
  const t = state.tile, S = state.S;
  const blob = await t.canvas.convertToBlob({ type: 'image/jpeg', quality: 0.97 });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const id = await pdfAddImage(bytes, jpegInfo(bytes));       // straight to disk
  const page = pdf.pages[t.pageIndex] || (pdf.pages[t.pageIndex] = { w: state.wPx / S, h: 0, tiles: [] });
  page.h = t.pageHpx / S;
  page.tiles.push({ id, y: (t.top - t.pageTop) / S, h: t.hPx / S });
  state.nextTop = t.top + t.hPx;
  state.tile = null;
}

// draw rows [max(topPx, drawn) .. topPx+cur.height) of `cur` into the tiles
async function placeCrop(cur, topPx) {
  const st = state;
  let pos = Math.max(topPx, st.drawnPx);
  const end = topPx + cur.height;
  let guard = 0;
  while (pos < end && guard++ < 100000) {
    if (!st.tile) newTile();
    const t = st.tile;
    const tEnd = t.top + t.hPx;
    if (pos >= tEnd) { await flushTile(); continue; }
    const segEnd = Math.min(end, tEnd);
    const sy = pos - topPx, sh = segEnd - pos, dy = pos - t.top;
    t.ctx.drawImage(cur, 0, sy, cur.width, sh, 0, dy, cur.width, sh);
    st.drawnPx = segEnd;
    pos = segEnd;
    if (pos >= tEnd) await flushTile();
  }
}

function grayRows(canvas, row, rows, step) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const W = canvas.width, cols = Math.floor(W / step);
  const d = ctx.getImageData(0, row, W, rows).data;
  const g = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = (r * W + c * step) * 4;
      g[r * cols + c] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    }
  }
  return { g, cols };
}

// returns the correction (px) to add to the expected top position of `cur`
function register(prev, cur, expectedTop) {
  if (globalThis.__NOREG) return 0;
  const S = state.S;
  const win = Math.round(10 * S);              // search +-10 css px
  const B = Math.round(36 * S);                // band height
  const ov = prev.topPx + prev.canvas.height - expectedTop;      // expected overlap (rows)
  if (ov < B + win + 8) return 0;
  const aMax = ov - B - win;
  const cands = [0, 0.33, 0.66, 1].map(f => Math.max(0, Math.round(aMax * f)));
  const step = 3;
  let best = null;
  for (const a of cands) {                      // pick the most textured band of the new slice
    const band = grayRows(cur.canvas, a, B, step);
    let s = 0, s2 = 0; const n = band.g.length;
    for (let i = 0; i < n; i += 5) { const v = band.g[i]; s += v; s2 += v * v; }
    const m = s / Math.ceil(n / 5), variance = s2 / Math.ceil(n / 5) - m * m;
    if (!best || variance > best.variance) best = { a, band, variance };
  }
  if (!best || best.variance < 20) return 0;     // flat area: nothing to match on
  const r0 = expectedTop - win - prev.topPx + best.a;
  const prevBand = grayRows(prev.canvas, r0, B + 2 * win, step);
  const cols = best.band.cols;
  let bestD = 0, bestCost = Infinity;
  const order = [0];
  for (let k = 1; k <= win; k++) order.push(k, -k);
  for (const d of order) {
    let cost = 0, cnt = 0;
    for (let r = 0; r < B; r += 2) {
      const pr = (d + win + r) * cols, cr = r * cols;
      for (let c = 0; c < cols; c += 2) { cost += Math.abs(prevBand.g[pr + c] - best.band.g[cr + c]); cnt++; }
    }
    cost /= cnt;
    if (cost < bestCost - 0.01) { bestCost = cost; bestD = d; }
  }
  return bestCost <= 14 ? bestD : 0;             // bad match (animation etc.) -> trust scroll position
}

const handlers = {
  async begin(msg) {
    await pdfBegin();
    const S = Math.max(1, Math.round(msg.S));
    state = {
      x: msg.x, w: msg.w, S,
      wPx: 0, pagePx: 0, maxTilePx: 0,
      pageMode: msg.pageMode,
      nextTop: 0, drawnPx: 0, tile: null, prev: null
    };
    return { ok: true };
  },
  async calibrate_base(msg) {
    state.calBase = await decodeRGBA(msg.data);          // markers painted BLACK
    return { ok: true };
  },
  async calibrate(msg) {
    // Two shots of the same page: markers black (calBase) and markers white (this one).
    // The page is identical in both, so only the marker area differs, and the per-pixel
    // difference / 255 is exactly the fraction of that pixel covered by the marker --
    // independent of whatever colours the page itself has.
    const base = state.calBase;
    if (!base) throw new Error(tr('noCalibBase'));
    const cur = await decodeRGBA(msg.data);
    const { W, H } = cur;
    if (W !== base.W || H !== base.H) throw new Error(tr('calibSizeChanged'));
    const d = cur.data, b = base.data, half = W >> 1;
    const cov = i => Math.min(1, Math.max(0, ((d[i] - b[i]) + (d[i + 1] - b[i + 1]) + (d[i + 2] - b[i + 2])) / 765));
    const colCnt = new Uint32Array(W);
    for (let y = 0; y < H; y++) {
      let i = y * W * 4;
      for (let x = 0; x < W; x++, i += 4) {
        if (((d[i] - b[i]) + (d[i + 1] - b[i + 1]) + (d[i + 2] - b[i + 2])) > 382) colCnt[x]++;
      }
    }
    const nom = state.S;
    const mh = msg.h * nom, mw = 40 * nom;
    const thr = Math.max(8, 0.6 * mh);
    const runOK = (x0, dir) => {
      const need = Math.round(mw * 0.5);
      for (let k = 0; k < need; k++) { const x = x0 + dir * k; if (x < 0 || x >= W || colCnt[x] < thr) return false; }
      return true;
    };
    let aMin = -1, bMax = -1;
    for (let x = 0; x < half; x++) if (colCnt[x] >= thr && runOK(x, 1)) { aMin = x; break; }
    for (let x = W - 1; x >= half; x--) if (colCnt[x] >= thr && runOK(x, -1)) { bMax = x; break; }
    if (aMin < 0 || bMax < 0) return { ok: false, found: false, scale: nom };
    const cA0 = aMin + 2, cA1 = aMin + Math.round(mw * 0.4);
    let tMin = -1;
    for (let y = 0; y < H && tMin < 0; y++) {
      let c = 0; const row = y * W * 4;
      for (let x = cA0; x < cA1; x++) { const i = row + x * 4; if (((d[i] - b[i]) + (d[i + 1] - b[i + 1]) + (d[i + 2] - b[i + 2])) > 382) c++; }
      if (c >= 0.8 * (cA1 - cA0)) tMin = y;
    }
    if (tMin < 0) return { ok: false, found: false, scale: nom };

    const median = arr => { if (!arr.length) return null; arr = arr.slice().sort((p, q) => p - q); return arr[arr.length >> 1]; };
    const rowsL = [], rowsR = [], colsT = [];
    for (let y = tMin + Math.round(mh * 0.25); y < tMin + Math.round(mh * 0.75); y += 3) {
      let sl = 0, sr = 0;
      for (let x = aMin - 4; x < aMin + 4; x++) sl += cov((y * W + x) * 4);
      for (let x = bMax - 3; x < bMax + 5; x++) sr += cov((y * W + x) * 4);
      rowsL.push((aMin + 4) - sl);
      rowsR.push((bMax - 3) + sr);
    }
    for (let x = aMin + Math.round(mw * 0.25); x < aMin + Math.round(mw * 0.75); x += 3) {
      let st = 0;
      for (let y = tMin - 4; y < tMin + 4; y++) st += cov((y * W + x) * 4);
      colsT.push((tMin + 4) - st);
    }
    const leftEdge = median(rowsL) ?? aMin;
    const rightEdge = median(rowsR) ?? (bMax + 1);
    const topEdge = median(colsT) ?? tMin;
    const scale = (rightEdge - leftEdge) / (msg.bxr - msg.ax);
    if (!(scale > 0.4 * nom && scale < 4 * nom)) return { ok: false, found: false, scale: nom };
    const offX = leftEdge - msg.ax * scale;
    const offY = topEdge - msg.top * scale;
    state.nominal = nom;
    state.S = scale; state.offX = offX; state.offY = Math.max(0, Math.round(offY));
    if (typeof msg.x === 'number') { state.x = msg.x; state.w = msg.w; }
    state.calBase = null;
    return { ok: true, found: true, scale, offX, offY, nominal: nom };
  },
  async slice(msg) {
    const st = state, S = st.S;
    const bytes = b64ToBytes(msg.data);
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const info = { pxW: bitmap.width, pxH: bitmap.height };
    try {
      const offY = st.offY || 0;
      const exL = Math.round((st.offX || 0) + st.x * S);
      const exR = Math.round((st.offX || 0) + (st.x + st.w) * S);
      const sx = Math.max(0, exL);
      const sw = Math.max(1, Math.min(exR, bitmap.width) - sx);
      const rowsH = bitmap.height - offY;
      info.cssH = rowsH / S;
      if (!st.wPx) {
        st.wPx = sw;
        st.pagePx = st.pageMode === 'a4' ? Math.round(sw * 1.4142) : Math.round(19000 * S);       // 19000 css px = 14250 pt
        st.maxTilePx = Math.max(200 * S, Math.min(16000, Math.floor(180e6 / sw)));
      }
      const canvas = new OffscreenCanvas(st.wPx, rowsH);
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(bitmap, sx, offY, Math.min(sw, st.wPx), rowsH, 0, 0, Math.min(sw, st.wPx), rowsH);
      const cur = { canvas, height: rowsH, width: st.wPx };
      let topPx;
      if (!st.prev) topPx = Math.round(msg.y0 * S);
      else {
        const expected = st.prev.topPx + Math.round((msg.y0 - st.prev.y0) * S);
        topPx = expected + register(st.prev, cur, expected);
      }
      await placeCrop(canvas, topPx);
      st.prev = { canvas, topPx, y0: msg.y0 };
      info.shift = topPx - Math.round(msg.y0 * S);
    } finally { bitmap.close(); }
    return info;
  },
  async finish() {
    if (!state || !pdf) throw new Error(tr('noSession'));
    if (state.tile) {
      const t = state.tile;                                     // trim the last tile to what was captured
      const realH = state.drawnPx - t.top;
      if (realH <= 0) state.tile = null;
      else {
        if (realH < t.hPx) {
          const c2 = new OffscreenCanvas(state.wPx, realH);
          c2.getContext('2d').drawImage(t.canvas, 0, 0);
          t.canvas = c2; t.hPx = realH;
        }
        t.pageHpx = (t.top - t.pageTop) + t.hPx;
        await flushTile();
      }
    }
    state = null;
    return await pdfFinish();
  },
  async reset() {
    state = null;
    if (pdf) { try { await pdf.writable.abort(); } catch (_) {} pdf = null; }
    return { ok: true };
  }
};

chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (msg.target !== 'offscreen' || !handlers[msg.type]) return false;
  handlers[msg.type](msg).then(send).catch(e => send({ error: String((e && e.message) || e) }));
  return true;
});
