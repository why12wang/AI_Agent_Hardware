// stepC2: 补检索——1x20 排针、220R、3.3k 电阻
const out = {};
const queries = ['2.54-1*20', '1*20 排针', 'DS1023-1*20', '0603WAF2200T5E', '0603WAF3301T5E', '220R 0603', '3.3K 0603'];
out.hits = {};
for (const q of queries) {
  try {
    const items = await eda.lib_Device.search(q);
    out.hits[q] = (items || []).slice(0, 5).map(i => ({
      name: i.name, uuid: i.uuid,
      lcsc: i.otherProperty && i.otherProperty.supplierId
    }));
  } catch (e) { out.hits[q] = String(e); }
}
return out;
