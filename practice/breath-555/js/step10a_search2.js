// step10a: 补充检索——TLC555、10uF 电容、5.1k、2P 接插件、LED
const queries = ['TLC555', 'TL555', 'CL21A106KAYNNNE', '0603WAF5101T5E', 'Header-2P', '2.54-2P', 'KF301-2P', 'PH-2A', 'LED-0603'];
const out = {};
for (const q of queries) {
  try {
    const items = await eda.lib_Device.search(q);
    out[q] = (items || []).slice(0, 5).map(i => ({
      name: i.name, uuid: i.uuid, lib: i.libraryUuid,
      lcsc: i.otherProperty && i.otherProperty.supplierId
    }));
  } catch (e) { out[q] = String(e); }
}
return out;
