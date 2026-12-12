# wish-hardware-dev（许愿式硬件开发）Skill 骨架

> 状态：核心链路已验证（v0.2）。原理图 + PCB + 生产文件全流程跑通，规范约束已固化。
> 目标：一句话需求 → 嘉立创EDA 原理图/PCB 自动画板，且画得符合工程规范。

## 触发条件

用户描述硬件设计需求（"画一块 xx 板"、"xx 最小系统"、"加个 xx 电路"）时启用。

## 依赖

- 嘉立创EDA 专业版（本机 4.1.128）+ `lceda-pro` CLI
  `D:\software_install\lichuang_eda\lceda-pro\lceda-pro.exe`
- 调用形态：`invoke --session <id> --code-file <js> --timeout <ms>`，脚本与输出分别归档到
  `practice/<board>/js/`（或 `boards/<board>/js/`）与 `runs/<case>/`。
- API 签名**用前现查**：`doc api --class-name X --method-name Y`，勿凭记忆重建 schema。

## 六环节工作流（申报承诺）

1. 需求解析 → 2. 器件选型（落 LCSC 编号）→ 3. 原理图生成与连线 → 4. ERC → 5. PCB 布局布线 → 6. DRC → 导出 Gerber/BOM/坐标

## 布局布线规范化约束（画板必须遵守）

### 原理图

- 每个逻辑节点一条折线（单导线组），跨节点用 `add()` 的 `net` 网络名或电源符号按名合并；**禁止多导线组共点**。
- 走线取直角/45°，T 型节点必须落在折线顶点上；网络标签优先于飞线。
- 器件按功能分区块摆放（电源→主控→接口→指示），信号流向左进右出。
- No-Connect 引脚显式置 NC；ERC 必须 0 error、0 warning（含 ATTRMATCHCODE）。

### 布局

- **去耦电容贴电源引脚**：每个 VDD 脚配 100nF，封装中心到引脚距离尽量 <3mm；大容量储能电容（10uF）靠近稳压器输出。
- **连接器靠板边**：USB/排针/电池座贴板边放置，插拔方向朝外。
- **晶振贴近 MCU**：负载电容对称紧贴晶振两脚，晶振下方及四周包地，走线最短。
- 功能分区紧凑（电源区/主控区/接口区/指示区），不留大面积空档；同类器件方向一致。

### 布线

- **GND 必须铺铜**（双面板至少底层整面 GND pour），禁止只靠走线连地。
- 电源/地线加宽（≥20mil 或按电流），信号线默认 10mil；晶振走线包地、不打孔。
- 自动布线用超高速引擎 `startAutoRouting({ optimization: 2 })`，布完跑 `pcb_Drc.check()`（含原理图-PCB 网表比对），必须 0 违例、0 未布通。

### STM32 最小系统常见附加项（用户规范 2026-12-12）

设计 STM32 最小系统板时，在核心电路（电源/复位/晶振/SWD）之外按需加入以下附加项：

- **USB 接口**：兼做供电和 CH340 串口转接（"一键下载"电路），D+/D- 经 CH340 接 USART1，支持串口下载与供电二合一。
- **按键/LED**：至少一个用户按键 + 一个 PC13 指示灯。
- **排针引出**：把全部 GPIO 接到 2.54mm 排针，方便接杜邦线和扩展板。
- **ADC 参考源**：高要求场合用 TL431 或专用基准代替直接接 VDD。
- **ESD 保护**：USB 口加 TVS（USBLC6-2SC6）。

## 已验证的 API 要点（详见 docs/devlog.md 踩坑记录）

- 器件：`lib_Device.search` / `sch_SourcePrimitiveComponent.add`；**移动后必须 `replace()` 重绑器件**。
- 连线：`sch_SourcePrimitiveWire.add`（单组折线 + `net` 网络名，跨节点按网络名合并；避免多组共点）。
- 电源符号 `addNetFlag`、No-Connect `sch_SourcePin.setNoConnect`。
- 属性：`Name` 必须为 `={Value}`，字面型号触发 ATTRMATCHCODE；改属性值用 `update()` 整表提交（剔除 Symbol/Device/Footprint/Unique ID 等结构保留键）。
- PCB：`pcb_Document.importChanges(undefined, true)` 强制导入原理图变更；器件移动用 `pcb_PrimitiveComponent.modify()`（安全，不清绑定）；板框 `pcb_PrimitivePolyline.create('', 11, poly, 10, false)`。
- 导出：PCB 侧 `pcb_ManufactureData.getGerberFile/getBomFile/getPickAndPlaceFile`；原理图侧 `getNetlistFile('名','Protel2')/getBomFile/getPngFile`（**先导出图页标签**）。
- 检查：`sch_Drc.check(true,false,true)`、`pcb_Drc.check(true,false,false)`（失败取 `checkDetailed()`）。

## 用例

- `practice/breath-555/`：TP4056 充电 + 555 呼吸灯（冒烟：原理图 ERC 0 + PCB DRC 0 + Gerber 全链路通过）
- 进行中：板型 A = STM32F103C8T6 最小系统板（LQFP48，双层 ≤50×50mm）
- 待做：板型 B = 高云 GW1N-LV1QN48C6/I5 最小系统板；T1–T3 测试实测记录
