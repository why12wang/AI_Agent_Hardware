// stepB12a: 读两条相碰走线的几何与网络
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const ids = ['b3ee15510cc98b70', '1c1ac5487bf24397'];
const lines = await eda.pcb_PrimitiveLine.get(ids);
const out = lines.map(l => ({ id: l.getState_PrimitiveId(), net: l.getState_Net(), layer: l.getState_Layer(),
  sx: l.getState_StartX(), sy: l.getState_StartY(), ex: l.getState_EndX(), ey: l.getState_EndY(), w: l.getState_LineWidth() }));

// 同区域其它走线，看清两条线各自连接的拓扑
const allIds = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const all = await eda.pcb_PrimitiveLine.get(allIds);
const zone = all.filter(l => {
  const sx = l.getState_StartX(), sy = l.getState_StartY(), ex = l.getState_EndX(), ey = l.getState_EndY();
  return Math.min(sx, ex) < 320 && Math.max(sx, ex) > 60 && Math.min(sy, ey) < 470 && Math.max(sy, ey) > 280;
}).map(l => ({ id: l.getState_PrimitiveId(), net: l.getState_Net(), layer: l.getState_Layer(),
  sx: Math.round(l.getState_StartX()), sy: Math.round(l.getState_StartY()), ex: Math.round(l.getState_EndX()), ey: Math.round(l.getState_EndY()) }));
return { pair: out, zone };
