// stepL13: 查违规过孔 aea6c7e264eaeae7 几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const v = await eda.pcb_PrimitiveVia.get(['aea6c7e264eaeae7']);
if (!v) return { found: false };
const s = v[0] || v;
return { found: true, id: 'aea6c7e264eaeae7', net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y(), pad: s.pad, hole: s.hole, radius: s.radius };
