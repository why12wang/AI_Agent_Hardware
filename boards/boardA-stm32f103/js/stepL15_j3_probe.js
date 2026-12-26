// stepL15: 探测 SWDIO J3 排针区折线（150-285 x 1555-1705）——框放大 20mil 防漏
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const inBox = (x, y) => x > 150 && x < 285 && y > 1555 && y < 1705;
const lines = [], vias = [], pads = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  if (inBox(x1, y1) || inBox(x2, y2)) lines.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round(x1 * 100) / 100, Math.round(y1 * 100) / 100, Math.round(x2 * 100) / 100, Math.round(y2 * 100) / 100] });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  const x = await v.getState_X(), y = await v.getState_Y();
  if (inBox(x, y)) vias.push({ id, net: await v.getState_Net(), p: [Math.round(x * 100) / 100, Math.round(y * 100) / 100] });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x = await s.getState_X(), y = await s.getState_Y();
  if (inBox(x, y)) pads.push({ id, net: await s.getState_Net(), p: [Math.round(x * 100) / 100, Math.round(y * 100) / 100], pad: s.pad, rot: s.rotation });
}
return { lines, vias, pads };
