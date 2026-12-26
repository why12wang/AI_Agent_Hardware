// stepP31: 删除 PA2 两根孤立断连走线（No Connection 违规对象），DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1000));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, v: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  return { n: (d.violations || []).length, v: d.violations || [] };
}
const out = {};
const before = await drcN();
out.before = before.n;
const backups = [];
for (const id of ["bed9d5426a0642b6", "146524ec1dc3ab1f"]) {
  const o = await eda.pcb_PrimitiveLine.get([id]);
  if (!o) continue;
  const s = o[0] || o;
  backups.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
out.backups = backups;
if (backups.length) {
  await eda.pcb_PrimitiveLine.delete(backups.map(b => b.id));
  await new Promise(r => setTimeout(r, 200));
}
const after = await drcN();
out.after = after.n;
out.remaining = after.v;
if (after.n > before.n) {
  for (const b of backups) await eda.pcb_PrimitiveLine.create(b.net, b.layer, b.x1, b.y1, b.x2, b.y2, b.w, false);
  await new Promise(r => setTimeout(r, 200));
  out.restored = true;
  out.final = (await drcN()).n;
} else {
  out.restored = false;
  out.final = after.n;
  out.saved = await eda.pcb_Document.save();
}
return out;
