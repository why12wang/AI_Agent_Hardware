// stepJ3: B1 第三批 —— NRST 蛇形重建（上半段 + 下半段）
// ① 上段：via(506.3,685.83)→(340.94,788.19) 原 16 段碎步（含 2mil 抖动）→ 4 段
//    （w10 长对角沿原走廊延长线 + w5 竖-45°-横，绕 VREF 过孔 (417.72,754.72)）
// ② 下段：(329.13,831.49)→(281.89,851.18) 4 段碎步 → 2 段（45°-横，走 R3 焊盘下方）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'NRST-snake-upper', net: 'NRST', layer: 1,
    del: [[506.3, 685.83, 455.12, 737.01], [455.12, 737.01, 445.27, 737.01], [443.31, 737.01, 437.4, 742.91], [437.4, 742.91, 437.4, 746.85], [437.4, 746.85, 439.37, 748.82], [439.37, 748.82, 439.37, 760.63], [439.37, 760.63, 437.4, 762.6], [437.4, 762.6, 437.4, 764.57], [437.4, 764.57, 427.56, 774.41], [427.56, 774.41, 425.59, 774.41], [425.59, 774.41, 423.62, 776.38], [423.62, 776.38, 409.84, 776.38], [409.84, 776.38, 403.94, 782.28], [403.94, 782.28, 394.09, 782.28], [394.09, 782.28, 388.19, 788.19], [388.19, 788.19, 340.94, 788.19]],
    create: [[506.3, 685.83, 450.21, 741.92, 10], [450.21, 741.92, 450.21, 776.38, 5], [450.21, 776.38, 438.4, 788.19, 5], [438.4, 788.19, 340.94, 788.19, 5]] },
  { name: 'NRST-snake-lower', net: 'NRST', layer: 1,
    del: [[329.13, 831.49, 317.32, 843.31], [317.32, 843.31, 307.48, 843.31], [307.48, 843.31, 299.61, 851.18], [299.61, 851.18, 281.89, 851.18]],
    create: [[329.13, 831.49, 309.44, 851.18, 5], [309.44, 851.18, 281.89, 851.18, 5]] },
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
