const ns = Object.keys(eda);
const out = { ns, proto: {} };
for (const name of ['pcb_Document', 'pcb_Board', 'pcb_Drc', 'pcb_PrimitivePour', 'dmt_Project']) {
  try {
    const o = eda[name];
    out.proto[name] = { own: Object.getOwnPropertyNames(o).slice(0, 80), proto: Object.getOwnPropertyNames(Object.getPrototypeOf(o)).slice(0, 120) };
  } catch (e) { out.proto[name] = String(e); }
}
return out;
