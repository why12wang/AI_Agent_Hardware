// stepN14: 全量枚举 eda 命名空间 + 重开文档立即存盘（不重建）测试 roundtrip
const out = {};
out.edaKeys = Object.keys(eda).sort();
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
out.saved = await eda.pcb_Document.save();
return out;
