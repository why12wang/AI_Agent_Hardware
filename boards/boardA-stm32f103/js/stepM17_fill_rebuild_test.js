// stepM17: 决定性测试——逐层/逐个重建铺铜填充后，69 个 No Connection 是否清除（铺铜连通性验证）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
async function drcN() {
  await new Promise(r => setTimeout(r, 2000));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
out.base = await drcN();
// 尝试1：逐个铺铜 rebuildCopperRegions
const pourIds = await eda.pcb_PrimitivePour.getAllPrimitiveId();
try { out.rebuildEach = await eda.pcb_PrimitivePour.rebuildCopperRegions(pourIds); } catch (e) { out.rebuildEach = 'ERR:' + e.message; }
await new Promise(r => setTimeout(r, 2500));
out.afterEach = await drcN();
// 尝试2：逐层 rebuildCopperRegionsByLayer
for (const L of [1, 2, 15, 16]) {
  try { await eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer(L); } catch (e) { out['layerErr' + L] = String(e); }
}
await new Promise(r => setTimeout(r, 2500));
out.afterByLayer = await drcN();
return out;
