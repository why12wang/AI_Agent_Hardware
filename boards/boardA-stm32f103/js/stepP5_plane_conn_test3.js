// stepP5: 过滤平面填充后重找净空点，裸 GND 过孔连通判定测试（严谨版）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const OBST = new Set(['Line', 'Via', 'ComponentPad', 'Pad', 'Arc', 'Circle', 'Fill', 'Poly', 'Polyline', 'Region', 'Rect', 'Ellipse', 'String', 'Text', 'Dimension']);
async function obstaclesNear(x, y, r) {
  const q = await eda.pcb_Primitive.findPrimitives({ bbox: { left: x - r, right: x + r, top: y + r, bottom: y - r } });
  const items = (q && q.items) || [];
  return items.filter(it => OBST.has(it.type));
}
// 看一次查询的类型分布（诊断用）
const diag = await eda.pcb_Primitive.findPrimitives({ bbox: { left: 800, right: 1100, top: 1600, bottom: 1300 } });
const hist = {};
for (const it of ((diag && diag.items) || [])) hist[it.type] = (hist[it.type] || 0) + 1;
out.typeHist = hist;
// 扫描净空点
let spot = null;
for (let gy = 250; gy <= 1750 && !spot; gy += 100) {
  for (let gx = 250; gx <= 1750 && !spot; gx += 100) {
    const obs = await obstaclesNear(gx, gy, 60);
    if (obs.length === 0) spot = { x: gx, y: gy };
  }
}
out.spot = spot;
let testViaId = null;
if (spot) {
  const ret = await eda.pcb_PrimitiveVia.create('GND', spot.x, spot.y, 12, 24);
  out.createReturn = ser(ret);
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
// 清理
if (spot) {
  const r2 = await eda.pcb_Primitive.findPrimitives({ types: ['Via'], net: 'GND' });
  const items2 = (r2 && r2.items) || [];
  const test = items2.filter(it => {
    const b = it.bbox || {};
    const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    return Math.abs(cx - spot.x) < 30 && Math.abs(cy - spot.y) < 30;
  });
  if (test.length) { await eda.pcb_PrimitiveVia.delete(test.map(s => s.primitiveId)); out.testViaDeleted = test.length; }
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
out.drcAfterCleanup = await eda.pcb_Drc.check(true, false, false);
return out;
