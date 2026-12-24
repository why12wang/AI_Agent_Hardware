// stepF1: 线形三查 v2（带豁免判定）
// W1: 只报"链中段"线宽切换（切换点须为 T 点/链端/过孔节点，度=2 且非过孔的切换点违规）
// A1: 进焊盘末弯豁免（入弯一侧为链端短线 ≤30mil）
// B1: 链端引出段豁免最短段（仍要求 ≥5mil）；密度阈值 120mil 邻域 ≤3 拐点
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = {
    id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(),
    x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY()
  };
  seg.len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  if (seg.len < 0.01) continue;
  segs.push(seg);
}
const viaKeys = new Set();
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  viaKeys.add(nk(await s.getState_X(), await s.getState_Y()));
}
// 焊盘中心（进焊盘/分支节点豁免用）
const padKeys = new Set();
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  padKeys.add(nk(await s.getState_X(), await s.getState_Y()));
}
// 节点合并：坐标相差 ≤0.1mil 的端点视为同一物理点（代表键=首次出现点的 2dp 坐标），避免微缝拆点
function nk(x, y) {
  const _cells = nk._c = nk._c || {}; const _rep = nk._r = nk._r || {};
  const gx = Math.round(x * 10), gy = Math.round(y * 10);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const arr = _cells[(gx + dx) + ',' + (gy + dy)];
    if (arr) for (const k of arr) {
      const c = _rep[k];
      if (Math.abs(c.x - x) <= 0.1 && Math.abs(c.y - y) <= 0.1) return k;
    }
  }
  const k = Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100;
  _rep[k] = { x, y };
  (_cells[gx + ',' + gy] = _cells[gx + ',' + gy] || []).push(k);
  return k;
}

const groups = {};
for (const s of segs) { const k = s.net + '|' + s.layer; (groups[k] = groups[k] || []).push(s); }

out.w1 = []; out.a1 = []; out.b1 = { shortSegments: [], denseBends: [] };
let bendTotal = 0;

for (const k of Object.keys(groups)) {
  const gs = groups[k];
  const nodeMap = {};
  for (const s of gs) {
    (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push({ seg: s, ox: s.x2, oy: s.y2 });
    (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push({ seg: s, ox: s.x1, oy: s.y1 });
  }
  const bends = [];
  for (const key of Object.keys(nodeMap)) {
    const inc = nodeMap[key];
    const [cx, cy] = key.split(',').map(Number);
    const isVia = viaKeys.has(key);
    // W1: 度=2 且非过孔的节点上出现线宽切换 → 违规
    if (inc.length === 2 && !isVia && inc[0].seg.w !== inc[1].seg.w) {
      out.w1.push({ net: inc[0].seg.net, layer: inc[0].seg.layer, at: [cx, cy], w1: inc[0].seg.w, w2: inc[1].seg.w, segs: [inc[0].seg.id, inc[1].seg.id] });
    }
    if (inc.length !== 2) continue;
    const a = inc[0], b = inc[1];
    const ax = a.ox - cx, ay = a.oy - cy, bx = b.ox - cx, by = b.oy - cy;
    const dot = ax * bx + ay * by, m = Math.hypot(ax, ay) * Math.hypot(bx, by);
    if (m < 0.001) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180 / Math.PI;
    bendTotal++;
    bends.push({ x: cx, y: cy, ang, segs: [a.seg.id, b.seg.id], net: a.seg.net, layer: a.seg.layer });
    if (ang < 134.5) {
      // A1 豁免：一侧为链端短线（进焊盘末弯）
      const endA = nodeMap[nk(a.ox, a.oy)].length === 1 && a.seg.len <= 30;
      const endB = nodeMap[nk(b.ox, b.oy)].length === 1 && b.seg.len <= 30;
      // 豁免补充：拐点落在焊盘/过孔节点上 = 分支/进焊盘节点，不是线体弯折
      const isPadNode = padKeys.has(key);
      if (!(endA || endB || isVia || isPadNode)) {
        out.a1.push({ net: a.seg.net, layer: a.seg.layer, at: [cx, cy], included: Math.round(ang * 10) / 10, turn: Math.round((180 - ang) * 10) / 10, segs: [a.seg.id, b.seg.id] });
      }
    }
  }
  for (const bd of bends) {
    const near = bends.filter(o => Math.hypot(o.x - bd.x, o.y - bd.y) <= 60).length;
    if (near > 3) out.b1.denseBends.push({ net: bd.net, layer: bd.layer, at: [Math.round(bd.x), Math.round(bd.y)], bendsIn120mil: near });
  }
  // B1 短段（组内判定，带豁免）：任一端为链端/焊盘/过孔节点的引出段豁免；<5mil 残桩仍违规
  for (const s of gs) {
    const minLen = Math.max(12, s.w);
    if (s.len < minLen) {
      const k1 = nk(s.x1, s.y1), k2 = nk(s.x2, s.y2);
      const free1 = nodeMap[k1].length === 1 || viaKeys.has(k1) || padKeys.has(k1);
      const free2 = nodeMap[k2].length === 1 || viaKeys.has(k2) || padKeys.has(k2);
      if ((free1 || free2) && s.len >= 5) continue;
      out.b1.shortSegments.push({ id: s.id, net: s.net, len: Math.round(s.len * 10) / 10, min: minLen, w: s.w });
    }
  }
}
const b1ShortTotal = out.b1.shortSegments.length;
out.b1.shortSegments = out.b1.shortSegments.slice(0, 120);
const seenLoc = new Set();
out.b1.denseBends = out.b1.denseBends.filter(d => { const k = d.at.join(','); if (seenLoc.has(k)) return false; seenLoc.add(k); return true; });
const b1DenseTotal = out.b1.denseBends.length;

out.stats = {
  totalSegments: segs.length, bendTotal,
  w1: out.w1.length, a1: out.a1.length,
  b1Short: b1ShortTotal, b1Dense: b1DenseTotal
};
await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\stepF1_check_result.json', new Blob([JSON.stringify(out)]));
return out;
