// stepM8: GND 硬骨头焊盘补孔——策略A 轮辐扫描（DRC 反馈逐候选）→ 策略B 沿现有短引出链末端落孔
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pads: [] };
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 4).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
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
  PADS.push({ net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2 });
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
function viaOk(vx, vy, net) {
  for (const s of SEGS) {
    if (s.net === net) continue;
    if (ptSeg(vx, vy, s.x1, s.y1, s.x2, s.y2) < 18 + s.w / 2) return false;
  }
  for (const v of VIAS) {
    if (v.net === net) continue;
    if (Math.hypot(vx - v.x, vy - v.y) < 32) return false;
  }
  for (const pd of PADS) {
    if (pd.net === net) continue;
    if (Math.hypot(vx - pd.x, vy - pd.y) < 19 + pd.r) return false;
  }
  return true;
}
function stubOk(sx1, sy1, sx2, sy2, net) {
  const stub = { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  for (const s of SEGS) {
    if (s.net === net) continue;
    if (s.layer === 1 && segSegDist(stub, s) < 11 + s.w / 2) return false;
  }
  for (const v of VIAS) {
    if (v.net === net) continue;
    if (ptSeg(v.x, v.y, sx1, sy1, sx2, sy2) < 23) return false;
  }
  for (const pd of PADS) {
    if (pd.net === net) continue;
    if (ptSeg(pd.x, pd.y, sx1, sy1, sx2, sy2) < 11 + pd.r) return false;
  }
  return true;
}
const DIRS = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
function chainEndpoints(px, py, net) {
  // 沿同网走线 BFS 2 跳内的端点/折点（≤130mil）
  const pts = [];
  const q = [[px, py, 0]];
  const seen = new Set();
  while (q.length) {
    const [x, y, hop] = q.shift();
    if (hop > 2) continue;
    for (const s of SEGS) {
      if (s.net !== net) continue;
      const d1 = Math.hypot(s.x1 - x, s.y1 - y), d2 = Math.hypot(s.x2 - x, s.y2 - y);
      if (d1 < 3 && !seen.has(s.id + 'a')) {
        seen.add(s.id + 'a');
        pts.push([s.x2, s.y2, Math.hypot(s.x2 - px, s.y2 - py)]);
        q.push([s.x2, s.y2, hop + 1]);
      }
      if (d2 < 3 && !seen.has(s.id + 'b')) {
        seen.add(s.id + 'b');
        pts.push([s.x1, s.y1, Math.hypot(s.x1 - px, s.y1 - py)]);
        q.push([s.x1, s.y1, hop + 1]);
      }
    }
  }
  return pts.filter(pt => pt[2] > 15 && pt[2] < 140).sort((a, b) => a[2] - b[2]);
}
const TARGETS = [
  { id: 'C3G', pad: [648, 660] }, { id: 'C7G', pad: [778, 1060] }, { id: 'SW1G', pad: [390, 1000] }, { id: 'C10G', pad: [1578, 1390] },
  { id: 'C5G', pad: [928, 1100] }, { id: 'J1G', pad: [271, 313] }, { id: 'U1G-t', pad: [930, 633] }, { id: 'U1G-r', pad: [1067, 889] },
  { id: 'U1G-b', pad: [811, 967] }, { id: 'U1G-l', pad: [733, 711] }, { id: 'Y1G-a', pad: [893, 477] }, { id: 'Y1G-b', pad: [807, 544] }, { id: 'U4G', pad: [533, 120] },
];
let cur = await drcCount();
out.startViolations = cur.n;
for (const tg of TARGETS) {
  const [px, py] = tg.pad;
  let done = false;
  // 策略A：轮辐
  outer: for (let r = 25; r <= 170; r += 5) {
    for (const [dx, dy] of DIRS) {
      const vx = Math.round((px + dx * r) * 100) / 100, vy = Math.round((py + dy * r) * 100) / 100;
      if (vx < 35 || vy < 35 || vx > 1875 || vy > 1875) continue;
      if (!viaOk(vx, vy, 'GND') || !stubOk(px, py, vx, vy, 'GND')) continue;
      const c1 = await eda.pcb_PrimitiveVia.create('GND', vx, vy, 12, 24);
      const vid = c1 && c1.getState_PrimitiveId();
      const c2 = await eda.pcb_PrimitiveLine.create('GND', 1, px, py, vx, vy, 10, false);
      const sid = c2 && c2.getState_PrimitiveId();
      await new Promise(r2 => setTimeout(r2, 200));
      const now = await drcCount();
      if (now.n <= cur.n) {
        out.pads.push({ id: tg.id, ok: true, how: 'spoke', via: [vx, vy], stubLen: r });
        VIAS.push({ net: 'GND', x: vx, y: vy });
        SEGS.push({ id: sid, net: 'GND', layer: 1, w: 10, x1: px, y1: py, x2: vx, y2: vy });
        cur = now; done = true; break outer;
      }
      if (vid) await eda.pcb_PrimitiveVia.delete([vid]);
      if (sid) await eda.pcb_PrimitiveLine.delete([sid]);
      await new Promise(r2 => setTimeout(r2, 150));
    }
  }
  if (done) continue;
  // 策略B：沿现有链末端落孔（复用引出线，不新建 stub）
  for (const [ex, ey] of chainEndpoints(px, py, 'GND')) {
    const vx = Math.round(ex * 100) / 100, vy = Math.round(ey * 100) / 100;
    if (!viaOk(vx, vy, 'GND')) continue;
    const c1 = await eda.pcb_PrimitiveVia.create('GND', vx, vy, 12, 24);
    const vid = c1 && c1.getState_PrimitiveId();
    await new Promise(r2 => setTimeout(r2, 200));
    const now = await drcCount();
    if (now.n <= cur.n) {
      out.pads.push({ id: tg.id, ok: true, how: 'chain-end', via: [vx, vy] });
      VIAS.push({ net: 'GND', x: vx, y: vy });
      cur = now; done = true; break;
    }
    if (vid) await eda.pcb_PrimitiveVia.delete([vid]);
    await new Promise(r2 => setTimeout(r2, 150));
  }
  if (!done) out.pads.push({ id: tg.id, ok: false, at: tg.pad });
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
