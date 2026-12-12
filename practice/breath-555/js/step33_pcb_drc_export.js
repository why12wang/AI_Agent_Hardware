// step33: PCB DRC + 导出 Gerber/BOM/坐标文件 + 板图截图
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await new Promise(r => setTimeout(r, 1500));

const out = {};

// 1. DRC（true 表示全部通过；失败再取明细）
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  out.drcDetail = await eda.pcb_Drc.checkDetailed();
}

// 2. 制造文件导出
const gerber = await eda.pcb_ManufactureData.getGerberFile('breath-555-gerber');
if (gerber) out.gerberSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-gerber.zip', gerber);
const bom = await eda.pcb_ManufactureData.getBomFile('breath-555-pcb-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-pcb-bom.csv', bom);
const pnp = await eda.pcb_ManufactureData.getPickAndPlaceFile('breath-555-pnp', 'csv');
if (pnp) out.pnpSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-pnp.csv', pnp);

// 3. 板图截图
await eda.pcb_Document.zoomToBoardOutline();
await new Promise(r => setTimeout(r, 1000));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-pcb.png', img);

await eda.pcb_Document.save();
return out;
