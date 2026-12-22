const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const d = await eda.pcb_Drc.checkDetailed();
return { v: (d.violations || []).map(x => ({ raw: JSON.stringify(x) })) };
