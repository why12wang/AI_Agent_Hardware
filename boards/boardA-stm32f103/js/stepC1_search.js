// stepC1: 板型A 升级器件检索（CH340/USBLC6/TL431/S8050/按键/1x20排针）
const out = {};
const queries = ['CH340N', 'CH340C', 'CH340G', 'USBLC6-2SC6', 'TL431', 'S8050', '排针 2.54 1x20', '轻触开关 贴片 6x6'];
out.hits = {};
for (const q of queries) {
  try {
    const items = await eda.lib_Device.search(q);
    out.hits[q] = (items || []).slice(0, 6).map(i => ({
      name: i.name, uuid: i.uuid,
      lcsc: i.otherProperty && i.otherProperty.supplierId
    }));
  } catch (e) { out.hits[q] = String(e); }
}
return out;
