const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.closeDocument(tabId);
await new Promise(r => setTimeout(r, 2500));
const tab2 = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab2);
await eda.dmt_EditorControl.activateDocument(tab2);
const layerCount = {};
const samples = {};
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const L = await s.getState_Layer();
  layerCount[L] = (layerCount[L] || 0) + 1;
  if (!samples[L]) {
    samples[L] = { id, net: await s.getState_Net(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  }
}
out.layerCount = layerCount;
out.samples = samples;
out.total = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
return out;
