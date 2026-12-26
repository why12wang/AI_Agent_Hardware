// stepM1: 3V3 网络全量拓扑——焊盘(SMD/THT/层/位置)、走线段、过孔，为平面优先重构做准备
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pads: [], segs: [], vias: [] };
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== '3V3') continue;
  out.pads.push({ id, p: [Math.round((await s.getState_X()) * 100) / 100, Math.round((await s.getState_Y()) * 100) / 100], pad: s.pad, rot: s.rotation, hole: s.hole, layer: await s.getState_Layer() });
}
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== '3V3') continue;
  out.segs.push({ id, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round((await s.getState_StartX()) * 100) / 100, Math.round((await s.getState_StartY()) * 100) / 100, Math.round((await s.getState_EndX()) * 100) / 100, Math.round((await s.getState_EndY()) * 100) / 100] });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  if ((await v.getState_Net()) !== '3V3') continue;
  out.vias.push({ id, p: [Math.round((await v.getState_X()) * 100) / 100, Math.round((await v.getState_Y()) * 100) / 100] });
}
return out;
