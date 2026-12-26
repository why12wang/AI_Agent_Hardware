// stepN11: 再探 LAYER_FILL(平面铜皮)对象的获取与改网络能力
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const P = eda.pcb_PrimitivePoured;
out.api = {};
for (const m of ['create','modify','delete','get','getAll','getAllPrimitiveId','getState_PrimitiveId','modifyNet','setNet','rebuildAllCopperRegions']) {
  try { out.api[m] = typeof P[m]; } catch (e) { out.api[m] = 'ERR'; }
}
// 用几种 id 形态试 get
const rb = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 800));
const l16 = rb.find(x => x.layer === 16 && x.primitiveType === 'Poured');
const idRaw = l16 && l16.primitiveId;
out.idRaw = idRaw;
const candidates = [idRaw, '["LAYER_FILL",16]', '[\\"LAYER_FILL\\",16]', 'LAYER_FILL', 16];
for (const c of candidates) {
  try {
    const g = await P.get([c]);
    out['get_' + String(c).slice(0, 24)] = (g && g[0]) ? 'HIT' : 'EMPTY';
    if (g && g[0]) {
      const o = g[0];
      out.hitKeys = Object.keys(o);
      try { out.hitNet = ser(await o.getState_Net()); } catch (e) { out.hitNet = 'ERR'; }
    }
  } catch (e) { out['get_' + String(c).slice(0, 24)] = 'ERR:' + e.message; }
}
// 试 modify 直接改
try { out.mod1 = ser(await P.modify(idRaw, { netName: '3V3' })); } catch (e) { out.mod1 = 'ERR:' + e.message; }
try { out.mod2 = ser(await P.modify(idRaw, { net: '3V3' })); } catch (e) { out.mod2 = 'ERR:' + e.message; }
// 试试 pour 类上的 rebuild 单层
try { out.rebuildL16 = ser(await eda.pcb_PrimitivePour.rebuildAllCopperRegionsByLayer(16)); } catch (e) { out.rebuildL16 = 'ERR:' + e.message; }
return out;
