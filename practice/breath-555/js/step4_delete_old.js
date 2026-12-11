// step4: 删除旧的重复工程注册
const OLD = 'cb6060d538de0e29f59f867c328175185ce39da9ce064d49c441b18e658a753f';
const out = {};
try { out.deleted = await eda.dmt_Project.deleteProject(OLD); } catch (e) { out.delErr = String(e); }
await new Promise(r => eda.sys_Timer.setTimeoutTimer('t-' + Math.random(), 1200, r));
out.all = await eda.dmt_Project.getAllProjectsUuid();
return out;
