// stepD5: 板型A PCB v2 布局返工（按 24mil 焊盘间距/46.5mil 板边距重排）+ 重布线 + 铺铜 + DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// 全量布局表（38 件，pad bbox 间距 ≥30mil，SMD 距板边 ≥50mil）
const layout = [
  ['J1',   220,  260, 0], ['U2',  330,  545, 0], ['C9',  330,  745, 0], ['R3',  330,  815, 0],
  ['LED1', 330,  880, 0], ['SW1', 280, 1000, 0], ['R1',  550, 1000, 0], ['C7',  750, 1060, 0],
  ['U1',   900,  800, 0], ['C4', 1180,  800, 0], ['C5',  900, 1100, 0], ['C6',  620,  800, 0],
  ['R2',  1350,  950, 0], ['J2', 1580,  700, 0], ['R4',  550, 1150, 0], ['LED2', 550, 1250, 0],
  ['SW2',  750, 1300, 0], ['R8',  650, 1400, 0],
  ['U4',   480,  120, 0], ['U3',  820,  210, 0], ['C11', 1080, 180, 0], ['R9', 1150,  300, 0],
  ['Q1',  1290,  300, 0], ['R10', 1150, 430, 0], ['Q2', 1290,  430, 0],
  ['C8',   430,  300, 0], ['C1',  640,  470, 0], ['C2',  950,  470, 0], ['Y1',  820,  570, 0],
  ['C3',   680,  690, 0],
  ['R5',  1400, 1150, 0], ['U5', 1550, 1250, 0], ['R6', 1720, 1250, 0], ['R7', 1720, 1390, 0],
  ['C10', 1550, 1390, 0],
  ['J3',    70, 1150, 90], ['J4', 1880, 1150, 90], ['J5', 975, 1880, 0]
];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();
const moved = [];
for (const [ref, x, y, rot] of layout) {
  const id = byRef[ref];
  if (!id) { moved.push({ ref, ok: false, err: 'NOT_FOUND' }); continue; }
  const r = await eda.pcb_PrimitiveComponent.modify(id, { x, y, rotation: rot });
  if (!r) moved.push({ ref, ok: false, err: 'modify failed' });
}
const moveFail = moved.filter(m => !m.ok);

// 清线 + 自动布线
await eda.pcb_Document.clearRouting();
async function runAutoJob(start) {
  const { jobId } = await start();
  for (;;) {
    const status = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (!status) throw new Error(`auto job ${jobId} not found`);
    if (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')
      return { jobId, state: status.state, last: (await eda.pcb_Document.getAutoJobLog(jobId)).logs.slice(-4) };
    await new Promise((resolve, reject) => {
      if (!eda.sys_Timer.setTimeoutTimer(`poll-${jobId}`, 1000, resolve))
        reject(new Error('failed to schedule the next poll'));
    });
  }
}
const route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));
const rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

const passed = await eda.pcb_Drc.check(true, false, false);
const out = { moveFail, route, rebuilt, drcPassed: passed };
if (!passed) {
  try {
    const d = await eda.pcb_Drc.checkDetailed();
    out.violationCount = d.totalCount;
    out.violations = (d.violations || []).slice(0, 40);
  } catch (e) { out.drcDetail = String(e); }
}
await eda.pcb_Document.save();
return out;
