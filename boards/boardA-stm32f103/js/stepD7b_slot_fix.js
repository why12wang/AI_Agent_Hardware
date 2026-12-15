// stepD7b: 槽孔带手术 —— 删 GND/VBUS/BOOT0 违规线段，按 v1 验证走廊改道，铺铜 + DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};

// 1) 删除违规线段（GND 穿 e44 链 8 段、VBUS 贴 e45 2 段、BOOT0 穿 e45 1 段）
const delIds = [
  '993d0fb9809dcbc3', 'd3152a5afae9727d', 'ada186e0f48b4936', '165a4737521c5b0a',
  'd6e2a22ac92a1b71', '58657988e5f75f68', '90fac93cb7301be2', '845a35fff4d48ae2',
  'abc74b9c71f4362d', 'f82e09a39caab7ba',
  '2c472756f83cdd87'
];
const allIds = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const existing = new Set(allIds);
const reallyDelete = delIds.filter(id => existing.has(id));
out.deleted = reallyDelete;
if (reallyDelete.length) await eda.pcb_PrimitiveLine.delete(reallyDelete);
await new Promise(r => setTimeout(r, 1200));

// 2) 重建（v1 已验证安全走廊 + 左侧开阔区绕行）
const mk = [];
// GND: e25 -> y=370 母线 -> e29 焊盘（底层母线区避开 VBUS 层2竖线，本层走线）
mk.push(await eda.pcb_PrimitiveLine.create('GND', 1, 271.2, 313, 271.2, 370, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('GND', 1, 271.2, 370, 346, 370, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('GND', 1, 346, 370, 349.9, 340, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('GND', 1, 349.9, 340, 349.9, 306.7, 10, false));
// VBUS: 贴 e24 焊盘正上/下方 6mil 线，距 e45 槽 12.4mil（>11.8 要求）
mk.push(await eda.pcb_PrimitiveLine.create('VBUS', 1, 168.8, 313, 168.8, 195, 6, false));
mk.push(await eda.pcb_PrimitiveLine.create('VBUS', 1, 168.8, 195, 170, 194, 6, false));
// BOOT0: 左侧开阔区绕开 e45/e30 焊盘，全层 1
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 1, 148, 585, 148, 350, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 1, 148, 350, 38, 350, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 1, 38, 350, 38, 182, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 1, 38, 182, 148, 182, 10, false));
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
