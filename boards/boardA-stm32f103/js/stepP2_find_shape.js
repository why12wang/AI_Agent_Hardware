// stepP2: 看 findPrimitives 返回结构
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v, d) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x), (k, x) => (d === 0 ? undefined : x)); } catch (e) { return String(v); } }
const r = await eda.pcb_Primitive.findPrimitives({ net: 'VBUS' });
out.typeof = typeof r;
out.isArray = Array.isArray(r);
out.keys = r ? Object.keys(r) : null;
out.sample = ser(r);
if (r && !Array.isArray(r)) {
  for (const k of Object.keys(r)) {
    try {
      const v = r[k];
      if (Array.isArray(v)) { out['arr_' + k] = { len: v.length, first: ser(v[0]) }; }
    } catch (e) {}
  }
}
return out;
