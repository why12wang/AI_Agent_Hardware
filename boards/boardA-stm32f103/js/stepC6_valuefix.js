// stepC6: Q1/Q2/U3 的 Value 对齐器件编号（Name={Value} 生效前提）+ 复跑 DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;
const FORBIDDEN = ['Symbol','SymbolName','Device','DeviceName','Devices','Footprint','FootprintName','Footprints','Unique ID'];
const caps = [
  ['Q1', '899d95e6082c6ba6', 'S8050_C54934181'],
  ['Q2', '990bdaa5d01930f3', 'S8050_C54934181'],
  ['U3', '6bf2c9d2f0b5d956', 'CH340C_C7464026']
];
const nameFix = [];
for (const [ref, primitiveId, code] of caps) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  if (!g.ok) { nameFix.push({ ref, ok: false, stage: 'get' }); continue; }
  const props = {};
  for (const [k, v] of Object.entries(g.value.properties)) if (!FORBIDDEN.includes(k)) props[k] = v;
  props['Value'] = code;
  props['Name'] = '={Value}';
  const u = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId, properties: props });
  nameFix.push({ ref, ok: u.ok, err: u.ok ? undefined : u.error });
}
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
return { nameFix, violationCount: Array.isArray(violations) ? violations.length : String(violations), violations: Array.isArray(violations) ? violations.slice(0, 30) : undefined };
