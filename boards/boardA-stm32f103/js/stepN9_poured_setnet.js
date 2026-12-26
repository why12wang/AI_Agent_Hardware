// stepN9: 用重建返回的已知 id 探 Poured 对象与设网络能力
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
// 先重建拿最新 id
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const l15 = rb.find(x => x.layer === 15 && x.primitiveType === 'Poured');
const l16 = rb.find(x => x.layer === 16 && x.primitiveType === 'Poured');
out.id15 = l15 && l15.primitiveId;
out.id16 = l16 && l16.primitiveId;
// Poured API 面
out.pouredApiKeys = Object.keys(eda.pcb_PrimitivePoured).sort();
// get 试试
for (const [tag, id] of [['L15', out.id15], ['L16', out.id16]]) {
  try {
    const g = await eda.pcb_PrimitivePoured.get([id]);
    const o = g && g[0];
    if (!o) { out[tag + '_get'] = 'EMPTY'; continue; }
    const info = {};
    for (const k of Object.keys(o)) {
      if (/polygon|pourFills/i.test(k)) { info[k] = '<...>'; continue; }
      try { const v = o[k]; info[k] = typeof v === 'function' ? 'fn' : ser(v); } catch (e) { info[k] = 'ERR'; }
    }
    out[tag + '_obj'] = info;
    try { out[tag + '_net'] = ser(await o.getState_Net()); } catch (e) { out[tag + '_net'] = 'ERR:' + e.message; }
    // 尝试设网络
    try { out[tag + '_setNet'] = ser(await o.setState_Net(tag === 'L15' ? 'GND' : '3V3')); } catch (e) { out[tag + '_setNet'] = 'ERR:' + e.message; }
    try { out[tag + '_setNet2'] = ser(await o.setState_Net(tag === 'L15' ? { net: 'GND' } : { net: '3V3' })); } catch (e) { out[tag + '_setNet2'] = 'ERR:' + e.message; }
  } catch (e) { out[tag + '_get'] = 'ERR:' + e.message; }
}
// 再看 net 变没变
for (const [tag, id] of [['L15', out.id15], ['L16', out.id16]]) {
  try {
    const g = await eda.pcb_PrimitivePoured.get([id]);
    const o = g && g[0];
    out[tag + '_netAfter'] = o ? ser(await o.getState_Net().catch(() => o.net)) : 'EMPTY';
    out[tag + '_netField'] = o ? ser(o.net) : 'EMPTY';
  } catch (e) {}
}
return out;
