// stepN8: 探内电层 Poured 对象结构与网络属性 + 尝试设网络
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const pids = await eda.pcb_PrimitivePoured.getAllPrimitiveId();
out.pouredListCount = pids ? pids.length : -1;
// 用 get 拉一个大块(层15第一个)
const g = await eda.pcb_PrimitivePoured.get([pids[0]]);
const o = g[0];
out.keys = Object.keys(o);
out.props = {};
for (const k of Object.keys(o)) {
  if (k === 'pourFills' || k === 'complexPolygon') { out.props[k] = '<...>'; continue; }
  try { const v = o[k]; out.props[k] = typeof v === 'function' ? 'fn' : ser(v); } catch (e) { out.props[k] = 'ERR'; }
}
out.stateFns = Object.keys(o).filter(k => k.startsWith('getState') || k.startsWith('setState'));
// 试 getState_Net / setState_Net
try { out.net = await o.getState_Net(); } catch (e) { out.netErr = String(e); }
try { out.layer = await o.getState_Layer(); } catch (e) {}
// Poured API 能力
out.pouredApi = {};
for (const m of ['create', 'modify', 'delete', 'get', 'getAll', 'getAllPrimitiveId', 'setState_Net', 'getState_Net']) {
  try { out.pouredApi[m] = typeof eda.pcb_PrimitivePoured[m]; } catch (e) { out.pouredApi[m] = 'ERR'; }
}
// 按层统计
const byLayer = {};
for (const id of pids) {
  const x = (await eda.pcb_PrimitivePoured.get([id]))[0];
  const l = x.layer !== undefined ? x.layer : (x.getState_Layer ? await x.getState_Layer() : '?');
  byLayer[l] = (byLayer[l] || 0) + 1;
}
out.byLayer = byLayer;
return out;
