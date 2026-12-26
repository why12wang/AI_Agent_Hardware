// stepN13: 重开文档→重建铜皮→DRC→存盘，验证内电层网络改动是否保留
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
// 重建铜皮（内电层按负片语义重算）
try {
  const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  const l15 = (rb || []).find(x => x.layer === 15 && x.primitiveType === 'Poured');
  const l16 = (rb || []).find(x => x.layer === 16 && x.primitiveType === 'Poured');
  out.fill15 = !!l15; out.fill16 = !!l16;
} catch (e) { out.rebuildErr = String(e); }
await new Promise(r => setTimeout(r, 2500));
// DRC
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.drcCount = vs.length;
  const types = {};
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
  out.types = types;
}
// 存盘
out.saved = await eda.pcb_Document.save();
return out;
