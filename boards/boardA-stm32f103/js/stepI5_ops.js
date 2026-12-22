// stepI5: 清掉最后 2 处 A1
// ① OSCOUT L2 (565.95,422.05) 折返发夹 → 改 45°-竖-45° 三段经 x=613 走廊
// ② OSCOUT L1 (894.09,544.09) 尾巴段 0.87mil 造成的 126.8° 弯 → 删尾巴（终点已在焊盘内）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'OSCOUT-L2-unfold', net: 'OSCOUT', layer: 2,
    del: [[638, 350, 565.95, 422.05], [565.95, 422.05, 840.94, 422.05]],
    create: [[638, 350, 613, 375, 10], [613, 375, 613, 397, 10], [613, 397, 638.05, 422.05, 10], [638.05, 422.05, 840.94, 422.05, 10]] },
  { name: 'OSCOUT-L1-deltail', net: 'OSCOUT', layer: 1,
    del: [[894.092, 544.093, 893.3, 543.5]], create: [] },
];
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
let cur = await drcCount();
out.startViolations = cur.n;
for (const op of OPS) {
  const segs = await loadSegs();
  const delIds = [];
  const origGeoms = [];
  let miss = null;
  for (const [x1, y1, x2, y2] of op.del) {
    const s = findSeg(segs, x1, y1, x2, y2, op.layer);
    if (!s) { miss = [x1, y1, x2, y2]; break; }
    delIds.push(s.id); origGeoms.push([s.x1, s.y1, s.x2, s.y2, s.w]);
  }
  if (miss) { out.ops.push({ name: op.name, skipped: 'delFind-miss', seg: miss }); continue; }
  if (delIds.length) await eda.pcb_PrimitiveLine.delete(delIds.slice());
  await new Promise(r => setTimeout(r, 200));
  const createdIds = [];
  const createdInfo = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    const c = await eda.pcb_PrimitiveLine.create(op.net, op.layer, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error(op.name + ' create 失败');
    createdIds.push(nid);
    createdInfo.push({ nid, net: await c.getState_Net(), layer: await c.getState_Layer() });
  }
  await new Promise(r => setTimeout(r, 250));
  const now = await drcCount();
  if (now.n <= cur.n) {
    out.ops.push({ name: op.name, ok: true, del: delIds.length, created: createdIds.length, violations: now.n, createdInfo });
    cur = now;
  } else {
    if (createdIds.length) await eda.pcb_PrimitiveLine.delete(createdIds.slice());
    await new Promise(r => setTimeout(r, 200));
    for (const [x1, y1, x2, y2, w] of origGeoms) {
      await eda.pcb_PrimitiveLine.create(op.net, op.layer, x1, y1, x2, y2, w, false);
    }
    await new Promise(r => setTimeout(r, 250));
    out.ops.push({ name: op.name, reverted: true, before: cur.n, after: now.n, blockers: now.violations });
    cur = await drcCount();
  }
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
