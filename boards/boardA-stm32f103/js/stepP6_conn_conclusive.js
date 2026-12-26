// stepP6: 定点验证——(1600,500) 附近有无 GND 物件 + 裸过孔 No Connection 是否出现
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const q = await eda.pcb_Primitive.findPrimitives({ bbox: { left: 1540, right: 1660, top: 560, bottom: 440 } });
const items = (q && q.items) || [];
out.nearby = items.map(it => ({ t: it.type, net: it.net, b: it.bbox }));
out.gndNearby = items.filter(it => it.net === 'GND').length;
// 放裸 GND 过孔
await eda.pcb_PrimitiveVia.create('GND', 1600, 500, 12, 24);
await new Promise(r => setTimeout(r, 300));
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2000));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  const types = {};
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
  out.types = types;
  out.noConn = vs.filter(v => v.errorType === 'No Connection').map(v => ser(v)).slice(0, 4);
}
// 清理
const r2 = await eda.pcb_Primitive.findPrimitives({ types: ['Via'], net: 'GND' });
const items2 = (r2 && r2.items) || [];
const test = items2.filter(it => {
  const b = it.bbox || {};
  const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
  return Math.abs(cx - 1600) < 30 && Math.abs(cy - 500) < 30;
});
if (test.length) { await eda.pcb_PrimitiveVia.delete(test.map(s => s.primitiveId)); out.cleaned = test.length; }
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
out.drcAfter = await eda.pcb_Drc.check(true, false, false);
return out;
