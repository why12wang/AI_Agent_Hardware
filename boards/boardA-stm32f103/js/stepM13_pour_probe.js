// stepM13: 探查 pour 对象的连接设置（焊盘/过孔连接方式）——找到 No Connection 根因
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const ids = await eda.pcb_PrimitivePour.getAllPrimitiveId();
if (!ids || !ids.length) return { err: 'no pours' };
const allp = await eda.pcb_PrimitivePour.get(ids);
const names = [];
for (const q of allp) {
  let nm = '', nt = '';
  try { nm = await q.getState_Name(); } catch (e) {}
  try { nt = await q.getState_Net(); } catch (e) {}
  names.push({ id: q.id, name: nm, net: nt });
}
const po = allp[0];
const own = Object.keys(po);
const candidates = ['getState_PadConnection', 'getState_PadConnectMode', 'getState_ConnectType', 'getState_ThermalConnect', 'getState_Style', 'getState_FillMode', 'getState_PourFillMethod', 'getState_PreserveSilos', 'getState_GroupConnect', 'getState_Settings', 'getState_Type', 'getState_ComplexPolygon', 'getState_Name', 'getState_Layer', 'getState_Net', 'getState_Uuid'];
const vals = {};
for (const m of candidates) {
  try { vals[m.replace('getState_', '')] = typeof po[m] === 'function' ? await po[m]() : po[m]; } catch (e) { vals[m.replace('getState_', '')] = 'ERR:' + e.message; }
}
function ser(v) {
  try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); }
}
const out = {};
for (const k of Object.keys(vals)) out[k] = ser(vals[k]);
return { pours: names, ownKeys: own, vals: out };
