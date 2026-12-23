# Chart — ICT 图表统一开发指南（大模型唯一入口）

> **运行时**：浏览器内置原生 **ECharts 6.1.0**（`public/library/echarts.min.js`，SVG 渲染），`<Chart>`（`public/shared/chart.jsx`）为纯 `option` 渲染组件。
> **规范引擎**：源码位于 `{skill-dir}/scripts/charts/`，通过 Node CLI 离线输出 `light` / `dark` 双主题 `option` 模块并落盘，浏览器零规范引擎开销。
> **核心原则**：输入配置（推荐 `.mjs` 以支持 `formatter` / `color` / `symbolSize` 等函数，亦兼容 `.json`）**始终保持 ECharts 原生 `option` 格式**；所有回调函数必须**完全自包含**（严禁引用模块顶层变量或外部辅助函数，否则离线序列化后会报 `ReferenceError`；业务字段请挂在 `series.data` 项上通过 `params.data` 读取）。

## 1. 完整图表生成工作流程

1. **明确需求与数据**：确定指标、维度、交互（筛选/点击联动）及容器尺寸。
2. **三分支选型（按优先级匹配）**：
   - **分支 1 — 归档案例复用（`type: "case"`）**：先按 § 3 检索案例库；命中后指定 `caseId`，仅以原生 `option` 覆盖业务数据字段，自动保留案例视觉细节。
   - **分支 2 — ICT 标准图型**：未命中案例库且属内置标准图型（`BarChart` / `LineChart` / `PieChart` 等，以 `scripts/charts/specs/` 注册为准）时，直接传入原生 `option`。
   - **分支 3 — 非标图型（`type: "custom"`）**：如 `scatter` / `heatmap` / `sankey` 等，传入原生 `option`（含 `yAxis` 的直角坐标系图须提供 `yAxis.name`），由 CLI 自动注入亮暗色板、轴规范（含 `yAxis.name` 转为左上角标题）与 Tooltip 样式。
3. **Node CLI 离线编译**：将中转输入写入 `{skill-dir}/scripts/charts/.tmp/<业务名>-chart.mjs`，运行 `cli.mjs` 生成含 `light` / `dark` 的 `option`（要求 **0 警告**；成功后 `.tmp/` 文件自动清理，报警告则保留便于修正）。产物优先就近落盘到对应视图目录（如 `{SCAFFOLD_DIR}/src/views/{view}/sales-trend-chart.js`）；多图可用 `--batch` 一次编译。
4. **页面组合与渲染**：引入编译产物，按深浅色或筛选状态组合最终 `option`，传入 `<Chart option={...} />`。
5. **构建与验证**：运行 `verify-build.mjs --dir "{SCAFFOLD_DIR}"`（或 `scripts/charts/verify.mjs --spec` / `--dir`）检查规范合规与亮暗渲染。

## 2. 目录结构与 CLI 命令

```text
{skill-dir}/scripts/charts/
├── cli.mjs          # 图表规范编译 CLI（--type <case|ChartType|custom> / --batch / --list-cases）
├── verify.mjs       # 验证脚本（--spec 离线自检 / --dir 无头浏览器亮暗渲染与环宽校验）
├── core/            # 规范引擎核心（亮暗 Token、通用强弱规范、Tooltip）
├── specs/           # 内置标准图型规范（BarChart / LineChart / PieChart 等）
└── cases/           # 归档案例库（catalog.mjs 为单一数据源；按图型分目录存放 .mjs）
```

> **路径与落盘（CRITICAL）**：`cli.mjs` / `verify.mjs` 必须拼上 `{skill-dir}`；`--out` / `--dir` 一律传基于 `{SCAFFOLD_DIR}` 的绝对路径（**严禁把产物写进 `{skill-dir}`**）；`--dir` 无头检查需本机 Chrome/Edge（或 `CHROME_PATH`），无浏览器时自动跳过但可跑 `--spec`。

