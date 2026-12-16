// stepE2: 晶振三线规范化——核心环 U1↔Y1↔C1/C2 全 L1 零过孔；排针引出分支改从 C1/C2 焊盘处 tap，不再横穿晶振环
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};

// ---- 删除 OSCIN 核心 L2 树 + 2 个过孔（保留 U1↔Y1 L1、J5 引出链、C1 焊盘小桩） ----
const delOscIn = ['a1ced105c3534ef6','b68ae9df3b868a2e','2aa6f4d8eb30620d','3fdc7281caa567cf','a532bc074a9c1e85','cb9acdb277e364aa','bf9e2f700f94d795','f9a78fb661a6404a','fd56dd7cbf2730a5','87abaf54d8426ffd'];
// ---- 删除 OSCOUT 核心链（C2→Y1 绕层） ----
const delOscOut = ['926147f0a39950c3','00852c1ba98e27b3','f1c7f8b13086a2b1','e84876c6809d3872','779da78d84ac18d0','e52558add8dbdda2','4aad19744710b746','6d04798536db3181','29607787d884f56e','67adc7fb503ab811','25b41e8492aaa1e7','8cc191e134220155','cc068ed8c4ec6f4e','075fe6ea305a0756'];
const delVias = ['3576f7e3bbf2ad84','bc899b5adb30a0c9','c2b72027f8dacfcf','a48dde8518cd2006'];

const lineIds = new Set(await eda.pcb_PrimitiveLine.getAllPrimitiveId());
const viaIds = new Set(await eda.pcb_PrimitiveVia.getAllPrimitiveId());
const delL = [...delOscIn, ...delOscOut].filter(id => lineIds.has(id));
const delV = delVias.filter(id => viaIds.has(id));
if (delL.length) await eda.pcb_PrimitiveLine.delete(delL);
if (delV.length) await eda.pcb_PrimitiveVia.delete(delV);
out.deletedLines = delL; out.deletedVias = delV;
await new Promise(r => setTimeout(r, 1000));

// ---- 新核心环（全 L1、10mil、零过孔） ----
const mk = [];
// OSCIN: C1 焊盘 (580,340) → Y1 焊盘 (807.5,477.2)
mk.push(await eda.pcb_PrimitiveLine.create('OSCIN', 1, 580, 340, 807.5, 477.2, 10, false));
// OSCIN J5 引出改从 C1 焊盘 tap：原 L1 链端点 (612.5965,437.794) → C1 焊盘
mk.push(await eda.pcb_PrimitiveLine.create('OSCIN', 1, 612.5965, 437.794, 580, 340, 10, false));
// OSCOUT: C2 焊盘 (1059.446,329.5265) → Y1 焊盘 (894.092,544.093)
mk.push(await eda.pcb_PrimitiveLine.create('OSCOUT', 1, 1059.446, 329.5265, 894.092, 544.093, 10, false));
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
