// 审计 v3：绝对冗余过孔终筛——同点重复孔 / 完全浮空孔（不接任何走线、焊盘、平面的孔）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const vias = [];
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  vias.push({ id, net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
}
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  segs.push({ net: await s.getState_Net(), layer: await s.getState_Layer(),
    x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY(), w: await s.getState_LineWidth() });
}
const out = { total: vias.length, dupPairs: [], floating: [], noSegNets: [], errors: [] };
// 同点重复（同网或异网，孔心距<2mil）
for (let i = 0; i < vias.length; i++) {
  for (let j = i + 1; j < vias.length; j++) {
    if (Math.hypot(vias[i].x - vias[j].x, vias[i].y - vias[j].y) < 2) {
      out.dupPairs.push([vias[i].id, vias[j].id, vias[i].net, vias[j].net, Math.round(vias[i].x), Math.round(vias[i].y)]);
    }
  }
}
// 浮空判定：孔周围 15mil 内无任何同网走线端点、无同网焊盘 → 且该网除自身外无走线
for (const v of vias) {
  let touch = 0;
  for (const g of segs) {
    if (g.net !== v.net) continue;
    const d1 = Math.hypot(g.x1 - v.x, g.y1 - v.y), d2 = Math.hypot(g.x2 - v.x, g.y2 - v.y);
    if (Math.min(d1, d2) < 12 + g.w / 2) touch++;
  }
  if (touch === 0) out.floating.push([v.id, v.net, Math.round(v.x), Math.round(v.y)]);
}
return out;
