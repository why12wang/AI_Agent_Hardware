const out = {};
try {
  const drc = await eda.pcb_Drc.check(true, false, false);
  out.drcPassed = drc;
  out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
} catch (e) { out.err = String(e); }
return out;
