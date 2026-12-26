// stepP47: 过孔审计 v2——正确接触判定（端点/中跨在孔环内），分类：孤孔 / 单侧孔 / 直通孔
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const SEGS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const VR = 12; // 孔环半径（外径24）
function touches(g, x, y) {
  for (const [ex, ey, isEnd] of [[g.x1, g.y1, 1], [g.x2, g.y2, 1]]) {
    if (Math.hypot(ex - x, ey - y) < VR + g.w / 2) return { type: 'end', x: ex, y: ey };
  }
  const dx = g.x2 - g.x1, dy = g.y2 - g.y1;
  const L2 = dx * dx + dy * dy;
  if (L2 < 0.01) return null;
  let t = ((x - g.x1) * dx + (y - g.y1) * dy) / L2;
  if (t <= 0 || t >= 1) return null;
  const px = g.x1 + t * dx, py = g.y1 + t * dy;
  if (Math.hypot(px - x, py - y) < VR + g.w / 2) return { type: 'mid' };
  return null;
}
const out = { total: 0, lone: [], oneSided: [], passThrough: [], byNet: {} };
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x = await s.getState_X(), y = await s.getState_Y(), net = await s.getState_Net();
  out.total++;
  const c = { l1: [], l2: [] };
  for (const g of SEGS) {
    if (g.net !== net) continue;
    const t = touches(g, x, y);
    if (!t) continue;
    (g.layer === 1 ? c.l1 : c.l2).push({ id: g.id, t: t.type, x: t.x, y: t.y, gx1: g.x1, gy1: g.y1, gx2: g.x2, gy2: g.y2, w: g.w });
  }
  // 焊盘
  let pad = false;
  const r = await eda.pcb_Primitive.findPrimitives({ net });
  for (const it of ((r && r.items) || [])) {
    if (it.type !== 'ComponentPad') continue;
    const cx = (it.bbox.left + it.bbox.right) / 2, cy = (it.bbox.top + it.bbox.bottom) / 2;
    const pr = Math.max(it.bbox.right - it.bbox.left, it.bbox.top - it.bbox.bottom) / 2;
    if (Math.hypot(cx - x, cy - y) < VR + pr) { pad = true; break; }
  }
  const rec = { id, net, x: +x.toFixed(1), y: +y.toFixed(1), n1: c.l1.length, n2: c.l2.length, pad };
  if (c.l1.length + c.l2.length === 0 && !pad) out.lone.push(rec);
  else if (!pad && ((c.l1.length === 0) !== (c.l2.length === 0)) && c.l1.length + c.l2.length > 0) {
    // 单侧：仅一类层有接触（中跨也算）→ 孤立即删候选（须门禁）
    out.oneSided.push(rec);
  } else if (!pad && c.l1.length === 1 && c.l2.length === 1 && c.l1[0].t === 'end' && c.l2[0].t === 'end') {
    // 直通候选：两段共线检测
    const g1 = c.l1[0], g2 = c.l2[0];
    const d1x = (g1.gx1 === g1.x ? g1.gx2 : g1.gx1) - g1.x, d1y = (g1.gy1 === g1.y ? g1.gy2 : g1.gy1) - g1.y;
    const d2x = (g2.gx1 === g2.x ? g2.gx2 : g2.gx1) - g2.x, d2y = (g2.gy1 === g2.y ? g2.gy2 : g2.gy1) - g2.y;
    const ang = Math.acos((d1x * d2x + d1y * d2y) / (Math.hypot(d1x, d1y) * Math.hypot(d2x, d2y) + 1e-9)) * 180 / Math.PI;
    if (ang > 170) out.passThrough.push({ ...rec, ang: +ang.toFixed(1) });
  }
}
out.summary = { total: out.total, lone: out.lone.length, oneSided: out.oneSided.length, passThrough: out.passThrough.length };
return out;
