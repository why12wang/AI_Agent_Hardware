// stepM21: 3V3 平面落孔——沿 3V3 走线采样净空点，拆线为两段+落 12/24 过孔到内层2(3V3平面)，逐孔 DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { placed: [], tried: 0, rejected: 0 };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1500));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
function ptSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  SEGS.push({ id, net, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  VIAS.push({ net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const shp = s.pad; const w = shp && shp[1] || 30, h = shp && shp[2] || 30;
  PADS.push({ net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), r: Math.sqrt(w * w + h * h) / 2 + 2, tht: !!s.hole });
}
out.loaded = { segs: SEGS.length, vias: VIAS.length, pads: PADS.length };
const base = await drcN();
out.base = base;
function clearFor(px, py) {
  // 过孔 dia24/hole12 净空（实测校准）
  for (const s of SEGS) {
    if (s.net === '3V3') continue;
    if (ptSeg(px, py, s.x1, s.y1, s.x2, s.y2) < 18 + s.w / 2) return false;
  }
  for (const v of VIAS) {
    if (v.net === '3V3') continue;
    if (Math.hypot(v.x - px, v.y - py) < 32) return false;
  }
  for (const pd of PADS) {
    if (pd.net === '3V3') continue;
    if (Math.hypot(pd.x - px, pd.y - py) < 18 + pd.r) return false;
  }
  if (px < 40 || py < 40 || px > 1910 || py > 1910) return false;
  return true;
}
// 候选点：3V3 段上每 30mil 采样（距端点≥18mil 的内点），按到最近 3V3 焊盘距离升序
const p3 = PADS.filter(pd => pd.net === '3V3');
const cands = [];
for (const s of SEGS) {
  if (s.net !== '3V3') continue;
  const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  if (len < 40) continue;
  const ux = (s.x2 - s.x1) / len, uy = (s.y2 - s.y1) / len;
  for (let d = 18; d <= len - 18; d += 30) {
    const px = s.x1 + ux * d, py = s.y1 + uy * d;
    if (!clearFor(px, py)) continue;
    let near = 1e9;
    for (const pd of p3) near = Math.min(near, Math.hypot(pd.x - px, pd.y - py));
    cands.push({ seg: s, px: Math.round(px * 100) / 100, py: Math.round(py * 100) / 100, near });
  }
}
cands.sort((a, b) => a.near - b.near);
out.candCount = cands.length;
const chosen = [];
for (const c of cands) {
  if (chosen.length >= 16) break;
  if (chosen.some(q => Math.hypot(q.px - c.px, q.py - c.py) < 50)) continue;
  chosen.push(c);
}
out.chosen = chosen.length;
// 逐个：拆线→落孔→门禁；失败即还原
for (const c of chosen) {
  out.tried++;
  const s = c.seg;
  await eda.pcb_PrimitiveLine.delete([s.id]);
  await new Promise(r => setTimeout(r, 120));
  const a1 = await eda.pcb_PrimitiveLine.create('3V3', s.layer, s.x1, s.y1, c.px, c.py, s.w, false);
  const a2 = await eda.pcb_PrimitiveLine.create('3V3', s.layer, c.px, c.py, s.x2, s.y2, s.w, false);
  const via = await eda.pcb_PrimitiveVia.create('3V3', c.px, c.py, 12, 24);
  await new Promise(r => setTimeout(r, 120));
  const n = await drcN();
  if (n > base) {
    const id1 = a1 && a1.getState_PrimitiveId ? a1.getState_PrimitiveId() : (a1 && a1[0] && a1[0].getState_PrimitiveId ? a1[0].getState_PrimitiveId() : null);
    const id2 = a2 && a2.getState_PrimitiveId ? a2.getState_PrimitiveId() : (a2 && a2[0] && a2[0].getState_PrimitiveId ? a2[0].getState_PrimitiveId() : null);
    const idv = via && via.getState_PrimitiveId ? via.getState_PrimitiveId() : (via && via[0] && via[0].getState_PrimitiveId ? via[0].getState_PrimitiveId() : null);
    const del = [id1, id2].filter(Boolean);
    if (del.length) { try { await eda.pcb_PrimitiveLine.delete(del); } catch (e) {} }
    if (idv) { try { await eda.pcb_PrimitiveVia.delete([idv]); } catch (e) {} }
    // 还原原段
    await eda.pcb_PrimitiveLine.create('3V3', s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    await new Promise(r => setTimeout(r, 120));
    out.rejected++;
  } else {
    out.placed.push([c.px, c.py]);
    // 更新内存段表：s 拆成两段
    const i = SEGS.indexOf(s);
    if (i >= 0) {
      SEGS.splice(i, 1,
        { id: 'x1', net: '3V3', layer: s.layer, w: s.w, x1: s.x1, y1: s.y1, x2: c.px, y2: c.py },
        { id: 'x2', net: '3V3', layer: s.layer, w: s.w, x1: c.px, y1: c.py, x2: s.x2, y2: s.y2 });
    }
    VIAS.push({ net: '3V3', x: c.px, y: c.py });
  }
}
const finalN = await drcN();
out.final = finalN;
out.result = finalN <= base ? 'OK-已存盘' : 'FINAL-EXCEEDED';
await eda.pcb_Document.save();
return out;
