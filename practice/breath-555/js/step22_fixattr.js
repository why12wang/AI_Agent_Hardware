// step22: 修复 ATTRMATCHCODE——C5/R2/C4 的 Name 属性为字面型号，对齐其余器件的 "={Value}" 写法
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const FORBIDDEN = ['Symbol','SymbolName','Device','DeviceName','Devices','Footprint','FootprintName','Footprints','Unique ID'];
const targets = [
  ['C5', '3db5785e0e69978f'],
  ['R2', '584e8bc17ae8b4d9'],
  ['C4', '22993cef4c152361']
];
const results = [];
for (const [ref, primitiveId] of targets) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  if (!g.ok) { results.push({ ref, stage: 'get', ok: false, err: g.error }); continue; }
  const props = {};
  for (const [k, v] of Object.entries(g.value.properties)) {
    if (!FORBIDDEN.includes(k)) props[k] = v;
  }
  props['Name'] = '={Value}';
  const u = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId, properties: props });
  results.push({ ref, stage: 'update', ok: u.ok, err: u.ok ? undefined : u.error });
}

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));

// 复核 + DRC
const verify = {};
for (const [ref, primitiveId] of targets) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  verify[ref] = g.ok ? g.value.properties.Name : String(g.error);
}
const violations = await eda.sch_Drc.check(true, false, true);
return {
  results,
  verifyName: verify,
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined
};
