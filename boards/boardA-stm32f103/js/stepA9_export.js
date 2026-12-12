// stepA9: 板型A 原理图终态导出——网表/BOM/PNG
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
try { await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 1500));
const out = {};
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-protel2.txt', net);
const bom = await eda.sch_ManufactureData.getBomFile('boardA-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-bom.csv', bom);
const png = await eda.sch_ManufactureData.getPngFile('boardA-sch', { width: 1920 });
if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-sch.png', png);
return out;
