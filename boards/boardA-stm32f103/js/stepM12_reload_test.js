// stepM12: 验证——重载文档后铺铜是否连通过孔/焊盘（连通性回灌测试）
await eda.dmt_EditorControl.closeDocument();
await new Promise(r => setTimeout(r, 2500));
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
const passed = await eda.pcb_Drc.check(true, false, false);
let n = 0, types = {};
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  n = vs.length;
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
}
return { drcAfterReload: n, types };
