# Chart — ICT 图表统一开发指南（大模型唯一入口）

> **运行时与版本**：浏览器内置原生 **ECharts 6.1.0**（`public/library/echarts.min.js`，SVG 渲染），`<Chart>`（`public/shared/echarts-box.jsx`）为纯 `option` 渲染组件。
> **规范引擎**：ICT 图表规范以纯 ESM 源码托管于 `scripts/charts/`，由大模型在生成页面阶段通过 Node CLI 执行，离线输出完整 `light` / `dark` `option` 模块并落盘，浏览器零规范引擎运行时开销。
> **核心原则**：大模型生成的输入 JSON **始终保持 ECharts 原生 `option` 格式**（如 `xAxis: { data: [...] }`、`yAxis: { name: "..." }`、`radar: { indicator: [...] }`、`series: [{ data: [...] }]`）。

---

## 1. 完整图表生成工作流程

```mermaid
flowchart TD
    A["明确图表业务需求与数据"] --> B{"先查 §3 归档案例库<br/>scripts/charts/cases/"}
    B -- "命中适用场景" --> C["分支 1：type = case + caseId<br/>复用归档模板 + 原生 option 覆盖业务数据"]
    B -- "未命中" --> D{"是否属于 6 大<br/>ICT 标准图型？"}
    D -- "是<br/>(Bar/Line/Pie/Radar/Gauge/Process)" --> E["分支 2：type = 标准图型<br/>按 §4 传原生 ECharts option"]
    D -- "否<br/>(scatter/heatmap/sankey/treemap 等)" --> F["分支 3：type = custom<br/>传原生 ECharts option 自动注入亮暗主题与轴类规范"]
    C --> G["大模型执行 Node CLI<br/>node scripts/charts/cli.mjs --batch {SCAFFOLD_DIR}/src/charts/charts-input.json --out {SCAFFOLD_DIR}/src/charts/options.js"]
    E --> G
    F --> G
    G --> H{"0 警告通过？"}
    H -- "有警告" --> E
    H -- "通过" --> I["产出 light / dark 完整 option ES Module<br/>(直接落盘，不占上下文)"]
    I --> J["页面 JS 按 isDark / 筛选器 / 点击事件<br/>动态组合最终 option"]
    J --> K["传入纯渲染器 &lt;Chart option={...} /&gt;<br/>(echarts-box.jsx · ECharts 6.1.0 SVG)"]
```

---

## 2. 目录结构与 CLI 命令

```text
scripts/charts/
├── cli.mjs                 # 图表规范编译 CLI 与核心客户端（统一 --type <ChartType|caseId|custom> / --batch / --list-cases）
├── verify.mjs              # 图表验证脚本（--spec 离线规范与案例自检 / --dir 无头浏览器亮暗渲染与环宽校验）
├── core/                   # 规范引擎核心（亮暗 Token、通用强弱规范、Tooltip）
├── specs/                  # 6 大图型规范（BarChart / LineChart / PieChart / RadarChart / GaugeChart / ProcessChart）
└── cases/                  # 按完整图型名平铺归档的格式化案例 JSON
    ├── catalog.mjs         # 案例注册表
    ├── barChart/
    │   ├── bar-bidirectional-stack.json
    │   └── bar-grouped-stack.json
    └── lineChart/
        ├── line-confidence-band.json
        └── line-event-markarea.json
```

### 常用命令（大模型执行）

> **路径与执行目录约定（CRITICAL）**：`cli.mjs` 的 `--batch` / `--input` / `--out` 若传相对路径，均按当前工作目录 `process.cwd()` 解析。执行时**必须使用 `{SCAFFOLD_DIR}` 绝对路径**（或确保 `cwd = {SCAFFOLD_DIR}`），将编译产物输出到 `{SCAFFOLD_DIR}/src/charts/options.js`（临时输入 JSON 编译完成后可删除，页面运行与打包不依赖它），切勿在 skill 目录下执行相对路径命令而污染 skill 本体。
> **验证前置条件**：`scripts/charts/verify.mjs --dir`（及 `verify-build.mjs --dir` 的图表渲染检查）依赖本机已安装 Chrome / Edge 无头浏览器（或设置环境变量 `CHROME_PATH`）；无浏览器环境会自动打印 `NOTE` 跳过浏览器检查，此时仍可运行 `--spec` 进行离线规范与案例库自检。

