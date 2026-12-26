// stepM15: 铺铜填充产物探查——rebuildAllCopperRegions 到底生成了什么（Pour/Region/Poured）
const out = {};
for (const k of ['pcb_PrimitivePour', 'pcb_PrimitivePoured', 'pcb_PrimitiveRegion', 'pcb_PrimitiveFill']) {
  try {
    const ids = await eda[k].getAllPrimitiveId();
    out[k] = { count: ids ? ids.length : 0, sample: ids ? ids.slice(0, 4) : [] };
  } catch (e) { out[k] = 'ERR:' + e.message; }
}
// 若有填充区域，取一个看层与网络
try {
  const ids = await eda.pcb_PrimitivePoured.getAllPrimitiveId();
  if (ids && ids.length) {
    const g = await eda.pcb_PrimitivePoured.get([ids[0]]);
    const o = g[0];
    out.poured0 = { net: await o.getState_Net ? await o.getState_Net() : o.net, layer: o.layer, keys: Object.keys(o) };
  }
} catch (e) { out.poured0 = 'ERR:' + e.message; }
try {
  const ids = await eda.pcb_PrimitiveRegion.getAllPrimitiveId();
  if (ids && ids.length) {
    const g = await eda.pcb_PrimitiveRegion.get([ids[0]]);
    const o = g[0];
    out.region0 = { net: await o.getState_Net ? await o.getState_Net() : o.net, layer: o.layer, keys: Object.keys(o) };
  }
} catch (e) { out.region0 = 'ERR:' + e.message; }
return out;
