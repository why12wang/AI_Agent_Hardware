// stepA8: setNoConnect 同时传 primitiveId 与 pinId（二者一致），重打 35 处 NC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const U1 = '78d583abed8fb403', J1 = '27756e4df2959189';
const pins = [
  U1+'-e155', U1+'-e151', U1+'-e147', U1+'-e143', U1+'-e139', U1+'-e135', U1+'-e131', U1+'-e127',
  U1+'-e123', U1+'-e119', U1+'-e115', U1+'-e111', U1+'-e107',
  U1+'-e95', U1+'-e91', U1+'-e87', U1+'-e83',
  U1+'-e79', U1+'-e75', U1+'-e71', U1+'-e67', U1+'-e63',
  U1+'-e43',
  U1+'-e39', U1+'-e35', U1+'-e31', U1+'-e27', U1+'-e23', U1+'-e15', U1+'-e11',
  U1+'-e183', U1+'-e179',
  J1+'-e28', J1+'-e32', J1+'-e24'
];
let ncOk = 0; const ncFail = [];
for (const pinId of pins) {
  const primitiveId = pinId.split('-')[0];
  try {
    const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, primitiveId, pinId });
    if (r && r.ok === true) ncOk++; else ncFail.push({ pinId, r: String(JSON.stringify(r)).slice(0, 120) });
  } catch (e) { ncFail.push({ pinId, err: String(e) }); }
}
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
return {
  nc: { ok: ncOk, fail: ncFail },
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined
};
