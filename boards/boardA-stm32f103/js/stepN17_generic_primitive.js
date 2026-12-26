// stepN17: 泛型 pcb_Primitive 与 Poured 方法名全枚举，尝试改内电层填充网络
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
// 方法名枚举（原型链）
function protoMethods(obj) {
  const names = new Set();
  let o = obj;
  for (let d = 0; d < 5 && o; d++) {
    for (const n of Object.getOwnPropertyNames(o)) names.add(n);
    o = Object.getPrototypeOf(o);
  }
  return [...names].sort();
}
out.pouredMethods = protoMethods(eda.pcb_PrimitivePoured);
out.primitiveMethods = protoMethods(eda.pcb_Primitive);
// 拿重建输出的填充 id（当前内存态）
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
const l16 = (rb || []).find(x => x.layer === 16 && x.primitiveType === 'Poured');
out.id16 = l16 && l16.primitiveId;
await new Promise(r => setTimeout(r, 500));
// 泛型 get/modify 试探
if (out.id16) {
  try { const g = await eda.pcb_Primitive.get([out.id16]); out.genGet = (g && g[0]) ? 'HIT keys=' + Object.keys(g[0]).join(',') : 'EMPTY'; } catch (e) { out.genGet = 'ERR:' + e.message; }
  for (const opts of [{ netName: '3V3' }, { net: '3V3' }]) {
    try { out['genMod_' + Object.keys(opts)[0]] = ser(await eda.pcb_Primitive.modify(out.id16, opts)); } catch (e) { out['genMod_' + Object.keys(opts)[0]] = 'ERR:' + e.message; }
  }
  // Poured.modify 直接试（跳过 get）
  try { out.pouredMod = ser(await eda.pcb_PrimitivePoured.modify(out.id16, { netName: '3V3' })); } catch (e) { out.pouredMod = 'ERR:' + e.message; }
}
// 重建看网络是否变化（若改成功，重建输出或后续文件应体现）
try {
  const rb2 = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  out.rb2 = (rb2 || []).length;
} catch (e) { out.rb2Err = String(e); }
await new Promise(r => setTimeout(r, 800));
out.saved = await eda.pcb_Document.save();
return out;
