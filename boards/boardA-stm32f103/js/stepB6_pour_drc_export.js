// stepB6: GND 双层铺铜 + 重建覆铜 + DRC + 导出 + 板图
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await new Promise(r => setTimeout(r, 1500));

const out = {};
// 双层 GND 铺铜：板框内缩 20mil，实心填充、不保留孤岛
const polyTop = eda.pcb_MathPolygon.createPolygon(['R', 20, 20, 1760, 1560, 0, 0]);
const polyBot = eda.pcb_MathPolygon.createPolygon(['R', 20, 20, 1760, 1560, 0, 0]);
const pourTop = await eda.pcb_PrimitivePour.create('GND', 1, polyTop, 'solid', false, 'GND_TOP', 0, 10, false);
const pourBot = await eda.pcb_PrimitivePour.create('GND', 2, polyBot, 'solid', false, 'GND_BOTTOM', 1, 10, false);
out.pourIds = [pourTop && pourTop.getState_PrimitiveId(), pourBot && pourBot.getState_PrimitiveId()];

out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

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
await new Promise(r => setTimeout(r, 1200));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-pcb.png', img);

await eda.pcb_Document.save();
return out;
