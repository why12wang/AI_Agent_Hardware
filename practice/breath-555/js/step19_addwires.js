// step19: 用 add()+网络名 重建 14 条导线（同名网络自动合并，端点不共点）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const wires = [
  ['BAT', [700, 830, 760, 830, 760, 705, 930, 705], 'VBAT'],
  ['C6V', [930, 850, 895, 850], null],
  ['VDD', [1400, 910, 1425, 910], null],
  ['R1V', [1470, 910, 1445, 910, 1445, 955], null],
  ['C4V', [1500, 945, 1465, 945], null],
  ['DISCH1', [1510, 910, 1510, 900, 1400, 900], 'DISCH'],
  ['DISCH2', [1510, 870, 1535, 870], 'DISCH'],
  ['THR1', [1400, 890, 1425, 890], 'THR'],
  ['THR2', [1300, 900, 1275, 900], 'THR'],
  ['THR3', [1470, 870, 1445, 870], 'THR'],
  ['THR4', [1540, 790, 1515, 790], 'THR'],
  ['C1G', [1580, 790, 1605, 790], null],
  ['QB1', [1720, 850, 1750, 850], 'QBASE'],
  ['QB2', [1640, 760, 1665, 760], 'QBASE']
];
const results = [];
for (const [tag, line, net] of wires) {
  const opts = { ...ctx, line };
  if (net) opts.net = net;
  const r = await eda.sch_SourcePrimitiveWire.add(opts);
  results.push({ tag, ok: r.ok, id: r.ok ? r.value.primitiveId : undefined, net: r.ok ? r.value.net : undefined, err: r.ok ? undefined : (r.error && r.error.code) });
}
try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
let netSaved = false;
try {
  const nf = await eda.sch_ManufactureData.getNetlistFile('breath-555-netlist-protel2', 'Protel2');
  if (nf) netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\netlist-protel2.txt', nf);
} catch (e) {}
return {
  results,
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined,
  netSaved
};
