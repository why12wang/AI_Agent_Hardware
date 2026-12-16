// stepE10: 加宽收口二轮——凡违例涉及的电源/地线一律回退 10mil（再不行 6mil），直到 DRC 清零或无可回退
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { rounds: [] };
const powerNets = ['GND', 'VBUS', '3V3', 'VREF_3V3', 'V3'];

async function getLineInfo(id) {
  try {
    const o = await eda.pcb_PrimitiveLine.get([id]);
    if (!o) return null;
    const s = o[0] || o;
    return { net: await s.getState_Net(), w: await s.getState_LineWidth() };
  } catch (e) { return null; }
}

for (let round = 1; round <= 6; round++) {
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) { out.drcPassed = true; break; }
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  const actions = [];
  for (const v of vs) {
    for (const oid of [v.obj1, v.obj2]) {
      const info = await getLineInfo(oid);
      if (!info || !powerNets.includes(info.net)) continue;
      if (info.w > 10) {
        try { await eda.pcb_PrimitiveLine.modify(oid, { lineWidth: 10 }); actions.push({ id: oid, net: info.net, from: info.w, to: 10 }); } catch (e) {}
      } else if (info.w > 6) {
        try { await eda.pcb_PrimitiveLine.modify(oid, { lineWidth: 6 }); actions.push({ id: oid, net: info.net, from: info.w, to: 6 }); } catch (e) {}
      } else {
        actions.push({ id: oid, net: info.net, w: info.w, unfixable: true, at: [Math.round(v.position.x), Math.round(v.position.y)] });
      }
    }
  }
  out.rounds.push({ round, violations: vs.length, actions: actions.length, unfixable: actions.filter(a => a.unfixable).length });
  out.lastActions = actions.slice(0, 12);
  if (actions.every(a => a.unfixable) || actions.length === 0) break;
  await new Promise(r => setTimeout(r, 1200));
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2500));
}
if (!out.drcPassed) out.drcPassed = await eda.pcb_Drc.check(true, false, false);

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
await eda.pcb_Document.save();
return out;
