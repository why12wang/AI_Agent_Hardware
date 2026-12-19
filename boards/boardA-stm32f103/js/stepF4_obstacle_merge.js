// stepF4: 障碍物感知的严格合并（垃圾段<10mil / 残桩<5mil，合并前逐条验算对异网焊盘/过孔/走线间距≥7mil）
// + Pass-B run 级线宽统一（max 优先，DRC 冲突 run 回退 min）。输出 ops（含原段坐标，供回退）。
const out = { mergeRounds: [], ops: [] };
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

const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

phase = 'load';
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
    const pd = await s.getState_Pad();
    const r = pd ? Math.hypot(pd[1] || 0, pd[2] || 0) / 2 : 20;
    pads.push({ x: await s.getState_X(), y: await s.getState_Y(), r: Math.max(r, 10), net: await s.getState_Net() });
  } catch (e) {}
}
const vias = [];
for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
  const s = vo[0] || vo;
  vias.push({ x: await s.getState_X(), y: await s.getState_Y(), r: 12, net: await s.getState_Net() });
}
out.obstacles = { pads: pads.length, vias: vias.length };
const padKeys = new Set(pads.map(pd => nk(pd.x, pd.y)));
const viaKeys = new Set(vias.map(v => nk(v.x, v.y)));

function chordOk(net, layer, x1, y1, x2, y2, w) {
  const chord = { x1, y1, x2, y2, w };
  for (const pd of pads) {
    if (pd.net === net) continue;
    if (ptSegDist(pd.x, pd.y, x1, y1, x2, y2) < pd.r + w / 2 + 7) return false;
  }
  for (const v of vias) {
    if (v.net === net) continue;
    if (ptSegDist(v.x, v.y, x1, y1, x2, y2) < v.r + w / 2 + 7) return false;
  }
  for (const s of segs) {
    if (s.net === net || s.layer !== layer) continue;
    if (segSegDist(chord, s) < (w + s.w) / 2 + 7) return false;
  }
  return true;
}

