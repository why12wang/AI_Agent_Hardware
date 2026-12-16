// stepE1: 规范整工前探测——走线宽度/长度/过孔分布、电源地细线、晶振三线、API 能力
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

// API 能力：pcb_PrimitiveLine 有哪些方法
try { out.lineMethods = eda.pcb_PrimitiveLine ? Object.getOwnPropertyNames(Object.getPrototypeOf(eda.pcb_PrimitiveLine)).concat(Object.keys(eda.pcb_PrimitiveLine)) : 'none'; } catch (e) { out.lineMethods = String(e); }

const lineIds = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const viaIds = await eda.pcb_PrimitiveVia.getAllPrimitiveId();
out.lineCount = lineIds.length;
out.viaCount = viaIds.length;

const lines = [];
for (const id of lineIds) {
  const o = await eda.pcb_PrimitiveLine.get([id]);
  if (!o) continue;
  const s = o[0] || o;
  const g = {};
  for (const m of ['getState_Net','getState_Layer','getState_StartX','getState_StartY','getState_EndX','getState_EndY','getState_Width']) {
    try { g[m.replace('getState_','')] = await s[m](); } catch (e) { g[m] = 'ERR'; }
  }
  g.id = id;
  g.len = Math.round(Math.hypot(g.EndX - g.StartX, g.EndY - g.StartY));
  lines.push(g);
}

const vias = [];
for (const id of viaIds) {
  const o = await eda.pcb_PrimitiveVia.get([id]);
  if (!o) continue;
  const s = o[0] || o;
  const g = { id };
  try { g.Net = await s.getState_Net(); } catch (e) { g.Net = 'ERR'; }
  try { g.x = await s.getState_X(); g.y = await s.getState_Y(); } catch (e) { try { const st = await s.getState(); g.x = st.x; g.y = st.y; } catch (e2) { g.x = 'ERR'; } }
  vias.push(g);
}

// 按网络统计
const byNet = {};
for (const l of lines) {
  const k = l.Net || '(no net)';
  if (!byNet[k]) byNet[k] = { segs: 0, len: 0, widths: {}, layers: {} };
  byNet[k].segs++; byNet[k].len += l.len;
  byNet[k].widths[l.Width] = (byNet[k].widths[l.Width] || 0) + 1;
  byNet[k].layers[l.Layer] = (byNet[k].layers[l.Layer] || 0) + 1;
}
const viaByNet = {};
for (const v of vias) viaByNet[v.Net || '(no net)'] = (viaByNet[v.Net || '(no net)'] || 0) + 1;

// 电源/地细线清单（宽<20 的电源类网络走线）
const powerNets = ['GND','VBUS','3V3','VCC','VREF_3V3','+5V','VDD'];
out.powerThinLines = lines.filter(l => powerNets.includes(l.Net) && l.Width < 20).map(l => ({ id: l.id, net: l.Net, layer: l.Layer, w: l.Width, x1: l.StartX, y1: l.StartY, x2: l.EndX, y2: l.EndY }));

// 晶振三线（Y1 焊盘附近的 OSC 网络）
out.oscLines = lines.filter(l => /OSC|XTAL|Y1/i.test(String(l.Net))).map(l => ({ id: l.id, net: l.Net, layer: l.Layer, w: l.Width, x1: l.StartX, y1: l.StartY, x2: l.EndX, y2: l.EndY, len: l.len }));
out.oscVias = vias.filter(v => /OSC|XTAL|Y1/i.test(String(v.Net)));

// 全网统计摘要（含过孔数）
out.netStats = {};
for (const k of Object.keys(byNet)) out.netStats[k] = { segs: byNet[k].segs, len: byNet[k].len, widths: byNet[k].widths, vias: viaByNet[k] || 0 };

// 超长线 top10（直接距离已含在 len 里；此为绝对长度）
out.longest = [...lines].sort((a, b) => b.len - a.len).slice(0, 10).map(l => ({ id: l.id, net: l.Net, layer: l.Layer, w: l.Width, len: l.len, from: [l.StartX, l.StartY], to: [l.EndX, l.EndY] }));

return out;
