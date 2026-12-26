// stepN2: 探 pcb_Layer / dmt_Board 方法与层对象结构
const out = {};
const names = ['getAll', 'getAllPrimitiveId', 'get', 'modify', 'create', 'delete', 'setLayerType', 'modifyLayer', 'getLayer', 'getAllLayers', 'setLayer', 'update', 'getState_LayerType'];
for (const ns of ['pcb_Layer', 'dmt_Board', 'dmt_SourceBoard']) {
  const r = {};
  for (const m of names) {
    try { r[m] = typeof eda[ns][m]; } catch (e) { r[m] = 'ERR'; }
  }
  out[ns] = r;
}
// 尝试取层 15
try {
  const g = await eda.pcb_Layer.get([15]);
  if (g && g.length) {
    const o = g[0];
    const keys = Object.keys(o);
    const vals = {};
    for (const k of keys) { try { vals[k] = typeof o[k] === 'function' ? await o[k]() : o[k]; } catch (e) { vals[k] = 'ERR'; } }
    out.layer15 = { keys, vals };
  } else out.layer15 = 'empty';
} catch (e) { out.layer15 = 'ERR:' + e.message; }
return out;
