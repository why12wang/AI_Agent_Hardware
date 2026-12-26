// stepP49: 状态探针（防中断后状态不明）：DRC + 过孔数 + 走线数
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
async function drcSafe() {
  for (let i = 0; i < 3; i++) {
    try {
      await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
      await new Promise(r => setTimeout(r, 1300));
      const passed = await eda.pcb_Drc.check(true, false, false);
      if (passed) return { n: 0, v: [] };
      const d = await eda.pcb_Drc.checkDetailed();
      if (d && d.violations) return { n: d.violations.length, v: d.violations };
    } catch (e) { await new Promise(r => setTimeout(r, 500)); }
  }
  return { n: -1, v: [] };
}
const d = await drcSafe();
const vias = await eda.pcb_PrimitiveVia.getAllPrimitiveId();
const lines = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
return { drcN: d.n, detail: d.v.slice(0, 5), viaCount: vias.length, lineCount: lines.length };
