// stepN5: modifyLayer 变体尝试——改内层为内电层（PLANE）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { tries: [] };
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
async function ltype(id) {
  const ls = await eda.pcb_Layer.getAllLayers();
  const l = ls.find(x => x.id === id);
  return l ? l.type : null;
}
out.before = [await ltype(15), await ltype(16)];
const variants = [
  { name: 'id+layerType', fn: () => eda.pcb_Layer.modifyLayer(15, { layerType: 'PLANE' }) },
  { name: 'id+fullObj', fn: () => eda.pcb_Layer.modifyLayer(15, { id: 15, name: 'GND Layer', type: 'PLANE', layerStatus: 1, locked: false }) },
  { name: 'objOnly', fn: () => eda.pcb_Layer.modifyLayer({ id: 15, type: 'PLANE' }) },
  { name: 'id+Type', fn: () => eda.pcb_Layer.modifyLayer(15, { Type: 'PLANE' }) },
  { name: 'id+INNER_PLANE', fn: () => eda.pcb_Layer.modifyLayer(15, { type: 'INNER_PLANE' }) }
];
for (const v of variants) {
  try { out.tries.push({ v: v.name, r: ser(await v.fn()), now: await ltype(15) }); }
  catch (e) { out.tries.push({ v: v.name, err: String(e) }); }
  if ((await ltype(15)) === 'PLANE') break;
}
out.after = [await ltype(15), await ltype(16)];
return out;
