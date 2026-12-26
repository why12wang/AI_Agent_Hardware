// stepL6: SWDIO 长蛇（via 1183.46,1002.75 → 921.65,933.86）10 段台阶 → 4 段
// 走廊约束：PB6 墙 y=963.38/973.23（下沿 976.9/986.7）、PB3 墙 y=992.91（上沿 981.9）、PB3/PB6 对角门 x−y∈[123.5,130.1]
// 路径：H y=990.94 → 45° 降到 y=979.4 → H 长横线 → 45° 接原长对角（同线延长到 967.2,979.4）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'SWDIO-snake', net: 'SWDIO', layer: 2,
    del: [[1171.65, 990.94, 1153.93, 990.94], [1153.93, 990.94, 1150, 987.01], [1150, 987.01, 1114.56, 987.01], [1114.56, 987.01, 1106.69, 979.13], [1106.69, 979.13, 994.49, 979.13], [994.49, 979.13, 992.52, 977.16], [992.52, 977.16, 970.86, 977.16], [970.86, 977.16, 968.9, 975.19], [968.9, 975.19, 962.99, 975.19], [921.65, 933.86, 962.99, 975.19]],
    create: [[1171.65, 990.94, 1117.94, 990.94, 5], [1117.94, 990.94, 1106.4, 979.4, 5], [1106.4, 979.4, 967.2, 979.4, 5], [967.2, 979.4, 921.65, 933.86, 5]] },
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
