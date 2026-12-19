const out = { steps: [] };
try {
  out.steps.push('proj');
  const p = await eda.dmt_Project.getCurrentProjectInfo();
  out.proj = { dataLen: (p.data || []).length, hasPcb: !!(p.data[0] && p.data[0].pcb) };
  const pcbUuid = p.data[0].pcb.uuid;
  const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
  await eda.dmt_EditorControl.waitForDocumentReady(tabId);
  await eda.dmt_EditorControl.activateDocument(tabId);
  out.steps.push('doc');
  out.lineCount = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
  out.steps.push('lines');
  const padIds = await eda.pcb_PrimitivePad.getAllPrimitiveId();
  out.padIdCount = padIds.length;
  out.steps.push('padIds');
  const pads = await eda.pcb_PrimitivePad.get(padIds);
  out.padsRet = pads === null ? 'null' : (Array.isArray(pads) ? 'array:' + pads.length : typeof pads);
  out.steps.push('padsGet');
  const viaIds = await eda.pcb_PrimitiveVia.getAllPrimitiveId();
  out.viaCount = viaIds.length;
  out.steps.push('viaIds');
  const vias = await eda.pcb_PrimitiveVia.get(viaIds);
  out.viasRet = vias === null ? 'null' : (Array.isArray(vias) ? 'array:' + vias.length : typeof vias);
  out.steps.push('viasGet');
} catch (e) { out.err = String(e); }
return out;
