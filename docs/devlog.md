# 开发日志

> 评审要求自项目启动起保留真实、连续的开发记录（以 Git commit 为主），本文件记录阶段性节点。

## 2026-12-11

- 立项通过审核：AI Agent 赛道，项目名「许愿式硬件开发」。
- 环境确认：嘉立创EDA(专业版) 4.1.128 已安装；`lceda-pro doctor` 返回 ok:true，桥接版本 4.1.128 匹配。
- 仓库初始化：README（含目标验收表）、docs/test-cases.md（T1–T3 用例）就位。
- PortableGit 2.56.1.2 安装并入 PATH，GitHub 首推成功（main，commit bdd1077）。

### 冒烟测试：555 呼吸灯板（官方练习提示词，锂电池供电 + Type-C 充电）

链路全程由 `lceda-pro` CLI 驱动，工程位于 `practice/breath-555/`，逐调用脚本在 `practice/breath-555/js/`，运行证据在 `runs/smoke-555/`：

- 工程创建（.eprj3 落 U 盘项目目录）、器件检索（系统库，21 个器件全部带 LCSC 编号）、放置、布局调整、连线、电源符号、No-Connect、ERC、网表/BOM/PNG 导出，全部走 CLI 完成。
- 电路：TP4056 充电（Type-C 取电，CC1/CC2 各 5.1k 下拉，PROG 1.2k ≈ 1A，CHRG 点灯，TEMP 接 GND 关闭温度检测，CE 接电池高电平使能）+ TLC555 无稳态呼吸驱动（R1 10k / R2 100k / C1 10uF，周期约 1.5s，OUT→R3→S8050 基极，C3 平滑成呼吸效果）。
- ERC 终态：**0 error**，仅 1 条 ATTRMATCHCODE warning（C5/R2/C4，疑似器件属性匹配码，待查）。
- 网表逐脚核对通过：GND 19 脚、VBUS 4 脚、VBAT 10 脚、THR（TRIG+THRES+R2+C1）4 脚、DISCH 3 脚、QBASE 3 脚，与设计一致。

### 踩坑记录（写给后续 Skill 开发）

1. **`sch_SourcePrimitiveComponent.update()` 移动器件会清空 Device/Footprint 绑定**，随后 DRC 报 MISSDEVICE + MISSFOOTPRINT（fatal）。移动后必须用 `replace()` 重新绑定器件型号，否则网表导出为空。
2. **`sch_SourcePrimitiveWire.add()` 不并组**：两个导线组端点坐标重合也不导通；一个引脚点只接纳一个导线组。T 型/星型共点连线会整体悬空（SHOWDANDLING）。正确做法：每个逻辑节点用一条折线（单组），跨节点用组网络名（`add` 的 `net` 参数）或电源符号按网络名合并。
3. **`sch_PrimitiveWire.create()`（画布层）在当前环境直接抛 `create failed!`**，原因待查；`add()` + 网络名方案可完全替代。
4. **网表/BOM/PNG 导出前必须先 `dmt_EditorControl.openDocument` 打开图页标签**，否则 `getNetlistFile` 静默返回空文件。
5. TP4056 数据手册口径：TEMP 直接接 GND = 关闭电池温度检测、充电功能正常；CE 高电平使能、低电平禁止充电。

- 待办：ATTRMATCHCODE warning 定位、Skill 骨架充实、板型 A（STM32F103C8T6 最小系统板）。
