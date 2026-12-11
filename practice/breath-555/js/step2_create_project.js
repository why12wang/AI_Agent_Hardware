// step2: 创建 breath-555 工程（eprj3）+ 原理图/图页/PCB/板子，并等待落盘
const out = {};
const uuid = await eda.dmt_Project.createProject(
  'breath-555',
  'breath-555',
  undefined,
  undefined,
  '锂电池供电555呼吸灯板，Type-C充电——嘉立创EDA AI生态热身赛练习链路验证',
  undefined,
  'eprj3'
);
out.projectUuid = uuid;
if (!uuid) { out.error = 'createProject returned empty'; return out; }

await eda.dmt_Project.openProject(uuid);
await eda.dmt_Project.waitForReady();

const schUuid = await eda.dmt_Schematic.createSchematic();
const pageUuid = await eda.dmt_Schematic.createSchematicPage(schUuid);
const pcbUuid = await eda.dmt_Pcb.createPcb();
const boardName = await eda.dmt_Board.createBoard(schUuid, pcbUuid);
await eda.dmt_Project.waitForReady();
out.schUuid = schUuid;
out.pageUuid = pageUuid;
out.pcbUuid = pcbUuid;
out.board = boardName;

let ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: uuid, timeoutMs: 60000 });
if (!ready.ok && ready.error && ready.error.code === 'PERSIST_TIMEOUT') {
  ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: uuid, timeoutMs: 120000 });
}
out.persist = ready;

const info = await eda.dmt_Project.getCurrentProjectInfo();
out.info = info;
return out;
