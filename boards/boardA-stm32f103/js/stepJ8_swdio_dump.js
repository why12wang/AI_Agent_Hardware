const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [], vias = [], pads = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (net === 'SWDIO' || net === 'SWCLK' || net === 'SWD' || net === 'JTMS' || net === 'JTCK') {
    segs.push({ id, net, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round(await s.getState_StartX() * 100) / 100, Math.round(await s.getState_StartY() * 100) / 100, Math.round(await s.getState_EndX() * 100) / 100, Math.round(await s.getState_EndY() * 100) / 100] });
  }
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  const net = await v.getState_Net();
  if (net === 'SWDIO' || net === 'SWCLK') vias.push({ id, net, p: [Math.round(await v.getState_X() * 100) / 100, Math.round(await v.getState_Y() * 100) / 100] });
}
return { segs: segs.length, segList: segs, vias };
