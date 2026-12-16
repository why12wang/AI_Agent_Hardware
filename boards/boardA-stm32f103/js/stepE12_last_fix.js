// stepE12: 最后 1 条——3V3 短线 6→5mil，补 0.06mil 差额 + DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
await eda.pcb_PrimitiveLine.modify('401556b7c8bbc043', { lineWidth: 5 });
out.modified = true;
await new Promise(r => setTimeout(r, 1200));
out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
out.drcPassed = await eda.pcb_Drc.check(true, false, false);
if (!out.drcPassed) { try { const d = await eda.pcb_Drc.checkDetailed(); out.violations = (d.violations || []).map(v => ({ o1: v.obj1, o2: v.obj2, d: v.minDistance, c: v.clearance })); } catch (e) {} }
await eda.pcb_Document.save();
return out;
