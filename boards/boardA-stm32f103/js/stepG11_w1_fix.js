// stepG11: W1 四处线宽对齐（按 id 精确改；上一轮误改了 L1 同几何孪生段，本轮纠正）
const out = { ops: [] };
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const fixes = [
  { id: 'b61e6842539aa7e5', w: 20 },  // L1 stub 还原
  { id: '644cd228c8c96581', w: 20 },  // L1 stub 还原
  { id: 'dc6154b3022ac9c7', w: 10 },  // L2 stub 对齐 7b2187c0
  { id: 'd1c714bca9913171', w: 5 }    // L2 stub 对齐 d58914ab
];
const cur0 = await drcCount();
for (const f of fixes) {
  const o = await eda.pcb_PrimitiveLine.get([f.id]);
  if (!o) { out.ops.push({ id: f.id, skipped: 'not-found' }); continue; }
  const s = o[0] || o;
  const oldW = await s.getState_LineWidth();
  await eda.pcb_PrimitiveLine.modify(f.id, { lineWidth: f.w });
  await new Promise(r => setTimeout(r, 150));
  out.ops.push({ id: f.id, w: oldW + '->' + f.w });
}
out.drcBefore = cur0;
out.drcAfter = await drcCount();
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
await eda.pcb_Document.save();
return out;