```bash
# 1. 批量生成整页图表（推荐：混合案例复用 + 6 大标准图型 + custom 非标图，一次输出 light/dark）
node scripts/charts/cli.mjs --batch "{SCAFFOLD_DIR}/src/charts/charts-input.json" --out "{SCAFFOLD_DIR}/src/charts/options.js"

# 2. 查看归档案例清单
node scripts/charts/cli.mjs --list-cases

# 3. 单图生成（三种分支统一用 --type：case / 6 大标准图型 / custom）
node scripts/charts/cli.mjs --type case --case-id line-event-markarea --input "{SCAFFOLD_DIR}/src/charts/my-data.json" --out "{SCAFFOLD_DIR}/src/charts/trend.js"
node scripts/charts/cli.mjs --type BarChart --input "{SCAFFOLD_DIR}/src/charts/bar.json" --theme both --size 720x300
node scripts/charts/cli.mjs --type custom --input "{SCAFFOLD_DIR}/src/charts/scatter.json" --theme both

# 4. 图表验证（--spec 离线自检无需浏览器；--dir 需本机 Chrome/Edge 或 CHROME_PATH）
node scripts/charts/verify.mjs --spec
node scripts/charts/verify.mjs --dir "{SCAFFOLD_DIR}"
```

---

## 3. 归档案例库（Example-First：创建图表前必查）

> **强制规则**：创建图表前先检索下表。只要业务场景匹配，**将 `"type"` 设为 `"case"` 并通过 `"caseId"` 指定案例 ID，仅按原生 ECharts `option` 格式覆盖业务数据字段**，自动保留案例的圆角、堆叠、置信带、高亮胶囊等视觉细节。

### `cases/barChart/`

| `type`（案例 ID） | 归档文件 | 案例名称 | 适用场景（何时优先选用） | 关键视觉特征 | 按场景需覆盖的原生字段 |
|---|---|---|---|---|---|
| `bar-bidirectional-stack` | `cases/barChart/bar-bidirectional-stack.json` | 正负双向堆叠柱状图 | 同量纲正负双向指标围绕 0 轴上下对称对比（国内 vs 海外、流入 vs 流出、同比正增 vs 负降、盈利 vs 亏损） | 单 y 轴共 0 线，正向顶圆角 `[4,4,0,0]`、负向底圆角 `[0,0,4,4]` | `title.text`、`xAxis.data`、`series[0]`（正值）、`series[1]`（负值） |
| `bar-grouped-stack` | `cases/barChart/bar-grouped-stack.json` | 分组堆叠柱状图 | 同类目并排对比多组总量，同时拆解每组内部子项构成（多渠道新老客构成、多对象分类拆解） | 4 系列分两组独立 `stack` 并排堆叠，底层平角、顶层圆角 `[4,4,0,0]` | `title.text`、`xAxis.data`、`series[0..3]`（`name`/`stack`/`data`） |

### `cases/lineChart/`

| `type`（案例 ID） | 归档文件 | 案例名称 | 适用场景（何时优先选用） | 关键视觉特征 | 按场景需覆盖的原生字段 |
|---|---|---|---|---|---|
| `line-confidence-band` | `cases/lineChart/line-confidence-band.json` | 布林带 / 置信区间带折线图 | 主指标趋势 + 正常波动走廊 / 预测置信上下界（股价布林带、指标基线置信带、SLA 范围） | 隐形下轨 + 带宽堆叠浅蓝填充带 + 主指标实线，`yAxis.scale: true` | `title.text`、`xAxis.data`、`series[0]`（下轨）、`series[1]`（带宽=上轨-下轨）、`series[2]`（主指标） |
| `line-event-markarea` | `cases/lineChart/line-event-markarea.json` | 重点时段高亮标注折线图 | 核心指标趋势 + 高亮标注关键活动期 / 大促爆发窗 / 变更观察窗 / 异常发生时段 | 主折线 `z:3` 置顶，`markArea` 淡蓝背景 + 顶部白底圆角胶囊标签 | `title.text`、`xAxis.data`、`series[0]`（`name`/`data`/`markArea.data` 起止点与 `name`） |

### 批量输入示例（`charts-input.json`，统一 `{ "type", "option" }` 三分支写法）

