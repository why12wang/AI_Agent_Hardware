const out = {};
const st = await eda.pcb_Layer.getStackup();
out.stack = st.layers.map(l => [l.layerId, l.layerName, l.layerType, l.kind, l.zIndex]);
out.pours = (await eda.pcb_PrimitivePour.getAll()).map(p => [p.primitiveId, p.net, p.layer, p.pourName]);
const passed = await eda.pcb_Drc.check(true, false, false);
out.drc = passed ? 0 : (await eda.pcb_Drc.checkDetailed()).violations.length;
return out;
