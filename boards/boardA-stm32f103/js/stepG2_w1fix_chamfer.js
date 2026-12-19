// stepG2: ①W1 残余 2 条定点统一 ②A1 锐角倒角（严格校验：每笔落盘后段数必须恰好 +1，异常即停）
const out = { w1fixed: 0, chamfered: 0, chamferSkipped: 0, chamferLog: [] };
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
function viaAt(x, y) { return vias.some(v => Math.abs(v.x - x) < 1.5 && Math.abs(v.y - y) < 1.5); }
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
function groupNm() {
  // 与校验器同构：按 net|layer 分组建节点表
  const groups = {};
  for (const s of segs) { const k = s.net + '|' + s.layer; (groups[k] = groups[k] || []).push(s); }
  const maps = {};
  for (const k of Object.keys(groups)) {
    const m = {};
    for (const s of groups[k]) {
      (m[nk(s.x1, s.y1)] = m[nk(s.x1, s.y1)] || []).push(s);
      (m[nk(s.x2, s.y2)] = m[nk(s.x2, s.y2)] || []).push(s);
    }
    maps[k] = m;
  }
  return maps;
}

// ① W1 残余定点统一：同组度=2 节点的两段 → 统一为 max（扩宽不通则 min）
phase = 'w1fix';
{
  const maps = groupNm();
  for (const k of Object.keys(maps)) {
    const m = maps[k];
    for (const key of Object.keys(m)) {
      const inc = m[key];
      if (inc.length !== 2 || viaAt(...key.split(',').map(Number))) continue;
      const [A, B] = inc;
      if (A.w === B.w) continue;
      const hi = Math.max(A.w, B.w), lo = Math.min(A.w, B.w);
      const ids = new Set([A.id, B.id]);
      const widenA = A.w < hi ? clearOk(A.net, A.layer, A.x1, A.y1, A.x2, A.y2, hi, ids) : true;
      const widenB = B.w < hi ? clearOk(B.net, B.layer, B.x1, B.y1, B.x2, B.y2, hi, ids) : true;
      const target = (widenA && widenB) ? hi : lo;
      for (const x of [A, B]) {
        if (x.w !== target) { await eda.pcb_PrimitiveLine.modify(x.id, { lineWidth: target }); x.w = target; out.w1fixed++; }
      }
    }
  }
}

// ② A1 倒角（与校验器同口径：内角 <134.5° 且无链端短线豁免）
phase = 'chamfer';
{
  const MAX_CHAMFER = 200;
  for (let iter = 0; iter < MAX_CHAMFER; iter++) {
    const maps = groupNm();
    let did = false;
    for (const k of Object.keys(maps)) {
      const m = maps[k];
      for (const key of Object.keys(m)) {
        const inc = m[key];
        if (inc.length !== 2) continue;
        const [cx, cy] = key.split(',').map(Number);
        if (viaAt(cx, cy)) continue;
        const a = inc[0], b = inc[1];
        const aOther = (nk(a.x1, a.y1) === key) ? [a.x2, a.y2] : [a.x1, a.y1];
        const bOther = (nk(b.x1, b.y1) === key) ? [b.x2, b.y2] : [b.x1, b.y1];
        const ax = aOther[0] - cx, ay = aOther[1] - cy, bx = bOther[0] - cx, by = bOther[1] - cy;
        const ma = Math.hypot(ax, ay), mb = Math.hypot(bx, by);
        if (ma < 0.001 || mb < 0.001) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (ma * mb)))) * 180 / Math.PI;
        if (ang >= 134.5) continue;
        // 校验器豁免：一侧为链端短线（远端度=1 且 ≤30mil）
        const endA = (m[nk(aOther[0], aOther[1])] || []).filter(x => x.id !== a.id).length === 0 && a.len <= 30.1;
        const endB = (m[nk(bOther[0], bOther[1])] || []).filter(x => x.id !== b.id).length === 0 && b.len <= 30.1;
        if (endA || endB) { continue; }
        // 切角几何
        const turn = 180 - ang;
        const t = Math.max(8, Math.min(Math.min(ma, mb) * 0.55, 40));
        const p1 = [cx - ax / ma * t, cy - ay / ma * t];
        const p2 = [cx + bx / mb * t, cy + by / mb * t];
        const w = Math.min(a.w, b.w);
        const net = a.net, layer = a.layer;
        const ids = new Set([a.id, b.id]);
        const ok1 = clearOk(net, layer, aOther[0], aOther[1], p1[0], p1[1], a.w, ids);
        const ok2 = clearOk(net, layer, p1[0], p1[1], p2[0], p2[1], w, ids);
        const ok3 = clearOk(net, layer, p2[0], p2[1], bOther[0], bOther[1], b.w, ids);
        if (!(ok1 && ok2 && ok3)) {
          out.chamferSkipped++;
          // 标记跳过避免死循环：记录该节点
          out.chamferLog.push({ skip: true, at: [Math.round(cx * 10) / 10, Math.round(cy * 10) / 10], turn: Math.round(turn * 10) / 10 });
          // 临时将 a.len 上限置标记？改用跳过集合
          skippedKeys = (typeof skippedKeys === 'undefined') ? new Set() : skippedKeys;
          skippedKeys.add(key + '|' + k);
          continue;
        }
        if (typeof skippedKeys !== 'undefined' && skippedKeys.has(key + '|' + k)) continue;
        // 落盘并严格校验
        const cntBefore = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
        await eda.pcb_PrimitiveLine.delete([a.id, b.id]);
        await new Promise(r => setTimeout(r, 150));
        const created = [];
        for (const [x1, y1, x2, y2, sw] of [
          [aOther[0], aOther[1], p1[0], p1[1], a.w],
          [p1[0], p1[1], p2[0], p2[1], w],
          [p2[0], p2[1], bOther[0], bOther[1], b.w]]) {
          const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, sw, false);
          const nid = c && c.getState_PrimitiveId();
          if (!nid) throw new Error('create 未返回 id，中止');
          created.push({ id: nid, net, layer, w: sw, x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) });
        }
        await new Promise(r => setTimeout(r, 150));
        const cntAfter = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
        if (cntAfter !== cntBefore + 1) throw new Error('段数校验失败 ' + cntBefore + '->' + cntAfter + '，中止');
        for (const z of [a, b]) { const i = segs.indexOf(z); if (i >= 0) segs.splice(i, 1); }
        segs.push(...created);
        out.chamfered++;
        out.chamferLog.push({ skip: false, at: [Math.round(cx * 10) / 10, Math.round(cy * 10) / 10], turn: Math.round(turn * 10) / 10 });
        did = true;
        break;
      }
      if (did) break;
    }
    if (!did) break;
  }
}
phase = 'drc';
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
