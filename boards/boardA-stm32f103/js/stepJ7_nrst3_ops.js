// stepJ7: NRST 右上段重建（清理 stepJ4 回退残留的重叠/碎片段，重铺干净三段路）
// 走向：(1088.97,567.72) 45° 长对角 → y=478 走廊横线 → 45° 落进焊盘 (1250.6,430)
// 走廊选择依据：R10(0603) 焊盘矩形 x[1163.2,1196.2] y[412.5,447.5] 下方 11mil 净空，GND 链 y≈505 上方净空
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'NRST-topright-v2', net: 'NRST', layer: 1,
    del: [[1151.97, 504.72, 1151.97, 481.1], [1151.97, 481.1, 1163.78, 469.29], [1163.78, 469.29, 1187.4, 469.29], [1197.24, 459.45, 1203.15, 459.45], [1197.24, 459.45, 1088.97, 567.72], [1203.15, 459.45, 1222.83, 439.76], [1222.83, 439.76, 1222.83, 433.86], [1222.83, 433.86, 1222.83, 431.89], [1222.83, 433.86, 1197.24, 459.45], [1222.83, 433.86, 1226.69, 430], [1226.69, 430, 1250.6, 430], [1224.8, 429.92, 1250.39, 429.92], [1250.39, 429.92, 1250.6, 430]],
    create: [[1088.97, 567.72, 1178.69, 478, 10], [1178.69, 478, 1202.6, 478, 10], [1202.6, 478, 1250.6, 430, 10]] },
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
// 终态核查：右上区域剩余 NRST 段
const segs = await loadSegs();
out.regionLeft = segs.filter(s => s.net === 'NRST' && s.layer === 1 && s.x1 > 1050 && s.x1 < 1280 && s.y1 > 400 && s.y1 < 580)
  .map(s => [Math.round(s.x1 * 100) / 100, Math.round(s.y1 * 100) / 100, Math.round(s.x2 * 100) / 100, Math.round(s.y2 * 100) / 100, s.w]);
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
