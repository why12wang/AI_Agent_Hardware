// stepL12: 打印完整 DRC 违规条目（含 obj2）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2200));
const passed = await eda.pcb_Drc.check(true, false, false);
if (passed) return { n: 0 };
const d = await eda.pcb_Drc.checkDetailed();
return { n: (d.violations || []).length, raw: (d.violations || []).slice(0, 6) };
