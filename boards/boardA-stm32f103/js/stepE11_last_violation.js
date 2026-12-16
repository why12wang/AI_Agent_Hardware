// stepE11: 残余 1 条违例详查
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
await eda.pcb_Drc.check(true, false, false);
const d = await eda.pcb_Drc.checkDetailed();
out.total = d.totalCount;
out.violations = (d.violations || []).map(v => ({
  g: v.globalIndex, t1: v.obj1Type, o1: v.obj1, t2: v.obj2Type, o2: v.obj2,
  d: Math.round(v.minDistance * 1000) / 1000, c: Math.round(v.clearance * 1000) / 1000,
  at: [Math.round(v.position.x), Math.round(v.position.y)]
}));
for (const vid of ['401556b7c8bbc043']) {
  const o = await eda.pcb_PrimitiveLine.get([vid]);
  if (o) { const s = o[0] || o; out.line = { id: vid, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() }; }
}
return out;
