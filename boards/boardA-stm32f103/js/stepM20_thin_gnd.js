// stepM20: GND 网络门禁瘦身——保护 stub(焊盘→过孔) 与直插焊盘，其余段按长到短分块删，DRC 违规即整块还原
// 语义无关：唯一真值是 DRC。base 基线在开头测量；块删除后违规不增才保留。
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { restored: [], deleted: [], protected: 0 };
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1800));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
const SEGS = [], VIAS = [], PADS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  SEGS.push({ id, layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  VIAS.push({ x: await s.getState_X(), y: await s.getState_Y() });
}
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  PADS.push({ x: await s.getState_X(), y: await s.getState_Y(), tht: !!s.hole });
}
// stub 保护：一端焊盘中心 0.5mil、另一端过孔中心 0.5mil
const isStub = new Set();
for (const s of SEGS) {
  for (const pd of PADS) {
    for (const v of VIAS) {
      const a = Math.hypot(s.x1 - pd.x, s.y1 - pd.y) < 0.5 && Math.hypot(s.x2 - v.x, s.y2 - v.y) < 0.5;
      const b = Math.hypot(s.x2 - pd.x, s.y2 - pd.y) < 0.5 && Math.hypot(s.x1 - v.x, s.y1 - v.y) < 0.5;
      if (a || b) isStub.add(s.id);
    }
  }
}
out.protected = isStub.size;
out.loaded = { segs: SEGS.length, vias: VIAS.length, pads: PADS.length };
const base = await drcN();
out.base = base;
// 候选：非 stub，按长度降序（长跑线最可能冗余）
const cand = SEGS.filter(s => !isStub.has(s.id)).map(s => ({ ...s, len: Math.hypot(s.x2 - s.x1, s.y2 - s.y1) })).sort((a, b) => b.len - a.len);
out.cand = cand.length;
const CHUNK = 8, MAXCHECK = 22;
let checks = 0;
for (let i = 0; i < cand.length && checks < MAXCHECK; i += CHUNK) {
  const chunk = cand.slice(i, i + CHUNK);
  await eda.pcb_PrimitiveLine.delete(chunk.map(s => s.id));
  await new Promise(r => setTimeout(r, 250));
  const n = await drcN();
  checks++;
  if (n > base) {
    // 违规增加：整块还原
    for (const s of chunk) {
      await eda.pcb_PrimitiveLine.create('GND', s.layer, s.x1, s.y1, s.x2, s.y2, s.w, false);
    }
    await new Promise(r => setTimeout(r, 250));
    out.restored.push(chunk.map(s => s.id));
  } else {
    out.deleted.push(...chunk.map(s => s.id));
  }
}
const finalN = await drcN();
out.final = finalN;
out.deletedCount = out.deleted.length;
out.restoredCount = out.restored.reduce((a, b) => a + b.length, 0);
out.result = finalN <= base ? 'OK-已存盘' : 'FINAL-EXCEEDED';
await eda.pcb_Document.save();
return out;
