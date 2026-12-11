# wish-hardware-dev（许愿式硬件开发）Skill 骨架

> 状态：骨架（v0.1）。冒烟链路已验证，核心工作流待实现。
> 目标：一句话需求 → 嘉立创EDA 原理图/PCB 自动画板。

## 触发条件

用户描述硬件设计需求（"画一块 xx 板"、"xx 最小系统"、"加个 xx 电路"）时启用。

## 依赖

- 嘉立创EDA 专业版（本机 4.1.128）+ `lceda-pro` CLI
  `D:\software_install\lichuang_eda\lceda-pro\lceda-pro.exe`
- 调用形态：`invoke --session <id> --code-file <js> --timeout <ms>`，脚本与输出分别归档到
  `practice/<board>/js/` 与 `runs/<case>/`。

## 六环节工作流（申报承诺）

1. 需求解析 → 2. 器件选型（落 LCSC 编号）→ 3. 原理图生成与连线 → 4. ERC → 5. PCB 布局布线 → 6. DRC → 导出 Gerber/BOM/坐标

## 已验证的 API 要点（详见 docs/devlog.md 踩坑记录）

- 器件：`lib_Device.search` / `sch_SourcePrimitiveComponent.add`；**移动后必须 `replace()` 重绑器件**
- 连线：`sch_SourcePrimitiveWire.add`（单组折线 + `net` 网络名，跨节点按网络名合并；避免多组共点）
- 电源符号 `addNetFlag`、No-Connect `sch_SourcePin.setNoConnect`
- 检查导出：`sch_Drc.check(true,false,true)`、`getNetlistFile/getBomFile/getPngFile`（**先导出图页标签**）

## 用例

- `practice/breath-555/`：TP4056 充电 + 555 呼吸灯（冒烟，ERC 0 error）
- 待做：板型 A = STM32F103C8T6 最小系统板（LQFP48，双层 ≤50×50mm）；板型 B = 高云 GW1N-LV1QN48C6/I5 最小系统板
