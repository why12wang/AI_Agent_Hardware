const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = [];
for (const id of ["bed9d5426a0642b6", "146524ec1dc3ab1f"]) {
  const o = await eda.pcb_PrimitiveLine.get([id]);
  if (!o) { out.push({ id, missing: true }); continue; }
  const s = o[0] || o;
  const rec = {
    id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(),
    x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY()
  };
  // 同网同层附近线段（找断点邻居）
  const near = [];
  for (const id2 of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    if (id2 === id) continue;
    const o2 = await eda.pcb_PrimitiveLine.get([id2]); if (!o2) continue;
    const t = o2[0] || o2;
    if ((await t.getState_Net()) !== rec.net || (await t.getState_Layer()) !== rec.layer) continue;
    const x1 = await t.getState_StartX(), y1 = await t.getState_StartY(), x2 = await t.getState_EndX(), y2 = await t.getState_EndY();
    for (const [ex, ey] of [[rec.x1, rec.y1], [rec.x2, rec.y2]]) {
      for (const [nx, ny] of [[x1, y1], [x2, y2]]) {
        const d = Math.hypot(nx - ex, ny - ey);
        if (d < 60) near.push({ id: id2, d: +d.toFixed(1), at: [nx, ny], seg: [x1, y1, x2, y2], w: await t.getState_LineWidth() });
      }
    }
  }
  rec.near = near;
  out.push(rec);
}
return out;
