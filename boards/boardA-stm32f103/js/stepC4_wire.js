// stepC4: 板型A 升级——解除旧 NC、改接 VDDA/C6、五项附加规范全部连线、新 NC、ERC、导出网表
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;
const err = [];
const okc = { ncClear: 0, ncSet: 0, wireRemoved: 0, stub: 0 };
const DIRS = { L: [-40, 0], R: [40, 0], U: [0, -45], D: [0, 45] };
const U1 = '78d583abed8fb403', J1 = '27756e4df2959189';
const U3 = '6bf2c9d2f0b5d956', U4 = '2c611efea278a944', U5 = 'e25185a9a497d4dc';
const Q1 = '899d95e6082c6ba6', Q2 = '990bdaa5d01930f3';
const C6 = 'cc217b31eb3ed9a0', C10 = 'f64dfb89b352ece4', C11 = '020b839fee0ae375';
const R5 = 'db7c422a153e1dac', R6 = '16223d7bb5e96285', R7 = '212f4cee5ea67543';
const R8 = '868d1d5f48040f4f', R9 = 'caacddbba7d095bd', R10 = '8d34ad9bf59d566a';
const SW2 = 'b49fc72430f8edc1', J3 = 'be3f11ee8487cc8f', J4 = 'f819085e8d113eb1';

// ---------- 1) 清除旧 NC（U1 的 32 个 GPIO + J1 D+/D-；J1 ID 保留 NC） ----------
const ncClear = [
  'e155','e151','e147','e143','e139','e135','e131','e127','e123','e119','e115','e111','e107',
  'e179','e183',
  'e95','e91','e87','e83','e79','e75','e71','e67','e63','e43','e39','e35','e31','e27','e23','e15','e11'
].map(s => [U1, U1 + '-' + s]).concat([[J1, J1 + '-e28'], [J1, J1 + '-e32']]);
for (const [pid, pinId] of ncClear) {
  const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, primitiveId: pid, pinId, noConnect: false });
  if (r.ok) okc.ncClear++; else err.push('ncClear ' + pinId + ' ' + JSON.stringify(r.error));
}

// ---------- 2) VDDA / C6.1 从 3V3 改挂 VREF_3V3 ----------
for (const [pid, pinId, tag] of [[U1, U1 + '-e159', 'VDDA'], [C6, C6 + '-e1', 'C6.1']]) {
  const r = await eda.sch_SourcePrimitiveWire.removePinWires({ ...ctx, primitiveId: pid, pinId });
  if (r.ok) okc.wireRemoved++; else err.push('removePinWires ' + tag + ' ' + JSON.stringify(r.error));
}

