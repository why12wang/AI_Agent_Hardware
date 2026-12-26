// stepM4: 3V3 平面优先 Phase1 v2——全板净空扫描选位 + 打孔+短引出（每对 DRC 门禁，违规即撤销）
// 净空模型（实测校准）：过孔(dia24)对异网走线中心距 ≥18+w/2、对异网过孔 ≥30、对异网焊盘 ≥18+max(w,h)/2 对角半径；
// 引出线 w10 对异网走线 ≥11+w/2、对异网过孔 ≥23、对异网焊盘 ≥11+对角半径。同层判断：过孔全层，引出线仅 L1。
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pairs: [], loaded: 0 };
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
// ---- 载入全板几何 ----
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  VIAS.push({ net: await v.getState_Net(), x: await v.getState_X(), y: await v.getState_Y() });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const shp = s.pad;
  const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  PADS.push({ net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, tht: !!s.hole });
}
out.loaded = { segs: SEGS.length, vias: VIAS.length, pads: PADS.length };
// ---- 几何函数 ----
function ptSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function segCross(x1, y1, x2, y2, x3, y3, x4, y4) {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-12) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
function segSegDist(a, b) {
  if (segCross(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1, b.x2, b.y2)) return 0;
  return Math.min(
    ptSeg(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), ptSeg(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2),
    ptSeg(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), ptSeg(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
function clearancesFor(vx, vy, sx1, sy1, sx2, sy2, net) {
  const stub = { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  for (const s of SEGS) {
    if (s.net === net) continue;
    const d = ptSeg(vx, vy, s.x1, s.y1, s.x2, s.y2);
    if (d < 18 + s.w / 2) return 'via-trace';
    if (s.layer === 1) {
      const d2 = segSegDist(stub, s);
      if (d2 < 11 + s.w / 2) return 'stub-trace';
    }
  }
  for (const v of VIAS) {
    if (v.net === net) continue;
    if (Math.hypot(vx - v.x, vy - v.y) < 30) return 'via-via';
    if (ptSeg(v.x, v.y, sx1, sy1, sx2, sy2) < 23) return 'stub-via';
  }
  for (const pd of PADS) {
    if (pd.net === net) continue;
    if (Math.hypot(vx - pd.x, vy - pd.y) < 18 + pd.r) return 'via-pad';
    if (ptSeg(pd.x, pd.y, sx1, sy1, sx2, sy2) < 11 + pd.r) return 'stub-pad';
  }
  return null;
}
const DIRS = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
function findSite(px, py, net) {
  for (let r = 25; r <= 115; r += 5) {
    for (const [dx, dy] of DIRS) {
      const vx = Math.round((px + dx * r) * 100) / 100;
      const vy = Math.round((py + dy * r) * 100) / 100;
      if (vx < 35 || vy < 35 || vx > 1875 || vy > 1875) continue;
      if (!clearancesFor(vx, vy, px, py, vx, vy, net)) return [vx, vy, r];
    }
  }
  return null;
}
// ---- 逐对打孔 ----
const PAIRS = [
  { name: 'C3', pad: [592.4, 660] }, { name: 'C4', pad: [1152.4, 800] },
  { name: 'C5', pad: [872.4, 1100] }, { name: 'C9', pad: [290.6, 745] },
  { name: 'R3', pad: [300.3, 815] }, { name: 'U1-top', pad: [791.7, 632.7] },
  { name: 'U1-bot', pad: [791.7, 967.3] },
];
let cur = await drcCount();
out.startViolations = cur.n;
for (const pr of PAIRS) {
  const site = findSite(pr.pad[0], pr.pad[1], '3V3');
  if (!site) { out.pairs.push({ name: pr.name, ok: false, err: 'no-clear-site' }); continue; }
  const [vx, vy, r] = site;
  const c1 = await eda.pcb_PrimitiveVia.create('3V3', vx, vy, 12, 24);
  const vid = c1 && c1.getState_PrimitiveId();
  const c2 = await eda.pcb_PrimitiveLine.create('3V3', 1, pr.pad[0], pr.pad[1], vx, vy, 10, false);
  const sid = c2 && c2.getState_PrimitiveId();
  if (!vid || !sid) {
    if (vid) await eda.pcb_PrimitiveVia.delete([vid]);
    if (sid) await eda.pcb_PrimitiveLine.delete([sid]);
    out.pairs.push({ name: pr.name, ok: false, err: 'create-failed' });
    continue;
  }
  await new Promise(r2 => setTimeout(r2, 250));
  const now = await drcCount();
  if (now.n <= cur.n) {
    out.pairs.push({ name: pr.name, ok: true, via: [vx, vy], stubLen: r, violations: now.n });
    cur = now;
    // 新增几何加入缓存，避免后续选位撞上
    VIAS.push({ net: '3V3', x: vx, y: vy });
    SEGS.push({ net: '3V3', layer: 1, w: 10, x1: pr.pad[0], y1: pr.pad[1], x2: vx, y2: vy });
  } else {
    await eda.pcb_PrimitiveVia.delete([vid]);
    await eda.pcb_PrimitiveLine.delete([sid]);
    await new Promise(r2 => setTimeout(r2, 250));
    const back = await drcCount();
    out.pairs.push({ name: pr.name, ok: false, rolledBack: true, tried: [vx, vy], detail: now.violations, afterRollback: back.n });
    cur = back;
  }
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
