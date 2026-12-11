// step12: 校验移动后的引脚坐标 → 连线 → 网络符号 → No-Connect
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};

// ---- 1. 校验引脚坐标 ----
const expect = {
  R5:  { id: 'f009bd4b065dda13', pins: [[800, 940], [840, 940]] },
  R6:  { id: '796abf04764b9509', pins: [[500, 850], [540, 850]] },
  R7:  { id: 'f35c385198bdc53b', pins: [[440, 890], [480, 890]] },
  R8:  { id: 'a3cef430c7315cff', pins: [[220, 890], [260, 890]] },
  LED2:{ id: '52cdf4c8c1f9ec06', pins: [[810, 890], [850, 890]] },
  R1:  { id: '7dac0e8b41430a2d', pins: [[1470, 910], [1510, 910]] },
  R2:  { id: '584e8bc17ae8b4d9', pins: [[1470, 870], [1510, 870]] },
  C1:  { id: 'd87951b11578303e', pins: [[1540, 870], [1580, 870]] },
  C2:  { id: 'ed13eae185b716b3', pins: [[1470, 830], [1510, 830]] },
  R3:  { id: 'aab7f86203e3c9c2', pins: [[1680, 850], [1720, 850]] },
  C3:  { id: '24a75384dc57e001', pins: [[1600, 760], [1640, 760]] },
  R4:  { id: 'cbe7e19a92717d5d', pins: [[1800, 640], [1840, 640]] },
  LED1:{ id: '1119108aecabe70b', pins: [[1800, 490], [1840, 490]] },
  C4:  { id: '22993cef4c152361', pins: [[1500, 945], [1540, 945]] }
};
const mismatches = [];
for (const [ref, e] of Object.entries(expect)) {
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: e.id });
  if (!g.ok) { mismatches.push({ ref, err: g.error }); continue; }
  const actual = g.value.map(pt => [pt.x, pt.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const exp = [...e.pins].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (let i = 0; i < exp.length; i++) {
    if (!actual[i] || Math.abs(actual[i][0] - exp[i][0]) > 0.1 || Math.abs(actual[i][1] - exp[i][1]) > 0.1) {
      mismatches.push({ ref, expected: exp[i], actual: actual[i] });
    }
  }
}
if (mismatches.length) return { stage: 'verify', mismatches };

// ---- 2. 连线（端点严格对齐引脚连接点，T 型处先拆分） ----
const wires = [
  ['W1_VBUS_B9',   [305, 900, 275, 900]],
  ['W2_VBUS_A9',   [395, 900, 425, 900]],
  ['W3_GND_B12',   [305, 910, 265, 910, 265, 945]],
  ['W4_GND_A12',   [395, 910, 435, 910, 435, 945]],
  ['W5_SHIELD',    [350, 860, 350, 835]],
  ['W6_CC1',       [395, 890, 440, 890]],
  ['W6b_R7_GND',   [480, 890, 515, 890]],
  ['W7_CC2',       [305, 890, 260, 890]],
  ['W7b_R8_GND',   [220, 890, 185, 890]],
  ['W8_VCC',       [600, 830, 565, 830]],
  ['W9_C5_VBUS',   [480, 700, 445, 700]],
  ['W10_C5_GND',   [520, 700, 555, 700, 555, 730]],
  ['W11_U1_GND',   [600, 840, 560, 840, 560, 775]],
  ['W12_PROG',     [600, 850, 540, 850]],
  ['W12b_R6_GND',  [500, 850, 465, 850, 465, 885]],
  ['W13_TEMP_GND', [600, 860, 525, 860, 525, 895]],
  ['W14a_BAT',     [700, 830, 760, 830, 760, 705, 885, 705]], // 带 VBAT 网络名
  ['W14b_J2',      [885, 705, 930, 705]],
  ['W15_C6',       [930, 850, 885, 850, 885, 705]],
  ['W16_CE',       [700, 860, 745, 860]],
  ['W17_R5',       [800, 940, 765, 940]],
  ['W18_J2_GND',   [930, 695, 895, 695, 895, 660]],
  ['W19_C6_GND',   [970, 850, 1005, 850, 1005, 885]],
  ['W20_CHRG',     [700, 850, 790, 850, 790, 890, 810, 890]],
  ['W20b_LED2_R5', [850, 890, 850, 940, 840, 940]],
  ['W22_VDD',      [1400, 910, 1435, 910, 1435, 945]],
  ['W23_C4',       [1500, 945, 1435, 945]],
  ['W24_R1_VDD',   [1400, 910, 1470, 910]],
  ['W25_C4_GND',   [1540, 945, 1575, 945]],
  ['W26_DISCH',    [1510, 910, 1510, 900, 1400, 900]],
  ['W27a_THRES',   [1400, 890, 1445, 890, 1445, 870]],
  ['W27b_R2',      [1445, 870, 1470, 870]],
  ['W28_R2_C1',    [1510, 870, 1540, 870]],
  ['W29_C1_GND',   [1580, 870, 1580, 835]],
  ['W30_TRIG',     [1300, 900, 1285, 900, 1285, 855, 1445, 855, 1445, 870]],
  ['W31_CONT',     [1400, 880, 1425, 880, 1425, 830, 1470, 830]],
  ['W32_C2_GND',   [1510, 830, 1510, 805]],
  ['W33_RESET',    [1300, 880, 1245, 880]],
  ['W34_U2_GND',   [1300, 910, 1255, 910, 1255, 950]],
  ['W35_OUT',      [1300, 890, 1275, 890, 1275, 845, 1680, 845, 1680, 850]],
  ['W36_R3_Q1B',   [1720, 850, 1750, 850]],
  ['W37_C3',       [1720, 850, 1720, 785, 1640, 785, 1640, 760]],
  ['W38_C3_GND',   [1600, 760, 1600, 735]],
  ['W39_R4_VBAT',  [1800, 640, 1800, 675]],
  ['W40_R4_LED1',  [1840, 640, 1840, 490]],
  ['W41_LED1_Q1C', [1800, 490, 1785, 490, 1785, 870, 1770, 870]],
  ['W42_Q1E_GND',  [1770, 830, 1770, 810, 1745, 810, 1745, 790]]
];
const wireResults = [];
for (const [tag, line] of wires) {
  const opts = { ...ctx, line };
  if (tag === 'W14a_BAT') opts.net = 'VBAT';
  const r = await eda.sch_SourcePrimitiveWire.add(opts);
  wireResults.push({ tag, ok: r.ok, error: r.ok ? undefined : r.error });
}

// ---- 3. 网络符号 ----
const flags = [
  ['Power', 'VBUS', 275, 900], ['Power', 'VBUS', 425, 900],
  ['Power', 'VBUS', 565, 830], ['Power', 'VBUS', 445, 700],
  ['Power', 'VBAT', 745, 860], ['Power', 'VBAT', 765, 940],
  ['Power', 'VBAT', 1435, 945], ['Power', 'VBAT', 1245, 880],
  ['Power', 'VBAT', 1800, 675],
  ['Ground', 'GND', 265, 945], ['Ground', 'GND', 435, 945],
  ['Ground', 'GND', 350, 835], ['Ground', 'GND', 515, 890],
  ['Ground', 'GND', 185, 890], ['Ground', 'GND', 555, 730],
  ['Ground', 'GND', 560, 775], ['Ground', 'GND', 465, 885],
  ['Ground', 'GND', 525, 895], ['Ground', 'GND', 895, 660],
  ['Ground', 'GND', 1005, 885], ['Ground', 'GND', 1575, 945],
  ['Ground', 'GND', 1580, 835], ['Ground', 'GND', 1510, 805],
  ['Ground', 'GND', 1255, 950], ['Ground', 'GND', 1600, 735],
  ['Ground', 'GND', 1745, 790]
];
const flagResults = [];
for (const [type, net, x, y] of flags) {
  const r = await eda.sch_SourcePrimitiveComponent.addNetFlag({ ...ctx, type, net, x, y, rotation: 0, mirror: false });
  flagResults.push({ net, x, y, ok: r.ok, error: r.ok ? undefined : r.error });
}

// ---- 4. No-Connect：U1.STDBY（未使用） ----
const nc = await eda.sch_SourcePin.setNoConnect({
  ...ctx,
  primitiveId: '7c540a57f6a5c2c0',
  pinId: '7c540a57f6a5c2c0-e15',
  noConnect: true
});

const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
return {
  stage: 'wire',
  wiresOk: wireResults.filter(r => r.ok).length,
  wireFails: wireResults.filter(r => !r.ok),
  flagsOk: flagResults.filter(r => r.ok).length,
  flagFails: flagResults.filter(r => !r.ok),
  nc: nc.ok ? nc.value : nc.error,
  persist: ready
};
