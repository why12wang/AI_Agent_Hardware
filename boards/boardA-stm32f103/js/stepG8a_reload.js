const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
try {
  await eda.dmt_EditorControl.closeDocument('1c052df343b818c1@7a7ad747cfa1e25968adeb684f3f785e0bf33f79ddd5b91058ab5d47cdf2df55');
  await new Promise(r => setTimeout(r, 2500));
} catch (e) { out.closeErr = String(e); }
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
return out;
