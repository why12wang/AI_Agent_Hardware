// stepP25: 链路拉直 v2——从任意未用段双向生长到锚点（度≠2 节点），覆盖 T-T 链；全短段链整链替换，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { straight: [], restored: [], tried: 0 };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1200));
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
const K = (n, l, x, y) => n + '|' + l + '|' + Math.round(x * 20) + '|' + Math.round(y * 20);
const adj = new Map();
for (const s of SEG) {
  for (const [x, y, ox, oy] of [[s.x1, s.y1, s.x2, s.y2], [s.x2, s.y2, s.x1, s.y1]]) {
    const k = K(s.net, s.layer, x, y);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push({ seg: s, nk: K(s.net, s.layer, ox, oy), ex: ox, ey: oy });
  }
}
function growFrom(seg, startKey) {
  // 从 seg 的 startKey 端沿度==2 节点生长，返回 [链段..., 终点key]
  const chain = [seg];
  let key = seg ? K(seg.net, seg.layer, (startKey === K(seg.net, seg.layer, seg.x1, seg.y1)) ? seg.x2 : seg.x1, (startKey === K(seg.net, seg.layer, seg.x1, seg.y1)) ? seg.y2 : seg.y1) : null;
  let prev = seg;
  while (true) {
    const edges = (adj.get(key) || []).filter(e => e.seg.id !== prev.id);
    if (edges.length !== 1) break;
    const e = edges[0];
    if (chain.includes(e.seg)) break;
    chain.push(e.seg);
    prev = e.seg;
    key = e.nk;
  }
  return { chain, endKey: key };
}
const used = new Set();
const chains = [];
for (const s of SEG) {
  if (used.has(s.id)) continue;
  const k1 = K(s.net, s.layer, s.x1, s.y1), k2 = K(s.net, s.layer, s.x2, s.y2);
  const g1 = growFrom(s, k1); // 向 x2 端生长
  const g2 = growFrom(s, k2); // 向 x1 端生长
  // 合并：g2.chain 逆序 + g1.chain
  const merged = [...g2.chain.slice().reverse(), ...g1.chain.slice(1)];
  const uniq = [];
  const seen = new Set();
  for (const seg of merged) { if (!seen.has(seg.id)) { seen.add(seg.id); uniq.push(seg); } }
  uniq.forEach(seg => used.add(seg.id));
  if (uniq.length >= 2 && uniq.every(x => x.len < Math.max(12, x.w))) chains.push({ segs: uniq, a: g2.endKey, b: g1.endKey });
}
out.chains = chains.length;
chains.sort((a, b) => b.segs.length - a.segs.length);
const base = await drcN();
out.base = base;
function endptOf(seg, otherKey) {
  const k1 = K(seg.net, seg.layer, seg.x1, seg.y1);
  return k1 === otherKey ? { x: seg.x2, y: seg.y2 } : { x: seg.x1, y: seg.y1 };
}
function keyXY(key) {
  const parts = key.split('|');
  return { x: parseInt(parts[2]) / 20, y: parseInt(parts[3]) / 20 };
}
for (const ch of chains) {
  if (out.tried >= 12) break;
  out.tried++;
  const chain = ch.segs;
  const first = chain[0], last = chain[chain.length - 1];
  const A = keyXY(ch.a), B = keyXY(ch.b);
  const w = Math.max(...chain.map(s => s.w));
  await eda.pcb_PrimitiveLine.delete(chain.map(s => s.id));
  await new Promise(r => setTimeout(r, 250));
  const r = await eda.pcb_PrimitiveLine.create(first.net, first.layer, A.x, A.y, B.x, B.y, w, false);
  await new Promise(r2 => setTimeout(r2, 250));
  const n = await drcN();
  if (n > base) {
    const rid = r && (r.primitiveId || (r.value && r.value.primitiveId));
    if (rid) await eda.pcb_PrimitiveLine.delete([rid]);
    await new Promise(r2 => setTimeout(r2, 250));
    for (const s of chain) await eda.pcb_PrimitiveLine.create(s.net, s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    await new Promise(r2 => setTimeout(r2, 250));
    out.restored.push(chain.map(s => s.id));
    const n2 = await drcN();
    if (n2 > base) { out.error = 'restore-failed'; break; }
  } else {
    out.straight.push({ segs: chain.length, from: [A.x, A.y], to: [B.x, B.y] });
  }
}
out.final = await drcN();
out.result = out.final <= base ? 'OK' : 'FINAL-EXCEEDED';
out.saved = await eda.pcb_Document.save();
return out;
