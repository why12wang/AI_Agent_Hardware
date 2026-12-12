// stepA1: 创建板型A工程（STM32F103C8T6 最小系统板）单板/单原理图/单图页/单PCB
const out = {};
const uuid = await eda.dmt_Project.createProject(
  'boardA-stm32f103', 'boardA-stm32f103', undefined, undefined,
  '板型A：STM32F103C8T6(LQFP48) 最小系统板——AMS1117-3.3/8MHz晶振/复位/SWD/Micro-USB/LED，双层≤50×50mm，嘉立创EDA AI生态热身赛 T1',
  undefined, 'eprj3'
);
out.projectUuid = uuid;
if (!uuid) { out.error = 'createProject returned empty'; return out; }

await eda.dmt_Project.openProject(uuid);
await eda.dmt_Project.waitForReady();

const schUuid = await eda.dmt_Schematic.createSchematic();
const pcbUuid = await eda.dmt_Pcb.createPcb();
const boardName = await eda.dmt_Board.createBoard(schUuid, pcbUuid);
await eda.dmt_Project.waitForReady();
out.schUuid = schUuid;
out.pcbUuid = pcbUuid;
out.board = boardName;

let info = await eda.dmt_Project.getCurrentProjectInfo();
let sch = info.data[0].schematic;
if (!sch.page || sch.page.length === 0) {
  out.addedPage = await eda.dmt_Schematic.createSchematicPage(schUuid);
  await eda.dmt_Project.waitForReady();
  info = await eda.dmt_Project.getCurrentProjectInfo();
  sch = info.data[0].schematic;
}

const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: uuid, timeoutMs: 60000 });
out.persist = ready;
out.summary = {
  boards: info.data.map(d => d.name),
  schName: sch.name,
  pages: sch.page.map(p => ({ name: p.name, uuid: p.uuid })),
  pcb: info.data[0].pcb.name
};
return out;
