// stepP4: 清理遗留测试过孔 + 找净空点重测平面连通判定
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
// 1) 找到并删除上次遗留的测试过孔（1600,500 附近）
const r = await eda.pcb_Primitive.findPrimitives({ types: ['Via'], net: 'GND' });
const items = (r && r.items) || [];
const stray = items.filter(it => {
  const b = it.bbox || {};
  const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
  return Math.abs(cx - 1600) < 30 && Math.abs(cy - 500) < 30;
});
out.strayCount = stray.length;
if (stray.length) {
  await eda.pcb_PrimitiveVia.delete(stray.map(s => s.primitiveId));
  out.strayDeleted = true;
}
// 2) 网格扫描找净空点（80x80 范围内无任何图元）
let spot = null;
for (let gy = 300; gy <= 1700 && !spot; gy += 150) {
  for (let gx = 300; gx <= 1700 && !spot; gx += 150) {
    const q = await eda.pcb_Primitive.findPrimitives({ bbox: { left: gx - 70, right: gx + 70, top: gy + 70, bottom: gy - 70 } });
    const n = (q && q.items) ? q.items.length : 99;
    if (n === 0) spot = { x: gx, y: gy };
  }
}
out.spot = spot;
// 3) 在净空点放裸 GND 过孔并测 DRC
let created = null;
if (spot) {
  created = await eda.pcb_PrimitiveVia.create('GND', spot.x, spot.y, 12, 24);
  out.createReturn = ser(created);
  await new Promise(r => setTimeout(r, 300));
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2000));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcWithBareVia = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.violCount = vs.length;
  const types = {};
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
  out.types = types;
}
// 4) 清理测试过孔
if (spot) {
  const r2 = await eda.pcb_Primitive.findPrimitives({ types: ['Via'], net: 'GND' });
  const items2 = (r2 && r2.items) || [];
  const test = items2.filter(it => {
    const b = it.bbox || {};
    const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    return Math.abs(cx - spot.x) < 30 && Math.abs(cy - spot.y) < 30;
  });
  if (test.length) { await eda.pcb_PrimitiveVia.delete(test.map(s => s.primitiveId)); out.testViaDeleted = true; }
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const passed2 = await eda.pcb_Drc.check(true, false, false);
out.drcAfterCleanup = passed2;
return out;
