const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { osc: [], suspicious: [], near612: [], total: 0 };
const nets = new Set();
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net(); const layer = await s.getState_Layer();
  nets.add(String(net) + '|' + String(layer));
  const w = await s.getState_LineWidth();
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  out.total++;
  const rec = { id, net, layer, w, x1, y1, x2, y2 };
  if (String(net).indexOf('OSC') >= 0) out.osc.push(rec);
  if (typeof net === 'number' || typeof layer === 'number' && layer !== 1 && layer !== 2) out.suspicious.push(rec);
  if (Math.abs(x1 - 612.6) < 3 && Math.abs(y1 - 437.79) < 3) out.near612.push(rec);
}
out.netLayerKeys = Array.from(nets).sort();
return out;
