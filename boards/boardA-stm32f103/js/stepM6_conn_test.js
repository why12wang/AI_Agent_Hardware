// stepM6: 连通性判定实测——临时断开 C9 3V3 焊盘的唯一引出，看 DRC 是否报 Unconnected，然后还原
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
  return { n: vs.length, types: [...new Set(vs.map(v => v.errorType))], violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
async function loadSegs() {
  const segs = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    segs.push({ id, layer: await s.getState_Layer(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
  }
  return segs;
}
function findSeg(segs, x1, y1, x2, y2) {
  const e = 0.05;
  return segs.find(s =>
    (Math.abs(s.x1 - x1) < e && Math.abs(s.y1 - y1) < e && Math.abs(s.x2 - x2) < e && Math.abs(s.y2 - y2) < e) ||
    (Math.abs(s.x1 - x2) < e && Math.abs(s.y1 - y2) < e && Math.abs(s.x2 - x1) < e && Math.abs(s.y2 - y1) < e));
}
out.before = await drcCount();
const segs = await loadSegs();
const a = findSeg(segs, 290.6, 745, 289.76, 744.88);
const b = findSeg(segs, 289.76, 713.38, 289.76, 744.88);
if (!a || !b) { out.skip = 'seg-not-found'; return out; }
await eda.pcb_PrimitiveLine.delete([a.id, b.id]);
await new Promise(r => setTimeout(r, 300));
out.afterDelete = await drcCount();
// 还原
const c1 = await eda.pcb_PrimitiveLine.create('3V3', 1, 290.6, 745, 289.76, 744.88, 20, false);
const c2 = await eda.pcb_PrimitiveLine.create('3V3', 1, 289.76, 713.38, 289.76, 744.88, 20, false);
out.restored = [c1 && c1.getState_PrimitiveId(), c2 && c2.getState_PrimitiveId()];
out.afterRestore = await drcCount();
await eda.pcb_Document.save();
return out;
