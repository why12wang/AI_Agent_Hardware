// stepN6: 删内层铺铜→改层类型为 PLANE（内电层）→探平面区块与网络设置
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { log: [] };
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
async function ltype(id) {
  const ls = await eda.pcb_Layer.getAllLayers();
  const l = ls.find(x => x.id === id);
  return l ? l.type : null;
}
// 当前内层铺铜
const pourIds = await eda.pcb_PrimitivePour.getAllPrimitiveId();
const pours = [];
for (const id of pourIds) {
  const g = await eda.pcb_PrimitivePour.get([id]);
  const o = g[0];
  pours.push({ id, net: await o.getState_Net(), layer: await o.getState_Layer() });
}
out.pours = pours;
// 先试不删铺铜直接改（记录基线）
out.tryBeforeDel = await eda.pcb_Layer.modifyLayer(15, { type: 'PLANE' }).catch(e => 'ERR:' + e.message);
out.type15AfterTry = await ltype(15);
// 删内层两铺铜
const innerPourIds = pours.filter(x => x.layer === 15 || x.layer === 16).map(x => x.id);
if (innerPourIds.length) {
  try { await eda.pcb_PrimitivePour.delete(innerPourIds); out.log.push('deleted inner pours: ' + innerPourIds.length); }
  catch (e) { out.log.push('delPourErr:' + e.message); }
}
await new Promise(r => setTimeout(r, 300));
// 再改
out.try15 = await eda.pcb_Layer.modifyLayer(15, { type: 'PLANE' }).catch(e => 'ERR:' + e.message);
out.type15 = await ltype(15);
out.try16 = await eda.pcb_Layer.modifyLayer(16, { type: 'PLANE' }).catch(e => 'ERR:' + e.message);
out.type16 = await ltype(16);
// 若已 PLANE，探区块对象
if ((await ltype(15)) === 'PLANE') {
  try {
    const rids = await eda.pcb_PrimitiveRegion.getAllPrimitiveId();
    out.regionCount = rids ? rids.length : 0;
    for (const id of (rids || []).slice(0, 4)) {
      const g = await eda.pcb_PrimitiveRegion.get([id]);
      const o = g[0];
      out['region_' + id] = { keys: Object.keys(o), net: await o.getState_Net ? await o.getState_Net() : o.net, layer: o.layer };
    }
  } catch (e) { out.regionErr = String(e); }
  try {
    const pids = await eda.pcb_PrimitivePoured.getAllPrimitiveId();
    out.pouredCount = pids ? pids.length : 0;
  } catch (e) {}
}
return out;
