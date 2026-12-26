// stepP41: 多余过孔清理——单侧孤孔（信号网）+ 零连接孔（电源网），跳过走线中跨孔，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const SEGS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
function midSpanHit(net, x, y) {
  for (const g of SEGS) {
    if (g.net !== net) continue;
    const dx = g.x2 - g.x1, dy = g.y2 - g.y1;
    const L2 = dx * dx + dy * dy;
    if (L2 < 0.01) continue;
    let t = ((x - g.x1) * dx + (y - g.y1) * dy) / L2;
    if (t <= 0.02 || t >= 0.98) continue;
    const px = g.x1 + t * dx, py = g.y1 + t * dy;
    if (Math.hypot(px - x, py - y) < g.w / 2 + 2) return true;
  }
  return false;
}
// 候选（审计得出）：信号网单侧孔 + 电源网零连接孔
const cand = [
  ['9fb20d3b5a4415f0', 'BOOT0', 427.6, 880.7, 'sig'],
  ['5c9aff5ecd770623', 'OSCOUT', 1752.4, 989, 'sig'],
  ['53e1879f6e71e4bc', 'OSCOUT', 1589, 890.5, 'sig'],
  ['d7914748ec7683a3', 'PA7', 539.8, 685.8, 'sig'],
  ['0f53430f57f376c4', 'PB7', 1205.1, 650.4, 'sig'],
  ['dc9e295deb88c98d', 'PB9', 1236.6, 959.4, 'sig'],
  ['db689bd984547ceb', 'SWCLK', 1480.7, 1089.4, 'sig'],
  ['9a0a6492b4435570', 'PC14', 451.2, 1227.2, 'sig'],
  ['30f904657234d102', 'ULED_K', 524, 1282.3, 'sig'],
  ['49c7a6518f2be8a4', 'RTS', 1146.1, 333.5, 'sig'],
  ['4b3e4e81b9fe180f', 'KEY1', 972.8, 575.6, 'sig'],
  ['92fe74a6a3e6a51d', 'PA11', 514.2, 1097.2, 'sig'],
  ['c9b28953393e33e1', 'PA12', 846.8, 1024.4, 'sig'],
  ['89863f9652cf0dc0', 'PA12', 711, 1158.3, 'sig'],
  ['2462841d3ea822ff', 'PA5', 919.7, 758.7, 'sig'],
  ['9db381c11d8063e5', 'PA6', 951.2, 760.6, 'sig'],
  ['cd508450ebfcf2d5', 'PB2', 1313.4, 817.7, 'sig'],
  ['0a147968046177d8', 'PB4', 951.2, 849.2, 'sig'],
  ['97e5eb836ae3a3ab', 'PB5', 1041.7, 939.8, 'sig'],
  ['aea6c7e264eaeae7', 'PB8', 931.5, 825.6, 'sig'],
  ['3f763d96f8b1d34e', 'OSCIN', 342.9, 1183.9, 'sig'],
  ['94ae23566fb97aed', 'OSCOUT', 1592.9, 835.4, 'sig'],
  ['8b7dc84c862c9a2c', 'VREF_3V3', 945.3, 561.8, 'sig'],
  ['82fffa56f2edc825', 'VREF_3V3', 417.7, 754.7, 'sig'],
  ['34541b77484fe0b5', 'UART_TX', 905.9, 1034.2, 'sig'],
  ['e1c84c4d7414cf62', '3V3', 931.5, 1274.4, 'pwr'],
  ['b78eb77b99e6e50c', '3V3', 1114.6, 912.2, 'pwr'],
  ['dd80242f88d4a3e2', '3V3', 961, 1667.3, 'pwr'],
  ['af93acbcad443883', '3V3', 961, 1607.3, 'pwr'],
  ['65b89c29605dd996', 'GND', 1594.9, 1424, 'pwr'],
  ['b7e8655b4b172cf0', 'GND', 1403.9, 1701.6, 'pwr'],
  ['551c22ac9d619dc2', 'GND', 1285.8, 1321.7, 'pwr'],
  ['4c52aa1764d571fc', 'GND', 1333.1, 1000.8, 'pwr'],
  ['276cd98d7a32b7a2', 'GND', 1239.4, 831.8, 'pwr'],
  ['a30407d9a5d50886', 'GND', 471.9, 454.5, 'pwr']
];
const out = { removed: [], restoredList: [], skipped: [] };
const before = await drcN();
out.before = before;
for (const [id, net, x, y, kind] of cand) {
  if (midSpanHit(net, x, y)) { out.skipped.push([id, 'midspan']); continue; }
  await eda.pcb_PrimitiveVia.delete([id]);
  await new Promise(r => setTimeout(r, 100));
  const d = await drcN();
  if (d <= before) {
    out.removed.push(id);
  } else {
    await eda.pcb_PrimitiveVia.create(net, x, y, 12, 24);
    await new Promise(r => setTimeout(r, 100));
    out.restoredList.push([id, d]);
  }
}
out.final = await drcN();
if (out.final <= before) out.saved = await eda.pcb_Document.save();
return out;