// ---------- 3) 全部桩线 ----------
async function stub(x, y, dir, net, tag) {
  const [dx, dy] = DIRS[dir];
  const r = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [x, y, x + dx, y + dy], net });
  if (r.ok) okc.stub++; else err.push('stub ' + tag + ' ' + JSON.stringify(r.error));
}
const wires = [
  // —— 改挂 VREF_3V3 ——
  [1110, 1040, 'L', 'VREF_3V3', 'U1.VDDA'], [980, 300, 'L', 'VREF_3V3', 'C6.1'],
  // —— USB：J1 数据线 ——
  [210, 700, 'L', 'USBD_P', 'J1.D+'], [210, 710, 'L', 'USBD_N', 'J1.D-'],
  // —— USBLC6（U4）：1/6=D+通道，3/4=D-通道，2=GND，5=VBUS ——
  [285, 260, 'L', 'USBD_P', 'U4.1'], [285, 230, 'L', 'GND', 'U4.2'], [285, 200, 'L', 'USBD_N', 'U4.3'],
  [415, 200, 'R', 'USBD_N', 'U4.4'], [415, 230, 'R', 'VBUS', 'U4.5'], [415, 260, 'R', 'USBD_P', 'U4.6'],
  // —— CH340C（U3） ——
  [705, 245, 'L', 'GND', 'U3.GND'], [705, 235, 'L', 'UART_RX', 'U3.TXD'], [705, 225, 'L', 'UART_TX', 'U3.RXD'],
  [705, 215, 'L', 'V3', 'U3.V3'], [705, 205, 'L', 'USBD_P', 'U3.UD+'], [705, 195, 'L', 'USBD_N', 'U3.UD-'],
  [795, 215, 'R', 'DTR', 'U3.DTR#'], [795, 225, 'R', 'RTS', 'U3.RTS#'], [795, 245, 'R', 'VBUS', 'U3.VCC'],
  // —— C11（V3 去耦） ——
  [830, 320, 'L', 'V3', 'C11.1'], [870, 320, 'R', 'GND', 'C11.2'],
  // —— 一键下载：RTS#→R9→Q1→BOOT0；DTR#→R10→Q2→NRST ——
  [1970, 280, 'R', 'RTS', 'R9.2'], [1930, 280, 'L', 'Q1B', 'R9.1'],
  [1970, 450, 'R', 'DTR', 'R10.2'], [1930, 450, 'L', 'Q2B', 'R10.1'],
  [2040, 350, 'L', 'Q1B', 'Q1.B'], [2060, 370, 'D', 'BOOT0', 'Q1.C'], [2060, 330, 'U', 'GND', 'Q1.E'],
  [2040, 520, 'L', 'Q2B', 'Q2.B'], [2060, 540, 'D', 'NRST', 'Q2.C'], [2060, 500, 'U', 'GND', 'Q2.E'],
  // —— 用户按键 SW2 + 下拉 R8（PA0） ——
  [1030, 1450, 'L', 'KEY1', 'SW2.1'], [1070, 1450, 'R', '3V3', 'SW2.2'],
  [930, 1350, 'L', 'KEY1', 'R8.1'], [970, 1350, 'R', 'GND', 'R8.2'],
  // —— TL431 基准（U5）+ 分压 R6/R7 + 限流 R5 + 滤波 C10 ——
  [2030, 950, 'L', 'VBUS', 'R5.1'], [2070, 950, 'R', 'VREF_3V3', 'R5.2'],
  [2100, 1040, 'L', 'VREF_3V3', 'U5.K'], [2210, 1040, 'R', 'VREF_ADJ', 'U5.REF'], [2210, 1060, 'R', 'GND', 'U5.A'],
  [2130, 1200, 'L', 'VREF_3V3', 'R6.1'], [2170, 1200, 'R', 'VREF_ADJ', 'R6.2'],
  [2130, 1350, 'L', 'VREF_ADJ', 'R7.1'], [2170, 1350, 'R', 'GND', 'R7.2'],
  [2230, 1200, 'U', 'VREF_3V3', 'C10.1'], [2270, 1200, 'R', 'GND', 'C10.2'],
  // —— U1 左排 GPIO ——
  [1110, 910, 'L', 'PB11', 'U1'], [1110, 920, 'L', 'PB10', 'U1'], [1110, 930, 'L', 'PB2', 'U1'],
  [1110, 940, 'L', 'PB1', 'U1'], [1110, 950, 'L', 'PB0', 'U1'], [1110, 960, 'L', 'PA7', 'U1'],
  [1110, 970, 'L', 'PA6', 'U1'], [1110, 980, 'L', 'PA5', 'U1'], [1110, 990, 'L', 'PA4', 'U1'],
  [1110, 1000, 'L', 'PA3', 'U1'], [1110, 1010, 'L', 'PA2', 'U1'], [1110, 1020, 'L', 'PA1', 'U1'],
  [1110, 1030, 'L', 'KEY1', 'U1'], [1110, 1090, 'L', 'PC15', 'U1'], [1110, 1100, 'L', 'PC14', 'U1'],
  // —— U1 右排 GPIO ——
  [1280, 890, 'R', 'PB12', 'U1'], [1280, 900, 'R', 'PB13', 'U1'], [1280, 910, 'R', 'PB14', 'U1'],
  [1280, 920, 'R', 'PB15', 'U1'], [1280, 930, 'R', 'PA8', 'U1'], [1280, 940, 'R', 'UART_TX', 'U1'],
  [1280, 950, 'R', 'UART_RX', 'U1'], [1280, 960, 'R', 'PA11', 'U1'], [1280, 970, 'R', 'PA12', 'U1'],
  [1280, 1020, 'R', 'PA15', 'U1'], [1280, 1030, 'R', 'PB3', 'U1'], [1280, 1040, 'R', 'PB4', 'U1'],
  [1280, 1050, 'R', 'PB5', 'U1'], [1280, 1060, 'R', 'PB6', 'U1'], [1280, 1070, 'R', 'PB7', 'U1'],
  [1280, 1090, 'R', 'PB8', 'U1'], [1280, 1100, 'R', 'PB9', 'U1']
];
// —— 排针 J3（pin1 y=345，自下而上） / J4（pin1 y=795） ——
const j3nets = ['KEY1','PA1','PA2','PA3','PA4','PA5','PA6','PA7','PA8','UART_TX','UART_RX','PA11','PA12','SWDIO','SWCLK','PA15','PB0','PB1','PB2','PB3'];
j3nets.forEach((n, i) => wires.push([2230, 345 - 10 * i, 'L', n, 'J3.' + (i + 1)]));
const j4nets = ['PB4','PB5','PB6','PB7','PB8','PB9','PB10','PB11','PB12','PB13','PB14','PB15','ULED_K','PC14','PC15','OSCIN','OSCOUT','3V3','GND','VBUS'];
j4nets.forEach((n, i) => wires.push([2230, 795 - 10 * i, 'L', n, 'J4.' + (i + 1)]));
for (const [x, y, d, net, tag] of wires) await stub(x, y, d, net, tag);

// ---------- 4) 新 NC：U3 未用脚、U5 悬空脚（J1.ID 已是 NC 不动） ----------
const ncSet = [
  [U3, U3 + '-e26'], [U3, U3 + '-e30'], [U3, U3 + '-e34'], [U3, U3 + '-e38'],
  [U3, U3 + '-e42'], [U3, U3 + '-e46'], [U3, U3 + '-e58'],
  [U5, U5 + '-e15'], [U5, U5 + '-e19']
];
for (const [pid, pinId] of ncSet) {
  const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, primitiveId: pid, pinId, noConnect: true });
  if (r.ok) okc.ncSet++; else err.push('ncSet ' + pinId + ' ' + JSON.stringify(r.error));
}

// ---------- 5) 等画布重建 -> 核实 -> DRC -> 网表 ----------
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const out = { okc, err, tabId };
try {
  const ws = await eda.sch_PrimitiveWire.getAll();
  out.wireCount = Array.isArray(ws) ? ws.length : String(ws);
} catch (e) { out.wireCount = 'ERR:' + String(e); }
const violations = await eda.sch_Drc.check(true, false, true);
out.violationCount = Array.isArray(violations) ? violations.length : String(violations);
out.violations = Array.isArray(violations) ? violations.slice(0, 30) : undefined;
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-v2-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-v2-protel2.txt', net);
return out;
