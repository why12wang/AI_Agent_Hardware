// stepA6: 修复 6 处 DRC——R2 移入图框（移后重绑）、C3-C7 Name 对齐、NC 重打
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const out = {};

// 1. C3-C7 Name -> "={Value}"
const FORBIDDEN = ['Symbol','SymbolName','Device','DeviceName','Devices','Footprint','FootprintName','Footprints','Unique ID'];
const caps = [['C3','da67653e6b925e9a'],['C4','d65a3d813581cc91'],['C5','67a747fac93711eb'],['C6','cc217b31eb3ed9a0'],['C7','f7a1dfec383819a3']];
out.nameFix = [];
for (const [ref, primitiveId] of caps) {
  const g = await eda.sch_SourcePrimitiveComponent.get({ ...ctx, primitiveId });
  if (!g.ok) { out.nameFix.push({ ref, ok: false, stage: 'get' }); continue; }
  const props = {};
  for (const [k, v] of Object.entries(g.value.properties)) if (!FORBIDDEN.includes(k)) props[k] = v;
  props['Name'] = '={Value}';
  const u = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId, properties: props });
  out.nameFix.push({ ref, ok: u.ok });
}

// 2. R2 移出图框外 -> 上移到 (1200,1560)，移后 replace() 重绑
const R2 = '580062d25fea5d6b';
const mv = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId: R2, x: 1200, y: 1560 });
const rb = await eda.sch_SourcePrimitiveComponent.replace({ ...ctx, primitiveId: R2, libraryUuid: '0819f05c4eef4c71ace90d822a990e87', name: '0603WAF1002T5E' });
out.r2Move = { moved: mv.ok, rebound: rb.ok };

// 3. 删除 R2 旧桩线两条，按新位置重建
out.delWires = [];
for (const wid of ['13612a780ede863e', '0e928b3ccd09aa2a']) {
  const r = await eda.sch_SourcePrimitiveWire.remove({ ...ctx, primitiveId: wid });
  out.delWires.push({ wid, ok: r.ok !== undefined ? r.ok : !!r });
}
const w1 = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [1180, 1560, 1140, 1560], net: 'GND' });
const w2 = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [1220, 1560, 1260, 1560], net: 'BOOT0' });
out.newWires = [{ net: 'GND', ok: w1.ok }, { net: 'BOOT0', ok: w2.ok }];

// 4. NC 重打（35）
const U1 = '78d583abed8fb403', J1 = '27756e4df2959189';
const ncIds = [
  U1+'-e155', U1+'-e151', U1+'-e147', U1+'-e143', U1+'-e139', U1+'-e135', U1+'-e131', U1+'-e127',
  U1+'-e123', U1+'-e119', U1+'-e115', U1+'-e111', U1+'-e107',
  U1+'-e95', U1+'-e91', U1+'-e87', U1+'-e83',
  U1+'-e79', U1+'-e75', U1+'-e71', U1+'-e67', U1+'-e63',
  U1+'-e43',
  U1+'-e39', U1+'-e35', U1+'-e31', U1+'-e27', U1+'-e23', U1+'-e15', U1+'-e11',
  U1+'-e183', U1+'-e179',
  J1+'-e28', J1+'-e32', J1+'-e24'
];
let ncOk = 0, ncFail = [];
for (const pinId of ncIds) {
  try {
    const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, pinId });
    const ok = r && (r.ok === true || r === true || (r.value !== undefined && r.ok !== false));
    if (ok) ncOk++; else ncFail.push({ pinId, r: String(JSON.stringify(r)).slice(0, 120) });
  } catch (e) { ncFail.push({ pinId, err: String(e) }); }
}
out.nc = { ok: ncOk, fail: ncFail };

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
out.violationCount = Array.isArray(violations) ? violations.length : String(violations);
out.violations = Array.isArray(violations) ? violations : undefined;
return out;
