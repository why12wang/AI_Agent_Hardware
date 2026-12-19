// stepG8b: v3.1 上两条已验证重布（几何定位待删段），DRC 门禁按当前值比较
const OPS = [
  { name: 'BOOT0-Z45',
    delFind: [[146, 350, 42, 350], [42, 350, 42, 260], [42, 260, 144, 260], [144, 260, 144, 215]],
    orig: [[146, 350, 42, 350, 10], [42, 350, 42, 260, 10], [42, 260, 144, 260, 10], [144, 260, 144, 215, 10]],
    create: [[146, 350, 64, 350, 10], [64, 350, 42, 328, 10], [42, 328, 42, 282, 10], [42, 282, 64, 260, 10],
      [64, 260, 122, 260, 10], [122, 260, 144, 238, 10], [144, 238, 144, 215, 10]] },
  { name: 'GND1-w10detour',
    delFind: [[271.2, 313, 271.2, 370], [271.2, 370, 346, 370], [346, 370, 349.9, 340], [349.9, 340, 349.9, 306.7], [350.79, 305.9, 349.9, 306.7]],
    orig: [[271.2, 313, 271.2, 370, 20], [271.2, 370, 346, 370, 20], [346, 370, 349.9, 340, 20], [349.9, 340, 349.9, 306.7, 20], [350.79, 305.9, 349.9, 306.7, 20]],
    create: [[271.2, 313, 271.2, 348, 10], [271.2, 348, 293.2, 370, 10], [293.2, 370, 328.6, 370, 10],
      [328.6, 370, 350.79, 347.81, 10], [350.79, 347.81, 350.79, 305.9, 10]] }
];
const out = { ops: [] };
try {
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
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
function findSeg(segs, x1, y1, x2, y2) {
  const e = 0.05;
  return segs.find(s =>
    (Math.abs(s.x1 - x1) < e && Math.abs(s.y1 - y1) < e && Math.abs(s.x2 - x2) < e && Math.abs(s.y2 - y2) < e) ||
    (Math.abs(s.x1 - x2) < e && Math.abs(s.y1 - y2) < e && Math.abs(s.x2 - x1) < e && Math.abs(s.y2 - y1) < e));
}
let cur = await drcCount();
out.startViolations = cur.n;
for (const op of OPS) {
  const segs = await loadSegs();
  const delIds = [];
  let net = null, layer = null, miss = null;
  for (const [x1, y1, x2, y2] of op.delFind) {
    const s = findSeg(segs, x1, y1, x2, y2);
    if (!s) { miss = [x1, y1, x2, y2]; break; }
    delIds.push(s.id); net = s.net; layer = s.layer;
  }
  if (miss) { out.ops.push({ name: op.name, skipped: 'delFind-miss', seg: miss }); continue; }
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
  if (now.n <= cur.n) {
    out.ops.push({ name: op.name, ok: true, del: delIds.length, created: createdIds.length, violations: now.n });
    cur = now;
  } else {
    await eda.pcb_PrimitiveLine.delete(createdIds.slice());
    await new Promise(r => setTimeout(r, 200));
    for (const [x1, y1, x2, y2, w] of op.orig) {
      const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
      if (!(c && c.getState_PrimitiveId())) throw new Error(op.name + ' 回退 create 失败');
    }
    await new Promise(r => setTimeout(r, 250));
    out.ops.push({ name: op.name, reverted: true, before: cur.n, after: now.n, blockers: now.violations });
    cur = await drcCount();
  }
}
const fin = await drcCount();
out.finalViolations = fin.n;
out.finalBlockers = fin.violations;
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); return out; }
