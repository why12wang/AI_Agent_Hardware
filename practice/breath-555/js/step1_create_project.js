// step1: 在本地创建 breath-555 工程（.eprj3，半离线模式）
const projectUuid = await eda.dmt_Project.createProject(
  'breath-555',            // 友好名称
  'breath-555',            // 工程名（字母/数字/中划线）
  undefined,               // 团队，留空为个人
  undefined,               // 文件夹，根目录
  '锂电池供电555呼吸灯板，Type-C充电——嘉立创EDA AI生态热身赛练习链路验证', // 描述
  undefined,               // 协作模式
  'eprj3'                  // 文件夹工程格式（Git 友好）
);
console.log('projectUuid:', projectUuid);
if (projectUuid) {
  await eda.dmt_Project.waitForReady ? await eda.dmt_Project.waitForReady() : null;
  await new Promise(resolve => eda.sys_Timer.setTimeoutTimer('d-' + Math.random(), 1500, resolve));
  const brief = await eda.dmt_Project.getProjectInfo(projectUuid);
  console.log('brief:', JSON.stringify(brief));
}
