// stepA4: 板型A 连线（66 条单组短桩 + net 网络名合并）+ 35 处 No-Connect + DRC + 网表导出
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};

// 桩方向：L/R/U/D
const DIRS = { L: [-40, 0], R: [40, 0], U: [0, -45], D: [0, 45] };
const stubs = [];
function S(x, y, dir, net) {
  const d = DIRS[dir];
  stubs.push({ line: [x, y, x + d[0], y + d[1]], net });
}

// ---- GND（25）----
S(210,680,'L','GND');            // J1.GND
S(270,750,'U','GND'); S(280,750,'U','GND'); S(270,650,'D','GND'); S(280,650,'D','GND'); // J1.EP x4
S(440,810,'L','GND');            // U2.ADJ/VSS
S(270,950,'R','GND');            // C8.2
S(520,1100,'R','GND');           // C9.2
S(810,610,'L','GND'); S(890,590,'R','GND'); // Y1.GND x2
S(720,450,'R','GND');            // C1.2
S(1020,450,'R','GND');           // C2.2
S(1220,300,'R','GND');           // C3.2
S(1420,300,'R','GND');           // C4.2
S(1620,300,'R','GND');           // C5.2
S(1020,300,'R','GND');           // C6.2
S(870,1450,'R','GND');           // C7.2
S(1180,1750,'L','GND');          // R2.1
S(670,1450,'R','GND');           // SW1.2
S(1110,900,'L','GND');           // U1.VSS_1
S(1280,990,'R','GND');           // U1.VSS_2
S(1280,1110,'R','GND');          // U1.VSS_3
S(1110,1050,'L','GND');          // U1.VSSA
S(1780,785,'L','GND');           // J2.4
S(480,1540,'L','GND');           // LED1.-

// ---- 3V3（16）----
S(440,800,'L','3V3');            // U2.Vout
S(550,800,'R','3V3');            // U2.Vout(tab)
S(480,1100,'L','3V3');           // C9.1
S(480,1350,'L','3V3');           // R3.1
S(870,1250,'R','3V3');           // R1.2
S(1780,1150,'L','3V3');          // R4.1
S(1780,815,'L','3V3');           // J2.1
S(1180,300,'L','3V3');           // C3.1
S(1380,300,'L','3V3');           // C4.1
S(1580,300,'L','3V3');           // C5.1
S(980,300,'L','3V3');            // C6.1
S(1110,890,'L','3V3');           // U1.VDD_1
S(1280,1000,'R','3V3');          // U1.VDD_2
S(1280,1120,'R','3V3');          // U1.VDD_3
S(1110,1040,'L','3V3');          // U1.VDDA
S(1110,1120,'L','3V3');          // U1.VBAT

// ---- VBUS（3）----
S(210,720,'L','VBUS');           // J1.VBUS
S(440,790,'L','VBUS');           // U2.Vin
S(230,950,'L','VBUS');           // C8.1

// ---- NRST（4）----
S(1110,1060,'L','NRST');         // U1.NRST
S(830,1250,'L','NRST');          // R1.1
S(830,1450,'L','NRST');          // C7.1
S(630,1450,'L','NRST');          // SW1.1

// ---- BOOT0（2）----
S(1280,1080,'R','BOOT0');        // U1.BOOT0
S(1220,1750,'R','BOOT0');        // R2.2

// ---- 晶振（3+3）----
S(1110,1080,'L','OSCIN');        // U1.PD0-OSC_IN
S(810,590,'L','OSCIN');          // Y1.OSC1
S(680,450,'L','OSCIN');          // C1.1
S(1110,1070,'L','OSCOUT');       // U1.PD1-OSC_OUT
S(890,610,'R','OSCOUT');         // Y1.OSC2
S(980,450,'L','OSCOUT');         // C2.1

// ---- SWD（2+2）----
S(1280,980,'R','SWDIO');         // U1.PA13
S(1780,805,'L','SWDIO');         // J2.2
S(1280,1010,'R','SWCLK');        // U1.PA14
S(1780,795,'L','SWCLK');         // J2.3

// ---- 用户 LED（2+2）----
S(1820,1150,'R','ULED_A');       // R4.2
S(1820,1340,'R','ULED_A');       // LED2.+
S(1780,1340,'L','ULED_K');       // LED2.-
S(1110,1110,'L','ULED_K');       // U1.PC13

// ---- 电源 LED（2）----
S(520,1350,'R','PLED_A');        // R3.2
S(520,1540,'R','PLED_A');        // LED1.+

const wireResults = [];
for (const s of stubs) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: s.line, net: s.net });
  wireResults.push({ net: s.net, line: s.line, ok: r.ok, err: r.ok ? undefined : (r.error && (r.error.code || String(r.error))) });
}

// ---- No-Connect（35）----
const U1 = '78d583abed8fb403', J1 = '27756e4df2959189';
const ncIds = [
  // U1 未用 GPIO 32 个
  U1+'-e155', U1+'-e151', U1+'-e147', U1+'-e143', U1+'-e139', U1+'-e135', U1+'-e131', U1+'-e127', // PA0-PA7
  U1+'-e123', U1+'-e119', U1+'-e115', // PB0 PB1 PB2
  U1+'-e111', U1+'-e107',             // PB10 PB11
  U1+'-e95', U1+'-e91', U1+'-e87', U1+'-e83', // PB12-PB15
  U1+'-e79', U1+'-e75', U1+'-e71', U1+'-e67', U1+'-e63', // PA8-PA12
  U1+'-e43',                          // PA15
  U1+'-e39', U1+'-e35', U1+'-e31', U1+'-e27', U1+'-e23', U1+'-e15', U1+'-e11', // PB3-PB9
  U1+'-e183', U1+'-e179',             // PC14 PC15
  // J1 D+/D-/ID
  J1+'-e28', J1+'-e32', J1+'-e24'
];
const ncResults = [];
for (const pinId of ncIds) {
  const r = await eda.sch_SourcePin.setNoConnect({ ...ctx, pinId });
  ncResults.push({ pinId, ok: r && r.ok !== undefined ? r.ok : !!r });
}

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));

const violations = await eda.sch_Drc.check(true, false, true);
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-net', 'Protel2');
if (net) await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-protel2.txt', net);

return {
  wireTotal: stubs.length,
  wireFail: wireResults.filter(w => !w.ok),
  ncTotal: ncIds.length,
  ncFail: ncResults.filter(n => !n.ok).map(n => n.pinId),
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined
};
