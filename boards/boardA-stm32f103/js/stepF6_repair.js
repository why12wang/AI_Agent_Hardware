// stepF6: 现状修复——①同网共线重叠段去重（union，宽度取大，障碍验算不过取小）②28 条残余违例的垃圾短线：矩形感知合并，失败则缩 5mil
// 矩形感知焊盘距离：旋转对齐后按 RECT 半宽半高算，ELLIPSE 按半径算（修掉半对角线过保守/欠保守问题）
const out = { dedup: 0, fixRounds: [] };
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
function padDist(pd, px, py) { // 点到焊盘边缘距离（负=侵入）
  const rad = (pd.rot || 0) * Math.PI / 180;
  const dx = px - pd.x, dy = py - pd.y;
  const rx = dx * Math.cos(rad) + dy * Math.sin(rad);
  const ry = -dx * Math.sin(rad) + dy * Math.cos(rad);
  if (pd.circle) return Math.hypot(rx, ry) - pd.r;
  const qx = Math.max(Math.abs(rx) - pd.hw, 0), qy = Math.max(Math.abs(ry) - pd.hh, 0);
  return Math.hypot(qx, qy);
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
    const spec = await s.getState_Pad();
    const type = spec ? String(spec[0]) : 'ELLIPSE';
    const rot = (await s.getState_Rotation() || 0) + ((spec && spec[3]) || 0);
    if (type === 'ELLIPSE' || type === 'CIRCLE' || type === 'ROUND') {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: true, r: (spec[1] || 20) / 2, net: await s.getState_Net(), rot });
    } else {
      pads.push({ x: await s.getState_X(), y: await s.getState_Y(), circle: false, hw: (spec[1] || 20) / 2, hh: (spec[2] || 20) / 2, net: await s.getState_Net(), rot });
    }
  } catch (e) {}
}
const vias = [];
for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
  const s = vo[0] || vo;
  vias.push({ x: await s.getState_X(), y: await s.getState_Y(), r: 12, net: await s.getState_Net() });
}

function chordOk(net, layer, x1, y1, x2, y2, w, ignoreIds) {
  for (const pd of pads) {
    if (pd.net === net) continue;
    const d = padDist(pd, (x1 + x2) / 2, (y1 + y2) / 2);
    if (Math.min(padDist(pd, x1, y1), padDist(pd, x2, y2), d) < w / 2 + 7) return false;
  }
  for (const v of vias) {
    if (v.net === net) continue;
    if (ptSegDist(v.x, v.y, x1, y1, x2, y2) < v.r + w / 2 + 7) return false;
  }
  for (const s of segs) {
    if (s.net === net || s.layer !== layer) continue;
    if (segSegDist({ x1, y1, x2, y2 }, s) < (w + s.w) / 2 + 7) return false;
  }
  return true;
}

async function applyMerge(op) {
  await eda.pcb_PrimitiveLine.delete([op.P.id, op.J.id]);
  await new Promise(r => setTimeout(r, 120));
  const c = await eda.pcb_PrimitiveLine.create(op.net, op.layer, op.x1, op.y1, op.x2, op.y2, op.w, false);
  const nid = c && c.getState_PrimitiveId();
  const i1 = segs.indexOf(op.P), i2 = segs.indexOf(op.J);
  if (i1 >= 0) segs.splice(i1, 1);
  const i2b = segs.indexOf(op.J);
  if (i2b >= 0) segs.splice(i2b, 1);
  const nw = { id: nid, net: op.net, layer: op.layer, w: op.w, x1: op.x1, y1: op.y1, x2: op.x2, y2: op.y2 };
  nw.len = Math.hypot(nw.x2 - nw.x1, nw.y2 - nw.y1);
  segs.push(nw);
  return nid;
}

