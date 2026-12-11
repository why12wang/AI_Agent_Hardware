// probe: 环境与工程状态探测
const out = {};
out.isClient = eda.sys_Environment.isClient();
out.isHalfOffline = eda.sys_Environment.isHalfOfflineMode();
out.version = eda.sys_Environment.getEditorCurrentVersion();
out.projectPaths = await eda.sys_FileSystem.getProjectsPaths();
try {
  out.current = await eda.dmt_Project.getCurrentProjectInfo();
} catch (e) {
  out.current = 'NO_PROJECT: ' + String(e);
}
out.allProjectUuids = await eda.dmt_Project.getAllProjectsUuid();
return out;
