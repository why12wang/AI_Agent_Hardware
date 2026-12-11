// step15: 器件绑定修复 + 补 EP 引线 + 导线分组快照 + DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const ctx = {
  projectId: p.uuid,
  schematicName: p.data[0].schematic.name,
  pageName: p.data[0].schematic.page[0].name
};
const SYS_LIB = '0819f05c4eef4c71ace90d822a990e87';
const rebind = [
  ['R5', 'f009bd4b065dda13', '0603WAF1001T5E'],
  ['R6', '796abf04764b9509', '0603WAF1201T5E'],
  ['R7', 'f35c385198bdc53b', '0603WAF5101T5E'],
  ['R8', 'a3cef430c7315cff', '0603WAF5101T5E'],
  ['R1', '7dac0e8b41430a2d', '0603WAF1002T5E'],
  ['R3', 'aab7f86203e3c9c2', '0603WAF1002T5E'],
  ['R2', '584e8bc17ae8b4d9', '0603WAF1003T5E'],
  ['R4', 'cbe7e19a92717d5d', '0603WAF4700T5E'],
  ['C1', 'd87951b11578303e', 'CL21A106KAYNNNE_C15850'],
  ['C2', 'ed13eae185b716b3', 'CL21A106KAYNNNE_C15850'],
  ['C3', '24a75384dc57e001', 'CL21A106KAYNNNE_C15850'],
  ['C4', '22993cef4c152361', 'CC0603KRX7R9BB104'],
  ['LED1', '1119108aecabe70b', 'LED-0603'],
  ['LED2', '52cdf4c8c1f9ec06', 'LED-0603']
];
const bindResults = [];
for (const [ref, primitiveId, name] of rebind) {
  const r = await eda.sch_SourcePrimitiveComponent.replace({ ...ctx, primitiveId, libraryUuid: SYS_LIB, name });
  bindResults.push({ ref, ok: r.ok, error: r.ok ? undefined : (r.error && r.error.code) });
}

// 补 EP（U1 引脚 9）→ GND
const wEP = await eda.sch_SourcePrimitiveWire.add({ ...ctx, line: [700, 870, 735, 870, 735, 905] });
const fEP = await eda.sch_SourcePrimitiveComponent.addNetFlag({ ...ctx, type: 'Ground', net: 'GND', x: 735, y: 905, rotation: 0, mirror: false });

try { await eda.sch_Document.waitForAllDocsConsistent({ projectId: ctx.projectId, timeoutMs: 60000 }); } catch (e) {}
await new Promise(r => setTimeout(r, 2000));

// 导线分组快照（画布层）
let wiresRaw = '';
try {
  const all = await eda.sch_PrimitiveWire.getAll();
  wiresRaw = JSON.stringify(all);
} catch (e) { wiresRaw = 'ERR:' + String(e); }

const violations = await eda.sch_Drc.check(true, false, true);
return {
  bindResults,
  epWire: wEP.ok ? wEP.value : wEP.error,
  epFlag: fEP.ok ? fEP.value : fEP.error,
  violationCount: Array.isArray(violations) ? violations.length : String(violations),
  violations: Array.isArray(violations) ? violations : undefined,
  wiresRaw: wiresRaw.length > 9000 ? wiresRaw.slice(0, 9000) + '...TRUNC' : wiresRaw
};
