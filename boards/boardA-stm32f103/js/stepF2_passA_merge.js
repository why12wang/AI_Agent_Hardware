// stepF2 Pass-A: 短段/垃圾段吸收合并
// 1) 中段垃圾段 len<10mil（两端度=2、非焊盘/过孔点）：与邻段合并成弦线
// 2) 中段平滑短段 len<max(20,3w) 且两端转角均 ≤45°：合并（拉直楼梯）
// 3) 焊盘/过孔端 <5mil 残桩：并入邻段延伸到端点
// 合并形态统一：删 (P, J)，建 (P.farEnd -> J.otherEnd, P.width)
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { rounds: [] };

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
const padKeys = new Set();
const padIds = await eda.pcb_PrimitivePad.getAllPrimitiveId();
const pads = await eda.pcb_PrimitivePad.get(padIds);
for (const pd of (Array.isArray(pads) ? pads : [pads])) {
  if (!pd) continue;
  try { padKeys.add(nk(await pd.getState_X(), await pd.getState_Y())); } catch (e) {}
}
const viaKeys = new Set();
for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
  const s = vo[0] || vo;
  viaKeys.add(nk(await s.getState_X(), await s.getState_Y()));
}
out.padCount = padKeys.size;

function ang(a, b, c) { // 角 abc（b 为顶点），返回内角度数
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const m = Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]);
  if (m < 1e-9) return 180;
  return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / m))) * 180 / Math.PI;
}

const delIds = []; const addSegs = []; let round = 0;
for (round = 1; round <= 10; round++) {
  const nodeMap = {};
  for (const s of segs) {
    (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push(s);
    (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push(s);
  }
  const used = new Set();
  let merged = 0;
  const byLen = [...segs].sort((a, b) => a.len - b.len);
  for (const J of byLen) {
    if (used.has(J.id)) continue;
    const Lth = Math.max(20, 3 * J.w);
    const k1 = nk(J.x1, J.y1), k2 = nk(J.x2, J.y2);
    const inc1 = nodeMap[k1] || [], inc2 = nodeMap[k2] || [];
    const special1 = padKeys.has(k1) || viaKeys.has(k1), special2 = padKeys.has(k2) || viaKeys.has(k2);
    // 案 1/2：中段吸收
    if (inc1.length === 2 && inc2.length === 2 && !special1 && !special2 && J.len < Lth) {
      const P = inc1.find(s => s.id !== J.id);
      const Q = inc2.find(s => s.id !== J.id);
      if (!P || !Q || P.id === Q.id) continue;
      const pOther = (nk(P.x1, P.y1) === k1) ? [P.x2, P.y2] : [P.x1, P.y1];
      const qOther = (nk(Q.x1, Q.y1) === k2) ? [Q.x2, Q.y2] : [Q.x1, Q.y1];
      const t1 = 180 - ang(pOther, [J.x1, J.y1], [J.x2, J.y2]);
      const t2 = 180 - ang([J.x1, J.y1], [J.x2, J.y2], qOther);
      const isJunk = J.len < 10;
      if (isJunk || (t1 <= 45.5 && t2 <= 45.5)) {
        if (nk(pOther[0], pOther[1]) === k2) continue;
        delIds.push(P.id, J.id);
        addSegs.push({ net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: J.x2 === k2.split(',')[0] ? J.x2 : J.x2, y2: J.y2, fix: [k1, k2] });
        // 用 J 的另一端坐标（k2 坐标）
        const [k2x, k2y] = k2.split(',').map(Number);
        addSegs[addSegs.length - 1].x2 = k2x; addSegs[addSegs.length - 1].y2 = k2y;
        used.add(P.id); used.add(J.id);
        // 移出 segs
        const i1 = segs.indexOf(P), i2 = segs.indexOf(J);
        segs.splice(Math.max(i1, i2), 1); segs.splice(Math.min(i1, i2), 1);
        const nw = { id: 'tmp' + round + '_' + merged, net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: k2x, y2: k2y };
        nw.len = Math.hypot(nw.x2 - nw.x1, nw.y2 - nw.y1);
        segs.push(nw);
        merged++;
        continue;
      }
    }
    // 案 3：端点残桩 <5mil
    if (J.len < 5) {
      for (const [k, other] of [[k1, k2], [k2, k1]]) {
        const inc = nodeMap[k] || [];
        if (inc.length !== 1) continue; // 自由端
        const P = inc.find(s => s.id !== J.id);
        if (!P || used.has(P.id) || used.has(J.id)) continue;
        const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
        const [ox, oy] = other.split(',').map(Number);
        if (nk(pOther[0], pOther[1]) === other) continue;
        delIds.push(P.id, J.id);
        addSegs.push({ net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: ox, y2: oy, stub: true });
        used.add(P.id); used.add(J.id);
        const i1 = segs.indexOf(P), i2 = segs.indexOf(J);
        segs.splice(Math.max(i1, i2), 1); segs.splice(Math.min(i1, i2), 1);
        const nw = { id: 'tmpS' + round + '_' + merged, net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: ox, y2: oy };
        nw.len = Math.hypot(nw.x2 - nw.x1, nw.y2 - nw.y1);
        segs.push(nw);
        merged++;
        break;
      }
    }
  }
  out.rounds.push({ round, merged, segs: segs.length });
  if (merged === 0) break;
}

await eda.pcb_PrimitiveLine.delete(delIds);
await new Promise(r => setTimeout(r, 1200));
out.deleted = delIds.length;
out.created = [];
for (const a of addSegs) {
  const c = await eda.pcb_PrimitiveLine.create(a.net, a.layer, a.x1, a.y1, a.x2, a.y2, a.w, false);
  out.created.push(c && c.getState_PrimitiveId());
}
await new Promise(r => setTimeout(r, 1500));
out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
if (!out.drcPassed) {
  try {
    const d = await eda.pcb_Drc.checkDetailed();
    out.violationCount = d.totalCount;
    out.violations = (d.violations || []).slice(0, 15).map(v => ({ o1: v.obj1, t1: v.obj1Type, o2: v.obj2, t2: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] }));
  } catch (e) {}
}
await eda.pcb_Document.save();
return out;
