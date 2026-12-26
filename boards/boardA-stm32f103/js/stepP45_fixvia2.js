// stepP45: 先补回被中断脚本误删的 UART_TX 过孔，再核 DRC；未过则试端点对齐候选
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1500));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, v: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  return { n: (d.violations || []).length, v: d.violations || [] };
}
const out = {};
// 现存孔检查
let have = false;
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) === 'UART_TX' && Math.hypot(await s.getState_X() - 905.9, await s.getState_Y() - 1034.2) < 3) { have = true; break; }
}
out.viaExisted = have;
if (!have) await eda.pcb_PrimitiveVia.create('UART_TX', 905.9, 1034.2, 12, 24);
await new Promise(r => setTimeout(r, 1500));
out.afterCreate = (await drcN()).n;
if (out.afterCreate === 0) {
  out.saved = await eda.pcb_Document.save();
  return out;
}
// 仍未过：试端点对齐——孔挪到 B 下端 (909.84,1030.3125)，A 起点同步
const A = { x1: 905.903, y1: 1034.2495, x2: 714.9585, y2: 1225.194, w: 10 };
const B2x = 909.84, B2y = 1030.3125;
async function killSegNear(x, y, layer) {
  const kill = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    if ((await s.getState_Net()) !== 'UART_TX') continue;
    if ((await s.getState_Layer()) !== layer) continue;
    const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
    if (Math.hypot(x1 - x, y1 - y) < 1.5 || Math.hypot(x2 - x, y2 - y) < 1.5) kill.push(id);
  }
  return kill;
}
async function killViaNear(x, y) {
  const kill = [];
  for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
    const s = o[0] || o;
    if ((await s.getState_Net()) !== 'UART_TX') continue;
    if (Math.hypot(await s.getState_X() - x, await s.getState_Y() - y) < 3) kill.push(id);
  }
  return kill;
}
// 挪孔 + 改 A 起点
try {
  const kv = await killViaNear(905.9, 1034.2);
  if (kv.length) await eda.pcb_PrimitiveVia.delete(kv);
  const ka = await killSegNear(905.903, 1034.2495, 2);
  if (ka.length) await eda.pcb_PrimitiveLine.delete(ka);
  await eda.pcb_PrimitiveVia.create('UART_TX', B2x, B2y, 12, 24);
  await eda.pcb_PrimitiveLine.create('UART_TX', 2, B2x, B2y, A.x2, A.y2, 10, false);
  await new Promise(r => setTimeout(r, 800));
  const d = await drcN();
  out.moveResult = d.n;
  if (d.n === 0) {
    out.saved = await eda.pcb_Document.save();
    return out;
  }
  // 还原
  const kv2 = await killViaNear(B2x, B2y);
  if (kv2.length) await eda.pcb_PrimitiveVia.delete(kv2);
  const ka2 = await killSegNear(B2x, B2y, 2);
  if (ka2.length) await eda.pcb_PrimitiveLine.delete(ka2);
  await eda.pcb_PrimitiveVia.create('UART_TX', 905.9, 1034.2, 12, 24);
  await eda.pcb_PrimitiveLine.create('UART_TX', 2, A.x1, A.y1, A.x2, A.y2, 10, false);
  await new Promise(r => setTimeout(r, 800));
} catch (e) {
  out.err = String(e);
}
out.final = (await drcN()).n;
return out;
