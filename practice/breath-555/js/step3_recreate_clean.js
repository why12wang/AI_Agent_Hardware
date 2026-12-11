// step3: 清理重复工序，重建干净的 breath-555 工程（单板/单原理图/单图页/单PCB）
const OLD = 'cb6060d538de0e29f59f867c328175185ce39da9ce064d49c441b18e658a753f';
const out = {};
try { out.deleted = await eda.dmt_Project.deleteProject(OLD); } catch (e) { out.delErr = String(e); }
await new Promise(r => eda.sys_Timer.setTimeoutTimer('t-' + Math.random(), 1200, r));

const uuid = await eda.dmt_Project.createProject(
  'breath-555', 'breath-555', undefined, undefined,
  '锂电池供电555呼吸灯板，Type-C充电——嘉立创EDA AI生态热身赛练习链路验证',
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

let ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: uuid, timeoutMs: 60000 });
if (!ready.ok && ready.error && ready.error.code === 'PERSIST_TIMEOUT') {
  ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: uuid, timeoutMs: 120000 });
}
out.persist = ready;
out.summary = {
  boards: info.data.map(d => d.name),
  schName: sch.name,
  pages: sch.page.map(p => ({ name: p.name, uuid: p.uuid })),
  pcb: info.data[0].pcb.name
};
return out;
