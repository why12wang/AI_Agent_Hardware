// stepL17: SWDIO J3 角阶梯 9 段 → 2 段（45° 长对角 + 水平长直），DRC 门禁+回退
// 区域 L2 无障碍（PA12/SWCLK 在 L1），可大拉直；锚点：焊盘 (70,1700) → 过孔 (329.13,1607.08)
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 8).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
async function loadSegs() {
  const segs = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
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
async function createSegs(list) {
  const ids = [];
  for (const [x1, y1, x2, y2, w] of list) {
    const c = await eda.pcb_PrimitiveLine.create('SWDIO', 2, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error('create 失败 ' + [x1, y1, x2, y2]);
    ids.push(nid);
    await new Promise(r => setTimeout(r, 150));
  }
  return ids;
}
const OLD = [[70, 1700, 69.29, 1699.6, 10], [69.29, 1699.6, 124.41, 1699.6, 10], [124.41, 1699.6, 189.37, 1634.64, 10], [189.37, 1634.64, 195.27, 1634.64, 10], [195.27, 1634.64, 207.09, 1622.83, 10], [207.09, 1622.83, 212.99, 1622.83, 10], [212.99, 1622.83, 224.8, 1611.02, 10], [224.8, 1611.02, 325.2, 1611.02, 10], [325.2, 1611.02, 329.13, 1607.08, 10]];
const NEW = [[70, 1700, 162.92, 1607.08, 10], [162.92, 1607.08, 329.13, 1607.08, 10]];
// 1) 删 9 段旧阶梯
const segs0 = await loadSegs();
const delIds = [];
let miss = null;
for (const [x1, y1, x2, y2] of OLD) {
  const s = findSeg(segs0, x1, y1, x2, y2, 2);
  if (!s) { miss = [x1, y1, x2, y2]; break; }
  delIds.push(s.id);
}
if (miss) { out.skipped = { reason: 'delFind-miss', seg: miss }; return out; }
await eda.pcb_PrimitiveLine.delete(delIds.slice());
await new Promise(r => setTimeout(r, 300));
out.deleted = delIds.length;
// 2) 建 NEW
const newIds = await createSegs(NEW);
await new Promise(r => setTimeout(r, 300));
const now = await drcCount();
out.newAttempt = { created: newIds.length, violations: now.n, detail: now.violations };
if (now.n === 0) {
  out.result = 'NEW-ok';
} else {
  await eda.pcb_PrimitiveLine.delete(newIds.slice());
  await new Promise(r => setTimeout(r, 300));
  const oldIds = await createSegs(OLD);
  await new Promise(r => setTimeout(r, 300));
  const back = await drcCount();
  out.result = 'rollback-to-OLD';
  out.rollback = { created: oldIds.length, violations: back.n, detail: back.violations };
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
