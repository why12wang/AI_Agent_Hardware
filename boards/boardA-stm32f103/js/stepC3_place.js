// stepC3: 板型A 升级——放置 14 个新器件并回读全部相关引脚几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const D = {
  ch340: { libraryUuid: LIB, name: 'CH340N_C506813' },
  esd:   { libraryUuid: LIB, name: 'USBLC6-2SC6_C5261088' },
  tl431: { libraryUuid: LIB, name: 'TL431ACDBVRE4' },
  s8050: { libraryUuid: LIB, name: 'S8050_C54934181' },
  hdr20: { libraryUuid: LIB, name: '2.54-1*20' },
  sw:    { libraryUuid: LIB, name: '轻触开关/软触开关(无声)/贴片6*6*5_C9900014294' },
  r220:  { libraryUuid: LIB, name: '0603WAF2200T5E' },
  r3k3:  { libraryUuid: LIB, name: '0603WAF3301T5E' },
  r10k:  { libraryUuid: LIB, name: '0603WAF1002T5E' },
  c104:  { libraryUuid: LIB, name: 'CC0603KRX7R9BB104' }
};
const plan = [
  ['U3',  D.ch340,  750,  210],   // CH340N USB 串口
  ['U4',  D.esd,    350,  230],   // USBLC6 TVS
  ['U5',  D.tl431, 2150, 1050],   // TL431 基准
  ['Q1',  D.s8050, 2050,  350],   // 一键下载 BOOT0 管
  ['Q2',  D.s8050, 2050,  520],   // 一键下载 NRST 管
  ['R5',  D.r220,  2050,  950],   // TL431 限流 220R
  ['R6',  D.r3k3,  2150, 1200],   // TL431 分压上 3.3k
  ['R7',  D.r10k,  2150, 1350],   // TL431 分压下 10k
  ['R8',  D.r10k,   950, 1350],   // 用户键下拉 10k
  ['R9',  D.r10k,  1950,  280],   // RTS 基极 10k
  ['R10', D.r10k,  1950,  450],   // DTR 基极 10k
  ['SW2', D.sw,    1050, 1450],   // 用户按键
  ['C10', D.c104,  2250, 1200],   // TL431 输出滤波
  ['J3',  D.hdr20, 2250,  250],   // GPIO 排针 bank1
  ['J4',  D.hdr20, 2250,  700]    // GPIO 排针 bank2
];
const placed = [];
for (const [ref, dev, x, y] of plan) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, ...dev, x, y, designator: ref, rotation: 0, mirror: false });
  if (!r.ok) { placed.push({ ref, error: r.error && (r.error.code || String(r.error)) }); continue; }
  const id = r.value && (r.value.primitiveId || r.value);
  const geo = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  placed.push({ ref, id, pins: geo.ok ? geo.value : geo.error });
}
// 既有关键件引脚（U1/J1）回读，供连线脚本使用
const extra = {};
for (const [ref, pid] of [['U1', '78d583abed8fb403'], ['J1', '27756e4df2959189']]) {
  const geo = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: pid });
  extra[ref] = geo.ok ? geo.value : geo.error;
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
return { ctx, persist: ready, placed, extra };
