// stepG6: 问题链路整段重布（数据驱动）——每组 op：先矩形感知间距验算（排除将删段），通过才删旧建新
// 设计口径：仅 45°/90° 转向、转向 ≤45°、拐点间距 ≥max(20mil,3w)、焊盘进线豁免链端短线(≥5mil)
const OPS = [
  { name: 'GND2-stubA', del: ['dc6154b3022ac9c7', '7b2187c0def66006'],
    create: [[94, 207.1, 94.88, 166.14, 10]] },
  { name: 'GND2-stubB', del: ['0c6614ade432c9b4', 'd58914ab44a1aa29', 'd1c714bca9913171'],
    create: [[346, 207.1, 344.88, 164.17, 5]] },
  { name: 'BOOT0-straight', del: ['54daebb7b9a2127d', '8657c437aa00983a', '5a96f6b8bd42c38e', '2646c58e5d5e73f7'],
    create: [[146, 350, 144, 215, 10]] },
  { name: 'BOOT0-chamfered', fallbackOf: 'BOOT0-straight',
    del: ['54daebb7b9a2127d', '8657c437aa00983a', '5a96f6b8bd42c38e', '2646c58e5d5e73f7'],
    create: [[146, 350, 64, 350, 10], [64, 350, 42, 328, 10], [42, 328, 42, 282, 10], [42, 282, 64, 260, 10],
      [64, 260, 122, 260, 10], [122, 260, 144, 238, 10], [144, 238, 144, 215, 10]] },
  { name: 'GND1-shield', del: ['bf8594a1fd962ac5', '184ae3bf281fa36a', 'c85b74efb1366dd2', '4b5e65f7667bb489', '53b7475d329bdcbb'],
    create: [[271.2, 313, 278.3, 305.9, 20], [278.3, 305.9, 350.79, 305.9, 20]] },
  { name: 'GND2-Vfix', del: ['d77ed58c3ad0eac6', '637176604e381eab', '6f727d9374dee94c'],
    create: [[311.42, 845.27, 358.66, 845.27, 10], [358.66, 845.27, 417.72, 904.33, 10]] },
  { name: 'UART_RX-straight', del: ['441e269eb428cdb0', '7678d04c5c0edadf'],
    create: [[718.9, 122.83, 681.49, 132.68, 10]] },
  { name: 'SWCLK-Tjoin', del: ['aa732a6b1e4bd92b', '354e1cb19e1cd654'],
    create: [[793.7, 1345.27, 742.52, 1293.97, 10], [742.52, 1293.97, 742.52, 1221.26, 10]] },
  { name: 'OSCIN-C1branch', del: ['e025347ae8f7b39f', '32f7651e43fada21', '783527cfd3ceca28', 'bceb04c6c9b3a843'],
    create: [
      [580, 340, 620, 300, 5], [620, 300, 785.2, 300, 5], [785.2, 300, 806.7, 321.5, 5],
      [806.7, 321.5, 806.7, 433.7, 5], [806.7, 433.7, 806.7, 476.5, 5],
      [612.6, 437.79, 612.6, 417.79, 5], [612.6, 417.79, 632.6, 405, 5], [632.6, 405, 778, 405, 5],
      [778, 405, 806.7, 433.7, 5]] },
  { name: 'OSCIN-U1branch', del: ['b9e194af3cd76ed2', '6288fe27ddc3b2bb', '22fab03f2ed1a02b', '87fcd92abd0c6cc8', 'ded1c70e5e3fb87b', '90e2d6dbf760f3a8', 'b256b38415d4cbb0'],
    create: [[852.75, 571.65, 852.75, 513.05, 5], [852.75, 513.05, 816.2, 476.5, 5], [816.2, 476.5, 806.7, 476.5, 5]] },
  { name: 'OSCOUT-U1via', del: ['390e03daa32c61fc', 'b71562d13b042f5f', '993ad2cdebf0cec3', '8af3aa949fe292e6', 'c1f44a6102406400', 'e83475f9f772a206', '445f390ecec4028d', '2bec0196e9b312d9', 'ff3ab90ceaa6b6d1', 'd4a50a16b9600ae3', 'a424ba8f29a911cb', '3a5bae1a307156e2'],
    create: [
      [890.16, 632.68, 890.81, 614.19, 10], [890.81, 614.19, 893.3, 543.5, 10],
      [840.94, 422.05, 933, 514.11, 10], [933, 514.11, 933, 572, 10], [933, 572, 890.81, 614.19, 10]] },
  { name: 'OSCOUT-C2L2', del: ['d92f81ade5191c0a', 'f94a5fc0f2ef77ae', '1140b640af100441', '7e08ded847be0b14', 'a290c5597b07cdf5', '19c3c527304ddfa7', '8ede086dff8bb978', '9093c72b9a0fecd1'],
    create: [[1060, 330, 951.95, 422.05, 10], [951.95, 422.05, 840.94, 422.05, 10]] }
];

