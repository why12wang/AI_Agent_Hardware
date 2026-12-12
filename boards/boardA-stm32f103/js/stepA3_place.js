// stepA3: 板型A 放置全部 21 个器件（固定坐标，一次成型免移动），并读取全部引脚几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const D = {
  mcu:   { libraryUuid: LIB, name: 'STM32F103C8T6_C9900100366' },
  ldo:   { libraryUuid: LIB, name: 'AMS1117-3.3V_C5205141' },
  xtal:  { libraryUuid: LIB, name: '晶振,SMD-8M-20PF-20PPM,3225,ROHS' },
  c20p:  { libraryUuid: LIB, name: 'CC4-0805-CG-50V-20pF-J' },
  c104:  { libraryUuid: LIB, name: 'CC0603KRX7R9BB104' },
  c10u:  { libraryUuid: LIB, name: 'CL21A106KAYNNNE_C15850' },
  r10k:  { libraryUuid: LIB, name: '0603WAF1002T5E' },
  r1k:   { libraryUuid: LIB, name: '0603WAF1001T5E' },
  led:   { libraryUuid: LIB, name: 'LED-0603' },
  usb:   { libraryUuid: LIB, name: 'MicroUSB-5PIN' },
  sw:    { libraryUuid: LIB, name: '轻触开关/软触开关(无声)/贴片6*6*5_C9900014294' },
  hdr:   { libraryUuid: LIB, name: 'DS1023-1*4S21' }
};
const plan = [
  ['U1',  D.mcu,  1200, 1000],   // STM32F103C8T6
  ['Y1',  D.xtal,  850,  600],   // 8MHz 晶振
  ['C1',  D.c20p,  700,  450],   // 负载电容
  ['C2',  D.c20p, 1000,  450],   // 负载电容
  ['R1',  D.r10k,  850, 1250],   // NRST 上拉 10k
  ['C7',  D.c104,  850, 1450],   // NRST 滤波 100nF
  ['SW1', D.sw,    650, 1450],   // 复位按键
  ['C3',  D.c104, 1200,  300],   // VDD1 去耦
  ['C4',  D.c104, 1400,  300],   // VDD2 去耦
  ['C5',  D.c104, 1600,  300],   // VDD3 去耦
  ['C6',  D.c104, 1000,  300],   // VDDA 去耦
  ['R2',  D.r10k, 1200, 1750],   // BOOT0 下拉 10k
  ['J2',  D.hdr,  1800,  800],   // SWD 1x4
  ['R4',  D.r1k,  1800, 1150],   // 用户 LED 限流
  ['LED2',D.led,  1800, 1350],   // 用户 LED
  ['J1',  D.usb,   250,  700],   // Micro-USB
  ['C8',  D.c10u,  250,  950],   // LDO 输入电容
  ['U2',  D.ldo,   500,  800],   // AMS1117-3.3
  ['C9',  D.c10u,  500, 1100],   // LDO 输出电容
  ['R3',  D.r1k,   500, 1350],   // 电源 LED 限流
  ['LED1',D.led,   500, 1550]    // 电源 LED
];
const placed = [];
for (const [ref, dev, x, y] of plan) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, ...dev, x, y, designator: ref, rotation: 0, mirror: false });
  if (!r.ok) { placed.push({ ref, error: r.error && (r.error.code || String(r.error)) }); continue; }
  const id = r.value && (r.value.primitiveId || r.value);
  const geo = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  placed.push({ ref, id, pins: geo.ok ? geo.value : geo.error });
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
return { ctx, persist: ready, placed };
