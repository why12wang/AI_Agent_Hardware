const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
const passed = await eda.pcb_Drc.check(true, false, false);
if (passed) return { n: 0 };
const d = await eda.pcb_Drc.checkDetailed();
const vs = (d.violations || []).map(v => ({
  t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)],
  o1: v.obj1, o1t: v.obj1Type, o2: v.obj2, o2t: v.obj2Type
}));
// 附近线段：把违例点 ±30mil 的线段/过孔列出来辅助定位
const near = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  for (const v of vs) {
    const [vx, vy] = v.at;
    const d1 = Math.hypot(x1 - vx, y1 - vy), d2 = Math.hypot(x2 - vx, y2 - vy);
    if (Math.min(d1, d2) < 40) near.push({ v: v.at, id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), p: [x1, y1, x2, y2] });
  }
}
return { n: vs.length, vs, near: near.slice(0, 20) };
