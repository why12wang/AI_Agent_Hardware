// stepP27: 链路拉直 v4（快速侦察版）——findPrimitives 拓扑 + 仅链内段取精确坐标；每轮 8 链；直线→L弯→还原
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { straight: [], restored: [], tried: 0 };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 800));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
// 快速拓扑：bbox 近似端点（线段 bbox 的对角即端点，轴对齐段 bbox 退化为线段）
const q = await eda.pcb_Primitive.findPrimitives({ types: ['Line'] });
const items = (q && q.items) || [];
const fast = items.map(it => {
  const b = it.bbox;
  return { id: it.primitiveId, net: it.net, layer: it.layerId, x1: b.left, y1: b.top, x2: b.right, y2: b.bottom, len: Math.hypot(b.right - b.left, b.bottom - b.top) };
});
const K = (n, l, x, y) => n + '|' + l + '|' + Math.round(x) + '|' + Math.round(y);
const adj = new Map();
for (const s of fast) {
  for (const [x, y, ox, oy] of [[s.x1, s.y1, s.x2, s.y2], [s.x2, s.y2, s.x1, s.y1]]) {
    const k = K(s.net, s.layer, x, y);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push({ seg: s, nk: K(s.net, s.layer, ox, oy) });
  }
}
function growFrom(seg, fromKey) {
  const chain = [seg];
  let key = K(seg.net, seg.layer, seg.x1, seg.y1) === fromKey ? K(seg.net, seg.layer, seg.x2, seg.y2) : K(seg.net, seg.layer, seg.x1, seg.y1);
  let prev = seg;
  while (true) {
    const edges = (adj.get(key) || []).filter(e => e.seg.id !== prev.id);
    if (edges.length !== 1) break;
    const e = edges[0];
    if (chain.includes(e.seg)) break;
    chain.push(e.seg); prev = e.seg; key = e.nk;
  }
  return { chain, endKey: key };
}
const used = new Set();
const chains = [];
for (const s of fast) {
  if (used.has(s.id)) continue;
  const k1 = K(s.net, s.layer, s.x1, s.y1), k2 = K(s.net, s.layer, s.x2, s.y2);
  const g1 = growFrom(s, k1), g2 = growFrom(s, k2);
  const merged = [...g2.chain.slice().reverse(), ...g1.chain.slice(1)];
  const uniq = []; const seen = new Set();
  for (const seg of merged) if (!seen.has(seg.id)) { seen.add(seg.id); uniq.push(seg); }
  uniq.forEach(seg => used.add(seg.id));
  if (uniq.length >= 2) {
    const nShort = uniq.filter(x => x.len < 12).length;
    chains.push({ ids: uniq.map(x => x.id), a: g2.endKey, b: g1.endKey, nShort, bends: uniq.length - 1, net: uniq[0].net, layer: uniq[0].layer });
  }
}
out.chains = chains.length;
chains.sort((x, y) => (y.nShort - x.nShort) || (y.bends - x.bends));
const base = await drcN();
out.base = base;
function keyXY(key) { const p2 = key.split('|'); return { x: parseInt(p2[2]), y: parseInt(p2[3]) }; }
for (const ch of chains) {
  if (out.tried >= 8) break;
  if (ch.nShort === 0 && ch.bends < 3) continue;
  out.tried++;
  // 精确取链内段坐标/线宽
  const chain = [];
  for (const id of ch.ids) {
    const g = await eda.pcb_PrimitiveLine.get([id]);
    const s = (g && (g[0] || g));
    if (!s) { chain.length = 0; break; }
    chain.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
  }
  if (!chain.length) continue;
  const first = chain[0];
  const A = keyXY(ch.a), B = keyXY(ch.b);
  const w = Math.max(...chain.map(s => s.w));
  await eda.pcb_PrimitiveLine.delete(chain.map(s => s.id));
  await new Promise(r => setTimeout(r, 200));
  const candidates = [[A.x, A.y, B.x, B.y], [A.x, A.y, A.x, B.y], [A.x, A.y, B.x, A.y]];
  let done = false;
  for (const c of candidates) {
    const r = await eda.pcb_PrimitiveLine.create(first.net, first.layer, c[0], c[1], c[2], c[3], w, false);
    await new Promise(r2 => setTimeout(r2, 150));
    const n = await drcN();
    if (n <= base) { done = true; out.straight.push({ segs: chain.length, path: c }); break; }
    const rid = r && (r.primitiveId || (r.value && r.value.primitiveId));
    if (rid) await eda.pcb_PrimitiveLine.delete([rid]);
    await new Promise(r2 => setTimeout(r2, 150));
  }
  if (!done) {
    for (const s of chain) await eda.pcb_PrimitiveLine.create(s.net, s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    await new Promise(r2 => setTimeout(r2, 150));
    out.restored.push(chain.map(s => s.id));
  }
}
out.final = await drcN();
out.result = out.final <= base ? 'OK' : 'FINAL-EXCEEDED';
out.saved = await eda.pcb_Document.save();
return out;
