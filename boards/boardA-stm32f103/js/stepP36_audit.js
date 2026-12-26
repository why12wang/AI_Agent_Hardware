// stepP36: 审计 PA1/L2 该区域所有段，找重复/残留
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net(), layer = await s.getState_Layer();
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  if (net === 'PA1' && layer === 2 && Math.min(x1, x2) > 400 && Math.max(x1, x2) < 1100 && Math.min(y1, y2) > 400 && Math.max(y1, y2) < 560) {
    segs.push({ id, w: await s.getState_LineWidth(), x1, y1, x2, y2 });
  }
}
return segs;
