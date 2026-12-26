// stepP9: 用 MathPolygon 画 L16 分割闭合折线（V1/V2 VBUS 区）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const shapes = {
  V1: [70, 70, 'L', 720, 70, 720, 440, 70, 440, 70, 70],
  V2: [1190, 480, 'L', 1400, 480, 1400, 1930, 1190, 1930, 1190, 480],
};
for (const [tag, arr] of Object.entries(shapes)) {
  try {
    const poly = eda.pcb_MathPolygon.createPolygon(arr);
    const r = await eda.pcb_PrimitivePolyline.create('', 16, poly, 20, true);
    out[tag] = ser(r);
  } catch (e) { out[tag + '_err'] = String(e); }
}
await new Promise(r => setTimeout(r, 500));
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
out.rebuildCount = (rb || []).length;
// 找分割折线图元确认
const q = await eda.pcb_Primitive.findPrimitives({ layers: [16], types: ['Polyline'] });
out.polys = ((q && q.items) || []).map(it => ({ id: it.primitiveId, b: it.bbox }));
await new Promise(r => setTimeout(r, 1200));
out.saved = await eda.pcb_Document.save();
return out;
