// stepA1b: 核对工程创建进度，缺什么补什么（幂等）
const out = {};
let info = await eda.dmt_Project.getCurrentProjectInfo();
out.before = JSON.parse(JSON.stringify(info));
if (!info || !info.data || info.data.length === 0) {
  // 工程未打开则按 uuid 打开
  const all = await eda.dmt_Project.getAllProjectsInfo();
  out.allProjects = all;
  const hit = (all || []).find(p => p.friendlyName === 'boardA-stm32f103' || p.name === 'boardA-stm32f103');
  if (hit) { await eda.dmt_Project.openProject(hit.uuid); await eda.dmt_Project.waitForReady(); info = await eda.dmt_Project.getCurrentProjectInfo(); }
}
if (!info || !info.data || info.data.length === 0) { out.error = 'project not open'; return out; }

let board = info.data[0];
if (!board.schematic || !board.pcb) {
  const schUuid = board.schematic ? board.schematic.uuid : await eda.dmt_Schematic.createSchematic();
  const pcbUuid = board.pcb ? board.pcb.uuid : await eda.dmt_Pcb.createPcb();
  await eda.dmt_Project.waitForReady();
  info = await eda.dmt_Project.getCurrentProjectInfo();
  out.created = { schUuid, pcbUuid };
}
let sch = info.data[0].schematic;
if (!sch.page || sch.page.length === 0) {
  out.addedPage = await eda.dmt_Schematic.createSchematicPage(sch.uuid);
  await eda.dmt_Project.waitForReady();
  info = await eda.dmt_Project.getCurrentProjectInfo();
  sch = info.data[0].schematic;
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: info.projectUuid || undefined, timeoutMs: 60000 });
out.persist = ready;
out.summary = {
  projectUuid: info.projectUuid,
  boards: info.data.map(d => d.name),
  schName: sch.name,
  pages: sch.page.map(p => ({ name: p.name, uuid: p.uuid })),
  pcb: info.data[0].pcb.name,
  pcbUuid: info.data[0].pcb.uuid
};
return out;
