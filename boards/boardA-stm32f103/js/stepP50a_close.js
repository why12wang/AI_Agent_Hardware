// stepP50a: 关闭 PCB 文档（为磁盘文件回滚让路）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
await eda.dmt_EditorControl.closeDocument(pcbUuid);
await new Promise(r => setTimeout(r, 1000));
return { closed: true };
