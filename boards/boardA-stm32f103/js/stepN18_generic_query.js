// stepN18: 用泛型查询接口取内电层填充对象并找设网络方法
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
const l15 = (rb || []).find(x => x.layer === 15 && x.primitiveType === 'Poured');
const l16 = (rb || []).find(x => x.layer === 16 && x.primitiveType === 'Poured');
out.id15 = l15 && l15.primitiveId; out.id16 = l16 && l16.primitiveId;
for (const [tag, id] of [['L15', out.id15], ['L16', out.id16]]) {
  try { out[tag + '_type'] = ser(await eda.pcb_Primitive.getPrimitiveTypeByPrimitiveId(id)); } catch (e) { out[tag + '_type'] = 'ERR:' + e.message; }
  try {
    const g = await eda.pcb_Primitive.getPrimitivesByPrimitiveId([id]);
    const arr = ser(g);
    out[tag + '_prims'] = Array.isArray(arr) ? arr.map(x => x && x.primitiveType) : arr;
    if (Array.isArray(g) && g[0]) {
      const o = g[0];
      out[tag + '_keys'] = Object.keys(o);
      const meths = new Set(); let t = o;
      for (let d = 0; d < 4 && t; d++) { for (const n of Object.getOwnPropertyNames(t)) meths.add(n); t = Object.getPrototypeOf(t); }
      out[tag + '_methods'] = [...meths].filter(n => /net/i.test(n));
      try { out[tag + '_net'] = ser(await o.getState_Net()); } catch (e) { out[tag + '_net'] = 'ERR'; }
    }
  } catch (e) { out[tag + '_prims'] = 'ERR:' + e.message; }
}
// findPrimitives 签名探查
try { out.findSig = typeof eda.pcb_Primitive.findPrimitives; } catch (e) {}
try {
  const f = await eda.pcb_Primitive.findPrimitives({ layerId: 16 });
  out.find16 = ser(f).slice ? ser(f).slice(0, 3) : ser(f);
} catch (e) { out.find16 = 'ERR:' + e.message; }
return out;