```bash
# 1. 单图编译（省略 --out 时输出到 stdout；0 警告成功后自动清理 .tmp/*.mjs）
node "{skill-dir}/scripts/charts/cli.mjs" --type case --case-id <case-id> --input "{skill-dir}/scripts/charts/.tmp/promo-uv-chart.mjs" --out "{SCAFFOLD_DIR}/src/views/promo-uv/promo-uv-chart.js"
node "{skill-dir}/scripts/charts/cli.mjs" --type BarChart --input "{skill-dir}/scripts/charts/.tmp/store-compare-chart.mjs" --theme both --out "{SCAFFOLD_DIR}/src/views/store-compare/store-compare-chart.js"
node "{skill-dir}/scripts/charts/cli.mjs" --type custom --input "{skill-dir}/scripts/charts/.tmp/roi-chart.mjs" --theme both --out "{SCAFFOLD_DIR}/src/views/roi-analysis/roi-chart.js"

# 2. 批量编译（条目自带 out 时分散落盘到各自视图；省略条目 out 时通过 --out 聚合输出）
node "{skill-dir}/scripts/charts/cli.mjs" --batch "{skill-dir}/scripts/charts/.tmp/page-charts-batch.mjs"
node "{skill-dir}/scripts/charts/cli.mjs" --batch "{skill-dir}/scripts/charts/.tmp/overview-charts-batch.mjs" --out "{SCAFFOLD_DIR}/src/views/overview/overview-charts.js"

# 3. 案例速查与验证
node "{skill-dir}/scripts/charts/cli.mjs" --list-cases
node "{skill-dir}/scripts/charts/verify.mjs" --spec
node "{skill-dir}/scripts/charts/verify.mjs" --dir "{SCAFFOLD_DIR}"
```

### 中转输入格式（`{skill-dir}/scripts/charts/.tmp/<业务名>-chart.mjs`，支持函数）

- **单图输入（`--input`）**：直接 `export default` 原生 ECharts `option`：

```js
// {skill-dir}/scripts/charts/.tmp/store-compare-chart.mjs
export default {
  xAxis: { data: ["华东", "华南", "华北"] },
  yAxis: { name: "万元", axisLabel: { formatter: (v) => `${v}万` } },
  series: [{ name: "线上", data: [320, 280, 210] }, { name: "线下", data: [450, 390, 310] }],
};
```

- **批量输入（`--batch`）**：按 `{ key: { type, caseId?, out?, option } }` 组织；条目带 `out` 独立落盘，省略则合并到 `--out`：

```js
// {skill-dir}/scripts/charts/.tmp/page-charts-batch.mjs
export default {
  inflowOutflowBar: {
    type: "case",
    caseId: "<catalog 中的 case id>",
    out: "{SCAFFOLD_DIR}/src/views/cashflow/inflow-outflow-chart.js",
    option: {
      title: { text: "净流入（万元）" },
      xAxis: { data: ["Q1", "Q2", "Q3", "Q4"] },
      series: [{ name: "资金流入", data: [120, 155, 140, 180] }, { name: "资金流出", data: [-85, -92, -110, -78] }],
    },
  },
  storeCompareBar: {
    type: "BarChart",
    out: "{SCAFFOLD_DIR}/src/views/store-compare/store-compare-chart.js",
    option: {
      xAxis: { data: ["华东", "华南", "华北"] },
      yAxis: { name: "万元", axisLabel: { formatter: (v) => `${v}万` } },
      series: [{ name: "线上", data: [320, 280, 210] }, { name: "线下", data: [450, 390, 310] }],
    },
  },
  roiScatterChart: {
    type: "custom",
    out: "{SCAFFOLD_DIR}/src/views/roi-analysis/roi-chart.js",
    option: {
      xAxis: { type: "value", name: "投入（万）" },
      yAxis: { type: "value", name: "产出（万）" },
      series: [{ type: "scatter", name: "渠道", data: [[12, 35], [24, 68], [38, 92]] }],
    },
  },
};
```

## 3. 归档案例库（Example-First：创建图表前先检索）

