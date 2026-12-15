// stepC7: 对比 Q1 与通过检查的 R3/U4 属性差异，定位 ATTRMATCHCODE 判定键
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const out = {};
for (const [k, id] of [['Q1', '899d95e6082c6ba6'], ['R3', '58d5e04e631a4b6a'], ['U4', '2c611efea278a944'], ['U5', 'e25185a9a497d4dc'], ['SW2', 'b49fc72430f8edc1']]) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId: id });
  out[k] = g.ok ? { properties: g.value.properties, keys: Object.keys(g.value) } : g.error;
}
return out;
