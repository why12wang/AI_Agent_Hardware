// step20: 导出最终原理图 PNG 与 BOM
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 1500));
const out = {};
const png = await eda.sch_ManufactureData.getPngFile('breath-555-sch', { width: 1920 });
if (png) out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-sch.png', png);
const bom = await eda.sch_ManufactureData.getBomFile('breath-555-bom', 'csv');
if (bom) out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-bom.csv', bom);
return out;