案例清单统一维护在 `{skill-dir}/scripts/charts/cases/catalog.mjs`，按图型目录存放于 `cases/<chartTypeFolder>/<kebab-id>.mjs`：
1. **直接读取 `catalog.mjs`（推荐）**：按 `whenToUse` 匹配场景，获取 `id`、`highlights` 与 `dataFields`。
2. **命令行速查**：运行 `node "{skill-dir}/scripts/charts/cli.mjs" --list-cases`。
3. 仅当需要确认复杂 `series` / `markArea` 等嵌套结构时，再按需读取对应 `cases/<folder>/<id>.mjs`。

## 4. 页面 JS 组合渲染与 `<Chart>` 用法

**引入路径**：`import Chart from "./public/shared/chart.jsx"`（子目录按相对层级调整）。

```jsx
import { useMemo } from "react";
import { useApp } from "../../context.jsx";
import Chart from "../../../public/shared/chart.jsx";
import storeCompareBar from "./store-compare-chart.js";

// 1) 静态图：直接传 { light, dark }，自动跟随 <html class="dark"> 切换
<Chart option={storeCompareBar} style={{ height: "19rem" }} />

// 2) 动态筛选 + 点击联动（页面 JS 组装 option）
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
  onChartRendered={(ec) => { ec.off("click"); ec.on("click", (p) => setSelectedStore(p.name)); }}
  style={{ height: "19rem" }}
/>

// 3) 带中心标题的环形 PieChart / GaugeChart：传入按需导出的 syncRingTitle 实现响应式字号与居中
// import ringPie, { syncRingTitle } from "./alarm-severity-chart.js";
// <Chart option={ringPie} onResize={syncRingTitle} style={{ height: "19rem" }} />
```

## 5. 容器尺寸、防挤压与稳定性规则（CRITICAL）

- **显式可计算高度（严禁无高自撑）**：`<Chart>` 默认 `width: 100%; height: 100%`，必须通过以下方式之一赋予高度，否则渲染为 `0×0` 并触发 `verify.mjs` 告警：
  - **模式 A（定高父容器）**：父容器或祖先明确高度（如 `.chart-box { height: 19rem; }`）；
  - **模式 B（内联定高，默认推荐）**：组件直接写 `style={{ height: "19rem" }}`；
  - **模式 C（纯拉伸弹性容器）**：必须截断两条高度反馈通道防止死循环——外层列容器 `flex: 1 1 0; min-height: 0; overflow: hidden`，包裹层 `flex: 1; min-height: 0; min-width: 0; overflow: hidden`，并保留 `min-height: 15rem` 底线。
- **防挤压（Crush Guard）**：定高 `<Chart>`（模式 A / B）的直接父容器必须是普通 `display: block`，**严禁**直接放在 `display: flex; flex-direction: column` 下（`flex-shrink: 1` 会压扁图表）；通用卡片内容区用 `flex: 1 1 auto` 或流式布局。
- **图型专项规范防覆盖**：
  - **环形 `PieChart` / `GaugeChart` 中心主副文本**：`cli.mjs` 按 `16 + borderWidth` 计算精确像素 `radius`，中心主副文本统一按内径 `2*innerR*0.8` 选字号（主 `[48,32,24]` / 副 `[14,12]`，饼图间隙 `0`、仪表盘间隙 `4`）；**严禁在页面 JS 中用百分比覆盖 `PieChart` 的 `radius` / `center`**；带 `title` 中心主副标题时传 `onResize={syncRingTitle}` 按真实容器内径自适应字号并居中。
  - **`ProcessChart` 高度底线**：至少 `height >= 7rem + data.length * 3.1rem`（如 4 项 `>= 20rem`、5 项 `>= 23rem`），防止名称与进度条重叠。
- **隐藏容器自愈**：`chart.jsx` 内置 `ResizeObserver`，在 `Tabs` / `Drawer` / `Modal` 展开或缩放时自动 `resize()` 并触发 `onResize(ec, dom)`。
- **单轨深浅色与样式边界**：遵循 `<html class="dark">` 单轨换肤（静态图传 `{ light, dark }`，动态图用 `useApp().isDark`）；`ant.css` 已内置 `.ict-tt-*` Tooltip 样式，不在页面内写 antd 覆盖样式或手工重绘坐标轴/图例。
