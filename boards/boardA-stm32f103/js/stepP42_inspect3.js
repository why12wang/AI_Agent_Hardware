const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = [];
for (const id of ["51c520a1a056dc21", "73e6509f91fb4260"]) {
  const o = await eda.pcb_PrimitiveLine.get([id]);
  if (!o) { out.push({ id, missing: true }); continue; }
  const s = o[0] || o;
  const rec = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  // 两层端点附近 15mil 内的过孔
  rec.viasNear = [];
  for (const vid of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
    const vo = await eda.pcb_PrimitiveVia.get([vid]); if (!vo) continue;
    const v = vo[0] || vo;
    const vx = await v.getState_X(), vy = await v.getState_Y();
    for (const [ex, ey] of [[rec.x1, rec.y1], [rec.x2, rec.y2]]) {
      const d = Math.hypot(vx - ex, vy - ey);
      if (d < 15) rec.viasNear.push({ vid, net: await v.getState_Net(), x: vx, y: vy, d: +d.toFixed(1) });
    }
  }
  out.push(rec);
}
return out;
