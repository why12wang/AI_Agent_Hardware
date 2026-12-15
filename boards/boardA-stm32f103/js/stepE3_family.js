// stepE3: 列 2.54 排针家族，确认 1x16 的可用器件名
const out = {};
for (const q of ['2.54-1*', 'PZ2.54-1', '2.54-1*20']) {
  try {
    const items = await eda.lib_Device.search(q);
    out[q] = (items || []).slice(0, 12).map(i => ({ name: i.name, uuid: i.uuid }));
  } catch (e) { out[q] = String(e); }
}
return out;
