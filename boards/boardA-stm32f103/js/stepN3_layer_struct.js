// stepN3: getAllLayers 结构 + modifyLayer 签名探查
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
out.modifyLayerArity = eda.pcb_Layer.modifyLayer.length;
out.getAllLayersArity = eda.pcb_Layer.getAllLayers.length;
const ls = await eda.pcb_Layer.getAllLayers();
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
out.count = ls ? ls.length : 0;
out.layers = [];
for (const l of (ls || [])) {
  const keys = Object.keys(l);
  const vals = {};
  for (const k of keys) {
    if (k.startsWith('getState_')) { try { vals[k.replace('getState_', '')] = await l[k](); } catch (e) { vals[k] = 'ERR'; } }
    else { vals[k] = ser(l[k]); }
  }
  out.layers.push({ keys, vals });
}
return out;
