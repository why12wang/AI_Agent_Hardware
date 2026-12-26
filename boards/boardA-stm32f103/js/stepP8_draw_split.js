// stepP8: 在 L16 内电层画分割闭合折线（V1 VBUS入口区 / V2 VBUS右列区）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const v1 = [[70, 70], [720, 70], [720, 440], [70, 440]];
const v2 = [[1190, 480], [1400, 480], [1400, 1930], [1190, 1930]];
for (const [tag, pts] of [['V1', v1], ['V2', v2]]) {
  try {
    const r = await eda.pcb_PrimitivePolyline.create('', 16, pts, 20, true);
    out[tag] = ser(r);
  } catch (e) {
    // 变体1：扁平数组
    try {
      const flat = pts.flat();
      const r = await eda.pcb_PrimitivePolyline.create('', 16, flat, 20, true);
      out[tag + '_flat'] = ser(r);
    } catch (e2) { out[tag + '_err'] = String(e) + ' | flat:' + String(e2); }
  }
}
await new Promise(r => setTimeout(r, 500));
// 重建，看 LAYER_FILL 分区结构
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
out.rebuildCount = (rb || []).length;
await new Promise(r => setTimeout(r, 1500));
out.saved = await eda.pcb_Document.save();
return out;
