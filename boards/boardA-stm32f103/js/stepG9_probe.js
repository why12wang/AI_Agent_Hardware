// stepG9_probe: 定点探测 GND T 角点与 W1 残余两处
const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
function near(x, y, cx, cy, r) { return Math.abs(x - cx) <= r && Math.abs(y - cy) <= r; }
const zones = [
  { name: 'GND-T-350', cx: 350.79, cy: 305.91, r: 25 },
  { name: 'W1-94-207', cx: 94.88, cy: 207.48, r: 60 },
  { name: 'W1-346-207', cx: 346.85, cy: 207.48, r: 60 }
];
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  segs.push(seg);
}
for (const z of zones) {
  out[z.name] = segs.filter(s => near(s.x1, s.y1, z.cx, z.cy, z.r) || near(s.x2, s.y2, z.cx, z.cy, z.r))
    .map(s => ({ id: s.id, net: s.net, layer: s.layer, w: s.w, p: [s.x1, s.y1, s.x2, s.y2] }));
}
return out;
