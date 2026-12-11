// step16: 导出网表 + 原理图 PNG 做连通性与视觉体检
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 1500));
const out = { stage: 'export' };
try {
  const netFile = await eda.sch_ManufactureData.getNetlistFile('breath-555-netlist', 'JLCEDA_PRO');
  if (netFile) {
    out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-netlist.net', netFile);
    out.netName = netFile.name; out.netSize = netFile.size;
  } else { out.net = 'empty'; }
} catch (e) { out.netErr = String(e); }
try {
  const png = await eda.sch_ManufactureData.getPngFile('breath-555-sch', { width: 1920 });
  if (png) {
    out.pngSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-sch.png', png);
    out.pngName = png.name; out.pngSize = png.size;
  } else { out.png = 'empty'; }
} catch (e) { out.pngErr = String(e); }
return out;
