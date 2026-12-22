// stepI4: stepI2 的 5 参 create 产生无网络线段（No Connection ×2）——删掉重建为显式 net/layer
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 8).map(v => ({ o1: v.obj1, o1t: v.obj1Type, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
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
const REPLACE = [
  [1060, 330, 1040, 350, 10], [1040, 350, 638, 350, 10], [638, 350, 565.95, 422.05, 10], [565.95, 422.05, 840.94, 422.05, 10]
];
let cur = await drcCount();
out.startViolations = cur.n;
const segs = await loadSegs();
const delIds = [];
const origGeoms = [];
for (const [x1, y1, x2, y2, w] of REPLACE) {
  const s = findSeg(segs, x1, y1, x2, y2);
  if (!s) { out.ops.push({ skipped: 'delFind-miss', seg: [x1, y1, x2, y2] }); continue; }
  delIds.push(s.id); origGeoms.push([s.x1, s.y1, s.x2, s.y2, s.w, s.net, s.layer]);
}
if (delIds.length) await eda.pcb_PrimitiveLine.delete(delIds.slice());
await new Promise(r => setTimeout(r, 200));
const createdIds = [];
const createdInfo = [];
for (const [x1, y1, x2, y2, w] of REPLACE) {
  const c = await eda.pcb_PrimitiveLine.create('OSCOUT', 2, x1, y1, x2, y2, w, false);
  const nid = c && c.getState_PrimitiveId();
  if (!nid) throw new Error('create 失败');
  createdIds.push(nid);
  createdInfo.push({ nid, net: await c.getState_Net(), layer: await c.getState_Layer() });
}
out.createdInfo = createdInfo;
await new Promise(r => setTimeout(r, 250));
const now = await drcCount();
out.afterViolations = now;
if (now.n > cur.n) {
  await eda.pcb_PrimitiveLine.delete(createdIds.slice());
  await new Promise(r => setTimeout(r, 200));
  for (const [x1, y1, x2, y2, w] of origGeoms) {
    await eda.pcb_PrimitiveLine.create(x1, y1, x2, y2, w);
  }
  await new Promise(r => setTimeout(r, 250));
  out.reverted = true;
}
await eda.pcb_Document.save();
return out;
