// stepP12: 删除 T1 测试环 → 重建（V1+V2 双 moat 生效）→ 存盘
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
const q = await eda.pcb_Primitive.findPrimitives({ layers: [16], types: ['Polyline'] });
const polys = (q && q.items) || [];
out.found = polys.map(it => ({ id: it.primitiveId, b: it.bbox }));
const t1 = polys.find(it => it.bbox && Math.abs(it.bbox.left - 50) < 15 && it.bbox.bottom > 1690 && it.bbox.bottom < 1810);
if (t1) {
  await eda.pcb_PrimitivePolyline.delete([t1.primitiveId]);
  out.deleted = t1.primitiveId;
  await new Promise(r => setTimeout(r, 800));
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.drcCount = vs.length;
  const byType = {};
  vs.forEach(v => byType[v.errorType] = (byType[v.errorType] || 0) + 1);
  out.types = byType;
}
out.saved = await eda.pcb_Document.save();
await new Promise(r => setTimeout(r, 1200));
out.saved2 = await eda.pcb_Document.save();
return out;
