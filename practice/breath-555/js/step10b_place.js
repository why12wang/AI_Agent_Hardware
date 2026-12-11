// step10b: 放置全部器件并读取引脚几何（连接点以此为准）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const D = {
  usb:   { libraryUuid: LIB, name: 'USB-TYPE-C6P' },
  tp:    { libraryUuid: LIB, name: 'TP4056' },
  bat:   { libraryUuid: LIB, name: 'PH-2A' },
  led:   { libraryUuid: LIB, name: 'LED-0603' },
  r1k:   { libraryUuid: LIB, name: '0603WAF1001T5E' },
  r10k:  { libraryUuid: LIB, name: '0603WAF1002T5E' },
  r100k: { libraryUuid: LIB, name: '0603WAF1003T5E' },
  r470:  { libraryUuid: LIB, name: '0603WAF4700T5E' },
  r1k2:  { libraryUuid: LIB, name: '0603WAF1201T5E' },
  r5k1:  { libraryUuid: LIB, name: '0603WAF5101T5E' },
  c104:  { libraryUuid: LIB, name: 'CC0603KRX7R9BB104' },
  c10u:  { libraryUuid: LIB, name: 'CL21A106KAYNNNE_C15850' },
  tlc:   { libraryUuid: LIB, name: 'TLC555CD' },
  s8050: { libraryUuid: LIB, name: 'S8050' }
};
const plan = [
  ['J1', D.usb, 350, 900], ['U1', D.tp, 650, 850], ['J2', D.bat, 950, 700],
  ['LED2', D.led, 620, 1150], ['R5', D.r1k, 500, 1150],
  ['R6', D.r1k2, 650, 640], ['R7', D.r5k1, 350, 720], ['R8', D.r5k1, 350, 580],
  ['C5', D.c104, 500, 700], ['C6', D.c10u, 950, 850],
  ['U2', D.tlc, 1350, 900], ['R1', D.r10k, 1130, 700], ['R2', D.r100k, 1350, 640],
  ['C1', D.c10u, 1560, 640], ['C2', D.c10u, 1350, 1180],
  ['R3', D.r10k, 1560, 850], ['C3', D.c10u, 1700, 1050],
  ['Q1', D.s8050, 1760, 850], ['R4', D.r470, 1760, 640],
  ['LED1', D.led, 1760, 500], ['C4', D.c104, 1130, 1180]
];
const placed = [];
for (const [ref, dev, x, y] of plan) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, ...dev, x, y, designator: ref, rotation: 0, mirror: false });
  if (!r.ok) { placed.push({ ref, error: r.error }); continue; }
  const id = r.value && (r.value.primitiveId || r.value);
  const geo = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  placed.push({ ref, id, pins: geo.ok ? geo.value : geo.error });
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
return { ctx, persist: ready, placed };
