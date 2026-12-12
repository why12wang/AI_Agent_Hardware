// stepB7a: 回读违规走线的网络与坐标，判断删除+手布方案
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const ids = ['d566456059f2f2ab','eaa4da3c5e10ade6','a59665b6935108b7','aaacab826c53fc62','e240a3709917d09f','909fa6b068dc0f38','526bc1f71d6f8ad7','3228eae21c5c4f35'];
const lines = await eda.pcb_PrimitiveLine.get(ids);
const out = [];
for (const l of lines) {
  out.push({
    id: l.getState_PrimitiveId(),
    net: l.getState_Net ? l.getState_Net() : null,
    layer: l.getState_Layer ? l.getState_Layer() : null,
    width: l.getState_LineWidth ? l.getState_LineWidth() : null,
    poly: l.getState_Polyline ? l.getState_Polyline() : (l.getState_Polygon ? l.getState_Polygon() : null)
  });
}
return out;