const out = { ops: [] };
let phase = 'init';
try {
function nk(x, y) { return Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100; }
function ptSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1; const L2 = dx * dx + dy * dy;
  let t = L2 < 1e-9 ? 0 : ((px - x1) * dx + (py - y1) * dy) / L2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function segSegDist(a, b) {
  const d1 = [a.x2 - a.x1, a.y2 - a.y1], d2 = [b.x2 - b.x1, b.y2 - b.y1];
  const denom = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(denom) > 1e-9) {
    const t = ((b.x1 - a.x1) * d2[1] - (b.y1 - a.y1) * d2[0]) / denom;
    const u = ((b.x1 - a.x1) * d1[1] - (b.y1 - a.y1) * d1[0]) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  return Math.min(
    ptSegDist(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), ptSegDist(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2),
    ptSegDist(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), ptSegDist(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
function padDist(pd, px, py) {
  const rad = (pd.rot || 0) * Math.PI / 180;
  const dx = px - pd.x, dy = py - pd.y;
  const rx = dx * Math.cos(rad) + dy * Math.sin(rad);
  const ry = -dx * Math.sin(rad) + dy * Math.cos(rad);
  if (pd.circle) return Math.hypot(rx, ry) - pd.r;
  const qx = Math.max(Math.abs(rx) - pd.hw, 0), qy = Math.max(Math.abs(ry) - pd.hh, 0);
  return Math.hypot(qx, qy);
}
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  seg.len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  if (seg.len < 0.01) continue;
  segs.push(seg);
}
const pads = [];
for (const pid of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get(pid); if (!o) continue;
  const s = o[0] || o;
  try {
    const spec = await s.getState_Pad();
    const type = spec ? String(spec[0]) : 'ELLIPSE';
    const rot = (await s.getState_Rotation() || 0) + ((spec && spec[3]) || 0);
    if (type === 'ELLIPSE' || type === 'CIRCLE' || type === 'ROUND') {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: true, r: (spec[1] || 20) / 2, net: await s.getState_Net(), rot });
    } else {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: false, hw: (spec[1] || 20) / 2, hh: (spec[2] || 20) / 2, net: await s.getState_Net(), rot });
    }
  } catch (e) {}
}
const vias = [];
for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
  const s = vo[0] || vo;
  vias.push({ x: await s.getState_X(), y: await s.getState_Y(), r: 12, net: await s.getState_Net() });
}
function clearOk(net, layer, x1, y1, x2, y2, w, ignoreIds) {
  for (const pd of pads) {
    if (pd.net === net) continue;
    if (Math.min(padDist(pd, x1, y1), padDist(pd, x2, y2), padDist(pd, (x1 + x2) / 2, (y1 + y2) / 2)) < w / 2 + 7) return false;
  }
  for (const v of vias) {
    if (v.net === net) continue;
    if (ptSegDist(v.x, v.y, x1, y1, x2, y2) < v.r + w / 2 + 7) return false;
  }
  for (const s of segs) {
    if (s.net === net || s.layer !== layer) continue;
    if (ignoreIds && ignoreIds.has(s.id)) continue;
    if (segSegDist({ x1, y1, x2, y2 }, s) < (w + s.w) / 2 + 7) return false;
  }
  return true;
}

const byId = {};
for (const s of segs) byId[s.id] = s;
const appliedFallback = new Set();

for (const op of OPS) {
  if (op.fallbackOf && !appliedFallback.has(op.fallbackOf)) { out.ops.push({ name: op.name, skipped: 'primary-succeeded' }); continue; }
  // 段都还在吗
  const segObjs = op.del.map(id => byId[id]).filter(Boolean);
  if (segObjs.length !== op.del.length) { out.ops.push({ name: op.name, skipped: 'missing-del-ids', missing: op.del.filter(id => !byId[id]) }); continue; }
  const net = segObjs[0].net, layer = segObjs[0].layer;
  const ignoreIds = new Set(op.del);
  // 间距验算（新段 vs 存量异网/异层障碍）
  const fails = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    if (!clearOk(net, layer, x1, y1, x2, y2, w, ignoreIds)) fails.push([x1, y1, x2, y2, w]);
  }
  if (fails.length) {
    out.ops.push({ name: op.name, skipped: 'clearance', fails });
    if (op.name === 'BOOT0-straight') appliedFallback.delete('BOOT0-straight'); // 让 fallback 生效
    continue;
  }
  // 落盘：删旧建新
  await eda.pcb_PrimitiveLine.delete(op.del.slice());
  await new Promise(r => setTimeout(r, 200));
  const createdIds = [];
  for (const [x1, y1, x2, y2, w] of op.create) {
    const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
    const nid = c && c.getState_PrimitiveId();
    if (!nid) throw new Error(op.name + ' create 未返回 id');
    createdIds.push(nid);
    const nw = { id: nid, net, layer, w, x1, y1, x2, y2 };
    nw.len = Math.hypot(x2 - x1, y2 - y1);
    segs.push(nw); byId[nid] = nw;
  }
  for (const id of op.del) {
    const i = segs.indexOf(byId[id]);
    if (i >= 0) segs.splice(i, 1);
    delete byId[id];
  }
  out.ops.push({ name: op.name, ok: true, del: op.del.length, created: createdIds.length });
  if (op.name === 'BOOT0-straight') appliedFallback.add('BOOT0-straight');
}

phase = 'drc';
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
if (!out.drcPassed) {
  const d = await eda.pcb_Drc.checkDetailed();
  out.drcViolations = (d.violations || []).slice(0, 12).map(v => ({ o1: v.obj1, o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] }));
}
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
