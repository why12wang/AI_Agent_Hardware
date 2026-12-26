// stepM18: 语义定性——69 个 No Connection 是"悬空图元"还是"孤岛不连主网"？
// 输出：GND 连通孤岛分布 + 每个违规对象所在孤岛大小 + 孤岛内违规数
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2000));
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  SEGS.push({ id, kind: 'seg', layer: await s.getState_Layer(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  VIAS.push({ id, kind: 'via', x: await s.getState_X(), y: await s.getState_Y(), r: 12 });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  const shp = s.pad; const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  PADS.push({ id, kind: 'pad', x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, tht: !!s.hole });
}
function ptSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
const ALL = [...SEGS, ...VIAS, ...PADS];
const par = ALL.map((_, i) => i);
function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
function uni(a, b) { a = find(a); b = find(b); if (a !== b) par[a] = b; }
function touch(A, B) {
  if (A.kind === 'seg' && B.kind === 'seg') {
    const pA = [[A.x1, A.y1], [A.x2, A.y2]], pB = [[B.x1, B.y1], [B.x2, B.y2]];
    for (const [px, py] of pA) if (ptSeg(px, py, B.x1, B.y1, B.x2, B.y2) < 3) return true;
    for (const [px, py] of pB) if (ptSeg(px, py, A.x1, A.y1, A.x2, A.y2) < 3) return true;
    return false;
  }
  if (A.kind === 'seg' && B.kind !== 'seg') { const t = A; A = B; B = t; }
  if (A.kind !== 'seg' && B.kind === 'seg') {
    return ptSeg(A.x, A.y, B.x1, B.y1, B.x2, B.y2) < A.r + 3;
  }
  return Math.hypot(A.x - B.x, A.y - B.y) < A.r + B.r;
}
for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) if (touch(ALL[i], ALL[j])) uni(i, j);
const comp = new Map();
for (let i = 0; i < ALL.length; i++) {
  const r = find(i);
  if (!comp.has(r)) comp.set(r, []);
  comp.get(r).push(i);
}
const sizes = [...comp.values()].map(v => v.length).sort((a, b) => b - a);
// DRC
const passed = await eda.pcb_Drc.check(true, false, false);
let vs = [];
if (!passed) { const d = await eda.pcb_Drc.checkDetailed(); vs = d.violations || []; }
const idxById = new Map(ALL.map((o, i) => [o.id, i]));
const flagComp = new Map();
let unres = 0;
for (const v of vs) {
  const i = idxById.get(v.obj1);
  if (i === undefined) { unres++; continue; }
  const r = find(i);
  flagComp.set(r, (flagComp.get(r) || 0) + 1);
}
const compSummary = [];
for (const [r, members] of comp) {
  compSummary.push({ size: members.length, flagged: flagComp.get(r) || 0, kinds: members.map(i => ALL[i].kind).join('') });
}
compSummary.sort((a, b) => b.size - a.size);
return { total: ALL.length, segs: SEGS.length, vias: VIAS.length, pads: PADS.length, islandSizes: sizes, drcN: vs.length, unresolved: unres, islands: compSummary.slice(0, 20), islandCount: comp.size };
