// stepE2: 检索 2.54mm 1x16 排针器件名（lib_Device.search 直接收字符串）
const out = {};
for (const q of ['2.54-1*16', '排针 2.54 1x16', '2.54 1x16 排针']) {
  try {
    const items = await eda.lib_Device.search(q);
    out[q] = (items || []).slice(0, 8).map(i => ({ name: i.name, uuid: i.uuid }));
  } catch (e) { out[q] = String(e); }
}
return out;
