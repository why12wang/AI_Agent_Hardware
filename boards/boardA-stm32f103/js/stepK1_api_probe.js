const out = {};
for (const name of ['pcb_Layer', 'dmt_Pcb', 'dmt_Board', 'dmt_SourcePcb', 'pcb_Dfm', 'pcb_ManufactureData']) {
  try {
    const o = eda[name];
    out[name] = { own: Object.getOwnPropertyNames(o).slice(0, 60), proto: Object.getOwnPropertyNames(Object.getPrototypeOf(o)).slice(0, 150) };
  } catch (e) { out[name] = String(e); }
}
return out;
