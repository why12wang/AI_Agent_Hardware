// stepE4: 放置 J3/J4（1x16，候选名逐个试）+ 桩线 + ERC + 网表
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const err = [];
const out = { tried: [] };

// 1) 候选名逐个试放 J3
const candidates = ['2.54-1*16P直针', 'PZ2.54-1*16', 'PM2.54-1*16', '2.54-1*16P母'];
let devName = null, idJ3 = null;
for (const name of candidates) {
  const r = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: LIB, name, x: 2250, y: 250, designator: 'J3', rotation: 0, mirror: false });
  out.tried.push({ name, ok: !!r.ok, code: r.ok ? undefined : (r.error && r.error.code) });
  if (r.ok) { devName = name; idJ3 = r.value && (r.value.primitiveId || r.value); break; }
}
if (!devName) { out.err = 'no candidate works'; return out; }
const r4 = await eda.sch_SourcePrimitiveComponent.add({ ...ctx, libraryUuid: LIB, name: devName, x: 2250, y: 550, designator: 'J4', rotation: 0, mirror: false });
if (!r4.ok) { out.err = 'J4 add failed ' + JSON.stringify(r4.error); return out; }
const idJ4 = r4.value && (r4.value.primitiveId || r4.value);
out.placed = { devName, idJ3, idJ4 };

// 2) 桩线
const pins = {};
for (const [ref, id] of [['J3', idJ3], ['J4', idJ4]]) {
  const g = await eda.sch_SourcePin.getGeometry({ ...ctx, primitiveId: id });
  pins[ref] = g.ok ? g.value : g.error;
}
const DIRS = { L: [-40, 0], R: [40, 0], U: [0, -45], D: [0, 45] };
const nets = {
  J3: ['KEY1','PA1','PA2','PA3','PA4','PA5','PA6','PA7','PA8','UART_TX','UART_RX','PA11','PA12','SWDIO','SWCLK','PA15'],
  J4: ['PB0','PB1','PB2','PB3','PB4','PB5','PB6','PB7','PB8','PB9','PB10','PB11','PB12','PB13','PB14','PB15']
};
out.stub = 0;
for (const [ref, list] of Object.entries(nets)) {
  for (const pd of (pins[ref] || [])) {
    const i = parseInt(pd.pinNumber, 10) - 1;
    const net = list[i];
    if (!net) { err.push('no net for ' + ref + '.' + pd.pinNumber); continue; }
    const dir = pd.side === 'left' ? 'L' : pd.side === 'right' ? 'R' : pd.side === 'top' ? 'U' : 'D';
    const [dx, dy] = DIRS[dir];
    const r = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [pd.x, pd.y, pd.x + dx, pd.y + dy], net });
    if (r.ok) out.stub++; else err.push('stub ' + ref + '.' + pd.pinNumber + ' ' + JSON.stringify(r.error));
  }
}
out.pins = Object.fromEntries(Object.entries(pins).map(([k, v]) => [k, (v || []).map(pd => ({ n: pd.pinNumber, x: pd.x, y: pd.y, side: pd.side }))]));
out.errList = err;

// 3) ERC + 网表
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId);
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
out.violationCount = Array.isArray(violations) ? violations.length : String(violations);
out.violations = Array.isArray(violations) ? violations.slice(0, 20) : undefined;
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-v3-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-v3-protel2.txt', net);
return out;
