// stepL4: SWDIO U1 左扇出蛇形重建（14 段碎步 → 4 段干净走线 + 分支延长）
// 走向：via(837.01,916.14) 45° → x=850.5 竖直走廊（PA6 墙与 PB6 过孔之间）→ 45° 落 (882.28,805.9)
// 全程 w5（走廊仅容 w5：PB6 过孔距 21.9 ≥ 20.5、PA6 对角距 12.5 ≥ 11），线宽切换留在过孔节点
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'SWDIO-u1fanout', net: 'SWDIO', layer: 2,
    del: [[837.01, 916.14, 850.78, 902.36], [850.78, 902.36, 850.78, 898.42], [850.78, 898.42, 858.66, 890.55], [858.66, 890.55, 868.5, 890.55], [868.5, 890.55, 874.41, 884.64], [874.41, 884.64, 874.41, 882.68], [874.41, 882.68, 874.41, 874.8], [874.41, 874.8, 864.56, 864.96], [854.72, 864.96, 864.56, 864.96], [854.72, 864.96, 848.82, 859.05], [848.82, 859.05, 848.82, 841.34], [848.82, 841.34, 852.75, 837.4], [852.75, 837.4, 852.75, 833.46], [852.75, 833.46, 880.31, 805.9], [882.28, 882.68, 874.41, 882.68], [882.28, 805.9, 917.71, 805.9]],
    create: [[837.01, 916.14, 850.5, 902.65, 5], [850.5, 902.65, 850.5, 882.68, 5], [850.5, 882.68, 850.5, 837.68, 5], [850.5, 837.68, 882.28, 805.9, 5], [882.28, 882.68, 850.5, 882.68, 5], [884.25, 805.9, 917.71, 805.9, 10]] },
];
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 8).map(v => ({ o1: v.obj1, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
async function loadSegs() {
  const segs = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
  }
  return segs;
}
function findSeg(segs, x1, y1, x2, y2, layer) {
  const e = 0.05;
  return segs.find(s =>
    (layer === undefined || s.layer === layer) &&
    ((Math.abs(s.x1 - x1) < e && Math.abs(s.y1 - y1) < e && Math.abs(s.x2 - x2) < e && Math.abs(s.y2 - y2) < e) ||
     (Math.abs(s.x1 - x2) < e && Math.abs(s.y1 - y2) < e && Math.abs(s.x2 - x1) < e && Math.abs(s.y2 - y1) < e)));
}
let cur = await drcCount();
out.startViolations = cur.n;
for (const op of OPS) {
  const segs = await loadSegs();
  const delIds = [];
  let miss = null;
  for (const [x1, y1, x2, y2] of op.del) {
    const s = findSeg(segs, x1, y1, x2, y2, op.layer);
    if (!s) { miss = [x1, y1, x2, y2]; break; }
    delIds.push(s.id);
  }
  if (miss) { out.ops.push({ name: op.name, skipped: 'delFind-miss', seg: miss }); continue; }
  await eda.pcb_PrimitiveLine.delete(delIds.slice());
  await new Promise(r => setTimeout(r, 300));
  const createdIds = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    const c = await eda.pcb_PrimitiveLine.create(op.net, op.layer, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error(op.name + ' create 失败');
    createdIds.push(nid);
  }
  await new Promise(r => setTimeout(r, 300));
  const now = await drcCount();
  out.ops.push({ name: op.name, ok: now.n <= cur.n, del: delIds.length, created: createdIds.length, violations: now.n, detail: now.violations });
  cur = now;
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
