// stepP29: 拐点平滑——度2节点处两段折线替换为一段直线（删弯），DRC 门禁，优先处理双短段节点
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { smoothed: [], restored: [], tried: 0 };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1300));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const SEG = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  SEG.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) });
}
// 过孔节点豁免
const VIA = new Set();
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  VIA.add(Math.round(await s.getState_X()) + '|' + Math.round(await s.getState_Y()));
}
const K = (n, l, x, y) => n + '|' + l + '|' + Math.round(x * 20) + '|' + Math.round(y * 20);
const adj = new Map();
for (const s of SEG) {
  for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
    const k = K(s.net, s.layer, x, y);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push({ seg: s, x, y });
  }
}
const nodes = [];
for (const [k, edges] of adj) {
  if (edges.length !== 2) continue;
  const [e1, e2] = edges;
  if (e1.seg.id === e2.seg.id) continue;
  const [x, y] = k.split('|').slice(2).map(v => parseInt(v) / 20);
  if (VIA.has(Math.round(x) + '|' + Math.round(y))) continue;
  if (e1.seg.net !== e2.seg.net || e1.seg.layer !== e2.seg.layer) continue;
  // 远端点
  const far = (e, mx, my) => (Math.abs(e.seg.x1 - mx) < .01 && Math.abs(e.seg.y1 - my) < .01) ? { x: e.seg.x2, y: e.seg.y2 } : { x: e.seg.x1, y: e.seg.y1 };
  const A = far(e1, x, y), B = far(e2, x, y);
  if (Math.hypot(A.x - B.x, A.y - B.y) < 1) continue;
  nodes.push({ k, s1: e1.seg, s2: e2.seg, A, B, score: Math.min(e1.seg.len, e2.seg.len), x, y });
}
nodes.sort((a, b) => a.score - b.score); // 双短段优先
// A1 锐角/直角拐点节点优先（本轮定向清理）
const A1PTS = [[1173.62, 179.92], [778.06, 1059.94], [640.16, 140.55], [300.5, 881.6], [648.03, 659.57], [945.27, 465.35], [510.23, 583.46], [518.11, 1453.54], [587.01, 603.15], [1325.19, 1050], [1720.86, 1315.75], [862.6, 868.9], [1226.77, 983.07], [1860.63, 746.85], [22.05, 1211.41], [555.51, 794.09], [431.49, 300], [809.45, 861.02]];
for (const n of nodes) {
  for (const [ax, ay] of A1PTS) {
    if (Math.hypot(n.x - ax, n.y - ay) < 1.5) { n.score = -1; break; }
  }
}
nodes.sort((a, b) => a.score - b.score);
// 历史已证实拉不动的节点（人工维护跳过列表）
const SKIP = ["VREF_ADJ|1|35008|25016", "VREF_3V3|2|12528|24031", "UART_TX|1|441|20213", "PA7|2|19653|12732", "PA4|1|20520|14307", "ULED_K|2|13787|14268", "OSCIN|1|9929|11591", "UART_TX|1|520|23795", "NRST|1|10402|20449", "PA7|2|19732|12811", "UART_TX|1|441|23874", "OSCIN|1|10008|11669", "PB7|2|16465|15803", "SWCLK|1|15441|18323", "PA6|2|16858|16433", "PB3|2|18512|19898", "BOOT0|2|5126|1787", "PB8|2|19968|15685", "SWCLK|1|38394|12496", "PA15|1|10362|29071", "UART_RX|2|36740|14465", "PB3|2|18512|20016", "PA11|1|16661|22063", "PB5|1|16779|16866", "PA6|2|14299|17890", "VBUS|1|6228|8362", "BOOT0|1|33433|13520", "PA1|1|18591|10370", "PA8|1|15283|22535", "PB4|1|17055|17850", "PB7|2|35126|13205", "PA11|1|16543|22063", "PB5|1|16898|16866", "VBUS|2|23945|9858", "PB8|2|19220|16315", "PC15|1|12331|19504", "PC15|2|14220|21512", "NRST|1|20402|13402", "PB9|2|22331|18953", "PA8|1|15165|22535", "PB5|2|19968|18756", "PA3|2|10913|14268", "OSCIN|1|10205|11157", "PA11|1|15795|22142", "PB5|1|33433|27181", "PB8|2|19339|16315", "NRST|1|20283|13402", "PB5|1|17016|16984", "PA3|2|10795|14268", "PA11|1|15795|22024", "PB7|1|36701|17575", "PA12|1|12134|25252", "PA8|1|16268|23362", "PB5|2|19693|18520", "PA11|1|15520|21905", "PC14|1|11858|14386", "VBUS|2|21583|7496", "PA11|1|15677|21905", "VREF_3V3|1|31189|25646", "NRST|1|18197|13402", "PC14|2|10559|25094", "PB15|1|19102|21551", "3V3|2|9181|30527", "PA6|2|15874|17220", "PA6|2|15756|17102", "3V3|1|26150|15409", "OSCIN|2|9732|30370", "PA15|1|12173|23283", "PA3|2|19929|13835", "PB11|1|24535|18480", "PC14|2|11071|21709", "UART_RX|2|19614|17339", "NRST|1|20165|13520", "3V3|2|20953|21079", "PC14|2|9811|25094", "PB3|2|17331|19110", "UART_RX|2|2646|16905", "VREF_3V3|1|9496|21000", "KEY1|1|11228|11709", "PA1|1|19772|11866", "PA2|2|10559|11945", "PA5|2|18276|15291", "PA6|1|20205|15016", "PA6|1|19142|15016", "PB4|1|26386|14937", "PB4|1|26504|14819", "PB3|2|17449|19228", "PA1|2|10677|9858", "PB6|1|16031|16079", "PB8|1|38433|13559", "PB8|1|38551|13677", "PA7|1|10205|14583", "PA8|1|15047|22653", "3V3|1|23748|15409", "PA3|2|10362|14110", "PA7|2|18669|13047", "PA7|2|18551|12929", "PB3|2|22764|20252", "PB3|2|22882|20370", "PB5|1|15402|16591", "PB5|1|15520|16709", "ULED_K|2|11622|15213", "OSCIN|1|6858|20961", "PA6|2|2331|20134", "PA6|2|2213|20016", "BOOT0|2|16583|567", "BOOT0|2|16701|449", "UART_TX|1|2291|17693", "UART_TX|1|2409|17811", "3V3|2|8354|26276"];
const todo = nodes.filter(n => SKIP.indexOf(n.k) < 0);
const base = await drcN();
out.base = base;
for (const nd of todo) {
  if (out.tried >= 25) break;
  out.tried++;
  await eda.pcb_PrimitiveLine.delete([nd.s1.id, nd.s2.id]);
  await new Promise(r => setTimeout(r, 150));
  const w = Math.max(nd.s1.w, nd.s2.w);
  const r = await eda.pcb_PrimitiveLine.create(nd.s1.net, nd.s1.layer, nd.A.x, nd.A.y, nd.B.x, nd.B.y, w, false);
  await new Promise(r2 => setTimeout(r2, 150));
  const n = await drcN();
  if (n > base) {
    const rid = r && (r.primitiveId || (r.value && r.value.primitiveId));
    if (rid) await eda.pcb_PrimitiveLine.delete([rid]);
    await eda.pcb_PrimitiveLine.create(nd.s1.net, nd.s1.layer, nd.s1.x1, nd.s1.y1, nd.s1.x2, nd.s1.y2, nd.s1.w, false);
    await eda.pcb_PrimitiveLine.create(nd.s2.net, nd.s2.layer, nd.s2.x1, nd.s2.y1, nd.s2.x2, nd.s2.y2, nd.s2.w, false);
    await new Promise(r2 => setTimeout(r2, 150));
    out.restored.push(nd.k);
  } else {
    out.smoothed.push(nd.k);
  }
}
out.final = await drcN();
out.result = out.final <= base ? 'OK' : 'FINAL-EXCEEDED';
out.saved = await eda.pcb_Document.save();
return out;
