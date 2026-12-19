// stepG1: 纯改宽的同链线宽统一（安全无几何变更）——同链 max 优先，扩宽撞障碍则整链回退 min
const out = { mixedRuns: 0, widened: 0, fallbackMin: 0 };
try {
function nk(x, y) { return Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100; }
function ptSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1; const L2 = dx * dx + dy * dy;
  let t = L2 < 1e-9 ? 0 : ((px - x1) * dx + (py - y1) * dy) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function segSegDist(a, b) {
  const d1 = [a.x2 - a.x1, a.y2 - a.y1], d2 = [b.x2 - b.x1, b.y2 - b.y1];
  const denom = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(denom) > 1e-9) {
    const t = ((b.x1 - a.x1) * d2[1] - (b.y1 - a.y1) * d2[0]) / denom;
    const u = ((b.x1 - a.x1) * d1[1] - (b.y1 - a.y1) * d1[0]) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  return Math.min(
    ptSegDist(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), ptSegDist(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2),
    ptSegDist(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), ptSegDist(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
function padDist(pd, px, py) {
  const rad = (pd.rot || 0) * Math.PI / 180;
  const dx = px - pd.x, dy = py - pd.y;
  const rx = dx * Math.cos(rad) + dy * Math.sin(rad);
  const ry = -dx * Math.sin(rad) + dy * Math.cos(rad);
  if (pd.circle) return Math.hypot(rx, ry) - pd.r;
  const qx = Math.max(Math.abs(rx) - pd.hw, 0), qy = Math.max(Math.abs(ry) - pd.hh, 0);
  return Math.hypot(qx, qy);
}
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  seg.len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  if (seg.len < 0.01) continue;
  segs.push(seg);
}
const pads = [];
for (const pid of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get(pid); if (!o) continue;
  const s = o[0] || o;
  try {
    const spec = await s.getState_Pad();
    const type = spec ? String(spec[0]) : 'ELLIPSE';
    const rot = (await s.getState_Rotation() || 0) + ((spec && spec[3]) || 0);
    if (type === 'ELLIPSE' || type === 'CIRCLE' || type === 'ROUND') {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: true, r: (spec[1] || 20) / 2, net: await s.getState_Net(), rot });
    } else {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: false, hw: (spec[1] || 20) / 2, hh: (spec[2] || 20) / 2, net: await s.getState_Net(), rot });
    }
  } catch (e) {}
}
const vias = [];
for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
  const s = vo[0] || vo;
  vias.push({ x: await s.getState_X(), y: await s.getState_Y(), r: 12, net: await s.getState_Net() });
}
function viaAt(x, y) { return vias.some(v => Math.abs(v.x - x) < 1.5 && Math.abs(v.y - y) < 1.5); }
function segClearAt(net, layer, x1, y1, x2, y2, w, ignoreIds) {
  for (const pd of pads) {
    if (pd.net === net) continue;
    if (Math.min(padDist(pd, x1, y1), padDist(pd, x2, y2), padDist(pd, (x1 + x2) / 2, (y1 + y2) / 2)) < w / 2 + 7) return false;
  }
  for (const v of vias) {
    if (v.net === net) continue;
    if (ptSegDist(v.x, v.y, x1, y1, x2, y2) < v.r + w / 2 + 7) return false;
  }
  for (const s of segs) {
    if (s.net === net || s.layer !== layer) continue;
    if (ignoreIds && ignoreIds.has(s.id)) continue;
    if (segSegDist({ x1, y1, x2, y2 }, s) < (w + s.w) / 2 + 7) return false;
  }
  return true;
}
const nm = {};
for (const s of segs) {
  (nm[nk(s.x1, s.y1)] = nm[nk(s.x1, s.y1)] || []).push(s);
  (nm[nk(s.x2, s.y2)] = nm[nk(s.x2, s.y2)] || []).push(s);
}
const seen = new Set();
for (const s0 of segs) {
  if (seen.has(s0.id)) continue;
  const chain = [s0]; seen.add(s0.id);
  for (const dir of [0, 1]) {
    let cur = s0, endK = dir === 0 ? nk(s0.x1, s0.y1) : nk(s0.x2, s0.y2);
    for (let it = 0; it < 600; it++) {
      const inc = (nm[endK] || []).filter(x => x.id !== cur.id && x.net === s0.net);
      if (inc.length !== 1) break;
      const [ex, ey] = endK.split(',').map(Number);
      if (viaAt(ex, ey)) break;
      const nxt = inc[0];
      if (seen.has(nxt.id)) break;
      seen.add(nxt.id); chain.push(nxt);
      endK = (nk(nxt.x1, nxt.y1) === endK) ? nk(nxt.x2, nxt.y2) : nk(nxt.x1, nxt.y1);
      cur = nxt;
    }
  }
  const widths = [...new Set(chain.map(x => x.w))].sort((a, b) => b - a);
  if (widths.length <= 1) continue;
  out.mixedRuns++;
  const ids = new Set(chain.map(x => x.id));
  // max 优先：仅当每段扩宽后仍满足间距
  const canMax = chain.every(x => x.w >= widths[0] || segClearAt(x.net, x.layer, x.x1, x.y1, x.x2, x.y2, widths[0], ids));
  const target = canMax ? widths[0] : widths[widths.length - 1];
  for (const x of chain) {
    if (x.w !== target) {
      await eda.pcb_PrimitiveLine.modify(x.id, { lineWidth: target });
      x.w = target;
    }
  }
  if (canMax) out.widened++; else out.fallbackMin++;
}
await eda.pcb_Document.save();
out.totalSegs = segs.length;
return out;
} catch (e) { return { err: String(e), ...out }; }
