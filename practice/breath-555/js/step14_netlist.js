// step14: 导出网表做连通性体检
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 1500));
let netFile;
try {
  netFile = await eda.sch_ManufactureData.getNetlistFile('breath-555-netlist', 'JLCEDA_PRO');
} catch (e) {
  return { stage: 'netlist', error: String(e) };
}
if (!netFile) return { stage: 'netlist', error: 'empty file' };
const saved = await eda.sys_FileSystem.saveFileToFileSystem(
  'U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-netlist.net',
  netFile
);
return { stage: 'netlist', name: netFile.name, size: netFile.size, saved };
