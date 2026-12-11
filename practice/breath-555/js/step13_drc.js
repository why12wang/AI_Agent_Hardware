// step13: 画布落稳 → ERC/DRC 检查（详细 + 布尔）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
let consistent;
try {
  consistent = await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 });
} catch (e) {
  try { consistent = await eda.sch_Document.waitForAllDocsConsistent(); }
  catch (e2) { consistent = 'ERR:' + String(e2); }
}
const violations = await eda.sch_Drc.check(true, false, true);
const passed = await eda.sch_Drc.check(true, false, false);
return {
  consistent,
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined,
  booleanGate: passed
};
