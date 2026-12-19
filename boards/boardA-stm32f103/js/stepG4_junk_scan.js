const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
// 板框为 1950x1950（原点 0,0），按已知边界扫描
out.outline = { note: 'board 0..1950' };
// 越界线段清单
const outside = [];
const borderline = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
  const item = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: Math.round(x1*10)/10, y1: Math.round(y1*10)/10, x2: Math.round(x2*10)/10, y2: Math.round(y2*10)/10, len: Math.round(Math.hypot(x2-x1, y2-y1)*10)/10 };
  if (minX < -2 || minY < -2 || maxX > 1952 || maxY > 1952) outside.push(item);
  else if (minX < 30 || minY < 30 || maxX > 1920 || maxY > 1920) borderline.push(item);
}
out.outsideCount = outside.length;
out.outside = outside.slice(0, 60);
out.borderlineCount = borderline.length;
out.borderline = borderline.slice(0, 30);
return out;
