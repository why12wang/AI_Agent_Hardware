// stepN19: 最终验证——重建+DRC+存盘，确认内电层网络与连通状态
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
try {
  const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  out.rebuildItems = (rb || []).length;
} catch (e) { out.rebuildErr = String(e); }
await new Promise(r => setTimeout(r, 2500));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.drcCount = vs.length;
  const types = {};
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
  out.types = types;
  out.sample = vs.slice(0, 8).map(v => ({ t: v.errorType, d: (v.description || '').slice(0, 120) }));
}
out.saved = await eda.pcb_Document.save();
return out;
