// stepA1c: 删除重复板子 Board1_1，保留 Board1，输出干净结构
const del = await eda.dmt_Board.deleteBoard('Board1_1');
await eda.dmt_Project.waitForReady();
const info = await eda.dmt_Project.getCurrentProjectInfo();
await eda.sch_SourceDocument.waitForPersistReady({ projectId: info.uuid, timeoutMs: 60000 });
return {
  deletedBoard1_1: del,
  structure: info.data.map(d => ({
    name: d.name,
    sch: d.schematic && { name: d.schematic.name, uuid: d.schematic.uuid, pages: d.schematic.page && d.schematic.page.map(p => ({ name: p.name, uuid: p.uuid })) },
    pcb: d.pcb && { name: d.pcb.name, uuid: d.pcb.uuid }
  }))
};
