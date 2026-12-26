// stepM5: 诊断——以 C4 焊盘 (1152.4,800) 为例，列出每个候选位的拦截原因
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  VIAS.push({ net: await v.getState_Net(), x: await v.getState_X(), y: await v.getState_Y() });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const shp = s.pad;
  const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  PADS.push({ net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, w, h });
}
function ptSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function segCross(x1, y1, x2, y2, x3, y3, x4, y4) {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-12) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
function segSegDist(a, b) {
  if (segCross(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1, b.x2, b.y2)) return 0;
  return Math.min(ptSeg(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), ptSeg(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2), ptSeg(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), ptSeg(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
function blockers(vx, vy, sx1, sy1, sx2, sy2, net) {
  const stub = { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  const hits = [];
  for (const s of SEGS) {
    if (s.net === net) continue;
    const d = ptSeg(vx, vy, s.x1, s.y1, s.x2, s.y2);
    if (d < 18 + s.w / 2) hits.push('via-trace:' + s.net + '@' + Math.round(d * 10) / 10);
    if (s.layer === 1 && segSegDist(stub, s) < 11 + s.w / 2) hits.push('stub-trace:' + s.net);
  }
  for (const v of VIAS) {
    if (v.net === net) continue;
    if (Math.hypot(vx - v.x, vy - v.y) < 30) hits.push('via-via:' + v.net + '@' + Math.round(Math.hypot(vx - v.x, vy - v.y) * 10) / 10);
    if (ptSeg(v.x, v.y, sx1, sy1, sx2, sy2) < 23) hits.push('stub-via:' + v.net);
  }
  for (const pd of PADS) {
    if (pd.net === net) continue;
    const dv = Math.hypot(vx - pd.x, vy - pd.y);
    if (dv < 18 + pd.r) hits.push('via-pad:' + pd.net + '(w' + Math.round(pd.w) + ',h' + Math.round(pd.h) + ')@' + Math.round(dv * 10) / 10);
    if (ptSeg(pd.x, pd.y, sx1, sy1, sx2, sy2) < 11 + pd.r) hits.push('stub-pad:' + pd.net);
  }
  return hits;
}
const DIRS = { E: [1, 0], SE: [0.7071, 0.7071], S: [0, 1], SW: [-0.7071, 0.7071], W: [-1, 0], NW: [-0.7071, -0.7071], N: [0, -1], NE: [0.7071, -0.7071] };
const rep = [];
const px = 1152.4, py = 800;
for (const [dn, [dx, dy]] of Object.entries(DIRS)) {
  for (const r of [25, 35, 45, 55, 65, 75, 85]) {
    const vx = Math.round((px + dx * r) * 100) / 100, vy = Math.round((py + dy * r) * 100) / 100;
    const hits = blockers(vx, vy, px, py, vx, vy, '3V3');
    rep.push({ d: dn, r, site: [vx, vy], hits: hits.slice(0, 3) });
  }
}
return rep;
