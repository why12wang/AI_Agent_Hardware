const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const c = await eda.pcb_PrimitiveVia.create('3V3', 600, 1500, 12, 24);
const nid = c && c.getState_PrimitiveId();
let info = null;
if (nid) {
  const o = await eda.pcb_PrimitiveVia.get([nid]);
  const v = o[0] || o;
  info = { id: nid, x: await v.getState_X(), y: await v.getState_Y(), hole: v.holeDiameter, dia: v.diameter };
  await eda.pcb_PrimitiveVia.delete([nid]);
}
return { created: !!nid, info };
