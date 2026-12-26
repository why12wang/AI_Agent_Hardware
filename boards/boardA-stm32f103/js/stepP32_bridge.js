// stepP32: PA2 断链修复——恢复焊盘引出段 + 桥接 (110.629,599.211)→(527.951,597.24)，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1000));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, v: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  return { n: (d.violations || []).length, v: d.violations || [] };
}
const out = {};
// 1) 恢复焊盘引出段（上一步误删，146524ec 同坐标重建）
await eda.pcb_PrimitiveLine.create('PA2', 2, 110.629, 599.211, 69.2905, 599.211, 5, false);
await new Promise(r => setTimeout(r, 200));
// 2) 桥接断口
const br = await eda.pcb_PrimitiveLine.create('PA2', 2, 110.629, 599.211, 527.951, 597.2425, 5, false);
const brid = br && (br.primitiveId || (br.value && br.value.primitiveId));
await new Promise(r => setTimeout(r, 200));
const after = await drcN();
out.after = after.n;
out.remaining = after.v;
if (after.n > 0) {
  // 还原：删桥接
  if (brid) await eda.pcb_PrimitiveLine.delete([brid]);
  await new Promise(r => setTimeout(r, 200));
  out.revertedBridge = true;
  out.final = (await drcN()).n;
} else {
  out.final = 0;
  out.saved = await eda.pcb_Document.save();
}
return out;
