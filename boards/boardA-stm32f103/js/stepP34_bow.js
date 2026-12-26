// stepP34: 间距违规走线外弓避让 TH Pad——原段换两段外弓，DRC 门禁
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
const o = await eda.pcb_PrimitiveLine.get(["e7f05d8bd98f9d1a"]);
if (!o) { out.missing = true; return out; }
const s = o[0] || o;
const T = { net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
out.track = T;
// 找 pad 中心（违例点附近 TH Pad）
const r = await eda.pcb_Primitive.findPrimitives({ net: T.net });
const items = (r && r.items) || [];
let pad = null;
for (const it of items) {
  if (it.type !== 'ComponentPad') continue;
  const cx = (it.bbox.left + it.bbox.right) / 2, cy = (it.bbox.top + it.bbox.bottom) / 2;
  if (Math.hypot(cx - 579.7187, cy - 500.048) < 40) { pad = { cx, cy, d: it.designator, id: it.id }; break; }
}
out.pad = pad;
// 中点外弓：垂直方向背离 pad 偏移 30mil
const mx = (T.x1 + T.x2) / 2, my = (T.y1 + T.y2) / 2;
let dx = T.x2 - T.x1, dy = T.y2 - T.y1;
const L = Math.hypot(dx, dy) || 1;
let px = -dy / L, py = dx / L;
if (pad) {
  if ((mx + px * 30 - pad.cx) ** 2 + (my + py * 30 - pad.cy) ** 2 > (mx - px * 30 - pad.cx) ** 2 + (my - py * 30 - pad.cy) ** 2) { } else { px = -px; py = -py; }
}
const nx = mx + px * 30, ny = my + py * 30;
const before = await drcN();
out.before = before.n;
await eda.pcb_PrimitiveLine.delete(["e7f05d8bd98f9d1a"]);
await new Promise(r2 => setTimeout(r2, 150));
await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, nx, ny, T.w, false);
await eda.pcb_PrimitiveLine.create(T.net, T.layer, nx, ny, T.x2, T.y2, T.w, false);
await new Promise(r2 => setTimeout(r2, 150));
const after = await drcN();
out.after = after.n;
if (after.n > before.n) {
  // 还原
  await eda.pcb_PrimitiveLine.create(T.net, T.layer, T.x1, T.y1, T.x2, T.y2, T.w, false);
  await new Promise(r2 => setTimeout(r2, 150));
  out.restored = true;
  out.final = (await drcN()).n;
} else {
  out.restored = false;
  out.final = after.n;
  out.saved = await eda.pcb_Document.save();
}
return out;
