// stepM19: 关键测试——导出制造文件是否会固化铺铜填充，之后 DRC 是否认可铺铜连通
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
async function drcN() {
  await new Promise(r => setTimeout(r, 2000));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
out.beforeExport = await drcN();
// 导出 Gerber（制造管线可能会计算铺铜填充）
try {
  const gerber = await eda.pcb_ManufactureData.getGerberFile('boardA-m19-gerber');
  out.gerberOk = !!gerber;
  if (gerber) out.gerberSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\boardA-m19-gerber.zip', gerber);
} catch (e) { out.gerberErr = String(e); }
await new Promise(r => setTimeout(r, 1500));
out.afterExport = await drcN();
// 若仍不认可，重建一次铺铜再看（导出可能顺带重建了填充缓存）
try {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
} catch (e) {}
out.afterRebuild = await drcN();
return out;
