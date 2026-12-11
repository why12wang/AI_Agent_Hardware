// step7: 清理重复文档——删除幻影板（Schematic1_1/PCB1/Board1），保留 Board1_1 并改名
const out = {};
out.delSch = await eda.dmt_Schematic.deleteSchematic('a4413b0522534f41');
await eda.dmt_Project.waitForReady().catch(() => false);
out.delPcb = await eda.dmt_Pcb.deletePcb('42fb30f021dbe0b5');
await eda.dmt_Project.waitForReady().catch(() => false);
out.delBoard = await eda.dmt_Board.deleteBoard('Board1');
await eda.dmt_Project.waitForReady().catch(() => false);
try { out.delPanel = await eda.dmt_Panel.deletePanel('Panel1'); } catch (e) { out.delPanel = String(e); }
await eda.dmt_Project.waitForReady().catch(() => false);
out.renamedBoard = await eda.dmt_Board.modifyBoardName('Board1_1', 'Board1');
await eda.dmt_Project.waitForReady().catch(() => false);
try {
  const tabId = await eda.dmt_EditorControl.openDocument('20daabc61b4cb752');
  if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
  out.renamedPcb = await eda.dmt_Pcb.modifyPcbName('20daabc61b4cb752', 'PCB1');
} catch (e) { out.renamedPcb = String(e); }
await eda.dmt_Project.waitForReady().catch(() => false);

const info = await eda.dmt_Project.getCurrentProjectInfo();
out.tree = (info.data || []).map(d => ({
  type: d.itemType, name: d.name,
  schematic: d.schematic ? { name: d.schematic.name, pages: (d.schematic.page || []).map(p => p.name) } : null,
  pcb: d.pcb ? d.pcb.name : null
}));
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: info.uuid, timeoutMs: 60000 });
out.persist = ready;
return out;
