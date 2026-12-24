// stepL0: 探测 U1 左扇出区障碍（830-905 x 795-925）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const inBox = (x, y) => x > 825 && x < 915 && y > 790 && y < 930;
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
  if (inBox(x, y)) vias.push({ id, net: await v.getState_Net(), p: [Math.round(x * 100) / 100, Math.round(y * 100) / 100], d: await v.getState_HoleDiameter ? await v.getState_HoleDiameter() : null });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  let x, y;
  try { x = await s.getState_X(); y = await s.getState_Y(); } catch (e) { continue; }
  if (inBox(x, y)) pads.push({ id, net: await s.getState_Net ? await s.getState_Net() : null, p: [Math.round(x * 100) / 100, Math.round(y * 100) / 100], w: await s.getState_Width ? await s.getState_Width() : null, h: await s.getState_Height ? await s.getState_Height() : null, shape: await s.getState_Shape ? await s.getState_Shape() : null, comp: await s.getState_PrimitiveComponent ? await s.getState_PrimitiveComponent() : null, pin: await s.getState_PinNumber ? await s.getState_PinNumber() : null });
}
return { lines, vias, pads };
