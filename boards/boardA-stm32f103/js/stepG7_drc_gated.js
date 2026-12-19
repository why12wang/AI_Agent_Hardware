// stepG7: 逐组重布 + DRC 门禁 + 自动回退（回退=重建原几何）。含 G6 两条误伤链路的重做。
const OPS = [
  { name: 'BOOT0-Z45', // 替换 G6 的直穿（撞 J1 槽孔）
    delFind: [[146, 350, 144, 215]],
    orig: [[146, 350, 42, 350, 10], [42, 350, 42, 260, 10], [42, 260, 144, 260, 10], [144, 260, 144, 215, 10]],
    create: [[146, 350, 64, 350, 10], [64, 350, 42, 328, 10], [42, 328, 42, 282, 10], [42, 282, 64, 260, 10],
      [64, 260, 122, 260, 10], [122, 260, 144, 238, 10], [144, 238, 144, 215, 10]] },
  { name: 'GND1-w10detour', // 替换 G6 的近直穿（撞 J1 槽孔 e44）
    delFind: [[271.2, 313, 278.3, 305.9], [278.3, 305.9, 350.79, 305.9]],
    orig: [[271.2, 313, 271.2, 370, 20], [271.2, 370, 346, 370, 20], [346, 370, 349.9, 340, 20], [349.9, 340, 349.9, 306.7, 20], [350.79, 305.9, 349.9, 306.7, 20]],
    create: [[271.2, 313, 271.2, 348, 10], [271.2, 348, 293.2, 370, 10], [293.2, 370, 328.6, 370, 10],
      [328.6, 370, 350.79, 347.81, 10], [350.79, 347.81, 350.79, 305.9, 10]] },
  { name: 'GND2-Vfix',
    delIds: ['d77ed58c3ad0eac6', '637176604e381eab', '6f727d9374dee94c'],
    orig: [[311.42, 845.27, 346.85, 845.27, 10], [346.85, 845.27, 411.81, 910.23, 10], [411.81, 910.23, 417.72, 904.33, 10]],
    create: [[311.42, 845.27, 358.66, 845.27, 10], [358.66, 845.27, 417.72, 904.33, 10]] },
  { name: 'SWCLK-Tjoin',
    delIds: ['aa732a6b1e4bd92b', '354e1cb19e1cd654'],
    orig: [[793.7, 1345.27, 742.52, 1396.45, 10], [742.52, 1221.26, 742.52, 1396.45, 10]],
    create: [[793.7, 1345.27, 742.52, 1293.97, 10], [742.52, 1293.97, 742.52, 1221.26, 10]] },
  { name: 'OSCIN-C1branch',
    delIds: ['e025347ae8f7b39f', '32f7651e43fada21', '783527cfd3ceca28', 'bceb04c6c9b3a843'],
    orig: [[612.6, 437.79, 580, 340, 5], [580, 340, 620, 405, 5], [620, 405, 778, 405, 5], [778, 405, 806.7, 476.5, 5]],
    create: [
      [580, 340, 620, 300, 5], [620, 300, 785.2, 300, 5], [785.2, 300, 806.7, 321.5, 5],
      [806.7, 321.5, 806.7, 433.7, 5], [806.7, 433.7, 806.7, 476.5, 5],
      [612.6, 437.79, 612.6, 417.79, 5], [612.6, 417.79, 632.6, 405, 5], [632.6, 405, 778, 405, 5],
      [778, 405, 806.7, 433.7, 5]] },
  { name: 'OSCIN-U1branch',
    delIds: ['b9e194af3cd76ed2', '6288fe27ddc3b2bb', '22fab03f2ed1a02b', '87fcd92abd0c6cc8', 'ded1c70e5e3fb87b', '90e2d6dbf760f3a8', 'b256b38415d4cbb0'],
    orig: [[852.75, 571.65, 852.75, 528.35, 5], [852.75, 528.35, 846.85, 522.44, 5], [846.85, 522.44, 846.85, 518.5, 5], [846.85, 518.5, 835.04, 506.69, 5], [835.04, 506.69, 835.04, 504.72, 5], [807.48, 477.16, 806.7, 476.5, 5], [807.48, 477.16, 835.04, 504.72, 5]],
    create: [[852.75, 571.65, 852.75, 513.05, 5], [852.75, 513.05, 816.2, 476.5, 5], [816.2, 476.5, 806.7, 476.5, 5]] },
  { name: 'OSCOUT-U1via',
    delIds: ['390e03daa32c61fc', 'b71562d13b042f5f', '993ad2cdebf0cec3', '8af3aa949fe292e6', 'c1f44a6102406400', 'e83475f9f772a206', '445f390ecec4028d', '2bec0196e9b312d9', 'ff3ab90ceaa6b6d1', 'd4a50a16b9600ae3', 'a424ba8f29a911cb', '3a5bae1a307156e2'],
    orig: [[890.16, 632.68, 890.16, 575.59, 10], [890.16, 575.59, 894.09, 571.65, 10], [894.09, 571.65, 894.09, 544.09, 10], [894.09, 544.09, 893.3, 543.5, 10], [840.94, 422.05, 843, 445.67, 10], [843, 445.67, 846.85, 451.57, 10], [846.85, 451.57, 846.85, 485.04, 10], [854.72, 492.91, 846.85, 485.04, 10], [854.72, 492.91, 854.72, 502.75, 10], [864.56, 514.57, 894.09, 544.09, 10], [854.72, 502.75, 857, 513, 10], [857, 513, 864.56, 514.57, 10]],
    create: [
      [890.16, 632.68, 890.81, 614.19, 10], [890.81, 614.19, 893.3, 543.5, 10],
      [840.94, 422.05, 933, 514.11, 10], [933, 514.11, 933, 572, 10], [933, 572, 890.81, 614.19, 10]] },
  { name: 'OSCOUT-C2L2',
    delIds: ['d92f81ade5191c0a', 'f94a5fc0f2ef77ae', '1140b640af100441', '7e08ded847be0b14', 'a290c5597b07cdf5', '19c3c527304ddfa7', '8ede086dff8bb978', '9093c72b9a0fecd1'],
    orig: [[1059.45, 329.53, 1060, 330, 10], [1059.93, 330.01, 1040, 332, 10], [1059.93, 330.01, 1059.45, 329.53, 10], [1059.93, 330.01, 1040, 334, 10], [1040, 334, 628, 352, 10], [628, 352, 618, 370, 10], [618, 370, 618, 410, 10], [618, 410, 840.94, 422.05, 10]],
    create: [[1060, 330, 951.95, 422.05, 10], [951.95, 422.05, 840.94, 422.05, 10]] }
];

