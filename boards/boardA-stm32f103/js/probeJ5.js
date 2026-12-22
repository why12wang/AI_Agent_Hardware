const out = { pins: [] };
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
for (let i = 1; i <= 8; i++) {
  const id = '82ed239d90bb6ff5e' + i;
  try {
    const o = await eda.pcb_PrimitivePad.get([id]);
    const s = (o && (o[0] || o)) || null;
    if (!s) { out.pins.push({ i, missing: true }); continue; }
    out.pins.push({ i, net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
  } catch (e) { out.pins.push({ i, err: String(e) }); }
}
return out;
