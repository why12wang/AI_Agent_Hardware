// step11: 调整器件布局到可布线位置
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const moves = [
  ['R5', 'f009bd4b065dda13', 820, 940],
  ['R6', '796abf04764b9509', 520, 850],
  ['R7', 'f35c385198bdc53b', 460, 890],
  ['R8', 'a3cef430c7315cff', 240, 890],
  ['LED2', '52cdf4c8c1f9ec06', 830, 900],
  ['R1', '7dac0e8b41430a2d', 1490, 910],
  ['R2', '584e8bc17ae8b4d9', 1490, 870],
  ['C1', 'd87951b11578303e', 1560, 870],
  ['C2', 'ed13eae185b716b3', 1490, 830],
  ['R3', 'aab7f86203e3c9c2', 1700, 850],
  ['C3', '24a75384dc57e001', 1620, 760],
  ['R4', 'cbe7e19a92717d5d', 1820, 640],
  ['LED1', '1119108aecabe70b', 1820, 500],
  ['C4', '22993cef4c152361', 1520, 945]
];
const results = [];
for (const [ref, primitiveId, x, y] of moves) {
  const r = await eda.sch_SourcePrimitiveComponent.update({ ...ctx, primitiveId, x, y });
  results.push({ ref, ok: r.ok, error: r.ok ? undefined : r.error });
}
const ready = await eda.sch_SourceDocument.waitForPersistReady({ projectId: ctx.projectId, timeoutMs: 60000 });
return { results, persist: ready };
