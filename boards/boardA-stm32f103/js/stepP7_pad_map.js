// stepP7: 电源网焊盘/过孔分布图（分割设计依据）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ctr(b) { return [Math.round((b.left + b.right) / 2), Math.round((b.top + b.bottom) / 2)]; }
for (const net of ['3V3', 'VREF_3V3', 'GND', 'VBUS', 'VREF_ADJ']) {
  const r = await eda.pcb_Primitive.findPrimitives({ net });
  const items = (r && r.items) || [];
  const pads = items.filter(it => it.type === 'ComponentPad').map(it => {
    const c = ctr(it.bbox);
    return { d: it.designator, x: c[0], y: c[1] };
  });
  const vias = items.filter(it => it.type === 'Via').map(it => { const c = ctr(it.bbox); return { x: c[0], y: c[1] }; });
  const lineLayers = {};
  for (const it of items.filter(i => i.type === 'Line')) lineLayers[it.layerId] = (lineLayers[it.layerId] || 0) + 1;
  out[net] = { pads, viaCount: vias.length, vias, lineLayers };
}
return out;
