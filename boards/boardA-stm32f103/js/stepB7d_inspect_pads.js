// stepB7d: 读 J1 的焊盘/槽孔几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const j1 = await eda.pcb_PrimitiveComponent.get('5f3145f4f133585d');
const pads = j1.getState_Pads();
const out = [];
for (const pd of pads) {
  const item = { type: pd.getState_PrimitiveType ? pd.getState_PrimitiveType() : null,
                 id: pd.getState_PrimitiveId ? pd.getState_PrimitiveId() : null };
  for (const g of ['getState_Designator', 'getState_Net', 'getState_X', 'getState_Y', 'getState_Radius',
    'getState_Width', 'getState_Height', 'getState_Shape', 'getState_HoleShape', 'getState_HoleWidth',
    'getState_HoleHeight', 'getState_HoleDiameter', 'getState_PadType', 'getState_Layer', 'getState_Rotation']) {
    try { const v = pd[g] ? pd[g]() : undefined; if (v !== undefined && v !== null) item[g.replace('getState_', '')] = v; } catch (e) {}
  }
  try { const c = pd.getCenter ? pd.getCenter() : null; if (c) item.center = c; } catch (e) {}
  out.push(item);
}
return out;
