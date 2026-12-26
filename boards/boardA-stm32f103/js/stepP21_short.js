// stepP21: B1 短段清理——删除 5mil≤len<max(12mil,线宽) 的短段，分块 DRC 门禁（违规即整块还原）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { restored: [], deleted: [] };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1500));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const ALL = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  const w = await s.getState_LineWidth();
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 5 || len >= Math.max(12, w)) continue;
  ALL.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w, x1, y1, x2, y2, len });
}
out.cand = ALL.length;
const base = await drcN();
out.base = base;
ALL.sort((a, b) => a.len - b.len); // 先删最短的
const CHUNK = 6, MAXCHECK = 42;
let checks = 0;
for (let i = 0; i < ALL.length && checks < MAXCHECK; i += CHUNK) {
  const chunk = ALL.slice(i, i + CHUNK);
  await eda.pcb_PrimitiveLine.delete(chunk.map(s => s.id));
  await new Promise(r => setTimeout(r, 250));
  const n = await drcN();
  checks++;
  if (n > base) {
    for (const s of chunk) {
      await eda.pcb_PrimitiveLine.create(s.net, s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    }
    await new Promise(r => setTimeout(r, 250));
    out.restored.push(...chunk.map(s => s.id));
  } else {
    out.deleted.push(...chunk.map(s => s.id));
  }
}
out.final = await drcN();
out.deletedCount = out.deleted.length;
out.restoredCount = out.restored.length;
out.result = out.final <= base ? 'OK' : 'FINAL-EXCEEDED';
out.saved = await eda.pcb_Document.save();
return out;
