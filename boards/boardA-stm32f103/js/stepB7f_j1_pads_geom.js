// stepB7f: 读 J1 全部焊盘/槽孔的真实几何（pad primitiveId = 器件前缀+短id）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const j1 = await eda.pcb_PrimitiveComponent.get('5f3145f4f133585d');
const pads = j1.getState_Pads();
const full = pads.map(pd => '5f3145f4f133585d' + pd.primitiveId);
const objs = await eda.pcb_PrimitivePad.get(full);
const out = [];
for (let i = 0; i < objs.length; i++) {
  const o = objs[i];
  const item = { short: pads[i].primitiveId, padNumber: pads[i].padNumber, net: pads[i].net, keys: Object.keys(o) };
  for (const g of ['getState_X', 'getState_Y', 'getState_Rotation', 'getState_Shape', 'getState_HoleShape', 'getState_HoleWidth', 'getState_HoleHeight', 'getState_HoleDiameter', 'getState_Layer', 'getState_PadType', 'getState_Width', 'getState_Height']) {
    try { const v = o[g] ? o[g]() : undefined; if (v !== undefined) item[g.replace('getState_', '')] = v; } catch (e) {}
  }
  out.push(item);
}
return out;
