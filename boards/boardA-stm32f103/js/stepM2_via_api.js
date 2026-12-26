// stepM2: 过孔创建 API 探测——查现有过孔属性 + 试建/删测试过孔
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { viaProps: null, attempts: [] };
const anyVia = (await eda.pcb_PrimitiveVia.getAllPrimitiveId())[0];
if (anyVia) {
  const o = await eda.pcb_PrimitiveVia.get([anyVia]);
  const v = o[0] || o;
  const props = {};
  for (const k of Object.keys(v)) {
    const val = v[k];
    props[k] = (typeof val === 'function') ? 'fn' : val;
  }
  out.viaProps = { id: anyVia, keys: Object.keys(v), props };
  try { out.viaProps.dia = await v.getState_Diameter(); } catch (e) {}
  try { out.viaProps.hole = await v.getState_HoleDiameter(); } catch (e) {}
}
const T = [600, 1500]; // 测试点（板内空旷区，建完即删）
const tries = [
  ['3V3', T[0], T[1], 24, 12],
  ['3V3', T[0], T[1], 24, 12, 1, 12],
  ['3V3', T[0], T[1]],
];
for (const args of tries) {
  let r = null;
  try {
    const c = await eda.pcb_PrimitiveVia.create(...args);
    const nid = c && (c.getState_PrimitiveId ? c.getState_PrimitiveId() : c);
    r = { args, ok: !!nid, id: nid };
    if (nid) await eda.pcb_PrimitiveVia.delete([nid]);
  } catch (e) {
    r = { args, ok: false, err: String(e && e.message || e) };
  }
  out.attempts.push(r);
}
return out;
