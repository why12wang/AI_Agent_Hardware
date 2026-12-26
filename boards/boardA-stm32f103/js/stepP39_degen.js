// stepP39: 退化短段并入邻居——len<2mil 段：邻居延申到其远端点后删除，DRC 门禁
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
const MAP = new Map();
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const g = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() };
  g.len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
  MAP.set(id, g);
}
const degens = [...MAP.values()].filter(g => g.len < 2);
const out = { merged: [], failed: [], degens: degens.map(g => ({ id: g.id, net: g.net, len: +g.len.toFixed(2) })) };
const before = await drcN();
out.before = before;
for (const D of degens) {
  // 找共享端点的邻居（同网同层，排除自身）
  let N = null, shareA = null;
  for (const g of MAP.values()) {
    if (g.id === D.id || g.net !== D.net || g.layer !== D.layer) continue;
    for (const [ax, ay] of [[D.x1, D.y1], [D.x2, D.y2]]) {
      if (Math.hypot(g.x1 - ax, g.y1 - ay) < 0.5) { N = g; shareA = [ax, ay]; break; }
      if (Math.hypot(g.x2 - ax, g.y2 - ay) < 0.5) { N = g; shareA = [ax, ay]; break; }
    }
    if (N) break;
  }
  if (!N) { out.failed.push([D.id, 'no-neighbor']); continue; }
  // 邻居远端 → 退化段远端
  const farD = (Math.hypot(D.x1 - shareA[0], D.y1 - shareA[1]) < 0.5) ? { x: D.x2, y: D.y2 } : { x: D.x1, y: D.y1 };
  const farN = (Math.hypot(N.x1 - shareA[0], N.y1 - shareA[1]) < 0.5) ? { x: N.x2, y: N.y2 } : { x: N.x1, y: N.y1 };
  // 删 D 与 N，建延长段 N'
  await eda.pcb_PrimitiveLine.delete([D.id, N.id]);
  MAP.delete(D.id); MAP.delete(N.id);
  await new Promise(r => setTimeout(r, 100));
  const r1 = await eda.pcb_PrimitiveLine.create(N.net, N.layer, farN.x, farN.y, farD.x, farD.y, N.w, false);
  const rid1 = r1 && (r1.primitiveId || (r1.value && r1.value.primitiveId));
  if (rid1) MAP.set(rid1, { id: rid1, net: N.net, layer: N.layer, w: N.w, x1: farN.x, y1: farN.y, x2: farD.x, y2: farD.y, len: Math.hypot(farD.x - farN.x, farD.y - farN.y) });
  await new Promise(r => setTimeout(r, 100));
  const d = await drcN();
  if (d <= before) { out.merged.push(D.id); }
  else {
    // 还原 D 与 N，删 N'
    if (rid1) await eda.pcb_PrimitiveLine.delete([rid1]);
    if (rid1) MAP.delete(rid1);
    await eda.pcb_PrimitiveLine.create(D.net, D.layer, D.x1, D.y1, D.x2, D.y2, D.w, false);
    await eda.pcb_PrimitiveLine.create(N.net, N.layer, N.x1, N.y1, N.x2, N.y2, N.w, false);
    MAP.set(D.id, D); MAP.set(N.id, N);
    await new Promise(r => setTimeout(r, 100));
    out.failed.push([D.id, 'drc']);
  }
}
out.final = await drcN();
if (out.final <= before) out.saved = await eda.pcb_Document.save();
return out;
