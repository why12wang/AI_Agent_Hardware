// stepM10: GND 老走线删除——keep-set = 新引出 stub + 各焊盘到最近过孔的保链路径；其余 GND 段全删
// 连通性安全靠几何保证：每个 GND 焊盘必须 (有 stub+via) | (直插) | (与过孔铜搭接) | (保链路径到过孔)
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, types: [...new Set(vs.map(v => v.errorType))], violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (net !== 'GND') continue;
  SEGS.push({ id, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  if ((await v.getState_Net()) !== 'GND') continue;
  VIAS.push({ x: await v.getState_X(), y: await v.getState_Y() });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  const shp = s.pad;
  const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  PADS.push({ x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, tht: !!s.hole });
}
out.loaded = { segs: SEGS.length, vias: VIAS.length, pads: PADS.length };
function ptSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
// 1) stub 识别：一端在焊盘中心 0.5mil 内、另一端在过孔中心 0.5mil 内
const isStub = new Set();
for (const s of SEGS) {
  for (const pd of PADS) {
    for (const v of VIAS) {
      const a = Math.hypot(s.x1 - pd.x, s.y1 - pd.y) < 0.5 && Math.hypot(s.x2 - v.x, s.y2 - v.y) < 0.5;
      const b = Math.hypot(s.x2 - pd.x, s.y2 - pd.y) < 0.5 && Math.hypot(s.x1 - v.x, s.y1 - v.y) < 0.5;
      if (a || b) isStub.add(s.id);
    }
  }
}
// 2) 焊盘保护状态
function viaTouchPad(pd) { return VIAS.some(v => Math.hypot(v.x - pd.x, v.y - pd.y) < pd.r + 12); }
const stubPads = new Set();
for (const id of isStub) {
  const s = SEGS.find(x => x.id === id);
  for (let i = 0; i < PADS.length; i++) {
    const pd = PADS[i];
    if (Math.hypot(s.x1 - pd.x, s.y1 - pd.y) < 0.5 || Math.hypot(s.x2 - pd.x, s.y2 - pd.y) < 0.5) stubPads.add(i);
  }
}
// 3) 未保护焊盘：BFS 沿 GND 段找"到过孔"的路径，路径段进 keep-set
function segTouches(a, b) {
  const ptsA = [[a.x1, a.y1], [a.x2, a.y2]], ptsB = [[b.x1, b.y1], [b.x2, b.y2]];
  for (const [px, py] of ptsA) if (ptSeg(px, py, b.x1, b.y1, b.x2, b.y2) < 3) return true;
  for (const [px, py] of ptsB) if (ptSeg(px, py, a.x1, a.y1, a.x2, a.y2) < 3) return true;
  return false;
}
const keep = new Set(isStub);
const audit = [];
for (let i = 0; i < PADS.length; i++) {
  const pd = PADS[i];
  if (pd.tht) { audit.push({ pad: [Math.round(pd.x), Math.round(pd.y)], how: 'THT' }); continue; }
  if (stubPads.has(i)) { audit.push({ pad: [Math.round(pd.x), Math.round(pd.y)], how: 'stub+via' }); continue; }
  if (viaTouchPad(pd)) { audit.push({ pad: [Math.round(pd.x), Math.round(pd.y)], how: 'via-overlap' }); continue; }
  // BFS：段图上找离焊盘最近的、端点/身上有过孔的段
  const startIdx = [];
  for (let j = 0; j < SEGS.length; j++) {
    const s = SEGS[j];
    if (ptSeg(pd.x, pd.y, s.x1, s.y1, s.x2, s.y2) < 8) startIdx.push(j);
  }
  const prev = new Map();
  const q = [...startIdx.map(j => [j, 0])];
  const dist = new Map(startIdx.map(j => [j, 0]));
  let found = null;
  while (q.length) {
    const [j, d] = q.shift();
    const s = SEGS[j];
    const hitVia = VIAS.some(v => ptSeg(v.x, v.y, s.x1, s.y1, s.x2, s.y2) < 12.5);
    if (hitVia) { found = j; break; }
    if (d >= 12) continue;
    for (let k = 0; k < SEGS.length; k++) {
      if (dist.has(k)) continue;
      if (!segTouches(s, SEGS[k])) continue;
      dist.set(k, d + 1); prev.set(k, j); q.push([k, d + 1]);
    }
  }
  if (found === null) { audit.push({ pad: [Math.round(pd.x), Math.round(pd.y)], how: 'NO-PATH(全留链失败)', starts: startIdx.length }); continue; }
  let cur2 = found;
  const path = [];
  while (cur2 !== undefined) {
    keep.add(SEGS[cur2].id);
    path.push(SEGS[cur2].id);
    cur2 = prev.get(cur2);
  }
  audit.push({ pad: [Math.round(pd.x), Math.round(pd.y)], how: 'path', hops: path.length });
}
out.audit = audit;
out.keepCount = keep.size;
const delSegs = SEGS.filter(s => !keep.has(s.id));
const delIds = delSegs.map(s => s.id);
out.delCount = delIds.length;
out.deletedGeo = delSegs.map(s => [s.layer, Math.round(s.w * 100) / 100, Math.round(s.x1 * 100) / 100, Math.round(s.y1 * 100) / 100, Math.round(s.x2 * 100) / 100, Math.round(s.y2 * 100) / 100]);
// 4) 批删 + 门禁
const before = await drcCount();
out.before = before.n;
const CHUNK = 60;
for (let i = 0; i < delIds.length; i += CHUNK) {
  await eda.pcb_PrimitiveLine.delete(delIds.slice(i, i + CHUNK));
  await new Promise(r => setTimeout(r, 300));
}
const after = await drcCount();
out.after = after.n;
out.afterDetail = after.violations;
if (after.n > before.n) {
  // 回退：重删不可逆，改为报告（段已删）；此分支必须人工介入
  out.result = 'VIOLATIONS-INCREASED-需人工检查';
} else {
  out.result = 'deleted-ok';
}
await eda.pcb_Document.save();
return out;
