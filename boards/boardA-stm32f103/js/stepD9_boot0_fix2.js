// stepD9: BOOT0 走廊二次修正（y=260 通道避开 e47 焊盘/孔，过孔退让 e24 与 GND 斜线）+ DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

// 删除 stepD8 的 5 段线 + 2 过孔
const delLines = ['481ada1d3f9da17e', '2d27acc69cd4f9f1', 'aff5edabfbecfe73', '6dfabeed5cc85f81', '93db5cc4b15851db'];
const delVias = ['c179acdbd2138ee9', 'a0b30b451767ec21'];
const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
const viaIds = new Set(await eda.pcb_PrimitiveVia.getAllPrimitiveId());
out.deletedLines = delLines.filter(id => lineIds.has(id));
out.deletedVias = delVias.filter(id => viaIds.has(id));
if (out.deletedLines.length) await eda.pcb_PrimitiveLine.delete(out.deletedLines);
if (out.deletedVias.length) await eda.pcb_PrimitiveVia.delete(out.deletedVias);
await new Promise(r => setTimeout(r, 1000));

const mk = [];
mk.push(await eda.pcb_PrimitiveVia.create('BOOT0', 148, 365, 12, 24));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 2, 148, 365, 42, 365, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 2, 42, 365, 42, 260, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 2, 42, 260, 150, 260, 10, false));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 2, 150, 260, 150, 215, 10, false));
mk.push(await eda.pcb_PrimitiveVia.create('BOOT0', 150, 215, 12, 24));
mk.push(await eda.pcb_PrimitiveLine.create('BOOT0', 1, 150, 215, 148, 182, 10, false));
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
