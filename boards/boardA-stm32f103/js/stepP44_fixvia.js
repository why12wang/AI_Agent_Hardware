// stepP44: 修复 UART_TX 断连——三种候选（换参数重建 / 挪到端点+改A端 / 双孔原位+端点），DRC 门禁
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
const before = await drcN();
out.before = before.n;
const NET = 'UART_TX';
const VX = 905.9, VY = 1034.2;          // 现有孔位
const A1x = 905.903, A1y = 1034.2495;   // A 起点（孔心）
const A2x = 714.9585, A2y = 1225.194;   // A 远端
const B1x = 909.84, B1y = 967.3205;     // B 上端
const B2x = 909.84, B2y = 1030.3125;    // B 下端（近孔）
async function killNear(x, y, r, net, layer) {
  const kill = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    if ((await s.getState_Net()) !== net) continue;
    if (layer != null && (await s.getState_Layer()) !== layer) continue;
    const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
    if (Math.hypot(x1 - x, y1 - y) < r || Math.hypot(x2 - x, y2 - y) < r) kill.push(id);
  }
  return kill;
}
async function killViaAt(x, y, net, r) {
  const kill = [];
  for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
    const s = o[0] || o;
    if ((await s.getState_Net()) !== net) continue;
    const vx = await s.getState_X(), vy = await s.getState_Y();
    if (Math.hypot(vx - x, vy - y) < r) kill.push(id);
  }
  return kill;
}
async function tryFix(name, fn, undo) {
  await fn();
  await new Promise(r => setTimeout(r, 400));
  const d = await drcN();
  if (d.n <= before.n) {
    out.fixed = name; out.final = d.n;
    out.saved = await eda.pcb_Document.save();
    return true;
  }
  await undo();
  await new Promise(r => setTimeout(r, 400));
  out[name + '_fail'] = d.v.map(v => v.errorType + '@' + JSON.stringify(v.position));
  return false;
}
// 候选1：换参数重建（24,12）
if (await tryFix('swap-params',
  async () => {
    await eda.pcb_PrimitiveVia.delete(await killViaAt(VX, VY, NET, 3));
    await eda.pcb_PrimitiveVia.create(NET, VX, VY, 24, 12);
  },
  async () => {
    await eda.pcb_PrimitiveVia.delete(await killViaAt(VX, VY, NET, 3));
    await eda.pcb_PrimitiveVia.create(NET, VX, VY, 12, 24);
  })) return out;
// 候选2：孔挪到 B 下端点，A 起点同步改到该点
if (await tryFix('move-to-B2',
  async () => {
    await eda.pcb_PrimitiveVia.delete(await killViaAt(VX, VY, NET, 3));
    const killA = await killNear(A1x, A1y, 1, NET, 2);
    if (killA.length) await eda.pcb_PrimitiveLine.delete(killA);
    await eda.pcb_PrimitiveVia.create(NET, B2x, B2y, 12, 24);
    await eda.pcb_PrimitiveLine.create(NET, 2, B2x, B2y, A2x, A2y, 10, false);
  },
  async () => {
    await eda.pcb_PrimitiveVia.delete(await killViaAt(B2x, B2y, NET, 3));
    const killA = await killNear(B2x, B2y, 1, NET, 2);
    if (killA.length) await eda.pcb_PrimitiveLine.delete(killA);
    await eda.pcb_PrimitiveVia.create(NET, VX, VY, 12, 24);
    await eda.pcb_PrimitiveLine.create(NET, 2, A1x, A1y, A2x, A2y, 10, false);
  })) return out;
// 候选3：A 端点缩到 B 下端点连线 + 原孔保持
if (await tryFix('extend-B-to-via',
  async () => {
    const killB = await killNear(B2x, B2y, 1, NET, 1);
    if (killB.length) await eda.pcb_PrimitiveLine.delete(killB);
    await eda.pcb_PrimitiveLine.create(NET, 1, B1x, B1y, VX, VY, 10, false);
  },
  async () => {
    const killB = await killNear(VX, VY, 1.5, NET, 1);
    if (killB.length) await eda.pcb_PrimitiveLine.delete(killB);
    await eda.pcb_PrimitiveLine.create(NET, 1, B1x, B1y, B2x, B2y, 10, false);
  })) return out;
out.final = (await drcN()).n;
return out;
