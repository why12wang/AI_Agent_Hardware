// stepJ0: B1 密集区 + 短段本地几何探测（每区 120mil 焦点 + 80mil 余量）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const ZONES = [
  ['A1_3v3L1_LED', 243, 810, 300, 824], ['A2_3v3L1_U2n', 294, 676, 337, 709],
  ['A3_3v3L1_C5', 823, 1125, 847, 1156], ['A4_3v3L1_R2', 1152, 770, 1187, 800],
  ['A5_3v3L1_R2s', 1355, 737, 1392, 776], ['A6_3v3L2_R2e', 1243, 920, 1386, 954],
  ['A7_3v3L2_J5', 453, 1520, 481, 1558], ['A8_boot0L1_J2', 1644, 648, 1680, 690],
  ['A9_boot0L2_U3', 1168, 180, 1174, 223], ['A10_dtrL1_xtal', 829, 398, 959, 444],
  ['A11_dtrL1_Q', 1101, 430, 1180, 459], ['A12_gndL1_J4', 1719, 1391, 1750, 1410],
];
const out = { zones: {}, allSegs: [] };
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(),
    x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const vias = [];
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  vias.push({ id, net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
}
const pads = [];
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  pads.push({ id, net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
}
function near(x1, y1, x2, y2, bx1, by1, bx2, by2, m) {
  return (x1 >= bx1 - m && x1 <= bx2 + m && y1 >= by1 - m && y1 <= by2 + m) ||
         (x2 >= bx1 - m && x2 <= bx2 + m && y2 >= by1 - m && y2 <= by2 + m);
}
const R = n => Math.round(n * 100) / 100;
for (const [name, x1, y1, x2, y2] of ZONES) {
  out.zones[name] = {
    segs: segs.filter(s => near(s.x1, s.y1, s.x2, s.y2, x1, y1, x2, y2, 80)).map(s => ({ id: s.id, net: s.net, l: s.layer, w: s.w, p: [R(s.x1), R(s.y1), R(s.x2), R(s.y2)] })),
    vias: vias.filter(v => v.x >= x1 - 80 && v.x <= x2 + 80 && v.y >= y1 - 80 && v.y <= y2 + 80).map(v => ({ id: v.id, net: v.net, p: [R(v.x), R(v.y)] })),
    pads: pads.filter(v => v.x >= x1 - 80 && v.x <= x2 + 80 && v.y >= y1 - 80 && v.y <= y2 + 80).map(v => ({ id: v.id, net: v.net, p: [R(v.x), R(v.y)] })),
  };
}
out.allSegs = segs.map(s => ({ id: s.id, net: s.net, l: s.layer, w: s.w, p: [R(s.x1), R(s.y1), R(s.x2), R(s.y2)] }));
out.vias = vias.map(v => ({ id: v.id, net: v.net, p: [R(v.x), R(v.y)] }));
out.pads = pads.map(v => ({ id: v.id, net: v.net, p: [R(v.x), R(v.y)] }));
await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\stepJ0_b1_probe.json', new Blob([JSON.stringify(out)]));
return { saved: true, zones: Object.keys(out.zones).map(k => ({ k, segs: out.zones[k].segs.length })) };
