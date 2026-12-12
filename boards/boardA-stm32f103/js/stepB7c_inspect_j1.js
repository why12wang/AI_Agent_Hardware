// stepB7c: 枚举 J1 区域图元，读出 Slot Region / 焊盘的真实几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const prims = await eda.pcb_Document.getPrimitivesInRegion(60, 400, 350, 150, false);
const out = [];
for (const pr of prims) {
  const item = { type: pr.getState_PrimitiveType ? pr.getState_PrimitiveType() : null,
                 id: pr.getState_PrimitiveId ? pr.getState_PrimitiveId() : null };
  try { const c = pr.getCenter ? pr.getCenter() : null; if (c) item.center = c; } catch (e) {}
  for (const g of ['getState_Polygon', 'getState_Source', 'getState_Polyline', 'getState_StartX', 'getState_StartY', 'getState_EndX', 'getState_EndY', 'getState_Radius', 'getState_Width', 'getState_Height', 'getState_Net']) {
    try { const v = pr[g] ? pr[g]() : undefined; if (v !== undefined && v !== null) item[g.replace('getState_', '')] = v; } catch (e) {}
  }
  try { const src = pr.getSource ? pr.getSource() : null; if (src) item.source = src; } catch (e) {}
  out.push(item);
}
return out;