phase = 'passA';
const delIds = []; const addSegs = []; const idRemap = {}; // tmp id -> op index
for (let round = 1; round <= 8; round++) {
  const nodeMap = {};
  for (const s of segs) { (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push(s); (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push(s); }
  const used = new Set(); let merged = 0, skipped = 0;
  const byLen = [...segs].sort((a, b) => a.len - b.len);
  for (const J of byLen) {
    if (used.has(J.id)) continue;
    const k1 = nk(J.x1, J.y1), k2 = nk(J.x2, J.y2);
    const inc1 = nodeMap[k1] || [], inc2 = nodeMap[k2] || [];
    const special1 = padKeys.has(k1) || viaKeys.has(k1), special2 = padKeys.has(k2) || viaKeys.has(k2);
    if (inc1.length === 2 && inc2.length === 2 && !special1 && !special2 && J.len < 10) {
      const P = inc1.find(s => s.id !== J.id); const Q = inc2.find(s => s.id !== J.id);
      if (!P || !Q || P.id === Q.id || used.has(P.id)) continue;
      const pOther = (nk(P.x1, P.y1) === k1) ? [P.x2, P.y2] : [P.x1, P.y1];
      const [k2x, k2y] = k2.split(',').map(Number);
      if (nk(pOther[0], pOther[1]) === k2) continue;
      if (!chordOk(P.net, P.layer, pOther[0], pOther[1], k2x, k2y, P.w)) { skipped++; continue; }
      delIds.push(P.id, J.id);
      addSegs.push({ net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: k2x, y2: k2y, P: { x1: P.x1, y1: P.y1, x2: P.x2, y2: P.y2, w: P.w }, J: { x1: J.x1, y1: J.y1, x2: J.x2, y2: J.y2, w: J.w } });
      used.add(P.id); used.add(J.id);
      const i1 = segs.indexOf(P), i2 = segs.indexOf(J);
      segs.splice(Math.max(i1, i2), 1); segs.splice(Math.min(i1, i2), 1);
      const nw = { id: 'm' + round + '_' + merged, net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: k2x, y2: k2y };
      nw.len = Math.hypot(nw.x2 - nw.x1, nw.y2 - nw.y1); segs.push(nw); merged++;
      continue;
    }
    if (J.len < 5) {
      for (const [k, other] of [[k1, k2], [k2, k1]]) {
        const inc = nodeMap[k] || [];
        if (inc.length !== 1) continue;
        const P = inc.find(s => s.id !== J.id);
        if (!P || used.has(P.id) || used.has(J.id)) continue;
        const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
        const [ox, oy] = other.split(',').map(Number);
        if (nk(pOther[0], pOther[1]) === other) continue;
        if (!chordOk(P.net, P.layer, pOther[0], pOther[1], ox, oy, P.w)) { skipped++; break; }
        delIds.push(P.id, J.id);
        addSegs.push({ net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: ox, y2: oy, P: { x1: P.x1, y1: P.y1, x2: P.x2, y2: P.y2, w: P.w }, J: { x1: J.x1, y1: J.y1, x2: J.x2, y2: J.y2, w: J.w } });
        used.add(P.id); used.add(J.id);
        const i1 = segs.indexOf(P), i2 = segs.indexOf(J);
        segs.splice(Math.max(i1, i2), 1); segs.splice(Math.min(i1, i2), 1);
        const nw = { id: 's' + round + '_' + merged, net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: ox, y2: oy };
        nw.len = Math.hypot(nw.x2 - nw.x1, nw.y2 - nw.y1); segs.push(nw); merged++;
        break;
      }
    }
  }
  out.mergeRounds.push({ round, merged, skipped, segs: segs.length });
  if (merged === 0) break;
}
await eda.pcb_PrimitiveLine.delete(delIds);
await new Promise(r => setTimeout(r, 1000));
out.merged = delIds.length / 2;
for (const a of addSegs) {
  const c = await eda.pcb_PrimitiveLine.create(a.net, a.layer, a.x1, a.y1, a.x2, a.y2, a.w, false);
  const nid = c && c.getState_PrimitiveId();
  out.ops.push({ newId: nid, net: a.net, layer: a.layer, w: a.w, x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2, P: a.P, J: a.J });
}
await new Promise(r => setTimeout(r, 1200));

phase = 'passB';
const segs2 = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  seg.len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  if (seg.len < 0.01) continue;
  segs2.push(seg);
}
const groups = {};
for (const s of segs2) { const k = s.net + '|' + s.layer; (groups[k] = groups[k] || []).push(s); }
const runs = [];
for (const k of Object.keys(groups)) {
  const gs = groups[k];
  const nodeMap = {};
  for (const s of gs) { (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push(s); (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push(s); }
  const isSpecial = key => (nodeMap[key] || []).length !== 2 || padKeys.has(key) || viaKeys.has(key);
  const seen = new Set();
  for (const s0 of gs) {
    if (seen.has(s0.id)) continue;
    const run = [s0]; seen.add(s0.id);
    for (const endKey of [nk(s0.x2, s0.y2), nk(s0.x1, s0.y1)]) {
      let node = endKey;
      while (!isSpecial(node) && (nodeMap[node] || []).length === 2) {
        const inc = nodeMap[node].filter(x => !seen.has(x.id));
        if (inc.length !== 1) break;
        const nxt = inc[0]; seen.add(nxt.id); run.push(nxt);
        node = (nk(nxt.x1, nxt.y1) === node) ? nk(nxt.x2, nxt.y2) : nk(nxt.x1, nxt.y1);
      }
    }
    const widths = [...new Set(run.map(x => x.w))];
    if (widths.length > 1) runs.push({ segs: run.map(x => x.id), target: Math.max(...widths), fallback: Math.min(...widths) });
  }
}
out.mixedRuns = runs.length;
async function applyRunWidth(run, w) { for (const id of run.segs) { try { await eda.pcb_PrimitiveLine.modify(id, { lineWidth: w }); } catch (e) {} } }
phase = 'widthLoop';
for (const r of runs) await applyRunWidth(r, r.target);
await new Promise(r => setTimeout(r, 1200));
out.widthRounds = [];
for (let round = 1; round <= 4; round++) {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) { out.drcPassed = true; break; }
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  const seg2run = {};
  for (const r of runs) for (const id of r.segs) seg2run[id] = r;
  const toFix = new Set();
  for (const v of vs) { if (seg2run[v.obj1]) toFix.add(seg2run[v.obj1]); if (seg2run[v.obj2]) toFix.add(seg2run[v.obj2]); }
  out.widthRounds.push({ round, violations: vs.length, runsFallback: toFix.size });
  if (toFix.size === 0) {
    const newIdSet = new Set(out.ops.map(o => o.newId));
    out.residual = vs.slice(0, 20).map(v => ({ o1: v.obj1, inOps: newIdSet.has(v.obj1), o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] }));
    break;
  }
  for (const r of toFix) { await applyRunWidth(r, r.fallback); }
}
if (!out.drcPassed) out.drcPassed = await eda.pcb_Drc.check(true, false, false);
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
