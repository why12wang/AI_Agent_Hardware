// stepE6: OSCOUT 核心终稿——经 U3 下方 L2 走廊绕过 VBUS L2 墙，单过孔落 (840.9,422)，L1 复用原 DRC 验证过的 e13/e14 焊盘夹缝链
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

// 删除 stepE5 的 OSCOUT 组（2 L2 + via + 5 L1），保留 OSCIN 三条
const delL = ['dd90678e9143e5cc', '9f7251bc965b5c90', '110aeff5e8b5df7a', '2f6d66d2b91c6606', '8662fd4e0e349bad', '92dd30cd8d15d3dd', '78bd2fed1e873487'];
const delV = ['21e034ea3e9fcaee'];
const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
const viaIds = new Set(await eda.pcb_PrimitiveVia.getAllPrimitiveId());
out.deletedLines = delL.filter(id => lineIds.has(id));
out.deletedVias = delV.filter(id => viaIds.has(id));
if (out.deletedLines.length) await eda.pcb_PrimitiveLine.delete(out.deletedLines);
if (out.deletedVias.length) await eda.pcb_PrimitiveVia.delete(out.deletedVias);
await new Promise(r => setTimeout(r, 800));

const mk = [];
// L2 走廊：C2焊盘(1060,330) → 绕 RTS 端点 → U3 焊盘排下方(2层，合法) → 绕 VBUS via → (840.9425,422.046)
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 1060, 330, 1040, 334, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 1040, 334, 620, 352, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 620, 352, 620, 420, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 2, 620, 420, 840.9425, 422.046, 10, false));
mk.push(await eda.pcb_PrimitiveVia.create('OSCOUT', 840.9425, 422.046, 12, 24));
// L1 夹缝链（原自动布线 DRC 验证过的逐点坐标）：via → e13/e14 间隙 → e14/e15 间隙 → Y1 e15
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 840.9425, 422.046, 840.9425, 445.668, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 840.9425, 445.668, 846.848, 451.5735, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 846.848, 451.5735, 846.848, 485.038, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 846.848, 485.038, 852.7535, 490.9435, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 852.7535, 490.9435, 854.722, 492.912, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 854.722, 492.912, 854.722, 502.7545, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 854.722, 502.7545, 864.5645, 512.597, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 864.5645, 512.597, 864.5645, 514.5655, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 864.5645, 514.5655, 894.092, 544.093, 10, false));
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