// ---------- ① 去重：同网同层共线重叠 → union ----------
phase = 'dedup';
for (let round = 1; round <= 5; round++) {
  let n = 0;
  outer:
  for (let i = 0; i < segs.length; i++) {
    const a = segs[i];
    for (let j = i + 1; j < segs.length; j++) {
      const b = segs[j];
      if (a.net !== b.net || a.layer !== b.layer) continue;
      const cross1 = (a.x2 - a.x1) * (b.y1 - a.y1) - (a.y2 - a.y1) * (b.x1 - a.x1);
      const cross2 = (a.x2 - a.x1) * (b.y2 - a.y1) - (a.y2 - a.y1) * (b.x2 - a.x1);
      if (Math.abs(cross1) > 1 || Math.abs(cross2) > 1) continue; // 非共线
      // 投影重叠
      const ux = a.x2 - a.x1, uy = a.y2 - a.y1; const L = Math.hypot(ux, uy) || 1;
      const t = (x, y) => ((x - a.x1) * ux + (y - a.y1) * uy) / L;
      const ta1 = 0, ta2 = L, tb1 = t(b.x1, b.y1), tb2 = t(b.x2, b.y2);
      const lo = Math.max(0, Math.min(tb1, tb2)), hi = Math.min(L, Math.max(tb1, tb2));
      if (hi - lo < L - 0.5 && hi - lo < Math.abs(tb2 - tb1) - 0.5) {
        // 部分重叠：取并集
        const pts = [[a.x1, a.y1, ta1], [a.x2, a.y2, ta2], [b.x1, b.y1, tb1], [b.x2, b.y2, tb2]].sort((p, q) => p[2] - q[2]);
        const A = pts[0], B = pts[3];
        const wTry = Math.max(a.w, b.w);
        const net = a.net, layer = a.layer;
        let wUse = chordOk(net, layer, A[0], A[1], B[0], B[1], wTry) ? wTry : Math.min(a.w, b.w);
        if (!chordOk(net, layer, A[0], A[1], B[0], B[1], wUse)) continue;
        await applyMerge({ P: a, J: b, net, layer, w: wUse, x1: A[0], y1: A[1], x2: B[0], y2: B[1] });
        n++;
        break outer;
      }
    }
  }
  out.dedup += n;
  if (n === 0) break;
}

// ---------- ② DRC 残余修复：垃圾短线 → 矩形感知合并 / 缩 5mil ----------
for (let round = 1; round <= 6; round++) {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) { out.drcPassed = true; break; }
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  const byId = {};
  for (const s of segs) byId[s.id] = s;
  const treated = new Set();
  let mergedN = 0, narrowedN = 0;
  for (const v of vs) {
    for (const oid of [v.obj1, v.obj2]) {
      if (treated.has(oid)) continue;
      const S = byId[oid];
      if (!S) continue;
      const k1 = nk(S.x1, S.y1), k2 = nk(S.x2, S.y2);
      // 找邻居尝试合并（矩形感知）
      let done = false;
      if (S.len < 30) {
        const nodeMap = {};
        for (const s of segs) { (nodeMap[nk(s.x1, s.y1)] = nodeMap[nk(s.x1, s.y1)] || []).push(s); (nodeMap[nk(s.x2, s.y2)] = nodeMap[nk(s.x2, s.y2)] || []).push(s); }
        for (const [k, other] of [[k1, k2], [k2, k1]]) {
          const inc = (nodeMap[k] || []).filter(x => x.id !== S.id);
          if (inc.length !== 1) continue;
          const P = inc[0];
          const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
          const [ox, oy] = other.split(',').map(Number);
          if (nk(pOther[0], pOther[1]) === other) continue;
          if (!chordOk(P.net, P.layer, pOther[0], pOther[1], ox, oy, P.w)) continue;
          await applyMerge({ P, J: S, net: P.net, layer: P.layer, w: P.w, x1: pOther[0], y1: pOther[1], x2: ox, y2: oy });
          treated.add(S.id); treated.add(P.id);
          mergedN++; done = true;
          break;
        }
      }
      if (!done && S.w > 5) {
        await eda.pcb_PrimitiveLine.modify(S.id, { lineWidth: 5 });
        S.w = 5;
        treated.add(S.id);
        narrowedN++;
      }
    }
  }
  out.fixRounds.push({ round, violations: vs.length, merged: mergedN, narrowed: narrowedN });
  if (mergedN + narrowedN === 0) { out.stuck = vs.slice(0, 15).map(v => ({ o1: v.obj1, o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] })); break; }
}
if (!out.drcPassed) out.drcPassed = await eda.pcb_Drc.check(true, false, false);
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
