// stepG10: W1 残余 2 处改宽 + GND1 节点对齐（微缝闭合），DRC 门禁
const out = { ops: [] };
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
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
out.start = cur;
const segs = await loadSegs();

// 1) W1 改宽（仅线宽，无几何）
const widOps = [
  { name: 'W1-94-stub', find: [94, 207.1, 94.881, 207.4795], w: 10 },
  { name: 'W1-346-stub', find: [346.849, 207.4795, 346, 207.1], w: 5 }
];
for (const o of widOps) {
  const s = findSeg(segs, o.find[0], o.find[1], o.find[2], o.find[3]);
  if (!s) { out.ops.push({ name: o.name, skipped: 'not-found' }); continue; }
  const oldW = s.w;
  await eda.pcb_PrimitiveLine.modify(s.id, { lineWidth: o.w });
  await new Promise(r => setTimeout(r, 150));
  const now = await drcCount();
  if (now <= cur) {
    out.ops.push({ name: o.name, ok: true, w: oldW + '->' + o.w });
  } else {
    await eda.pcb_PrimitiveLine.modify(s.id, { lineWidth: oldW });
    out.ops.push({ name: o.name, reverted: true, drc: now });
    await drcCount();
  }
}

// 2) GND1 节点微缝闭合：重建立段 193837c1，端点精确落在 305.9085
const segs2 = await loadSegs();
const mine = findSeg(segs2, 350.79, 347.81, 350.79, 305.9085);
if (!mine) {
  out.ops.push({ name: 'GND1-nodefix', skipped: 'not-found' });
} else {
  await eda.pcb_PrimitiveLine.delete([mine.id]);
  await new Promise(r => setTimeout(r, 150));
  const c = await eda.pcb_PrimitiveLine.create('GND', 1, 350.79, 347.81, 350.79, 305.9085, 10, false);
  const nid = c && c.getState_PrimitiveId();
  await new Promise(r => setTimeout(r, 200));
  const now = await drcCount();
  if (now <= cur && nid) {
    out.ops.push({ name: 'GND1-nodefix', ok: true });
  } else {
    out.ops.push({ name: 'GND1-nodefix', partial: true, drc: now, nid });
    await drcCount();
  }
}
out.final = await drcCount();
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
