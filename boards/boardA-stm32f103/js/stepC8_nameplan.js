// stepC8: ATTRMATCHCODE 处方试验——依次试 Name={Manufacturer Part} / Name={Value}+Value=MPN，取 DRC 清零的那版
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;
const FORBIDDEN = ['Symbol','SymbolName','Device','DeviceName','Devices','Footprint','FootprintName','Footprints','Unique ID'];
const caps = [
  ['Q1', '899d95e6082c6ba6', 'S8050', 'S8050_C54934181'],
  ['Q2', '990bdaa5d01930f3', 'S8050', 'S8050_C54934181'],
  ['U3', '6bf2c9d2f0b5d956', 'CH340C', 'CH340C_C7464026']
];
async function setProps(ref, primitiveId, mutate) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  if (!g.ok) return { ref, ok: false, stage: 'get' };
  const props = {};
  for (const [k, v] of Object.entries(g.value.properties)) if (!FORBIDDEN.includes(k)) props[k] = v;
  mutate(props);
  const u = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId, properties: props });
  return { ref, ok: u.ok, err: u.ok ? undefined : u.error };
}
async function drc() {
  const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
  if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
  try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
  await new Promise(r => setTimeout(r, 1800));
  const v = await eda.sch_Drc.check(true, false, true);
  return { count: Array.isArray(v) ? v.length : String(v), list: Array.isArray(v) ? v.slice(0, 10) : undefined };
}
const log = [];
// 方案一：Name={Manufacturer Part}
for (const [ref, id] of caps.map(c => [c[0], c[1]])) {
  log.push(await setProps(ref, id, props => { props['Name'] = '={Manufacturer Part}'; }));
}
let d = await drc();
log.push({ plan: 'A Name={Manufacturer Part}', drc: d });
if (d.count !== 0) {
  // 方案二：Name={Value} 且 Value=Manufacturer Part 原值
  for (const [ref, id, mpn] of caps.map(c => [c[0], c[1], c[2]])) {
    log.push(await setProps(ref, id, props => { props['Value'] = mpn; props['Name'] = '={Value}'; }));
  }
  d = await drc();
  log.push({ plan: 'B Name={Value},Value=MPN', drc: d });
}
if (d.count !== 0) {
  // 方案三：Name 直接写 MPN 字面值
  for (const [ref, id, mpn] of caps.map(c => [c[0], c[1], c[2]])) {
    log.push(await setProps(ref, id, props => { props['Name'] = mpn; }));
  }
  d = await drc();
  log.push({ plan: 'C Name=MPN literal', drc: d });
}
return log;
