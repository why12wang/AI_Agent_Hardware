// stepC3b: U3 换成 CH340C（补 DTR#），加 C11（V3 脚去耦），回读引脚
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const LIB = '0819f05c4eef4c71ace90d822a990e87';
// 1) 替换 U3
let r = await eda.sch_SourcePrimitiveComponent.replace({
  ...ctx,
  primitiveId: '9ed3ea6b0518eee8',
  libraryUuid: LIB,
  name: 'CH340C_C7464026',
  rotation: 0,
  mirror: false
});
const swap = { replace: r.ok ? 'ok' : r.error };
if (r.ok && r.value) swap.newId = r.value.primitiveId || null;
if (!r.ok) {
  const rm = await eda.sch_SourcePrimitiveComponent.remove({ ...ctx, primitiveId: '9ed3ea6b0518eee8' });
  swap.remove = rm.ok ? 'ok' : rm.error;
  const ad = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: LIB, name: 'CH340C_C7464026', x: 750, y: 210, designator: 'U3', rotation: 0, mirror: false });
  swap.add = ad.ok ? 'ok' : ad.error;
  if (ad.ok) swap.newId = ad.value && (ad.value.primitiveId || ad.value);
}
// 2) 放 C11（CH340C V3 脚 100nF 去耦）
const c = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: LIB, name: 'CC0603KRX7R9BB104', x: 850, y: 320, designator: 'C11', rotation: 0, mirror: false });
const c11 = { add: c.ok ? 'ok' : c.error };
if (c.ok) c11.id = c.value && (c.value.primitiveId || c.value);
// 3) 回读 U3 / C11 引脚
const out = { swap, c11, pins: {} };
const u3id = swap.newId || '9ed3ea6b0518eee8';
for (const [k, id] of [['U3', u3id], ['C11', c11.id]]) {
  const geo = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  out.pins[k] = geo.ok ? geo.value : geo.error;
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
out.persist = ready;
return out;
