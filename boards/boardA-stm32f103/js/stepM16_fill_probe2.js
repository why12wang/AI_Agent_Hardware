// stepM16: 决定性实验——重建铺铜后 POURED 填充是否存在 + DRC 是否清零（判连通引擎是否认铺铜）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));
try {
  const pid = await eda.pcb_PrimitivePoured.getAllPrimitiveId();
  out.pouredCount = pid ? pid.length : 0;
} catch (e) { out.pouredErr = String(e); }
// 各铺铜现状
const pourIds = await eda.pcb_PrimitivePour.getAllPrimitiveId();
out.pours = [];
for (const id of pourIds) {
  const g = await eda.pcb_PrimitivePour.get([id]);
  const o = g[0];
  out.pours.push({ id, net: await o.getState_Net(), layer: await o.getState_Layer(), preserveSilos: await o.getState_PreserveSilos(), fill: await o.getState_PourFillMethod() });
}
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
return out;
