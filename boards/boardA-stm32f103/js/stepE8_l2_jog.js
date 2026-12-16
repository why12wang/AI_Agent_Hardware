// stepE8: L2 竖线绕 VBUS 过孔小折线（628→618 阶梯）+ DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

const delL = ['2da7e54c8bcb5cc7', '6eac31d011ceb1eb'];
const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
out.deleted = delL.filter(id => lineIds.has(id));
if (out.deleted.length) await eda.pcb_PrimitiveLine.delete(out.deleted);
await new Promise(r => setTimeout(r, 800));

const mk = [];
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 628, 352, 618, 370, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 618, 370, 618, 410, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 618, 410, 840.9425, 422.046, 10, false));
out.created = mk.map(c => c && c.getState_PrimitiveId());
await new Promise(r => setTimeout(r, 1500));

out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  try {
    const d = await eda.pcb_Drc.checkDetailed();
    out.violationCount = d.totalCount;
    out.violations = (d.violations || []).map(v => ({
      g: v.globalIndex, t: v.obj1Type, o1: v.obj1, o2: v.obj2, o2t: v.obj2Type,
      d: Math.round(v.minDistance * 1000) / 1000, c: Math.round(v.clearance * 1000) / 1000,
      at: [Math.round(v.position.x), Math.round(v.position.y)]
    }));
  } catch (e) { out.drcDetail = String(e); }
}
await eda.pcb_Document.save();
return out;
