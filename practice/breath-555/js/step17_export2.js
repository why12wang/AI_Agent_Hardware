// step17: 打开图页标签 → 导出网表(两种格式) + BOM
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const out = { stage: 'export2' };
try {
  const schInfo = await eda.dmt_Schematic.getSchematicInfo(p.data[0].schematic.uuid);
  const pageUuid = (schInfo && schInfo.ok && schInfo.value.page[0].uuid) || p.data[0].schematic.page[0].uuid;
  const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
  out.tabReady = await eda.dmt_EditorControl.waitForDocumentReady(tabId);
} catch (e) { out.openErr = String(e); }
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 1500));
for (const [tag, ntype] of [['protel2', 'Protel2'], ['jlceda', 'JLCEDA_PRO']]) {
  try {
    const f = await eda.sch_ManufactureData.getNetlistFile('breath-555-netlist-' + tag, ntype);
    if (f) {
      out[tag + 'Saved'] = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\netlist-' + tag + '.txt', f);
      out[tag + 'Size'] = f.size;
    } else out[tag] = 'empty';
  } catch (e) { out[tag + 'Err'] = String(e); }
}
try {
  const bom = await eda.sch_ManufactureData.getBomFile('breath-555-bom', 'csv');
  if (bom) {
    out.bomSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\breath-555-bom.csv', bom);
    out.bomSize = bom.size;
  } else out.bom = 'empty';
} catch (e) { out.bomErr = String(e); }
return out;
