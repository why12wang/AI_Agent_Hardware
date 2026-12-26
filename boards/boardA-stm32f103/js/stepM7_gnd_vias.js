// stepM7: GND 平面优先 Phase1——每个 GND 贴片焊盘就近打孔下内层1 平面（净空扫描选位 + 逐对 DRC 门禁）
// 同网=GND 的走线不算障碍；直插焊盘天然穿内层跳过；已有 GND 过孔 25mil 内的跳过
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pairs: [], skipped: [] };
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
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
const gndPads = [];
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const shp = s.pad;
  const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  const rec = { id, net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, tht: !!s.hole };
  PADS.push(rec);
  if (rec.net === 'GND') gndPads.push(rec);
}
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
  return Math.min(ptSeg(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), ptSeg(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2), ptSeg(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), ptSeg(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
function clear(vx, vy, sx1, sy1, sx2, sy2, net) {
  const stub = { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  for (const s of SEGS) {
    if (s.net === net) continue;
    if (ptSeg(vx, vy, s.x1, s.y1, s.x2, s.y2) < 18 + s.w / 2) return false;
    if (s.layer === 1 && segSegDist(stub, s) < 11 + s.w / 2) return false;
  }
  for (const v of VIAS) {
    if (v.net === net) continue;
    if (Math.hypot(vx - v.x, vy - v.y) < 30) return false;
    if (ptSeg(v.x, v.y, sx1, sy1, sx2, sy2) < 23) return false;
  }
  for (const pd of PADS) {
    if (pd.net === net) continue;
    if (Math.hypot(vx - pd.x, vy - pd.y) < 18 + pd.r) return false;
    if (ptSeg(pd.x, pd.y, sx1, sy1, sx2, sy2) < 11 + pd.r) return false;
  }
  return true;
}
const DIRS = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
function findSite(px, py, net) {
  for (let r = 25; r <= 130; r += 5) {
    for (const [dx, dy] of DIRS) {
      const vx = Math.round((px + dx * r) * 100) / 100, vy = Math.round((py + dy * r) * 100) / 100;
      if (vx < 35 || vy < 35 || vx > 1875 || vy > 1875) continue;
      if (clear(vx, vy, px, py, vx, vy, net)) return [vx, vy, r];
    }
  }
  return null;
}
let cur = await drcCount();
out.startViolations = cur.n;
for (const pd of gndPads) {
  if (pd.tht) { out.skipped.push({ id: pd.id, why: 'THT-direct-plane' }); continue; }
  const near = VIAS.find(v => v.net === 'GND' && Math.hypot(v.x - pd.x, v.y - pd.y) < 25);
  if (near) { out.skipped.push({ id: pd.id, why: 'has-via-near', at: [Math.round(near.x), Math.round(near.y)] }); continue; }
  const site = findSite(pd.x, pd.y, 'GND');
  if (!site) { out.skipped.push({ id: pd.id, why: 'no-clear-site', at: [Math.round(pd.x), Math.round(pd.y)] }); continue; }
  const [vx, vy, r] = site;
  const c1 = await eda.pcb_PrimitiveVia.create('GND', vx, vy, 12, 24);
  const vid = c1 && c1.getState_PrimitiveId();
  const c2 = await eda.pcb_PrimitiveLine.create('GND', 1, pd.x, pd.y, vx, vy, 10, false);
  const sid = c2 && c2.getState_PrimitiveId();
  if (!vid || !sid) {
    if (vid) await eda.pcb_PrimitiveVia.delete([vid]);
    if (sid) await eda.pcb_PrimitiveLine.delete([sid]);
    out.pairs.push({ id: pd.id, ok: false, err: 'create-failed' });
    continue;
  }
  await new Promise(r2 => setTimeout(r2, 250));
  const now = await drcCount();
  if (now.n <= cur.n) {
    out.pairs.push({ id: pd.id, ok: true, via: [vx, vy], stubLen: r, at: [Math.round(pd.x), Math.round(pd.y)] });
    cur = now;
    VIAS.push({ net: 'GND', x: vx, y: vy });
    SEGS.push({ net: 'GND', layer: 1, w: 10, x1: pd.x, y1: pd.y, x2: vx, y2: vy });
  } else {
    await eda.pcb_PrimitiveVia.delete([vid]);
    await eda.pcb_PrimitiveLine.delete([sid]);
    await new Promise(r2 => setTimeout(r2, 250));
    const back = await drcCount();
    out.pairs.push({ id: pd.id, ok: false, rolledBack: true, tried: [vx, vy], at: [Math.round(pd.x), Math.round(pd.y)], detail: now.violations, afterRollback: back.n });
    cur = back;
  }
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
