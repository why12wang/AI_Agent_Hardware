// stepJ1: B1 电源/信号网重建第一批
// ① DTR-A10：晶振区 8 段锯齿/小折 → 2 段（45° 长对角 + 直线），y=443.7 走廊
// ② DTR-A11：Q2B 焊盘区 6 段碎步 → 3 段（45°-横-45° 绕 Q2B 焊盘下方）
// ③ DTR 桩：U3 焊盘 0.83mil 尾巴删（终点已在焊盘内）
// ④ 3V3-A1：LED 区 6 段锯齿 → 4 段（竖-45°-横-45° 绕 GND 过孔 (266.14,800)）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { ops: [] };
const OPS = [
  { name: 'DTR-A10-xtal', net: 'DTR', layer: 1,
    del: [[850.78, 398.42, 870.47, 418.11], [870.47, 418.11, 870.47, 431.89], [870.47, 431.89, 882.28, 443.7], [882.28, 443.7, 921.65, 443.7], [927.56, 437.79, 921.65, 443.7], [927.56, 437.79, 953.15, 437.79], [953.15, 437.79, 959.05, 443.7], [959.05, 443.7, 1085.04, 443.7]],
    create: [[850.78, 398.42, 896.06, 443.7, 5], [896.06, 443.7, 1085.04, 443.7, 5]] },
  { name: 'DTR-A11-Q2B', net: 'DTR', layer: 1,
    del: [[1085.04, 443.7, 1100.78, 459.45], [1100.78, 459.45, 1140.15, 459.45], [1140.15, 459.45, 1150, 449.61], [1150, 449.61, 1159.84, 449.61], [1159.84, 449.61, 1179.52, 429.92], [1179.52, 429.92, 1179.7, 430]],
    create: [[1085.04, 443.7, 1104.78, 463.44, 5], [1104.78, 463.44, 1146.26, 463.44, 5], [1146.26, 463.44, 1179.7, 430, 5]] },
  { name: 'DTR-stub-U3pad', net: 'DTR', layer: 1,
    del: [[795, 323.1, 795.67, 323.62]], create: [] },
  { name: '3V3-A1-LED', net: '3V3', layer: 1,
    del: [[242.52, 792.12, 242.52, 809.84], [242.52, 809.84, 256.3, 823.62], [256.3, 823.62, 272.05, 823.62], [272.05, 823.62, 279.92, 815.75], [299.61, 815.75, 279.92, 815.75], [299.61, 815.75, 300.3, 815]],
    create: [[242.52, 792.12, 242.52, 821, 5], [242.52, 821, 257.52, 836, 5], [257.52, 836, 279.3, 836, 5], [279.3, 836, 300.3, 815, 5]] },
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
