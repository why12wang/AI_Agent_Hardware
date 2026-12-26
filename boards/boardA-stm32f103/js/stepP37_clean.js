// stepP37: PA1 区域去冗余+修间距——先删疑似冗余长斜段 7837a818（DRC 门禁），不行则局部上弓 5b835018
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
const before = await drcN();
out.before = before.n;
// 尝试1：删冗余长斜段
await eda.pcb_PrimitiveLine.delete(['7837a818e4e8ef93']);
await new Promise(r => setTimeout(r, 150));
let cur = await drcN();
out.tryDelete = cur.n;
if (cur.n > before.n) {
  // 还原
  await eda.pcb_PrimitiveLine.create('PA1', 2, 951.1785, 492.912, 530.8968, 495.8717, 10, false);
  await new Promise(r => setTimeout(r, 150));
  cur = await drcN();
  out.restoredDiag = true;
}
if (cur.n === 0) {
  out.final = 0;
  out.saved = await eda.pcb_Document.save();
  return out;
}
// 尝试2：局部上弓 5b835018（若还在）
const o = await eda.pcb_PrimitiveLine.get(['5b835018268a6ee1']);
if (o) {
  const s = o[0] || o;
  const T = { net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  const yAt = x => T.y1 + (x - T.x1) * (T.y2 - T.y1) / (T.x2 - T.x1);
  for (const lift of [35, 25, 15]) {
    const P1 = [620, yAt(620) - lift], P2 = [540, yAt(540) - lift];
    await eda.pcb_PrimitiveLine.delete(['5b835018268a6ee1']);
    await new Promise(r => setTimeout(r, 150));
    await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, P1[0], P1[1], T.w, false);
    await eda.pcb_PrimitiveLine.create(T.net, T.layer, P1[0], P1[1], P2[0], P2[1], T.w, false);
    await eda.pcb_PrimitiveLine.create(T.net, T.layer, P2[0], P2[1], T.x2, T.y2, T.w, false);
    await new Promise(r => setTimeout(r, 150));
    const a = await drcN();
    if (a.n <= cur.n) {
      out.lift = lift; out.after = a.n; out.final = a.n;
      out.saved = await eda.pcb_Document.save();
      return out;
    }
    // 还原该候选
    const kill = [];
    for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
      const o2 = await eda.pcb_PrimitiveLine.get([id]); if (!o2) continue;
      const t = o2[0] || o2;
      if ((await t.getState_Net()) !== T.net || (await t.getState_Layer()) !== T.layer) continue;
      const x1 = await t.getState_StartX(), y1 = await t.getState_StartY(), x2 = await t.getState_EndX(), y2 = await t.getState_EndY();
      for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
        if (Math.hypot(ex - P1[0], ey - P1[1]) < 2 || Math.hypot(ex - P2[0], ey - P2[1]) < 2) { kill.push(id); break; }
      }
    }
    if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
    await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, T.x2, T.y2, T.w, false);
    await new Promise(r => setTimeout(r, 150));
  }
}
out.final = (await drcN()).n;
return out;