```json
{
  "inflowOutflowBar": {
    "type": "case",
    "caseId": "bar-bidirectional-stack",
    "option": {
      "title": { "text": "净流入（万元）" },
      "xAxis": { "data": ["Q1", "Q2", "Q3", "Q4"] },
      "series": [
        { "name": "资金流入", "data": [120, 155, 140, 180] },
        { "name": "资金流出", "data": [-85, -92, -110, -78] }
      ]
    }
  },
  "promoUvLine": {
    "type": "case",
    "caseId": "line-event-markarea",
    "option": {
      "title": { "text": "日活 UV（万人）" },
      "xAxis": { "data": ["10/12", "10/13", "10/14", "10/15", "10/16", "10/17", "10/18"] },
      "series": [{
        "name": "全站 UV",
        "data": [52, 58, 96, 134, 162, 118, 74],
        "markArea": { "data": [[{ "xAxis": "10/14", "name": "秋季大促窗" }, { "xAxis": "10/16" }]] }
      }]
    }
  },
  "storeCompareBar": {
    "type": "BarChart",
    "size": { "width": 720, "height": 300 },
    "option": {
      "xAxis": { "data": ["华东", "华南", "华北"] },
      "yAxis": { "name": "万元" },
      "series": [
        { "name": "线上", "data": [320, 280, 210] },
        { "name": "线下", "data": [450, 390, 310] }
      ]
    }
  },
  "roiScatterChart": {
    "type": "custom",
    "option": {
      "xAxis": { "type": "value", "name": "投入（万）" },
      "yAxis": { "type": "value", "name": "产出（万）" },
      "series": [{ "type": "scatter", "name": "渠道", "data": [[12, 35], [24, 68], [38, 92]] }]
    }
  }
}
```

### 新增案例归档规范

1. 将 2 空格格式化的原生 ECharts `option` JSON 放入 `scripts/charts/cases/<chartTypeFolder>/<kebab-id>.json`（目录名使用完整图型名：`barChart` / `lineChart` / `pieChart` / `radarChart` / `gaugeChart` / `processChart`）。
2. 在 `scripts/charts/cases/catalog.mjs` 中登记元数据。
3. 同步更新本文件 §3 检索表，并运行 `node scripts/charts/verify.mjs --spec` 确认 0 警告通过。

---

## 4. 6 大标准图型与变体的原生 ECharts `option` 写法

> 以下均采用**原生 ECharts `option` 格式**（`scripts/charts/cli.mjs` 自动适配底层规范引擎，避免写 `xAxisData` / `yAxisName` / `radarIndicator` 等非原生字段）。

| 图型 (`type`) | 原生 ECharts `option` 写法 | 变体原生写法与关键约束 |
|---|---|---|
| `BarChart` | `{ xAxis: { data: string[] }, yAxis: { name?: string }, series: [{ type?: "bar", name, data: number[], stack? }] }` | **横向柱**：`yAxis: { type: "category", data: [...] }, xAxis: { name?: "..." }`。<br>**柱线双轴**：`yAxis: [{ name: "左" }, { name: "右" }]` + 折线系列加 `type: "line", yAxisIndex: 1`（双轴刻度全留空自动对齐或左右档数相等）。<br>**极坐标环柱**：`polar: {}, angleAxis: { data: [...] }, series: [{ coordinateSystem: "polar", name, data }]`。<br>**瀑布/镜像/迷你**：支持叠加语义标记 `waterfall: true, steps: [...]` / `mirror: true` / `mini: true`。 |
| `LineChart` | `{ xAxis: { data: string[] }, yAxis: { name?: string }, series: [{ type?: "line", name, data: number[], areaStyle?, stack? }] }` | **面积图**：系列加 `areaStyle: {}`。<br>**双轴**：`yAxis: [{ name: "左轴" }, { name: "右轴" }]` + `yAxisIndex: 0 / 1`。<br>**迷你趋势图（KPI 卡）**：加 `mini: true`（隐藏坐标轴/图例/提示框并去 0 基线）。 |
| `PieChart` | `{ title?: { text?, subtext? }, legend?: {} \| { orient: "vertical" }, series: [{ type: "pie", name, data: [{ name, value }] }] }` | **环状图**：系列加 `radius: ["45%", "70%"]`（引擎自动按 `16 + borderWidth` 补偿居中描边，确保颜色显示宽度精确为 `16px`，`scripts/charts/verify.mjs` 会在真实浏览器中强校验 `16px` 环宽；**严禁**在页面 JS 中用百分比覆盖编译产物中的 `radius` / `center`；传 `--size WxH` 校验中心标题字号，水平保持百分比、`echarts-box.jsx` 运行时自动同步垂直居中）。<br>**玫瑰图**：系列加 `roseType: "radius"`。<br>**多重圆环**：传 `>= 2` 个 `type: "pie"` 系列。<br>**3D 投影**：可选 `effect: "projection"`。 |
| `RadarChart` | `{ radar: { indicator: [{ name, max }] }, series: [{ type: "radar", name, data: [{ name, value: number[] }] }] }` | 每个 `value` 数组长度必须与 `radar.indicator.length` 一致，且数值 `<= max`。 |
| `GaugeChart` | `{ series: [{ type: "gauge", name, min: 0, max: 100, detail?: { formatter }, data: [{ value, name }] }] }` | 务必显式写 `min` 和 `max`；传 `--size WxH` 让中心字号随直径分级缩放。 |
| `ProcessChart` | `{ xAxis?: { max?: 100 }, series: [{ type: "bar", data: [{ name, value }] }], unit?: "%", state?: {...}, markLine?: { value } }` | 非负值 `<= max`。**高度底线（CRITICAL）**：`height >= 7rem + data.length * 3.1rem`（4 项 `>= 20rem`，10 项 `>= 38rem`），避免名称标签与进度条重叠。 |

