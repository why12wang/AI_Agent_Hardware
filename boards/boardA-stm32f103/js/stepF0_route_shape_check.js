// stepF0 v2: 走线线形质量校验（ROUTE-W1 线宽一致性 / ROUTE-A1 拐角角度 / ROUTE-B1 拐点密度）
// 基于端点图（不依赖链排序）：同 (net,layer) 端点连通分量=W1 检查域；度=2 节点=A1 拐角/B1 密度检查域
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

function nk(x, y) { return Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100; }
const groups = {};
for (const s of segs) { const k = s.net + '|' + s.layer; (groups[k] = groups[k] || []).push(s); }

out.w1 = []; out.a1 = []; out.b1 = { shortSegments: [], denseBends: [] };
let compCount = 0;

for (const k of Object.keys(groups)) {
  const gs = groups[k];
  // 端点图
  const nodeMap = {}; // node -> [{seg, otherEnd:[x,y]}]
  for (const s of gs) {
    (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push({ seg: s, ox: s.x2, oy: s.y2 });
    (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push({ seg: s, ox: s.x1, oy: s.y1 });
  }
  // 连通分量（W1 域）
  const seen = new Set();
  for (const s0 of gs) {
    if (seen.has(s0.id)) continue;
    const stack = [s0], comp = [];
    seen.add(s0.id);
    while (stack.length) {
      const s = stack.pop(); comp.push(s);
      for (const key of [nk(s.x1, s.y1), nk(s.x2, s.y2)]) {
        for (const it of (nodeMap[key] || [])) if (!seen.has(it.seg.id)) { seen.add(it.seg.id); stack.push(it.seg); }
      }
    }
    compCount++;
    const widths = [...new Set(comp.map(x => x.w))];
    if (widths.length > 1) {
      out.w1.push({
        net: comp[0].net, layer: comp[0].layer, widths,
        segs: comp.map(x => ({ id: x.id, w: x.w, len: Math.round(x.len * 10) / 10 })).slice(0, 20)
      });
    }
  }
  // A1 拐角 + B1 密度：度=2 节点
  const bends = [];
  for (const key of Object.keys(nodeMap)) {
    const inc = nodeMap[key];
    if (inc.length !== 2) continue;
    const [cx, cy] = key.split(',').map(Number);
    const a = inc[0], b = inc[1];
    const ax = a.ox - cx, ay = a.oy - cy, bx = b.ox - cx, by = b.oy - cy;
    const dot = ax * bx + ay * by, m = Math.hypot(ax, ay) * Math.hypot(bx, by);
    if (m < 0.001) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180 / Math.PI;
    bends.push({ x: cx, y: cy, ang, segs: [a.seg.id, b.seg.id], net: a.seg.net, layer: a.seg.layer });
    if (ang < 134.5) {
      out.a1.push({ net: a.seg.net, layer: a.seg.layer, at: [cx, cy], included: Math.round(ang * 10) / 10, turn: Math.round((180 - ang) * 10) / 10, segs: [a.seg.id, b.seg.id] });
    }
  }
  // B1 密度：120mil 邻域内拐点 >3 个（含自身）
  for (const bd of bends) {
    const near = bends.filter(o => Math.hypot(o.x - bd.x, o.y - bd.y) <= 60).length;
    if (near > 3) out.b1.denseBends.push({ net: bd.net, layer: bd.layer, at: [Math.round(bd.x), Math.round(bd.y)], bendsIn120mil: near });
  }
}
// B1 最短段
for (const s of segs) {
  const minLen = Math.max(20, 3 * s.w);
  if (s.len < minLen) out.b1.shortSegments.push({ id: s.id, net: s.net, len: Math.round(s.len * 10) / 10, min: minLen, w: s.w });
}
// 去重 denseBends（同一簇只报一次）
const seenLoc = new Set();
out.b1.denseBends = out.b1.denseBends.filter(d => { const k = d.at.join(','); if (seenLoc.has(k)) return false; seenLoc.add(k); return true; }).slice(0, 40);
out.b1.shortSegments = out.b1.shortSegments.slice(0, 60);

out.stats = {
  totalSegments: segs.length, components: compCount,
  w1Violations: out.w1.length, a1Violations: out.a1.length,
  b1ShortViolations: out.b1.shortSegments.length, b1DenseViolations: out.b1.denseBends.length
};
return out;
