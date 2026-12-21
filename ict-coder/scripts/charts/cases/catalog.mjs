/**
 * catalog.mjs — ICT 图表案例库注册表
 *
 * 案例按完整图表目录名平铺归档在 ./<chartFolder>/<case-id>.json：
 *   - ./barChart/   柱状图类专项案例
 *   - ./lineChart/  折线图类专项案例
 *
 * 本文件为归档案例库的单一数据源；大模型创建图表前可直接读取本文件（或运行 cli.mjs --list-cases）检索适用场景，
 * 命中后以 type: "case" + caseId 复用案例，并按原生 ECharts option 格式只覆盖 dataFields 对应的业务字段。
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadCaseOption(relPath) {
  const raw = readFileSync(resolve(__dirname, relPath), 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

export const CHART_EXAMPLES = [
  {
    id: 'bar-bidirectional-stack',
    category: 'barChart',
    file: 'cases/barChart/bar-bidirectional-stack.json',
    type: 'BarChart',
    title: '正负双向堆叠柱状图',
    whenToUse: '展示同量纲正负双向指标围绕 0 轴上下展开的对称对比（如国内 vs 海外、流入 vs 流出、同比正增 vs 负降、盈利 vs 亏损）。',
    highlights: '单 yAxis 共用 0 轴中线；正向系列顶部圆角 [4,4,0,0]，负向系列底部圆角 [0,0,4,4]；左上角单位标题 + 右上角圆点图例。',
    dataFields: ['title.text（单位文案）', 'xAxis.data（类目轴）', 'series[0]（正向 name + 正数 data）', 'series[1]（负向 name + 负数 data）'],
    defaultSize: { width: 720, height: 300 },
    getOption: () => loadCaseOption('barChart/bar-bidirectional-stack.json'),
  },
  {
    id: 'bar-grouped-stack',
    category: 'barChart',
    file: 'cases/barChart/bar-grouped-stack.json',
    type: 'BarChart',
    title: '分组堆叠柱状图',
    whenToUse: '同一类目下并排对比多组对象总量，同时拆解每组内部子项构成（如多次变更下 terminal/flow 的中断与非中断对比、多渠道新老客构成对比）。',
    highlights: '4 个系列按两组独立 stack 并排堆叠，底层平角、每组顶层圆角 [4,4,0,0]，4 色板区分，兼顾组间对比与组内构成。',
    dataFields: ['title.text（单位文案）', 'xAxis.data（类目轴）', 'series[0..3]（各组底层/顶层 name、stack 与 data）'],
    defaultSize: { width: 720, height: 300 },
    getOption: () => loadCaseOption('barChart/bar-grouped-stack.json'),
  },
  {
    id: 'line-confidence-band',
    category: 'lineChart',
    file: 'cases/lineChart/line-confidence-band.json',
    type: 'LineChart',
    title: '布林带 / 置信区间带折线图',
    whenToUse: '展示主指标随时间走势及其正常波动走廊 / 预测置信上下界（如股价与布林带、核心指标实际值与基线置信区间、SLA 正常范围监控）。',
    highlights: '隐形下轨 + 带宽堆叠半透明填充带（rgba(32,112,243,0.15)）+ 独立主指标实线（hover 空心圆点），yAxis.scale: true 突出局部波动。',
    dataFields: ['title.text（单位文案）', 'xAxis.data（时间轴）', 'series[0]（下轨值）', 'series[1]（带宽 = 上轨 - 下轨，正数）', 'series[2]（主指标 name 与 data）'],
    defaultSize: { width: 720, height: 300 },
    getOption: () => loadCaseOption('lineChart/line-confidence-band.json'),
  },
  {
    id: 'line-event-markarea',
    category: 'lineChart',
    file: 'cases/lineChart/line-event-markarea.json',
    type: 'LineChart',
    title: '重点时段高亮标注折线图（markArea）',
    whenToUse: '展示核心指标趋势，并在时间轴上高亮标注关键活动期 / 大促爆发窗 / 变更观察窗 / 异常发生时段（如大促期间日活 UV 爆发窗）。',
    highlights: '主折线 z:3 置于高亮区之上，markArea 淡蓝时段背景配顶部白底圆角卡片式文字标注，重点窗口一目了然。',
    dataFields: ['title.text（单位文案）', 'xAxis.data（时间轴）', 'series[0]（主指标 name、data 与 markArea.data 起止 xAxis/name）'],
    defaultSize: { width: 720, height: 300 },
    getOption: () => loadCaseOption('lineChart/line-event-markarea.json'),
  },
];

export function getChartExample(idOrFile) {
  if (!idOrFile) return null;
  const key = String(idOrFile).trim();
  return CHART_EXAMPLES.find((c) => c.id === key || c.file === key) || null;
}

export default CHART_EXAMPLES;
