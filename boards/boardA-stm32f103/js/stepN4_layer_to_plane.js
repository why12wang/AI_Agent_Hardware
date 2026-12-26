// stepN4: 把内层 15/16 从 SIGNAL 改为 PLANE（内电层），并探查平面区块/网络设置
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
async function layerType(id) {
  const ls = await eda.pcb_Layer.getAllLayers();
  const l = ls.find(x => x.id === id);
  return l ? { name: l.name, type: l.type } : null;
}
out.before15 = await layerType(15);
out.before16 = await layerType(16);
// 尝试 modifyLayer(id, {type:'PLANE'})
const attempts = [];
for (const [lid, prop] of [[15, { type: 'PLANE' }], [16, { type: 'PLANE' }]]) {
  try {
    const r = await eda.pcb_Layer.modifyLayer(lid, prop);
    attempts.push({ lid, prop: ser(prop), r: ser(r) });
  } catch (e) { attempts.push({ lid, err: String(e) }); }
}
out.attempts = attempts;
out.after15 = await layerType(15);
out.after16 = await layerType(16);
// 探平面区块对象（Region/内电层铜皮）
try {
  const ids = await eda.pcb_PrimitiveRegion.getAllPrimitiveId();
  out.regionCount = ids ? ids.length : 0;
  if (ids && ids.length) {
    const g = await eda.pcb_PrimitiveRegion.get([ids[0]]);
    const o = g[0];
    out.region0 = { keys: Object.keys(o), net: await o.getState_Net ? await o.getState_Net() : o.net, layer: o.layer };
  }
} catch (e) { out.regionErr = String(e); }
return out;
