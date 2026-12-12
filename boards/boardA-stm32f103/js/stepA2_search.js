// stepA2: 板型A器件检索（系统库，落 LCSC 编号）
const out = {};
const sysLib = await eda.lib_LibrariesList.getSystemLibraryUuid();
out.systemLibrary = sysLib;

const queries = ['STM32F103C8T6', 'AMS1117-3.3', '8MHz 晶振', '20pF 0603', 'MICRO-USB 5P', '轻触开关', '排针 2.54 1x4'];
out.hits = {};
for (const q of queries) {
  try {
    const items = await eda.lib_Device.search(q);
    out.hits[q] = (items || []).slice(0, 5).map(i => ({
      name: i.name, uuid: i.uuid, lib: i.libraryUuid,
      lcsc: i.otherProperty && i.otherProperty.supplierId
    }));
  } catch (e) { out.hits[q] = String(e); }
}
return out;
