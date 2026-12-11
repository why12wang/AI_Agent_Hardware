// step6: 打印完整文档树摘要
const info = await eda.dmt_Project.getCurrentProjectInfo();
const tree = (info.data || []).map(d => ({
  type: d.itemType, name: d.name,
  schematic: d.schematic ? { name: d.schematic.name, uuid: d.schematic.uuid, pages: (d.schematic.page || []).map(p => ({ name: p.name, uuid: p.uuid })) } : null,
  pcb: d.pcb ? { name: d.pcb.name, uuid: d.pcb.uuid } : null
}));
return { projectUuid: info.uuid, tree };
