// stepP22: 探针——统计剩余短段与 DRC 状态，判断 stepP21 是否仍在跑/跑到哪
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
let n5 = 0, n512 = 0, total = 0;
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  const w = await s.getState_LineWidth();
  const len = Math.hypot(x2 - x1, y2 - y1);
  total++;
  if (len < 5) n5++;
  else if (len < Math.max(12, w)) n512++;
}
out.total = total; out.stub = n5; out.short = n512;
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  out.drcCount = (d.violations || []).length;
}
return out;
