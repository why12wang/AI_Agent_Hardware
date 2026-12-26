// stepN7: 内电层重建后探区块对象 + DRC 现状
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
try { out.rebuilt = ser(await eda.pcb_PrimitivePour.rebuildAllCopperRegions()); } catch (e) { out.rebuildErr = String(e); }
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
await new Promise(r => setTimeout(r, 2500));
for (const ns of ['pcb_PrimitiveRegion', 'pcb_PrimitivePoured', 'pcb_PrimitivePour', 'pcb_PrimitiveFill']) {
  try {
    const ids = await eda[ns].getAllPrimitiveId();
    out[ns] = { count: ids ? ids.length : 0, sample: (ids || []).slice(0, 6) };
  } catch (e) { out[ns] = 'ERR'; }
}
// Region API 能力
out.regionApi = {};
for (const m of ['create', 'modify', 'delete', 'get', 'getAll']) {
  try { out.regionApi[m] = typeof eda.pcb_PrimitiveRegion[m]; } catch (e) { out.regionApi[m] = 'ERR'; }
}
// 看有没有平面/区块专用 API
out.planeish = Object.keys(eda).filter(k => /plane|region|pour/i.test(k));
// DRC 现状
await new Promise(r => setTimeout(r, 1500));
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