const out = { ops: [] };
let phase = 'init';
try {
function nk(x, y) { return Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100; }
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

async function loadSegs() {
  const segs = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
    seg.len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    if (seg.len < 0.01) continue;
    segs.push(seg);
  }
  return segs;
}
function findSeg(segs, x1, y1, x2, y2) {
  const e = 0.05;
  return segs.find(s =>
    (Math.abs(s.x1 - x1) < e && Math.abs(s.y1 - y1) < e && Math.abs(s.x2 - x2) < e && Math.abs(s.y2 - y2) < e) ||
    (Math.abs(s.x1 - x2) < e && Math.abs(s.y1 - y2) < e && Math.abs(s.x2 - x1) < e && Math.abs(s.y2 - y1) < e));
}
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 8).map(v => ({ o1: v.obj1, o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}

let segs = await loadSegs();
const base = await drcCount();
out.baseViolations = base.n;

for (const op of OPS) {
  // 定位待删段
  let delIds = [];
  if (op.delIds) {
    const missing = op.delIds.filter(id => !segs.some(s => s.id === id));
    if (missing.length) { out.ops.push({ name: op.name, skipped: 'missing-ids', missing }); continue; }
    delIds = op.delIds.slice();
    var net = segs.find(s => s.id === op.delIds[0]).net;
    var layer = segs.find(s => s.id === op.delIds[0]).layer;
  } else {
    let ok = true;
    for (const [x1, y1, x2, y2] of op.delFind) {
      const s = findSeg(segs, x1, y1, x2, y2);
      if (!s) { out.ops.push({ name: op.name, skipped: 'delFind-miss', seg: [x1, y1, x2, y2] }); ok = false; break; }
      delIds.push(s.id);
      var net = s.net; var layer = s.layer;
    }
    if (!ok) continue;
  }
  // 落盘
  await eda.pcb_PrimitiveLine.delete(delIds.slice());
  await new Promise(r => setTimeout(r, 200));
  const createdIds = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error(op.name + ' create 失败');
    createdIds.push(nid);
  }
  await new Promise(r => setTimeout(r, 250));
  const now = await drcCount();
  if (now.n <= base.n) {
    out.ops.push({ name: op.name, ok: true, del: delIds.length, created: createdIds.length, violations: now.n });
    segs = await loadSegs();
  } else {
    // 回退：删新建原
    await eda.pcb_PrimitiveLine.delete(createdIds.slice());
    await new Promise(r => setTimeout(r, 200));
    for (const [x1, y1, x2, y2, w] of op.orig) {
      const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
      const nid = c && c.getState_PrimitiveId();
      if (!nid) throw new Error(op.name + ' 回退 create 失败');
    }
    await new Promise(r => setTimeout(r, 250));
    segs = await loadSegs();
    out.ops.push({ name: op.name, reverted: true, violationsBefore: base.n, violationsAfter: now.n, blockers: now.violations });
  }
}

phase = 'final';
const fin = await drcCount();
out.finalViolations = fin.n;
out.finalBlockers = fin.violations;
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
