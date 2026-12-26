const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1200));
const passed = await eda.pcb_Drc.check(true, false, false);
let v = [];
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  v = d.violations || [];
}
return { passed, count: v.length, detail: v };
