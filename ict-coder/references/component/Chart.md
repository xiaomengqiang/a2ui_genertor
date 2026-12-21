# Chart — ICT 图表统一开发指南（大模型唯一入口）

> **运行时与版本**：浏览器内置原生 **ECharts 6.1.0**（`public/library/echarts.min.js`，SVG 渲染），`<Chart>`（`public/shared/chart.jsx`）为纯 `option` 渲染组件。
> **规范引擎**：ICT 图表规范以纯 ESM 源码托管于 skill 所在目录的 `{skill-dir}/scripts/charts/`，由大模型在生成页面阶段通过 Node CLI 执行，离线输出完整 `light` / `dark` `option` 模块并落盘，浏览器零规范引擎运行时开销。
> **核心原则**：大模型生成的输入 JSON **始终保持 ECharts 原生 `option` 格式**（如 `xAxis: { data: [...] }`、`yAxis: { name: "..." }`、`radar: { indicator: [...] }`、`series: [{ data: [...] }]`）。

---

## 1. 完整图表生成工作流程

1. **明确需求与数据**：确定图表业务指标、维度、交互（筛选/点击联动）及容器尺寸。
2. **三分支选型（按优先级依次匹配）**：
   - **分支 1 — 归档案例复用（`type: "case"`）**：先按 § 3 检索案例库；命中适用场景后指定 `caseId`，仅以原生 ECharts `option` 覆盖业务数据字段，自动保留案例视觉细节。
   - **分支 2 — 6 大 ICT 标准图型**：未命中案例且属于 `BarChart` / `LineChart` / `PieChart` / `RadarChart` / `GaugeChart` / `ProcessChart` 时，直接传入原生 ECharts `option`。
   - **分支 3 — 非标图型（`type: "custom"`）**：属于 `scatter` / `heatmap` / `sankey` / `treemap` / `funnel` 等非标图型时，传入原生 ECharts `option`，由 CLI 自动注入亮暗色板、轴规范与 Tooltip 样式。
3. **Node CLI 离线编译**：将整页图表配置写入临时文件 `{SCAFFOLD_DIR}/src/charts/charts-input.json`，执行 `node "{skill-dir}/scripts/charts/cli.mjs" --batch "{SCAFFOLD_DIR}/src/charts/charts-input.json" --out "{SCAFFOLD_DIR}/src/charts/options.js"`（`{skill-dir}` 为 `ict-coder` skill 所在目录）；要求 **0 警告通过**（有警告按提示修正后重跑），编译产出 `options.js` 后即可删除临时输入 JSON。
4. **页面组合与渲染**：页面 JS 引入编译产物，按深浅色、筛选器或事件状态动态组合最终 `option`，传入纯渲染组件 `<Chart option={...} />`（`chart.jsx`，ECharts 6.1.0 SVG）。
5. **构建与验证**：通过 `node "{skill-dir}/scripts/verify-build.mjs" --dir "{SCAFFOLD_DIR}"`（或单独运行 `node "{skill-dir}/scripts/charts/verify.mjs" --spec` / `--dir`）检查规范合规性与亮暗渲染效果。

---

## 2. 目录结构与 CLI 命令

```text
{skill-dir}/scripts/charts/
├── cli.mjs                 # 图表规范编译 CLI 与核心客户端（统一 --type <case|ChartType|custom> / --batch / --list-cases）
├── verify.mjs              # 图表验证脚本（--spec 离线规范与案例自检 / --dir 无头浏览器亮暗渲染与环宽校验）
├── core/                   # 规范引擎核心（亮暗 Token、通用强弱规范、Tooltip）
├── specs/                  # 6 大图型规范（BarChart / LineChart / PieChart / RadarChart / GaugeChart / ProcessChart）
└── cases/                  # 按完整图型名目录归档的案例库（单一数据源）
    ├── catalog.mjs         # 案例注册表（记录 id / category / file / type / title / whenToUse / highlights / dataFields）
    ├── barChart/           # 柱状图专项案例（<kebab-id>.json）
    └── lineChart/          # 折线图专项案例（<kebab-id>.json）
```

### 常用命令（大模型执行）

> **路径说明（CRITICAL）**：
> - **`{skill-dir}`**：`ict-coder` skill 所在目录。`scripts/charts/cli.mjs` 与 `scripts/charts/verify.mjs` 均是 **skill 目录下的脚本**（不在页面工程目录内），执行时必须拼上 `{skill-dir}` 路径，避免因工作目录不同而报找不到脚本。
> - **`{SCAFFOLD_DIR}`**：`init.mjs` 创建的页面工程绝对路径。`--batch` / `--input` / `--out` / `--dir` 一律传入基于 `{SCAFFOLD_DIR}` 的绝对路径（不依赖当前工作目录 `cwd`，严禁写入 `{skill-dir}` 目录）；编译产出 `options.js` 后，临时输入 JSON 可直接删除。
> - **验证前置条件**：`verify.mjs --dir`（及 `verify-build.mjs --dir` 的图表渲染检查）依赖本机已安装 Chrome / Edge 无头浏览器（或设置 `CHROME_PATH`）；无浏览器环境会自动打印 `NOTE` 跳过浏览器检查，此时仍可运行 `--spec` 离线自检。

