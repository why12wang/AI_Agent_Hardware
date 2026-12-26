// stepP38b: W1 线宽统一（缓存段表版）——度2节点两段取同宽，优先加宽，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
// 一次性采集并缓存
const MAP = new Map();
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  MAP.set(id, { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const out = { fixed: [], failed: [] };
const before = await drcN();
out.before = before;
const pairs = [
  ["f97999a2a1e09742", "b39385b851717fc2"],
  ["a17dfad423d5878f", "8d9d41b8d92390cf"],
  ["6f49d864a00f61f6", "e3d1ee3b6b301f70"],
  ["e03bf6861dafb223", "76e91fedb590a749"],
  ["9de4c1df501bf75c", "10c10aaf8dad1657"],
  ["96fe6c2b7a5a6287", "f4f5f6f33ae2f0f0"],
  ["2a6a51dae919c1eb", "3bb58349ad9b84af"],
  ["62bea0622f4803f5", "bc0bb01404218de1"]
];
function killByGeom(segs) {
  const kill = [];
  for (const g of MAP.values()) {
    if (g.net !== segs[0].net || g.layer !== segs[0].layer) continue;
    for (const t of segs) {
      const m1 = Math.hypot(g.x1 - t.x1, g.y1 - t.y1) + Math.hypot(g.x2 - t.x2, g.y2 - t.y2);
      const m2 = Math.hypot(g.x1 - t.x2, g.y1 - t.y2) + Math.hypot(g.x2 - t.x1, g.y2 - t.y1);
      if (Math.min(m1, m2) < 1) { kill.push(g.id); break; }
    }
  }
  return kill;
}
for (const [id1, id2] of pairs) {
  const segs = [MAP.get(id1), MAP.get(id2)];
  if (!segs[0] || !segs[1]) { out.failed.push([id1, id2, 'missing']); continue; }
  const clone = segs.map(g => ({ ...g }));
  const wMax = Math.max(clone[0].w, clone[1].w), wMin = Math.min(clone[0].w, clone[1].w);
  let done = false;
  for (const w of [wMax, wMin]) {
    const kill = killByGeom(clone);
    if (kill.length) { await eda.pcb_PrimitiveLine.delete(kill); for (const k of kill) MAP.delete(k); }
    await new Promise(r => setTimeout(r, 100));
    const r1 = await eda.pcb_PrimitiveLine.create(clone[0].net, clone[0].layer, clone[0].x1, clone[0].y1, clone[0].x2, clone[0].y2, w, false);
    const r2 = await eda.pcb_PrimitiveLine.create(clone[1].net, clone[1].layer, clone[1].x1, clone[1].y1, clone[1].x2, clone[1].y2, w, false);
    const rid1 = r1 && (r1.primitiveId || (r1.value && r1.value.primitiveId));
    const rid2 = r2 && (r2.primitiveId || (r2.value && r2.value.primitiveId));
    if (rid1) MAP.set(rid1, { ...clone[0], id: rid1, w }); else MAP.set('tmp_' + clone[0].id + '_' + w, { ...clone[0], w });
    if (rid2) MAP.set(rid2, { ...clone[1], id: rid2, w }); else MAP.set('tmp_' + clone[1].id + '_' + w, { ...clone[1], w });
    await new Promise(r => setTimeout(r, 100));
    const d = await drcN();
    if (d <= before) { out.fixed.push([id1, id2, w]); done = true; break; }
  }
  if (!done) {
    const kill = killByGeom(clone);
    if (kill.length) { await eda.pcb_PrimitiveLine.delete(kill); for (const k of kill) MAP.delete(k); }
    await eda.pcb_PrimitiveLine.create(clone[0].net, clone[0].layer, clone[0].x1, clone[0].y1, clone[0].x2, clone[0].y2, clone[0].w, false);
    await eda.pcb_PrimitiveLine.create(clone[1].net, clone[1].layer, clone[1].x1, clone[1].y1, clone[1].x2, clone[1].y2, clone[1].w, false);
    await new Promise(r => setTimeout(r, 100));
    out.failed.push([id1, id2, 'both-widths-violate']);
  }
}
out.final = await drcN();
if (out.final <= before) out.saved = await eda.pcb_Document.save();
return out;
