// stepP3: 平面连通性判定测试——裸 GND 过孔是否被 DRC 认作已连接（内电层改造后）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
// 在 GND 平面空旷处放一个裸 GND 过孔（无任何走线）
const x = 1600, y = 500;
let viaId = null;
try {
  await eda.pcb_PrimitiveVia.create('GND', x, y, 12, 24);
  await new Promise(r => setTimeout(r, 300));
  viaId = await eda.pcb_PrimitiveVia.getState_PrimitiveId();
  out.viaCreated = viaId;
} catch (e) { out.createErr = String(e); }
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2000));
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.drcCount = vs.length;
  const types = {};
  for (const v of vs) types[v.errorType] = (types[v.errorType] || 0) + 1;
  out.types = types;
  out.sample = vs.slice(0, 6).map(v => ({ t: v.errorType, d: (v.description || '').slice(0, 150) }));
}
// 无论结果如何，删掉测试过孔
if (viaId) {
  try {
    const arr = Array.isArray(viaId) ? viaId : [viaId];
    await eda.pcb_PrimitiveVia.delete(arr);
    out.deleted = true;
  } catch (e) { out.delErr = String(e); }
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 1500));
const passed2 = await eda.pcb_Drc.check(true, false, false);
out.drcAfterCleanup = passed2;
return out;
