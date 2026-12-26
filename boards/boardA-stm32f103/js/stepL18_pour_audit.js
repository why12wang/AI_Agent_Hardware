// stepL18: 盘铜与过孔现状核查——各层 pour、GND/3V3 过孔数、GND/3V3 走线段数
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pours: [], viaCount: { GND: 0, '3V3': 0, other: 0 }, viaList_gnd3v3: [], segCount: {}, padCount: {} };
for (const id of await eda.pcb_PrimitivePour.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePour.get([id]); if (!o) continue;
  const s = o[0] || o;
  const rec = { id };
  try { rec.name = await s.getState_Name(); } catch (e) { rec.name = s.name; }
  try { rec.net = await s.getState_Net(); } catch (e) { rec.net = s.net; }
  try { rec.layer = await s.getState_Layer(); } catch (e) { rec.layer = s.layer; }
  try { rec.fill = await s.getState_FillMethod(); } catch (e) { rec.fill = s.fillMethod; }
  out.pours.push(rec);
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const v = o[0] || o;
  const net = await v.getState_Net();
  if (net === 'GND') { out.viaCount.GND++; }
  else if (net === '3V3') { out.viaCount['3V3']++; out.viaList_gnd3v3.push([Math.round(await v.getState_X() * 10) / 10, Math.round(await v.getState_Y() * 10) / 10]); }
  else out.viaCount.other++;
}
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (net === 'GND' || net === '3V3') {
    const k = net + '_L' + await s.getState_Layer();
    out.segCount[k] = (out.segCount[k] || 0) + 1;
  }
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (net === 'GND' || net === '3V3') out.padCount[net] = (out.padCount[net] || 0) + 1;
}
return out;
