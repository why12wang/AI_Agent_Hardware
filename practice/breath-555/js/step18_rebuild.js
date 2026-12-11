// step18: 重建问题连接——删除 5 处共点/悬空导线组，改用「单组折线 + 网络名/电源符号」
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const out = { delWires: [], delFlags: [], creates: [], flags: [] };

// 1. 删除 14 个旧导线组
const deadWires = [
  '6af08def93f72075', '1df0d8190c03267e', '0233534545629f3d', // BAT 三点共端
  '025f6c9d06f523f7', '250d4de966f9b40c', 'a1ac7027c080e562', // VDD 簇
  'fc5daf85cd04c416', '92e59fe979784a66', 'f5786ac67dd4226f',
  '6a39194dcfe58ea5', 'dab8f47651fbb145', '406822c289f0f2f4', // THR/DISCH 簇
  '1a7c3256aae14dda', 'fe088d4e22266b55'                        // Q1.B 簇
];
for (const id of deadWires) {
  const r = await eda.sch_SourcePrimitiveWire.remove({ ...ctx, primitiveId: id });
  out.delWires.push({ id, ok: r.ok, err: r.ok ? undefined : (r.error && r.error.code) });
}
// 2. 删除 2 个孤儿网络符号
for (const id of ['54fa8c4bf8fe0284', 'de6d74ab4bc9c19b']) {
  const r = await eda.sch_SourcePrimitiveComponent.remove({ ...ctx, primitiveId: id });
  out.delFlags.push({ id, ok: r.ok, err: r.ok ? undefined : (r.error && r.error.code) });
}
// 3. C1 移位并重新绑定器件
const mv = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId: 'd87951b11578303e', x: 1560, y: 790 });
out.moveC1 = mv.ok;
const rb = await eda.sch_SourcePrimitiveComponent.replace({ ...ctx, primitiveId: 'd87951b11578303e', libraryUuid: '0819f05c4eef4c71ace90d822a990e87', name: 'CL21A106KAYNNNE_C15850' });
out.rebindC1 = rb.ok;

// 4. 重建导线（每个逻辑节点 = 单组折线；跨节点用网络名/电源符号合并）
const newWires = [
  ['BAT', [700, 830, 760, 830, 760, 705, 930, 705], 'VBAT'], // U1.5 -> J2.1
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
for (const [tag, line, net] of newWires) {
  try {
    const r = net ? await eda.sch_PrimitiveWire.create(line, net) : await eda.sch_PrimitiveWire.create(line);
    out.creates.push({ tag, ok: true, id: r && r.getState_PrimitiveId ? String(r.getState_PrimitiveId()) : '?' });
  } catch (e) { out.creates.push({ tag, ok: false, err: String(e) }); }
}
// 5. 新电源符号
const newFlags = [
  ['Power', 'VBAT', 895, 850], ['Power', 'VBAT', 1425, 910],
  ['Power', 'VBAT', 1445, 955], ['Power', 'VBAT', 1465, 945],
  ['Ground', 'GND', 1605, 790]
];
for (const [type, net, x, y] of newFlags) {
  const r = await eda.sch_SourcePrimitiveComponent.addNetFlag({ ...ctx, type, net, x, y, rotation: 0, mirror: false });
  out.flags.push({ net, x, y, ok: r.ok, err: r.ok ? undefined : (r.error && r.error.code) });
}

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));
const violations = await eda.sch_Drc.check(true, false, true);
out.violationCount = Array.isArray(violations) ? violations.length : String(violations);
out.violations = Array.isArray(violations) ? violations : undefined;
try {
  const nf = await eda.sch_ManufactureData.getNetlistFile('breath-555-netlist-protel2', 'Protel2');
  if (nf) { out.netSaved = await eda.sys_FileSystem.saveFileToFileSystem('U:\\AI_Agent_Hardware\\runs\\smoke-555\\netlist-protel2.txt', nf); }
  else out.net = 'empty';
} catch (e) { out.netErr = String(e); }
return out;
