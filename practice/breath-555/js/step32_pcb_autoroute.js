// step32: 自动布线（超高速引擎 optimization:2）并轮询到完成
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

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

const route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));
await eda.pcb_Document.save();
return { route };
