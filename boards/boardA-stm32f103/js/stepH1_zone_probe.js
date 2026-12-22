// stepH1_zone_probe: A1 焦点区域全障碍探测（线/焊盘/过孔），为重布设计提供依据
const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const ZONES = {
  crystal: [550, 280, 1075, 690],   // OSCIN/OSCOUT 全区（含 C2 端 1040-1075,325-335）
  gnd2: [260, 795, 515, 925],        // GND L2 @411,910
  swclk: [700, 1100, 1015, 1425],    // SWCLK T 区
  uart: [385, 105, 735, 165]         // UART_RX 汇合区
};
function inZone(z, x, y) { return x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]; }
function anyZone(x, y) { for (const k of Object.keys(ZONES)) { if (inZone(ZONES[k], x, y)) return true; } return false; }

// 线
out.segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  if (!anyZone(x1, y1) && !anyZone(x2, y2)) continue;
  out.segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [x1, y1, x2, y2].map(v => Math.round(v * 100) / 100) });
}
// 焊盘（含槽孔兜底）
out.pads = [];
try {
  const padIds = await eda.pcb_PrimitivePad.getAllPrimitiveId();
  out.padApi = 'getAll:' + padIds.length;
  for (const pid of padIds) {
    const o = await eda.pcb_PrimitivePad.get([pid]); if (!o) continue;
    const s = o[0] || o;
    const x = await s.getState_X(), y = await s.getState_Y();
    if (!anyZone(x, y)) continue;
    let spec = null;
    try { spec = await s.getState_Pad(); } catch (e) {}
    out.pads.push({ id: pid, net: await s.getState_Net(), x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, spec: spec || 'UNDEF' });
  }
} catch (e) { out.padApi = 'ERR:' + String(e); }
// 过孔
out.vias = [];
for (const cls of ['pcb_PrimitiveVia', 'pcb_PrimitiveHole']) {
  try {
    const ids = await eda[cls].getAllPrimitiveId();
    out.viaApi = cls + ':' + ids.length;
    for (const vid of ids) {
      const o = await eda[cls].get([vid]); if (!o) continue;
      const s = o[0] || o;
      const x = await s.getState_X(), y = await s.getState_Y();
      if (!anyZone(x, y)) continue;
      let size = null;
      try { size = await s.getState_Via(); } catch (e) {}
      out.vias.push({ id: vid, net: await s.getState_Net(), x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, size: size || null });
    }
    break;
  } catch (e) { out.viaApi = 'ERR ' + cls + ':' + String(e); }
}
out.segCount = out.segs.length;
return out;
