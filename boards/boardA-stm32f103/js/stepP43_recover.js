// stepP43: 关文档不保存→重开，恢复到最后存盘态（stepP38 后 DRC 0），并核 DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
await eda.dmt_EditorControl.closeDocument(pcbUuid);
await new Promise(r => setTimeout(r, 800));
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const passed = await eda.pcb_Drc.check(true, false, false);
let n = 0, v = [];
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  v = d.violations || [];
  n = v.length;
}
// 过孔计数
const vias = await eda.pcb_PrimitiveVia.getAllPrimitiveId();
return { reopened: true, drcPassed: passed, drcN: n, detail: v.slice(0, 5), viaCount: vias.length };