> **非标图型（`scatter` / `heatmap` / `sankey` / `treemap` / `boxplot` / `graph` / `funnel` 等）**：**切勿伪装成上述 6 类**，直接使用 `"type": "custom"` + 原生 ECharts `option`，`scripts/charts/cli.mjs` 会自动注入 ICT 色板、直角坐标系轴类规范（含 `yAxis.name` 自动转为 `title`）与 `.ict-tt-*` Tooltip 样式。

---

## 5. 页面 JS 组合渲染与 `<Chart>` 用法

**引入路径**：`import Chart from "./public/shared/echarts-box.jsx"`（子目录按相对层级调整）。

```jsx
import { useMemo } from "react";
import { useApp } from "./src/context.jsx";
import Chart from "./public/shared/echarts-box.jsx";
import { storeCompareBar } from "./src/charts/options.js";

// 1) 静态 / 亮暗主题自动切换（直接传 cli.mjs 产出的 { light, dark } 对象，自动跟随 <html class="dark"> 切换）
<Chart option={storeCompareBar} style={{ height: "19rem" }} />

// 2) 动态筛选数据 + 点击联动高亮（所有组装逻辑都在页面 JS 中完成）
const option = useMemo(() => {
  const base = isDark ? storeCompareBar.dark : storeCompareBar.light;
  return {
    ...base,
    xAxis: { ...base.xAxis, data: filteredStores.map((s) => s.name) },
    series: base.series.map((s, idx) => ({ ...s, data: filteredSeries[idx] })),
  };
}, [isDark, filteredStores, filteredSeries]);

<Chart
  option={option}
  onChartRendered={(ec) => {
    ec.off("click");
    ec.on("click", (params) => setSelectedStore(params.name));
  }}
  style={{ height: "19rem" }}
/>
// 3) 带中心标题的环形 PieChart：cli.mjs 会按需导出 syncRingTitle（无环形饼图时不生成），直接传给 onResize 即可响应式居中
// import { ringPie, syncRingTitle } from "./src/charts/options.js";
// <Chart option={isDark ? ringPie.dark : ringPie.light} onResize={syncRingTitle} style={{ height: "19rem" }} />
```

---

## 6. 容器尺寸、防挤压与稳定性规则（CRITICAL）

- **显式高度**：每个 `<Chart>` 必须有可计算高度——直接写 `style={{ height: "19rem" }}`（模式 B）或由定高父容器撑开（模式 A）。
- **防挤压（Crush Guard）**：定高 `<Chart>` 的直接父容器必须是普通 `display: block`，**严禁**放在 `display: flex; flex-direction: column` 下（默认 `flex-shrink: 1` 会把图表压扁成 20~40px）。通用卡片 body 使用 `flex: 1 1 auto`，不要全局套 `flex: 1 1 0; min-height: 0`。
- **纯拉伸弹性容器（模式 C）**：当图表高度完全依赖弹性剩余空间时，列容器设 `flex: 1 1 0; min-height: 0; overflow: hidden`，图表包裹层设 `flex: 1; min-height: 15rem; min-width: 0; overflow: hidden`（截断 ECharts 写回 px 高度导致的高度死循环）。
- **隐藏容器自愈**：`echarts-box.jsx` 内置 `ResizeObserver`，在 Tabs / Drawer / Collapse 展开或视口缩放时自动重算尺寸并触发可选的 `onResize(ecInstance, dom)` 回调（带中心标题的环形图传按需导出的 `syncRingTitle` 即可）。
- **亮暗切换与 Tooltip**：`ant.css` 已内置 `.ict-tt-*` 样式，亮暗背景由页面卡片 Token 提供；不要手工重复绘制图例或坐标轴。
