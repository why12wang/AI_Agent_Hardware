// stepN15: 只重建铜皮后存盘，验证 rebuild 是否重置内电层网络名
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
try { await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = true; } catch (e) { out.rebuildErr = String(e); }
await new Promise(r => setTimeout(r, 1500));
out.saved = await eda.pcb_Document.save();
return out;
