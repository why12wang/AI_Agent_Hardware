// stepB11: GND 母线改底层跨越 VBUS（3 过孔）-> DRC -> 导出制造文件 + 板图
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
await eda.pcb_PrimitiveLine.delete(['bd8a35b7f6155dbb']);
await new Promise(r => setTimeout(r, 1000));

out.vias = [];
for (const [x, y] of [[90.1, 370], [271.2, 370], [349.9, 370]]) {
  const v = await eda.pcb_PrimitiveVia.create('GND', x, y, 12, 24);
  out.vias.push(v && v.getState_PrimitiveId());
}
const bus = await eda.pcb_PrimitiveLine.create('GND', 2, 90.1, 370, 349.9, 370, 10, false);
out.bus = bus && bus.getState_PrimitiveId();
await new Promise(r => setTimeout(r, 1500));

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
