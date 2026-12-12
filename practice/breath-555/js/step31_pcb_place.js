// step31: PCB 功能分区布局——电源(左)/电池(中)/555(右)
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// [ref, x, y, rot]  单位 mil，板框 2000x1600
const layout = [
  // 电源区（左）：Type-C -> TP4056 充电
  ['J1',   350, 1400, 0],   // USB Type-C
  ['C5',   350, 1100, 0],   // VBUS 去耦
  ['R8',   250,  900, 0],   // CC2 5.1k
  ['R7',   450,  900, 0],   // CC1 5.1k
  ['U1',   700, 1150, 0],   // TP4056
  ['R6',   700,  880, 0],   // PROG 1.2k
  ['LED2', 620,  640, 0],   // CHRG 指示
  ['R5',   820,  640, 0],   // LED2 限流 1k
  // 电池区（中）
  ['J2',  1100, 1400, 0],   // PH-2A 电池座
  ['C6',  1100, 1100, 0],   // VBAT 去耦
  // 555 呼吸灯区（右）
  ['U2',  1450, 1250, 0],   // TLC555
  ['R1',  1750, 1400, 0],   // 10k
  ['R2',  1750, 1220, 0],   // 100k
  ['C1',  1750, 1040, 0],   // 10uF 定时
  ['C2',  1750,  860, 0],   // CONT 去耦
  ['C4',  1450,  860, 0],   // VBAT 去耦
  ['R3',  1350,  640, 0],   // 基极 10k
  ['C3',  1550,  640, 0],   // 平滑 10uF
  ['Q1',  1750,  640, 0],   // S8050
  ['R4',  1750,  420, 0],   // LED 限流 470R
  ['LED1',1750,  220, 0]    // 呼吸灯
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
  moved.push({ ref, ok: !!r });
}
await new Promise(r => setTimeout(r, 1500));

// 回读验证
const comps2 = await eda.pcb_PrimitiveComponent.get(ids);
const finalPos = comps2.map(c => ({ ref: c.getState_Designator(), x: c.getState_X(), y: c.getState_Y() }));
await eda.pcb_Document.save();
return { movedCount: moved.filter(m => m.ok).length, moved, finalPos };
