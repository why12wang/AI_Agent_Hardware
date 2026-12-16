// stepE5: 晶振核心环终稿——OSCIN 三段 L1 零过孔绕行；OSCOUT 1 过孔最优走廊（DTR/OSCIN 夹缝门+焊盘间 9.5mil 槽）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

// 删除 stepE2 的两条直线（各自撞障），保留 OSCIN tap e025347ae8f7b39f
const delL = ['645e78c061b6f9e0', 'a10aeffc5af79bd5'];
const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
out.deleted = delL.filter(id => lineIds.has(id));
if (out.deleted.length) await eda.pcb_PrimitiveLine.delete(out.deleted);
await new Promise(r => setTimeout(r, 800));

const mk = [];
// ---- OSCIN 核心环：C1焊盘(580,340)→Y1焊盘e13(806.7,476.5)，全 L1、零过孔 ----
mk.push(await eda.pcb_PrimitiveLine.create('OSCIN', 1, 580, 340, 620, 405, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCIN', 1, 620, 405, 778, 405, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCIN', 1, 778, 405, 806.7, 476.5, 10, false));
// ---- OSCOUT 核心：C2焊盘(1060,330)→L2→via(771,349)→L1 夹缝走廊→Y1焊盘e15(893.3,543.5)，仅 1 过孔 ----
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 1060, 330, 1040, 332, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 1040, 332, 771, 349, 10, false));
mk.push(await eda.pcb_PrimitiveVia.create('OSCOUT', 771, 349, 12, 24));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 771, 349, 786.9, 385, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 786.9, 385, 850, 450, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 850, 450, 852, 506, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 852, 506, 857, 530, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 857, 530, 893.3, 543.5, 10, false));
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
