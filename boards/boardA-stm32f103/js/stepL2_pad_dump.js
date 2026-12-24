// stepL2: U1 扇出区焊盘清单（830-925 x 790-935）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const inBox = (x, y) => x > 825 && x < 930 && y > 785 && y < 935;
const pads = [];
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x = await s.getState_X(), y = await s.getState_Y();
  if (inBox(x, y)) pads.push({ id, net: await s.getState_Net(), p: [Math.round(x * 100) / 100, Math.round(y * 100) / 100], pad: s.pad, rot: s.rotation, num: s.padNumber });
}
return { n: pads.length, pads };
