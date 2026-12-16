// stepE9: 电源/地线宽阶梯整改——GND/VBUS/3V3/VREF_3V3/V3 批量加宽 20mil，冲突段自动回退原宽（按电流豁免），直至 DRC 清零
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

const powerNets = ['GND', 'VBUS', '3V3', 'VREF_3V3', 'V3'];
const orig = {}; // id -> {net, w}
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (!powerNets.includes(net)) continue;
  const w = await s.getState_LineWidth();
  if (w >= 20) continue;
  orig[id] = { net, w };
}
out.candidateCount = Object.keys(orig).length;

// 批量加宽
let n = 0;
for (const id of Object.keys(orig)) {
  try { await eda.pcb_PrimitiveLine.modify(id, { lineWidth: 20 }); n++; } catch (e) {}
}
out.widened = n;
await new Promise(r => setTimeout(r, 1500));
out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));

// 迭代回退冲突段
out.rounds = [];
const origKeys = new Set(Object.keys(orig));
for (let round = 1; round <= 4; round++) {
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) { out.drcPassed = true; break; }
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  const revert = new Set();
  for (const v of vs) {
    if (origKeys.has(v.obj1)) revert.add(v.obj1);
    if (origKeys.has(v.obj2)) revert.add(v.obj2);
  }
  out.rounds.push({ round, violations: vs.length, reverted: revert.size });
  if (revert.size === 0) { out.stuck = vs.slice(0, 10).map(v => ({ o1: v.obj1, t: v.obj1Type, o2: v.obj2, o2t: v.obj2Type, at: [Math.round(v.position.x), Math.round(v.position.y)] })); break; }
  for (const id of revert) {
    try { await eda.pcb_PrimitiveLine.modify(id, { lineWidth: orig[id].w }); origKeys.delete(id); } catch (e) {}
  }
  await new Promise(r => setTimeout(r, 1200));
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2500));
}

if (!out.drcPassed) {
  const passed = await eda.pcb_Drc.check(true, false, false);
  out.drcPassed = passed;
}
// 统计终态线宽分布
const finalDist = {};
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const net = await s.getState_Net();
  if (!powerNets.includes(net)) continue;
  const w = await s.getState_LineWidth();
  const k = net + '@' + w;
  finalDist[k] = (finalDist[k] || 0) + 1;
}
out.finalWidthDist = finalDist;
out.revertedCount = out.candidateCount - Object.keys(origKeys).length + (out.rounds.reduce((a, r) => a + r.reverted, 0));
await eda.pcb_Document.save();
return out;
