const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
const o = await eda.pcb_PrimitiveLine.get(["e7f05d8bd98f9d1a"]);
if (o) {
  const s = o[0] || o;
  out.track = { net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
}
const op = await eda.pcb_PrimitivePad.get(["a41e5a1147a45133e8"]);
if (op) {
  const s = op[0] || op;
  out.pad = { net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), w: await s.getState_Width(), h: await s.getState_Height(), shape: await s.getState_Shape ? await s.getState_Shape() : null };
}
// 该 track 两端邻居（同网同层）
if (out.track) {
  const near = [];
  const rec = out.track;
  for (const id2 of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    if (id2 === "e7f05d8bd98f9d1a") continue;
    const o2 = await eda.pcb_PrimitiveLine.get([id2]); if (!o2) continue;
    const t = o2[0] || o2;
    if ((await t.getState_Net()) !== rec.net || (await t.getState_Layer()) !== rec.layer) continue;
    const x1 = await t.getState_StartX(), y1 = await t.getState_StartY(), x2 = await t.getState_EndX(), y2 = await t.getState_EndY();
    for (const [ex, ey] of [[rec.x1, rec.y1], [rec.x2, rec.y2]]) {
      for (const [nx, ny] of [[x1, y1], [x2, y2]]) {
        const d = Math.hypot(nx - ex, ny - ey);
        if (d < 5) near.push({ id: id2, d: +d.toFixed(2), at: [nx, ny] });
      }
    }
  }
  out.near = near;
}
return out;
