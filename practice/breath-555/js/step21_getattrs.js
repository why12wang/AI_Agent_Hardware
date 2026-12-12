// step21: 读取 C5/R2/C4（ATTRMATCHCODE 警告件）与干净对照件的完整属性，找差异
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const targets = [
  ['C5', '3db5785e0e69978f'],   // 警告件（未重绑）
  ['R2', '584e8bc17ae8b4d9'],   // 警告件（replace 后）
  ['C4', '22993cef4c152361'],   // 警告件（replace 后）
  ['C2', 'ed13eae185b716b3'],   // 对照：干净
  ['R1', '7dac0e8b41430a2d'],   // 对照：干净
  ['C1', 'd87951b11578303e']    // 对照：干净
];
const out = {};
for (const [ref, primitiveId] of targets) {
  const r = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  out[ref] = r.ok ? r.value : { error: r.error };
}
return out;
