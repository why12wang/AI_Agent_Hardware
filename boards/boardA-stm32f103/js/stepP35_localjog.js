// stepP35: 1) 清理 stepP34 残留弓形两段；2) PA1 长段换三段局部上弓避让 TH Pad，多候选，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1300));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, v: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  return { n: (d.violations || []).length, v: d.violations || [] };
}
const out = {};
// 1) 清残留：PA1/L2 上端点接近 (740.83,464.39) 的段
const stray = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'PA1' || (await s.getState_Layer()) !== 2) continue;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
    if (Math.hypot(ex - 740.83, ey - 464.39) < 2) { stray.push(id); break; }
  }
}
if (stray.length) await eda.pcb_PrimitiveLine.delete(stray);
out.strayRemoved = stray.length;
await new Promise(r => setTimeout(r, 200));
// 2) 基线
const before = await drcN();
out.before = before.n;
out.beforeV = before.v;
// 3) 原长段换三段上弓（多候选）
const T = { net: 'PA1', layer: 2, w: 10, x1: 951.1785, y1: 492.912, x2: 530.8968, y2: 495.8717 };
const yAt = x => T.y1 + (x - T.x1) * (T.y2 - T.y1) / (T.x2 - T.x1);
let done = false;
for (const lift of [35, 25, 15]) {
  const P1 = [620, yAt(620) - lift], P2 = [540, yAt(540) - lift];
  await eda.pcb_PrimitiveLine.delete(['e7f05d8bd98f9d1a']);
  await new Promise(r => setTimeout(r, 150));
  await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, P1[0], P1[1], T.w, false);
  await eda.pcb_PrimitiveLine.create(T.net, T.layer, P1[0], P1[1], P2[0], P2[1], T.w, false);
  await eda.pcb_PrimitiveLine.create(T.net, T.layer, P2[0], P2[1], T.x2, T.y2, T.w, false);
  await new Promise(r => setTimeout(r, 150));
  const after = await drcN();
  if (after.n <= before.n) {
    out.lift = lift; out.after = after.n; out.final = after.n; done = true;
    out.saved = await eda.pcb_Document.save();
    break;
  }
  // 还原：删三段候选，重建原段
  const kill = [];
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    if ((await s.getState_Net()) !== 'PA1' || (await s.getState_Layer()) !== 2) continue;
    const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
    for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
      if (Math.hypot(ex - P1[0], ey - P1[1]) < 2 || Math.hypot(ex - P2[0], ey - P2[1]) < 2) { kill.push(id); break; }
    }
  }
  if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
  await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, T.x2, T.y2, T.w, false);
  await new Promise(r => setTimeout(r, 150));
}
if (!done) {
  out.lift = null;
  out.final = (await drcN()).n;
}
return out;