```bash
# 1. 批量编译整页图表（推荐：混合归档案例 + 6 大标准图型 + custom 非标图，一次产出 light/dark）
node "{skill-dir}/scripts/charts/cli.mjs" --batch "{SCAFFOLD_DIR}/src/charts/charts-input.json" --out "{SCAFFOLD_DIR}/src/charts/options.js"

# 2. 查看归档案例清单
node "{skill-dir}/scripts/charts/cli.mjs" --list-cases

# 3. 单图编译（三分支统一用 --type：case / 6 大标准图型 / custom；省略 --out 时输出到 stdout）
node "{skill-dir}/scripts/charts/cli.mjs" --type case --case-id <case-id> --input "{SCAFFOLD_DIR}/src/charts/my-data.json" --out "{SCAFFOLD_DIR}/src/charts/trend.js"
node "{skill-dir}/scripts/charts/cli.mjs" --type BarChart --input "{SCAFFOLD_DIR}/src/charts/bar.json" --theme both --size 720x300 --out "{SCAFFOLD_DIR}/src/charts/bar.js"
node "{skill-dir}/scripts/charts/cli.mjs" --type custom --input "{SCAFFOLD_DIR}/src/charts/scatter.json" --theme both --out "{SCAFFOLD_DIR}/src/charts/scatter.js"

# 4. 图表验证（--spec 离线自检无需浏览器；--dir 需本机 Chrome/Edge 或 CHROME_PATH）
node "{skill-dir}/scripts/charts/verify.mjs" --spec
node "{skill-dir}/scripts/charts/verify.mjs" --dir "{SCAFFOLD_DIR}"
```

---

## 3. 归档案例库（Example-First：创建图表前先检索）

> **单一数据源原则**：案例清单统一维护在 `scripts/charts/cases/catalog.mjs`，本文档仅说明结构与检索方式，不再重复罗列具体案例。

### 结构与检索方式

- **归档结构**：案例按完整图型名目录存放于 `scripts/charts/cases/<chartTypeFolder>/<kebab-id>.json`（目录名对应 `barChart` / `lineChart` / `pieChart` / `radarChart` / `gaugeChart` / `processChart`），所有元数据统一登记在 `scripts/charts/cases/catalog.mjs`。
- **检索方法（创建图表前按需执行）**：
  1. **直接读取 `scripts/charts/cases/catalog.mjs`（推荐）**：对照每条记录的 `whenToUse`（适用场景）匹配需求，获取 `id`、`highlights`（视觉特征）与 `dataFields`（需覆盖的业务字段）。
  2. **命令行速查**：运行 `node "{skill-dir}/scripts/charts/cli.mjs" --list-cases`，输出全部 `id | type | title — whenToUse`。
  3. 仅当需要确认复杂 `series` / `markArea` 等嵌套结构时，再按需读取对应的 `cases/<folder>/<id>.json`。

### 批量输入格式（`charts-input.json`，统一 `{ "type", "option" }` 三分支）

命中案例时将 `"type"` 设为 `"case"` 并指定 `"caseId"`，在 `"option"` 中仅按原生 ECharts 格式覆盖 `dataFields` 对应的业务字段即可：

```json
{
  "inflowOutflowBar": {
    "type": "case",
    "caseId": "<catalog 中的 case id>",
    "option": {
      "title": { "text": "净流入（万元）" },
      "xAxis": { "data": ["Q1", "Q2", "Q3", "Q4"] },
      "series": [
        { "name": "资金流入", "data": [120, 155, 140, 180] },
        { "name": "资金流出", "data": [-85, -92, -110, -78] }
      ]
    }
  },
  "storeCompareBar": {
    "type": "BarChart",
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

---


## 4. 页面 JS 组合渲染与 `<Chart>` 用法

**引入路径**：`import Chart from "./public/shared/chart.jsx"`（子目录按相对层级调整）。

```jsx
import { useMemo } from "react";
import { useApp } from "./src/context.jsx";
import Chart from "./public/shared/chart.jsx";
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

## 5. 容器尺寸、防挤压与稳定性规则（CRITICAL）

- **显式高度**：每个 `<Chart>` 必须有可计算高度——直接写 `style={{ height: "19rem" }}`（模式 B）或由定高父容器撑开（模式 A）。
- **防挤压（Crush Guard）**：定高 `<Chart>` 的直接父容器必须是普通 `display: block`，**严禁**放在 `display: flex; flex-direction: column` 下（默认 `flex-shrink: 1` 会把图表压扁成 20~40px）。通用卡片 body 使用 `flex: 1 1 auto`，不要全局套 `flex: 1 1 0; min-height: 0`。
- **纯拉伸弹性容器（模式 C）**：当图表高度完全依赖弹性剩余空间时，列容器设 `flex: 1 1 0; min-height: 0; overflow: hidden`，图表包裹层设 `flex: 1; min-height: 15rem; min-width: 0; overflow: hidden`（截断 ECharts 写回 px 高度导致的高度死循环）。
- **隐藏容器自愈**：`chart.jsx` 内置 `ResizeObserver`，在 Tabs / Drawer / Collapse 展开或视口缩放时自动重算尺寸并触发可选的 `onResize(ecInstance, dom)` 回调（带中心标题的环形图传按需导出的 `syncRingTitle` 即可）。
- **亮暗切换与 Tooltip**：`ant.css` 已内置 `.ict-tt-*` 样式，亮暗背景由页面卡片 Token 提供；不要手工重复绘制图例或坐标轴。
