// stepE4: Y1 焊盘几何细查（TH/SMD、e14 是什么）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
const y1id = 'abb5947d5814c5b7';
const o = await eda.pcb_PrimitiveComponent.get([y1id]);
const s = o[0] || o;
out.y1 = { x: await s.getState_X(), y: await s.getState_Y(), desig: await s.getState_Designator ? await s.getState_Designator() : '?' };
out.y1pads = [];
const pl = await s.getState_Pads();
for (const pd of pl) {
  const po = await eda.pcb_PrimitivePad.get(y1id + pd.primitiveId);
  const ps = po[0] || po;
  out.y1pads.push({
    short: pd.primitiveId, net: pd.net, num: pd.padNumber,
    x: await ps.getState_X(), y: await ps.getState_Y(),
    pad: await ps.getState_Pad(), hole: await ps.getState_Hole()
  });
}
// 顺带 C1/C2 网络名核对 + U1 顶排 OSC 焊盘
const c2 = await eda.pcb_PrimitiveComponent.get(['94ae190589792c85']);
const s2 = c2[0] || c2;
out.c2pads = [];
for (const pd of await s2.getState_Pads()) {
  const po = await eda.pcb_PrimitivePad.get('94ae190589792c85' + pd.primitiveId);
  const ps = po[0] || po;
  out.c2pads.push({ short: pd.primitiveId, net: pd.net, num: pd.padNumber, x: await ps.getState_X(), y: await ps.getState_Y(), pad: await ps.getState_Pad(), hole: await ps.getState_Hole() });
}
return out;
