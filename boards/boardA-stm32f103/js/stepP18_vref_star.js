// stepP18: VREF_3V3 星形化——hub=U5 输出焊盘；向各负载焊盘加直达短线（DRC 门禁，违规即删），
// 再对旧链路段分块门禁瘦身（删前备份坐标，违规即整块还原）。DRC 是唯一真值。
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { shortcuts: [], thinned: [], restored: [] };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1500));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const q = await eda.pcb_Primitive.findPrimitives({ net: 'VREF_3V3' });
const items = (q && q.items) || [];
const pads = items.filter(it => it.type === 'Pad');
const lines = items.filter(it => it.type === 'Line' || it.type === 'Trace');
out.recon = { pads: pads.length, lines: lines.length, vias: items.length - pads.length - lines.length };
const padXY = [];
for (const it of pads) {
  const g = await eda.pcb_PrimitivePad.get([it.primitiveId]);
  const s = (g && (g[0] || g));
  if (s && s.getState_X !== undefined) padXY.push({ id: it.primitiveId, x: await s.getState_X(), y: await s.getState_Y() });
  else padXY.push({ id: it.primitiveId, x: (it.bbox.left + it.bbox.right) / 2, y: (it.bbox.top + it.bbox.bottom) / 2 });
}
padXY.sort((a, b) => Math.hypot(a.x - 1587, a.y - 1199) - Math.hypot(b.x - 1587, b.y - 1199));
const hub = padXY[0];
out.hub = hub;
const newIds = new Set();
const base = await drcN();
out.base = base;
for (const pd of padXY.slice(1)) {
  const r = await eda.pcb_PrimitiveLine.create('VREF_3V3', 1, hub.x, hub.y, pd.x, pd.y, 10, false);
  let nid = r && (r.primitiveId || (r.value && r.value.primitiveId));
  if (!nid) {
    const fq = await eda.pcb_Primitive.findPrimitives({ net: 'VREF_3V3', types: ['Line'] });
    const cand = (fq.items || []).filter(it => Math.abs(it.bbox.left - Math.min(hub.x, pd.x)) < 2 && Math.abs(it.bbox.right - Math.max(hub.x, pd.x)) < 2);
    nid = cand.length ? cand[cand.length - 1].primitiveId : null;
  }
  await new Promise(r2 => setTimeout(r2, 250));
  const n = await drcN();
  if (n > base && nid) {
    await eda.pcb_PrimitiveLine.delete([nid]);
    await new Promise(r2 => setTimeout(r2, 250));
    out.shortcuts.push({ pad: pd.id, kept: false });
  } else {
    if (nid) newIds.add(nid);
    out.shortcuts.push({ pad: pd.id, kept: true, id: nid });
  }
}
// 旧链路段：先备份完整坐标，再分块门禁删
const oldSegs = [];
for (const it of lines) {
  if (newIds.has(it.primitiveId)) continue;
  const g = await eda.pcb_PrimitiveLine.get([it.primitiveId]);
  const s = (g && (g[0] || g));
  if (!s) continue;
  oldSegs.push({ id: it.primitiveId, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY(), len: Math.hypot((await s.getState_EndX()) - (await s.getState_StartX()), (await s.getState_EndY()) - (await s.getState_StartY())) });
}
oldSegs.sort((a, b) => b.len - a.len);
const CHUNK = 5;
for (let i = 0; i < oldSegs.length && i < 50; i += CHUNK) {
  const chunk = oldSegs.slice(i, i + CHUNK);
  await eda.pcb_PrimitiveLine.delete(chunk.map(s => s.id));
  await new Promise(r2 => setTimeout(r2, 250));
  const n = await drcN();
  if (n > base) {
    for (const s of chunk) {
      await eda.pcb_PrimitiveLine.create('VREF_3V3', s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    }
    await new Promise(r2 => setTimeout(r2, 250));
    out.restored.push(...chunk.map(s => s.id));
  } else {
    out.thinned.push(...chunk.map(s => s.id));
  }
}
out.final = await drcN();
out.saved = await eda.pcb_Document.save();
return out;
