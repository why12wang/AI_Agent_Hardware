// stepN20: 导出 v5 四件套（Gerber/BOM/PNP/板图）——内电层修正版
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await new Promise(r => setTimeout(r, 1500));
const out = {};
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2000));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  out.drcCount = (d.violations || []).length;
}
const dir = 'U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\';
const gerber = await eda.pcb_ManufactureData.getGerberFile('boardA-v5-gerber');
if (gerber) out.gerberSaved = await eda.sys_FileSystem.saveFileToFileSystem(dir + 'boardA-v5-gerber.zip', gerber);
const bom = await eda.pcb_ManufactureData.getBomFile('boardA-v5-pcb-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem(dir + 'boardA-v5-pcb-bom.csv', bom);
const pnp = await eda.pcb_ManufactureData.getPickAndPlaceFile('boardA-v5-pnp', 'csv');
if (pnp) out.pnpSaved = await eda.sys_FileSystem.saveFileToFileSystem(dir + 'boardA-v5-pnp.csv', pnp);
await eda.pcb_Document.zoomToBoardOutline();
await new Promise(r => setTimeout(r, 1200));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tabId);
if (img) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(dir + 'boardA-v5-pcb.png', img);
out.saved = await eda.pcb_Document.save();
return out;
