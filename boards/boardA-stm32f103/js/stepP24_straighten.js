// stepP24: 链路拉直——把"全短段链"（锯齿/绕线）整链替换为直线/单弯线，DRC 门禁，违规即还原原链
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
// 节点图（net+layer+坐标量化）
const K = (n, l, x, y) => n + '|' + l + '|' + Math.round(x * 20) + '|' + Math.round(y * 20);
const adj = new Map();
for (const s of SEG) {
  for (const [x, y, ox, oy] of [[s.x1, s.y1, s.x2, s.y2], [s.x2, s.y2, s.x1, s.y1]]) {
    const k = K(s.net, s.layer, x, y);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push({ seg: s, nx: ox, ny: oy });
  }
}
// 找全短段链：从度≠2 节点出发走
const used = new Set();
const chains = [];
for (const [k, edges] of adj) {
  if (edges.length !== 1) continue; // 只从端点（度1）出发；度≥3 的 T 点另一端也会被遍历到
  const chain = [];
  let cur = edges[0], prevK = k;
  while (cur && !used.has(cur.seg.id)) {
    used.add(cur.seg.id);
    chain.push(cur.seg);
    const nk = K(cur.seg.net, cur.seg.layer, cur.nx, cur.ny);
    const ne = (adj.get(nk) || []).filter(e => e.seg.id !== cur.seg.id);
    if (ne.length !== 1) break; // 到 T 点/端点/过孔为止
    cur = ne[0];
    prevK = nk;
  }
  if (chain.length >= 2 && chain.every(s => s.len < Math.max(12, s.w))) chains.push(chain);
}
out.chains = chains.length;
chains.sort((a, b) => b.length - a.length);
const base = await drcN();
out.base = base;
async function restore(chain) {
  for (const s of chain) await eda.pcb_PrimitiveLine.create(s.net, s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
  await new Promise(r => setTimeout(r, 250));
}
for (const chain of chains) {
  if (out.tried >= 12) break;
  out.tried++;
  const s0 = chain[0], sN = chain[chain.length - 1];
  // 端点：链首游走起点 = s0 上不在下一节点的端点；链尾同理。用图端点更稳：重新取两端节点
  // 简化：取 chain 首段两端中"与次段不共点"的点为 A，尾段类似为 B
  const sharedWith = (a, b) => (Math.abs(a.x1 - b.x1) < .01 && Math.abs(a.y1 - b.y1) < .01) || (Math.abs(a.x1 - b.x2) < .01 && Math.abs(a.y1 - b.y2) < .01) || (Math.abs(a.x2 - b.x1) < .01 && Math.abs(a.y2 - b.y1) < .01) || (Math.abs(a.x2 - b.x2) < .01 && Math.abs(a.y2 - b.y2) < .01);
  let A = { x: s0.x1, y: s0.y1 }, As = { x: s0.x2, y: s0.y2 };
  if (chain.length > 1 && (Math.abs(As.x - chain[1].x1) < .01 && Math.abs(As.y - chain[1].y1) < .01 || Math.abs(As.x - chain[1].x2) < .01 && Math.abs(As.y - chain[1].y2) < .01)) { /* A 保留 x1,y1 */ } else { A = { x: s0.x2, y: s0.y2 }; As = { x: s0.x1, y: s0.y1 }; }
  let B = { x: sN.x1, y: sN.y1 }, Bs = { x: sN.x2, y: sN.y2 };
  if (chain.length > 1 && (Math.abs(Bs.x - chain[chain.length - 2].x1) < .01 && Math.abs(Bs.y - chain[chain.length - 2].y1) < .01 || Math.abs(Bs.x - chain[chain.length - 2].x2) < .01 && Math.abs(Bs.y - chain[chain.length - 2].y2) < .01)) { /* B 保留 x1,y1 */ } else { B = { x: sN.x2, y: sN.y2 }; }
  const w = Math.max(...chain.map(s => s.w));
  await eda.pcb_PrimitiveLine.delete(chain.map(s => s.id));
  await new Promise(r => setTimeout(r, 250));
  const r = await eda.pcb_PrimitiveLine.create(s0.net, s0.layer, A.x, A.y, B.x, B.y, w, false);
  await new Promise(r2 => setTimeout(r2, 250));
  const n = await drcN();
  if (n > base) {
    // 还原原链
    await eda.pcb_PrimitiveLine.delete([(r && (r.primitiveId || (r.value && r.value.primitiveId))) || 'x']);
    await new Promise(r2 => setTimeout(r2, 250));
    await restore(chain);
    const n2 = await drcN();
    out.restored.push(chain.map(s => s.id));
    if (n2 > base) { out.error = 'restore-failed'; break; }
  } else {
    out.straight.push({ segs: chain.length, from: [A.x, A.y], to: [B.x, B.y] });
  }
}
out.final = await drcN();
out.result = out.final <= base ? 'OK' : 'FINAL-EXCEEDED';
out.saved = await eda.pcb_Document.save();
return out;
