// stepI1: A1 清理（F1 口径）—— 晶振环重布 + C1/C2 锯齿残桩清除
// 框架沿用 stepG8b（drcCount + 逐 op 落盘 + 自动回退）；create 带 net/layer
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'OSCIN-C1', net: 'OSCIN', layer: 1,
    del: [[612.6, 437.79, 580, 340], [778, 405, 806.7, 476.5]],
    create: [[612.6, 437.79, 620, 405, 5], [778, 405, 806.7, 433.7, 5], [806.7, 433.7, 806.7, 476.5, 5]] },
  { name: 'OSCOUT-L1', net: 'OSCOUT', layer: 1,
    del: [[840.94, 422.05, 843, 445.67], [843, 445.67, 846.85, 451.57], [846.85, 451.57, 846.85, 485.04], [854.72, 492.91, 846.85, 485.04], [854.72, 492.91, 854.72, 502.75], [854.72, 502.75, 857, 513], [857, 513, 864.56, 514.57], [864.56, 514.57, 894.09, 544.09]],
    create: [[840.94, 422.05, 854, 435.11, 10], [854, 435.11, 854, 504.2, 10], [854, 504.2, 893.3, 543.5, 10]] },
  { name: 'OSCOUT-L2', net: 'OSCOUT', layer: 2,
    del: [[1059.45, 329.53, 1060, 330], [1059.93, 330.01, 1059.45, 329.53], [1059.93, 330.01, 1040, 332], [1059.93, 330.01, 1040, 334], [1040, 334, 628, 352], [628, 352, 618, 370], [618, 370, 618, 410], [618, 410, 840.94, 422.05], [1228.74, 498.82, 1059.93, 330.01]],
    create: [[1228.74, 498.82, 1060, 330, 10], [1060, 330, 656, 330, 10], [656, 330, 618, 368, 10], [618, 368, 618, 398, 10], [618, 398, 642.05, 422.05, 10], [642.05, 422.05, 840.94, 422.05, 10]] },
  { name: 'JUNK-C2-L1', net: 'OSCOUT', layer: 1, del: [[1060, 330, 1059.45, 329.53]], create: [] },
  { name: 'JUNK-C1-L2', net: 'OSCIN', layer: 2, del: [[580, 340, 579.13, 339.37]], create: [] },
];
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 8).map(v => ({ o1: v.obj1, o2: v.obj2, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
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
    delIds.push(s.id); origGeoms.push([s.net, s.layer, s.x1, s.y1, s.x2, s.y2, s.w]);
  }
  if (miss) { out.ops.push({ name: op.name, skipped: 'delFind-miss', seg: miss }); continue; }
  if (delIds.length) await eda.pcb_PrimitiveLine.delete(delIds.slice());
  await new Promise(r => setTimeout(r, 200));
  const createdIds = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    const c = await eda.pcb_PrimitiveLine.create(op.net, op.layer, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error(op.name + ' create 失败');
    createdIds.push(nid);
  }
  await new Promise(r => setTimeout(r, 250));
  const now = await drcCount();
  if (now.n <= cur.n) {
    out.ops.push({ name: op.name, ok: true, del: delIds.length, created: createdIds.length, violations: now.n });
    cur = now;
    await eda.pcb_Document.save();
    await new Promise(r => setTimeout(r, 300));
  } else {
    if (createdIds.length) await eda.pcb_PrimitiveLine.delete(createdIds.slice());
    await new Promise(r => setTimeout(r, 200));
    for (const [net, layer, x1, y1, x2, y2, w] of origGeoms) {
      const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
      if (!(c && c.getState_PrimitiveId())) throw new Error(op.name + ' 回退 create 失败');
    }
    await new Promise(r => setTimeout(r, 250));
    out.ops.push({ name: op.name, reverted: true, before: cur.n, after: now.n, blockers: now.violations });
    cur = await drcCount();
    await eda.pcb_Document.save();
    await new Promise(r => setTimeout(r, 300));
  }
}
out.final = await drcCount();
await eda.pcb_Document.save();
await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\stepI1_ops_result.json', new Blob([JSON.stringify(out)]));
return out;
