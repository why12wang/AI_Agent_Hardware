// stepP10: 重画 V2 分割（先删旧 V2 折线→重建→重画→重建）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const q = await eda.pcb_Primitive.findPrimitives({ layers: [16], types: ['Polyline'] });
const polys = (q && q.items) || [];
out.found = polys.map(it => ({ id: it.primitiveId, b: it.bbox }));
// 找 V2（bbox 在 x~1180-1410, y~470-1940）
const v2 = polys.find(it => it.bbox && Math.abs(it.bbox.left - 1180) < 20 && it.bbox.top > 1900);
if (v2) {
  await eda.pcb_PrimitivePolyline.delete([v2.primitiveId]);
  out.deleted = v2.primitiveId;
  await new Promise(r => setTimeout(r, 300));
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1200));
// 重画 V2
const poly = eda.pcb_MathPolygon.createPolygon([1190, 480, 'L', 1400, 480, 1400, 1930, 1190, 1930, 1190, 480]);
const r = await eda.pcb_PrimitivePolyline.create('', 16, poly, 20, true);
out.created = ser(r);
await new Promise(r => setTimeout(r, 300));
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  out.drcCount = (d.violations || []).length;
}
out.saved = await eda.pcb_Document.save();
return out;
