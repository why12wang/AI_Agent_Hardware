// stepB2: 板型A PCB 功能分区布局（含去耦贴电源脚/连接器靠板边/晶振贴MCU）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// [ref, x, y]  mil，板框 1800x1600
const layout = [
  // 电源区（左侧板边）：Micro-USB -> AMS1117 -> 指示
  ['J1',  130,  260],   // Micro-USB 贴左边
  ['C8',  330,  340],   // LDO 输入电容
  ['U2',  330,  480],   // AMS1117-3.3
  ['C9',  330,  620],   // LDO 输出电容
  ['R3',  330,  780],   // 电源 LED 限流
  ['LED1',330,  880],   // 电源 LED
  ['SW1', 250, 1000],   // 复位按键
  // 晶振区（贴 MCU 左上）
  ['Y1',  600,  400],   // 8MHz
  ['C1',  600,  250],   // 负载电容
  ['C2',  850,  250],   // 负载电容
  // 主控区（居中）
  ['U1',  900,  800],   // STM32F103C8T6
  ['C3',  900,  500],   // VDD 去耦（上）
  ['C4', 1180,  800],   // VDD 去耦（右）
  ['C5',  900, 1100],   // VDD 去耦（下）
  ['C6',  620,  800],   // VDDA 去耦（左）
  ['R1',  550, 1000],   // NRST 上拉
  ['C7',  750, 1000],   // NRST 滤波
  ['R2', 1350,  950],   // BOOT0 下拉
  // 接口/指示区（右侧板边）
  ['J2', 1580,  700],   // SWD 1x4 贴右边
  ['R4',  550, 1150],   // 用户 LED 限流
  ['LED2',550, 1250]    // 用户 LED
];

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();

const moved = [];
for (const [ref, x, y] of layout) {
  const id = byRef[ref];
  if (!id) { moved.push({ ref, ok: false, err: 'NOT_FOUND' }); continue; }
  const r = await eda.pcb_PrimitiveComponent.modify(id, { x, y, rotation: 0 });
  moved.push({ ref, ok: !!r });
}
await new Promise(r => setTimeout(r, 1500));
const comps2 = await eda.pcb_PrimitiveComponent.get(ids);
const finalPos = comps2.map(c => ({ ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()) }));
await eda.pcb_Document.save();
return { movedCount: moved.filter(m => m.ok).length, movedFail: moved.filter(m => !m.ok), finalPos };
