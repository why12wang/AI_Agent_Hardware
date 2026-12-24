const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  // NRST 全部 + 右上区域(1080-1280, 400-580)其他网
  const inBox = (x1 > 1080 && x1 < 1280 && y1 > 400 && y1 < 580) || (x2 > 1080 && x2 < 1280 && y2 > 400 && y2 < 580);
  if (net === 'NRST' || inBox) {
    segs.push({ id, net, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round(x1 * 100) / 100, Math.round(y1 * 100) / 100, Math.round(x2 * 100) / 100, Math.round(y2 * 100) / 100] });
  }
}
return { n: segs.length, segs };
