// stepB4: 板型A PCB DRC + 导出 Gerber/BOM/坐标 + 板图截图
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await new Promise(r => setTimeout(r, 1500));

const out = {};
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) out.drcDetail = await eda.pcb_Drc.checkDetailed();

const gerber = await eda.pcb_ManufactureData.getGerberFile('boardA-gerber');
if (gerber) out.gerberSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-gerber.zip', gerber);
const bom = await eda.pcb_ManufactureData.getBomFile('boardA-pcb-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-pcb-bom.csv', bom);
const pnp = await eda.pcb_ManufactureData.getPickAndPlaceFile('boardA-pnp', 'csv');
if (pnp) out.pnpSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-pnp.csv', pnp);

await eda.pcb_Document.zoomToBoardOutline();
await new Promise(r => setTimeout(r, 1000));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-pcb.png', img);

await eda.pcb_Document.save();
return out;
