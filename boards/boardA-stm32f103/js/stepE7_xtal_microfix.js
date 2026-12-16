// stepE7: 晶振环微调——退让 C1/e13/e14 焊盘角 0.3~1.5mil 级余量修正
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

const delL = ['0799415dee2f28da', '7d67cc1e6943cf35', 'b83da68901858b6c', '47f03e319087fe73', '936d1019c3a75a43', '4803c514213aefc6', 'b33cbf1186801125'];
const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
out.deleted = delL.filter(id => lineIds.has(id));
if (out.deleted.length) await eda.pcb_PrimitiveLine.delete(out.deleted);
await new Promise(r => setTimeout(r, 800));

const mk = [];
// L2：横线整体右移（避 C1 TH 焊盘 e7），竖线 x=620→628
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 1040, 334, 628, 352, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 628, 352, 628, 420, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 628, 420, 840.9425, 422.046, 10, false));
// L1：via 上来先右偏 2mil 再下行（退 e13 角），e14 角处改折线（退 e14 角）
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 840.9425, 422.046, 843, 445.668, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 843, 445.668, 846.848, 451.5735, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 854.722, 502.7545, 857, 513, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 857, 513, 864.5645, 514.5655, 10, false));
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
