// step23: Name 修复后重新落盘并导出最终 BOM/网表/PNG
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
const net = await eda.sch_ManufactureData.getNetlistFile('breath-555-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\netlist-protel2.txt', net);
const bom = await eda.sch_ManufactureData.getBomFile('breath-555-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-bom.csv', bom);
const png = await eda.sch_ManufactureData.getPngFile('breath-555-sch', { width: 1920 });
if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-sch.png', png);
return out;
