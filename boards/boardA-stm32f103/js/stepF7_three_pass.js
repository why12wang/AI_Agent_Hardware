// stepF7: 三规联修——Pass C 同链线宽统一(max→fallback min)；Pass D 锐角倒角(>45°切尖，递归≤3层)；Pass E 残余短段合并
// 障碍模型：矩形感知焊盘距离（RECT 半宽半高旋转对齐 / ELLIPSE 半径）、过孔 r12+7、异网走线 (w+w2)/2+7
const out = { passC: {}, passD: {}, passE: {} };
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
function padDist(pd, px, py) {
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
function viaAt(x, y) { return vias.some(v => Math.abs(v.x - x) < 1.5 && Math.abs(v.y - y) < 1.5); }
function chordOk(net, layer, x1, y1, x2, y2, w) {
  for (const pd of pads) {
    if (pd.net === net) continue;
    if (Math.min(padDist(pd, x1, y1), padDist(pd, x2, y2), padDist(pd, (x1 + x2) / 2, (y1 + y2) / 2)) < w / 2 + 7) return false;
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
function nodeMapBuild() {
  const m = {};
  for (const s of segs) {
    (m[nk(s.x1, s.y1)] = m[nk(s.x1, s.y1)] || []).push(s);
    (m[nk(s.x2, s.y2)] = m[nk(s.x2, s.y2)] || []).push(s);
  }
  return m;
}
async function del2Create(a, b, net, layer, w, x1, y1, x2, y2) {
  await eda.pcb_PrimitiveLine.delete([a.id, b.id]);
  await new Promise(r => setTimeout(r, 120));
  const c = await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
  const nid = c && c.getState_PrimitiveId();
  for (const z of [a, b]) { const i = segs.indexOf(z); if (i >= 0) segs.splice(i, 1); }
  const nw = { id: nid, net, layer, w, x1, y1, x2, y2 };
  nw.len = Math.hypot(x2 - x1, y2 - y1);
  segs.push(nw);
  return nw;
}

// ---------- Pass C: 同链线宽统一（宽度级联 max→fallback min，纯改宽安全） ----------
phase = 'passC';
{
  const seen = new Set(); let mixedFixed = 0;
  const nmC = nodeMapBuild();
  for (const s0 of segs) {
    if (seen.has(s0.id)) continue;
    // 沿度=2 非过孔节点双向游走成链
    const chain = [s0]; seen.add(s0.id);
    for (const dir of [0, 1]) {
      let cur = s0, endK = dir === 0 ? nk(s0.x1, s0.y1) : nk(s0.x2, s0.y2);
      for (let it = 0; it < 400; it++) {
        const inc = (nmC[endK] || []).filter(x => x.id !== cur.id && x.net === s0.net);
        if (inc.length !== 1 || viaAt(...endK.split(',').map(Number))) break;
        const nxt = inc[0];
        if (seen.has(nxt.id)) break;
        seen.add(nxt.id); chain.push(nxt);
        endK = (nk(nxt.x1, nxt.y1) === endK) ? nk(nxt.x2, nxt.y2) : nk(nxt.x1, nxt.y1);
        cur = nxt;
      }
    }
    const widths = [...new Set(chain.map(x => x.w))].sort((a, b) => b - a);
    if (widths.length > 1) {
      const tryOrder = [widths[0], widths[widths.length - 1]];
      let applied = null;
      for (const tw of tryOrder) {
        if (chain.every(x => x.w === tw || chordOk(x.net, x.layer, x.x1, x.y1, x.x2, x.y2, tw))) {
          applied = tw; break;
        }
      }
      if (applied != null) {
        for (const x of chain) {
          if (x.w !== applied) { await eda.pcb_PrimitiveLine.modify(x.id, { lineWidth: applied }); x.w = applied; }
        }
        mixedFixed++;
      }
    }
  }
  out.passC = { mixedFixed };
}

// ---------- Pass D: 锐角倒角（转向>45° 的拐点切尖，递归 ≤3 层；进焊盘末弯豁免） ----------
phase = 'passD';
{
  let chamfered = 0, skipped = 0;
  for (let depth = 0; depth < 300; depth++) {
    const nm = nodeMapBuild();
    let any = false;
    for (const k of Object.keys(nm)) {
      const inc = nm[k];
      if (inc.length !== 2) continue;
      const [P, J] = inc;
      if (P.net !== J.net || P.layer !== J.layer) continue;
      const [kx, ky] = k.split(',').map(Number);
      if (viaAt(kx, ky)) continue;
      // 进焊盘末弯豁免：J 或 P 是链端且 ≤30mil 且端点贴焊盘
      const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
      const jOther = (nk(J.x1, J.y1) === k) ? [J.x2, J.y2] : [J.x1, J.y1];
      const v1 = [kx - pOther[0], ky - pOther[1]], v2 = [jOther[0] - kx, jOther[1] - ky];
      const n1 = Math.hypot(...v1), n2 = Math.hypot(...v2);
      if (n1 < 0.01 || n2 < 0.01) continue;
      const cosA = (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2);
      const turnDeg = Math.acos(Math.max(-1, Math.min(1, cosA))) * 180 / Math.PI;
      if (turnDeg <= 45.5) continue;
      // 豁免与校验器一致：一侧为链端短线（远端节点度=1 且段长 ≤30mil）
      const endA = (nm[pOther[0] === undefined ? '' : nk(pOther[0], pOther[1])] || []).filter(x => x.id !== P.id).length === 0 && P.len <= 30.1;
      const endB = (nm[nk(jOther[0], jOther[1])] || []).filter(x => x.id !== J.id).length === 0 && J.len <= 30.1;
      if (endA || endB) { continue; }
      // 切角：距拐点 t 处两点 + 对角线
      const t = Math.max(8, Math.min(Math.min(n1, n2) * 0.6, 30));
      const a1 = [kx - v1[0] / n1 * t, ky - v1[1] / n1 * t];
      const a2 = [kx + v2[0] / n2 * t, ky + v2[1] / n2 * t];
      const w = Math.min(P.w, J.w);
      const net = P.net, layer = P.layer;
      const ok1 = chordOk(net, layer, pOther[0], pOther[1], a1[0], a1[1], P.w);
      const ok2 = chordOk(net, layer, a1[0], a1[1], a2[0], a2[1], w);
      const ok3 = chordOk(net, layer, a2[0], a2[1], jOther[0], jOther[1], J.w);
      if (!(ok1 && ok2 && ok3)) { skipped++; continue; }
      // 落盘：删 P,J → 三段
      await eda.pcb_PrimitiveLine.delete([P.id, J.id]);
      await new Promise(r => setTimeout(r, 120));
      const segsNew = [];
      for (const [sx1, sy1, sx2, sy2, sw] of [
        [pOther[0], pOther[1], a1[0], a1[1], P.w],
        [a1[0], a1[1], a2[0], a2[1], w],
        [a2[0], a2[1], jOther[0], jOther[1], J.w]]) {
        const c = await eda.pcb_PrimitiveLine.create(net, layer, sx1, sy1, sx2, sy2, sw, false);
        const nid = c && c.getState_PrimitiveId();
        const nw = { id: nid, net, layer, w: sw, x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
        nw.len = Math.hypot(sx2 - sx1, sy2 - sy1);
        segs.push(nw); segsNew.push(nw);
      }
      for (const z of [P, J]) { const i = segs.indexOf(z); if (i >= 0) segs.splice(i, 1); }
      chamfered++; any = true;
      break; // 重建 nodeMap 重扫
    }
    if (!any) break;
  }
  out.passD = { chamfered, skipped };
}

// ---------- Pass E: 残余短段合并（<20mil 度=2，障碍验算） ----------
phase = 'passE';
{
  let mergedE = 0;
  for (let round = 1; round <= 8; round++) {
    const nm = nodeMapBuild();
    let any = false;
    for (const s of segs) {
      if (s.len >= 20.1) continue;
      const k1 = nk(s.x1, s.y1), k2 = nk(s.x2, s.y2);
      for (const [k, other] of [[k1, k2], [k2, k1]]) {
        const inc = (nm[k] || []).filter(x => x.id !== s.id);
        if (inc.length !== 1) continue;
        const P = inc[0];
        const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
        const [ox, oy] = other.split(',').map(Number);
        if (nk(pOther[0], pOther[1]) === other) continue;
        if (!chordOk(P.net, P.layer, pOther[0], pOther[1], ox, oy, P.w)) continue;
        await del2Create(P, s, P.net, P.layer, P.w, pOther[0], pOther[1], ox, oy);
        mergedE++; any = true;
        break;
      }
      if (any) break;
    }
    if (!any) break;
  }
  out.passE = { mergedE };
}

// ---------- Pass F: DRC 收尾修复——违例线段优先合并（矩形感知），失败则整链缩 5mil（保同链同宽） ----------
phase = 'passF';
{
  async function runOf(seg) {
    const chain = [seg]; const seen2 = new Set([seg.id]);
    for (const dir of [0, 1]) {
      let cur = seg;
      let endK = dir === 0 ? nk(seg.x1, seg.y1) : nk(seg.x2, seg.y2);
      for (let it = 0; it < 400; it++) {
        const nm2 = nodeMapBuild();
        const inc = (nm2[endK] || []).filter(x => x.id !== cur.id && x.net === seg.net);
        if (inc.length !== 1 || viaAt(...endK.split(',').map(Number))) break;
        const nxt = inc[0];
        if (seen2.has(nxt.id)) break;
        seen2.add(nxt.id); chain.push(nxt);
        endK = (nk(nxt.x1, nxt.y1) === endK) ? nk(nxt.x2, nxt.y2) : nk(nxt.x1, nxt.y1);
        cur = nxt;
      }
    }
    return chain;
  }
  const repairRounds = [];
  for (let round = 1; round <= 8; round++) {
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
        // 优先：垃圾短线合并（矩形感知）
        let done = false;
        if (S.len < 30) {
          const nm2 = nodeMapBuild();
          const k1 = nk(S.x1, S.y1), k2 = nk(S.x2, S.y2);
          for (const [k, other] of [[k1, k2], [k2, k1]]) {
            const inc = (nm2[k] || []).filter(x => x.id !== S.id);
            if (inc.length !== 1) continue;
            const P = inc[0];
            const pOther = (nk(P.x1, P.y1) === k) ? [P.x2, P.y2] : [P.x1, P.y1];
            const [ox, oy] = other.split(',').map(Number);
            if (nk(pOther[0], pOther[1]) === other) continue;
            if (!chordOk(P.net, P.layer, pOther[0], pOther[1], ox, oy, P.w)) continue;
            await del2Create(P, S, P.net, P.layer, P.w, pOther[0], pOther[1], ox, oy);
            treated.add(S.id); treated.add(P.id);
            mergedN++; done = true;
            break;
          }
        }
        if (!done) {
          // 整链缩 5mil（同链同宽，W1 不破）
          const chain = await runOf(S);
          for (const x of chain) {
            if (x.w > 5) { await eda.pcb_PrimitiveLine.modify(x.id, { lineWidth: 5 }); x.w = 5; }
          }
          for (const x of chain) treated.add(x.id);
          narrowedN++;
        }
      }
    }
    repairRounds.push({ round, violations: vs.length, merged: mergedN, runNarrowed: narrowedN });
    if (mergedN + narrowedN === 0) { out.repairStuck = vs.slice(0, 15).map(v => ({ o1: v.obj1, o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] })); break; }
  }
  out.passF = { repairRounds };
}

phase = 'finalDrc';
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
} catch (e) { out.err = String(e); out.phase = phase; return out; }
