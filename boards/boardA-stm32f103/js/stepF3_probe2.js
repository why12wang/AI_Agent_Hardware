const out = {};
try {
  const ids = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
  out.lineCount = ids.length;
  const p = await eda.dmt_Project.getCurrentProjectInfo();
  out.projKeys = (p.data || []).map(d => Object.keys(d)).slice(0, 6);
} catch (e) { out.err = String(e); }
return out;
