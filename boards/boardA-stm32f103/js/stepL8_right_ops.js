// stepL8: SWDIO 右上折线（1285–1453, 622–666）8 拐 → 4 拐
// 关键障碍：VBUS 过孔 (1309.45,638.58) 净空 23、PB7 对角 x+y=2046.46 净空 13.5、PB7 过孔 (1425.59,646.45) 净空 23
// 路径：V x=1285.82 → 45° 入 y=666.14 走廊 → 45° 长对角(x+y=2022.83) 直上 → H y=622.83
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'SWDIO-rightzigzag', net: 'SWDIO', layer: 1,
    del: [[1285.82, 638.58, 1285.82, 648.42], [1285.82, 648.42, 1303.54, 666.14], [1303.54, 666.14, 1356.69, 666.14], [1356.69, 666.14, 1386.22, 636.61], [1386.22, 636.61, 1401.97, 636.61], [1401.97, 636.61, 1415.74, 622.83], [1415.74, 622.83, 1453.15, 622.83]],
    create: [[1285.82, 638.58, 1285.82, 654.32, 10], [1285.82, 654.32, 1297.64, 666.14, 10], [1297.64, 666.14, 1356.69, 666.14, 10], [1356.69, 666.14, 1400, 622.83, 10], [1400, 622.83, 1453.15, 622.83, 10]] },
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
