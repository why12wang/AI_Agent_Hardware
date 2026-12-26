// stepL11: 查违规对象 + 新建 SWDIO 段现状
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { objs: [], swdio: [] };
for (const tid of ['f6f1e11c2df212d4', '73bdb565fbbebb7d']) {
  const o = await eda.pcb_PrimitiveLine.get([tid]);
  if (o) {
    const s = o[0] || o;
    out.objs.push({ id: tid, type: 'line', net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round((await s.getState_StartX()) * 100) / 100, Math.round((await s.getState_StartY()) * 100) / 100, Math.round((await s.getState_EndX()) * 100) / 100, Math.round((await s.getState_EndY()) * 100) / 100] });
    continue;
  }
  const v = await eda.pcb_PrimitiveVia.get([tid]);
  if (v) {
    const s = v[0] || v;
    out.objs.push({ id: tid, type: 'via', net: await s.getState_Net(), p: [Math.round((await s.getState_X()) * 100) / 100, Math.round((await s.getState_Y()) * 100) / 100] });
    continue;
  }
  const pd = await eda.pcb_PrimitivePad.get([tid]);
  if (pd) {
    const s = pd[0] || pd;
    out.objs.push({ id: tid, type: 'pad', net: await s.getState_Net(), p: [Math.round((await s.getState_X()) * 100) / 100, Math.round((await s.getState_Y()) * 100) / 100], pad: s.pad });
    continue;
  }
  out.objs.push({ id: tid, type: 'unknown' });
}
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'SWDIO') continue;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  if (y1 > 700 && y1 < 830 || y2 > 700 && y2 < 830) out.swdio.push({ id, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [Math.round(x1 * 100) / 100, Math.round(y1 * 100) / 100, Math.round(x2 * 100) / 100, Math.round(y2 * 100) / 100] });
}
return out;
