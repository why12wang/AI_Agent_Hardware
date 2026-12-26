// stepL14: SWDIO 中段重建 v2（避开 PB8 过孔 (931.49,825.59) 净空 23）
// 当前盘上 = stepL10 产物（DRC 2 违规），本脚本删除 3 段并按 M1-M5 重建；违规则回退为旧 5 段几何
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
const OLD = [[884.25, 805.9, 917.71, 805.9, 10], [917.71, 805.9, 923.62, 800, 10], [923.62, 800, 955.12, 800, 10], [955.12, 800, 974.8, 780.31, 10], [974.8, 780.31, 974.8, 754.72, 10]];
const NEW = [[884.25, 805.9, 915, 805.9, 10], [915, 805.9, 923.62, 797.28, 10], [923.62, 797.28, 955.12, 797.28, 10], [955.12, 797.28, 974.8, 777.6, 10], [974.8, 777.6, 974.8, 754.72, 10]];
// 1) 删 stepL10 的 3 段
const segs0 = await loadSegs();
const delIds = [];
for (const [x1, y1, x2, y2] of [[884.25, 805.9, 939.1, 805.9], [939.1, 805.9, 974.8, 770.2], [974.8, 770.2, 974.8, 754.72]]) {
  const s = findSeg(segs0, x1, y1, x2, y2, 2);
  if (s) delIds.push(s.id);
}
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
  // 3) 回退：删 NEW，建 OLD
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
