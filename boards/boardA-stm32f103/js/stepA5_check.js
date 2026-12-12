// stepA5: 打开原理图页 -> 核对连线结果 -> DRC -> 导出网表（上一步 DRC 因图页未打开而失败，连线写入需此处核实）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const pageUuid = p.data[0].schematic.page[0].uuid;

// 1. 打开图页标签（DRC/导出的前置条件）
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (!tabId) throw new Error('图页标签打开失败');
await eda.dmt_EditorControl.waitForDocumentReady(tabId);

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));

// 2. 现场核实：画布层导线总数
const out = { tabId };
try {
  const wires = await eda.sch_PrimitiveWire.getAll();
  out.wireCount = Array.isArray(wires) ? wires.length : String(wires);
} catch (e) { out.wireCount = 'ERR:' + String(e); }

// 3. DRC
const violations = await eda.sch_Drc.check(true, false, true);
out.violationCount = Array.isArray(violations) ? violations.length : String(violations);
out.violations = Array.isArray(violations) ? violations : undefined;

// 4. 网表导出
const net = await eda.sch_ManufactureData.getNetlistFile('boardA-net', 'Protel2');
if (net) out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\boardA-stm32f103\\netlist-protel2.txt', net);
return out;
