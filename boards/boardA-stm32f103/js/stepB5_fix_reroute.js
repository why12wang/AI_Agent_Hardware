// stepB5: 清除布线 -> 修正 6 个器件位置（间距/板边间距）-> 重新自动布线
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
out.cleared = await eda.pcb_Document.clearRouting();
await new Promise(r => setTimeout(r, 1500));

// 修正位置：J1 避开板边、C8 避开 J1/U2、C9 避开 U2 焊盘、C1/C2 拉开、C7 避开 U1 焊盘
const fixes = [
  ['J1', 220, 260],
  ['C8', 500, 310],
  ['C9', 330, 680],
  ['C1', 520, 230],
  ['C2', 800, 250],
  ['C7', 750, 1060]
];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();
out.moves = [];
for (const [ref, x, y] of fixes) {
  const r = await eda.pcb_PrimitiveComponent.modify(byRef[ref], { x, y, rotation: 0 });
  out.moves.push({ ref, ok: !!r });
}
await new Promise(r => setTimeout(r, 1500));

// 重新自动布线
async function runAutoJob(start) {
  const { jobId } = await start();
  for (;;) {
    const status = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (!status) throw new Error(`auto job ${jobId} not found`);
    if (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')
      return { jobId, status, snapshot: await eda.pcb_Document.getAutoJobLog(jobId) };
    await new Promise((resolve, reject) => {
      if (!eda.sys_Timer.setTimeoutTimer(`poll-${jobId}`, 1000, resolve))
        reject(new Error('failed to schedule the next poll'));
    });
  }
}
out.route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));
await eda.pcb_Document.save();
return out;
