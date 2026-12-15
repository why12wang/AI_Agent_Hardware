// stepC9: 板型A 升级版原理图终态导出——网表/BOM/PNG（v2 命名）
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
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-v2-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-v2-protel2.txt', net);
const bom = await eda.sch_ManufactureData.getBomFile('boardA-v2-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-v2-bom.csv', bom);
const png = await eda.sch_ManufactureData.getPngFile('boardA-v2-sch', { width: 1920 });
if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-v2-sch.png', png);
return out;
