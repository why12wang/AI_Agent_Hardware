// stepE1: 板型A 升级——排针改型（1x20×2 → 1x16×2 + 1x8，适配 ≤50×50mm 板框）+ 重接 40 路桩线 + ERC + 导出
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const err = [];
const okc = { wireRemoved: 0, removed: 0, placed: 0, stub: 0 };
const J3 = 'be3f11ee8487cc8f', J4 = 'f819085e8d113eb1';

// 1) 拔旧排针：先删其全部桩线，再删器件
for (const pid of [J3, J4]) {
  for (let i = 0; i < 20; i++) {
    const pinId = pid + '-e' + (5 + 4 * i);
    const r = await eda.sch_SourcePrimitiveWire.removePinWires({ ...ctx, primitiveId: pid, pinId });
    if (r.ok) okc.wireRemoved++; else err.push('rmWire ' + pinId + ' ' + JSON.stringify(r.error));
  }
}
for (const pid of [J3, J4]) {
  const r = await eda.sch_SourcePrimitiveComponent.remove({ ...ctx, primitiveId: pid });
  if (r.ok) okc.removed++; else err.push('remove ' + pid + ' ' + JSON.stringify(r.error));
}

// 2) 放新排针 J3/J4/J5
const plan = [
  ['J3', '2.54-1*16', 2250, 250],
  ['J4', '2.54-1*16', 2250, 550],
  ['J5', '2.54-1*8', 2250, 900]
];
const placed = {};
for (const [ref, name, x, y] of plan) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: LIB, name, x, y, designator: ref, rotation: 0, mirror: false });
  if (!r.ok) { err.push('add ' + ref + ' ' + JSON.stringify(r.error)); continue; }
  placed[ref] = r.value && (r.value.primitiveId || r.value);
  okc.placed++;
}
const pins = {};
for (const [ref, id] of Object.entries(placed)) {
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  pins[ref] = g.ok ? g.value : g.error;
}

// 3) 桩线：按实际引脚坐标接网
const DIRS = { L: [-40, 0], R: [40, 0], U: [0, -45], D: [0, 45] };
const nets = {
  J3: ['KEY1','PA1','PA2','PA3','PA4','PA5','PA6','PA7','PA8','UART_TX','UART_RX','PA11','PA12','SWDIO','SWCLK','PA15'],
  J4: ['PB0','PB1','PB2','PB3','PB4','PB5','PB6','PB7','PB8','PB9','PB10','PB11','PB12','PB13','PB14','PB15'],
  J5: ['ULED_K','PC14','PC15','OSCIN','OSCOUT','3V3','GND','VBUS']
};
for (const [ref, list] of Object.entries(nets)) {
  for (const pd of (pins[ref] || [])) {
    const i = parseInt(pd.pinNumber, 10) - 1;
    const net = list[i];
    const dir = pd.side === 'left' ? 'L' : pd.side === 'right' ? 'R' : pd.side === 'top' ? 'U' : 'D';
    const [dx, dy] = DIRS[dir];
    const r = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [pd.x, pd.y, pd.x + dx, pd.y + dy], net });
    if (r.ok) okc.stub++; else err.push('stub ' + ref + '.' + pd.pinNumber + ' ' + JSON.stringify(r.error));
  }
}

// 4) ERC + 导出
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
const out = { okc, err, placed, pins: Object.fromEntries(Object.entries(pins).map(([k, v]) => [k, (v || []).map(pd => ({ n: pd.pinNumber, x: pd.x, y: pd.y, side: pd.side }))])), violationCount: Array.isArray(violations) ? violations.length : String(violations) };
out.violations = Array.isArray(violations) ? violations.slice(0, 20) : undefined;
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-v3-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-v3-protel2.txt', net);
return out;
