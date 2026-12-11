// step9: 器件检索（系统库）+ 尽力清理命名残留
const out = {};
try {
  await eda.dmt_Project.waitForReady().catch(() => false);
  out.renamedBoard = await eda.dmt_Board.modifyBoardName('Board1_1', 'Board1');
} catch (e) { out.renamedBoard = String(e); }

const sysLib = await eda.lib_LibrariesList.getSystemLibraryUuid();
out.systemLibrary = sysLib;

const queries = ['TP4056', 'NE555', 'S8050', 'TYPE-C', '0603WAF1001T5E', '0603WAF1002T5E', '0603WAF1003T5E', '0603WAF4700T5E', '0603WAF1201T5E', 'CC0603KRX7R9BB104', '10uF 0805', 'LED 0603'];
out.hits = {};
for (const q of queries) {
  try {
    const items = await eda.lib_Device.search(q);
    out.hits[q] = (items || []).slice(0, 4).map(i => ({
      name: i.name, uuid: i.uuid, lib: i.libraryUuid,
      lcsc: i.otherProperty && i.otherProperty.supplierId
    }));
  } catch (e) { out.hits[q] = String(e); }
}
return out;
