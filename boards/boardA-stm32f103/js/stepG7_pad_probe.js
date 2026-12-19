const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const ids = ['5f3145f4f133585de44','5f3145f4f133585de45','5f3145f4f133585de1','5f3145f4f133585de2','abb5947d5814c5b7e14'];
for (const pid of ids) {
  const info = { pid };
  try {
    const o = await eda.pcb_PrimitivePad.get([pid]);
    const s = (o && (o[0] || o)) || null;
    if (!s) { info.missing = true; out[pid] = info; continue; }
    try { info.pad = await s.getState_Pad(); } catch (e) { info.padErr = String(e); }
    try { info.hole = await s.getState_Hole(); } catch (e) { info.holeErr = String(e); }
    try { info.holeType = await s.getState_HoleType(); } catch (e) {}
    try { info.padType = await s.getState_PadType(); } catch (e) {}
    try { info.shape = await s.getState_Shape(); } catch (e) {}
    try { info.bbox = await eda.pcb_PrimitivePad.getBoundingBox([pid]); } catch (e) { info.bboxErr = String(e); }
    try { info.x = await s.getState_X(); info.y = await s.getState_Y(); info.rot = await s.getState_Rotation(); info.net = await s.getState_Net(); } catch (e) {}
  } catch (e) { info.err = String(e); }
  out[pid] = info;
}
return out;
