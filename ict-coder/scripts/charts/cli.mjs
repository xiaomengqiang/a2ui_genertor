#!/usr/bin/env node
/**
 * cli.mjs — ICT 图表规范编译 CLI 与核心客户端（原 charts/client/cli.mjs + spec-client.mjs 合并）
 *
 * 既可作为 CLI 直接运行（--batch / --case / --type / --mode custom / --list-cases），
 * 也可被 verify-build.mjs 等脚本 import 使用（applyDataOnly / applyAndReport / applyCustomTheme / lint / listChartTypes / serializeOption）。
 */
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { dirname, resolve, extname, basename, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHART_EXAMPLES, getChartExample } from './cases/catalog.mjs';

/**
 * spec-client —— ICT 图表规范客户端（直接基于源码运行，零 UMD / bundle 依赖）
 * ------------------------------------------------------------
 * 三条流程：
 *   1. applyDataOnly：数据契约驱动（默认推荐）——LLM 只给数据 + 业务声明（也允许混入自定义 ECharts 字段），
 *      结构骨架 + 弱规范兜底 + 强规范覆盖 + 动态修正全部由源码完成，
 *      返回完整 ECharts option 与 warnings。
 *   2. applyAndReport / apply：完整 option 校对——LLM 生成完整/自定义 option 后套用 ICT 强弱规范。
 *   3. lint：只审查不修改。
 * 支持 `scripts/charts/specs/` 下注册的全部内置标准图型（动态可扩展）。
 */
import coreBundle from './core/index.mjs';
import { getToken } from './core/theme.mjs';
import { getRectAxisStrongSpec, applyYAxisNameToTitle, applyLegendIconSpec, applyCartesianGridTop } from './core/common.mjs';

const bundleCache = coreBundle;
const ALL_CHART_TYPES = bundleCache.CHART_TYPES.slice();

async function loadBundle() {
  return bundleCache;
}

/* ============================ 规范查询 ============================ */

export function listChartTypes() {
  return ALL_CHART_TYPES.slice();
}

/**
 * 获取规范片段（强/弱/条件/动态规则）。纯 JSON 结构，无函数。
 * @returns {{ chartType, theme, strong, weak, conditional, rules }}
 */
export function getSpec(chartType, theme = 'light') {
  return bundleCache.getChartSpec(chartType, theme);
}

/**
 * 兼容旧接口（源码直连无需异步加载，保留空操作保证平滑兼容）
 */
export async function initClient() {
  return bundleCache;
}

/**
 * 整包规范：{ version, chartTypes, themes: { light: { ChartType: spec } } }
 */
export function getSnapshot() {
  if (!bundleCache) {
    throw new Error('getSnapshot 需要先加载 bundle：await initClient()');
  }
  const themes = { light: {}, dark: {} };
  for (const theme of Object.keys(themes)) {
    for (const chartType of bundleCache.CHART_TYPES) {
      themes[theme][chartType] = bundleCache.getChartSpec(chartType, theme);
    }
  }
  return { version: bundleCache.VERSION, chartTypes: bundleCache.CHART_TYPES.slice(), themes };
}

/* ============================ tooltip ============================ */

/**
 * 无闭包 formatter：可直接 toString() 内联进产物文件。
 * 同时兼容 axis trigger（数组）与 item trigger（单对象）。
 * HTML 转义内联在函数体内（escapeHtml 不能放模块级，否则 toString 产物无法解析）。
 */
export function portableFormatter(params) {
  const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;',
  }[ch]));
  const list = (Array.isArray(params) ? params : [params])
    .filter((it) => it && it.color !== 'transparent' && it.color !== 'rgba(0,0,0,0)');
  if (!list.length) return '';
  const first = list[0] || {};
  // 标题：轴触发取类目值；item 触发（饼图/雷达/仪表盘）取数据项名称
  const head = first.axisValueLabel || first.axisValue || first.name || '';
  const rows = list.map((it) => {
    const val = it && it.value;
    // 数组值（雷达等多维）拼接展示；对象值取 .value；否则原样
    const raw = Array.isArray(val) ? val.join(', ')
      : (val !== null && typeof val === 'object' ? val.value : val);
    const num = raw == null || raw === '' || Number.isNaN(Number(raw))
      ? String(raw == null || raw === '' ? '-' : raw)
      : Number(raw).toLocaleString('zh-CN', { maximumFractionDigits: 4 });
    // 有标题时行名用系列名（item 触发下数据名已在标题，避免重复）；无标题时回退数据名
    const name = it.seriesName || (head ? '' : (it.name || ''));
    const color = it.color || 'transparent';
    return '<div class="ict-tt-row"><span class="ict-tt-dot" style="background:' + escapeHtml(color) + '"></span>'
      + '<span class="ict-tt-name">' + escapeHtml(name) + '</span>'
      + '<span class="ict-tt-val">' + escapeHtml(num) + '</span></div>';
  }).join('');
  return (head ? '<div class="ict-tt-title">' + escapeHtml(head) + '</div>' : '') + rows;
}

export const portableFormatterSource = portableFormatter.toString();

/** 配套 CSS，脱离组件库时贴进页面即可 */
export const tooltipCss = [
  '.ict-tt-title{font-size:13px;color:#777;margin-bottom:8px}',
  '.ict-tt-row{display:flex;align-items:center;gap:8px;line-height:24px;font-size:13px}',
  '.ict-tt-dot{width:8px;height:8px;border-radius:50%;flex:none}',
  '.ict-tt-name{color:#777}',
  '.ict-tt-val{margin-left:auto;font-weight:600;color:#191919;font-variant-numeric:tabular-nums}',
].join('\n');

/* ============================ 工具函数 ============================ */

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (isPlainObject(value)) {
    const out = {};
    for (const k of Object.keys(value)) out[k] = clone(value[k]);
    return out;
  }
  return value;
}

function same(a, b) {
  if (typeof a === 'function' && typeof b === 'function') return String(a) === String(b);
  return Object.is(a, b);
}

function summarize(value) {
  if (value === undefined) return '(未设置)';
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
  if (Array.isArray(value)) {
    const s = JSON.stringify(value);
    return s.length > 120 ? `${s.slice(0, 117)}...` : s;
  }
  if (isPlainObject(value)) {
    const s = JSON.stringify(value);
    return s.length > 120 ? `${s.slice(0, 117)}...` : s;
  }
  return JSON.stringify(value);
}

function diff(a, b, path, out) {
  if (out.length >= 400) return;
  if (same(a, b)) return;
  const aObj = a !== null && typeof a === 'object';
  const bObj = b !== null && typeof b === 'object';
  if (!aObj || !bObj) {
    out.push({ path: path || '(root)', from: summarize(a), to: summarize(b) });
    return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const p = Array.isArray(a) || Array.isArray(b)
      ? `${path}[${k}]`
      : (path ? `${path}.${k}` : k);
    diff(a[k], b[k], p, out);
  }
}

/* ============================ 主流程 ============================ */

/** 校验 chartType / theme */
function validateArgs(chartType, theme) {
  if (!ALL_CHART_TYPES.includes(chartType)) {
    throw new Error(`不支持的图表类型 "${chartType}"，可用：${ALL_CHART_TYPES.join(', ')}`);
  }
  if (!['light', 'dark'].includes(theme)) {
    throw new Error(`未知主题 "${theme}"，可用：light, dark`);
  }
}

/**
 * 公共管线：applySpec → 闭包 formatter 处理 → 场景提示
 */
async function runPipeline(option, chartType, theme, options, warnings, hints = {}) {
  const ctx = {};
  if (typeof options.width === 'number' && typeof options.height === 'number') {
    ctx.width = options.width;
    ctx.height = options.height;
  }
  bundleCache.applySpec(option, chartType, theme, ctx);

  // ① 闭包 formatter 处理（正则识别 bundle 注入版；并将 specs 内嵌的旧 tooltip 类名统一转写为 .ict-tt-*）
  const formatter = option.tooltip && option.tooltip.formatter;
  const isBundleFormatter = typeof formatter === 'function'
    && /tooltipFormatter\s*\(/.test(String(formatter));
  if (isBundleFormatter) {
    if (!options.keepBundleFormatter) {
      option.tooltip.formatter = options.formatter || portableFormatter;
      warnings.push('bundle 注入的 tooltip.formatter 引用了模块内变量，已替换为可移植 formatter（可传 options.formatter 覆盖）');
    } else {
      warnings.push('保留 bundle 闭包 formatter：产物只能在 import 该 bundle 的环境中运行');
    }
  } else if (typeof formatter === 'function') {
    const src = String(formatter);
    if (/\b(?!ict-tt-)[a-z]+-tt-/.test(src)) {
      try {
        option.tooltip.formatter = (new Function('return (' + src.replace(/\b(?!ict-tt-)[a-z]+-tt-/g, 'ict-tt-') + ')'))();
      } catch {
        // 保持原 formatter 不破坏渲染
      }
    }
  }

  // ② 场景提示
  if (chartType === 'GaugeChart' && hints.gaugeDefaultHint !== false) {
    const gauges = (option.series || []).filter((s) => s && s.type === 'gauge');
    if (gauges.some((s) => s.min === 0 && s.max === 100)) {
      warnings.push('仪表盘默认 min=0 / max=100：非百分比指标（ARPU、用户数、时延等）请在契约 series 中显式覆盖 min/max，并同步 detail.formatter 输出数值/单位');
    }
  }
}

/**
 * 数据契约 → 最终 option（推荐流程）
 *
 * LLM 只生成数据 + 文案，骨架/弱规范/强规范/动态修正全部由 JS 完成。
 * 返回的 warnings 是需要 LLM 关注的业务语义问题（修正契约后重跑即可）；
 * report 是给开发者审计的完整变更记录，LLM 不需要读。
 *
 * 幂等：契约里混入完整 option 字段（xAxis.type 等）不会被覆盖。
 *
 * @param {object} contract      数据契约（不会被修改）
 * @param {string} chartType     BarChart / LineChart / PieChart / RadarChart / GaugeChart / ProcessChart
 * @param {string} theme         light / dark
 * @param {object} [options]     同 applyAndReport：{ width, height, formatter, keepBundleFormatter }
 * @returns {Promise<{option: object, warnings: string[], report: object}>}
 */
/**
 * 将原生 ECharts option 格式适配为 core/index.js 的 buildSkeleton 输入（不改动 core/ 与 specs/）
 * 同时完全向下兼容旧契约字段（xAxisData / yAxisName / orientation / radarIndicator / shape 等）。
 */
function normalizeNativeOption(rawInput, chartType) {
  const input = clone(rawInput || {});
  const firstObj = (v) => (Array.isArray(v) ? v[0] : v);

  if (chartType === 'BarChart' || chartType === 'LineChart') {
    const x0 = firstObj(input.xAxis);
    const y0 = firstObj(input.yAxis);

    // 1) 横向柱状图：原生 yAxis: { type: 'category', data: [...] }
    if (chartType === 'BarChart' && isPlainObject(y0) && (y0.type === 'category' || Array.isArray(y0.data))) {
      if (input.orientation === undefined) input.orientation = 'horizontal';
      if (input.xAxisData === undefined && Array.isArray(y0.data)) {
        input.xAxisData = clone(y0.data);
      }
      if (input.xAxisName === undefined && isPlainObject(x0) && x0.name) {
        input.xAxisName = x0.name;
      }
    } else {
      // 2) 常规直角坐标：原生 xAxis: { data: [...] } + yAxis: { name: '...' }
      if (input.xAxisData === undefined && isPlainObject(x0) && Array.isArray(x0.data)) {
        input.xAxisData = clone(x0.data);
      }
      if (input.yAxisName === undefined && !Array.isArray(input.yAxis) && isPlainObject(y0) && y0.name) {
        input.yAxisName = y0.name;
      }
    }

    // 3) 极坐标环形柱：原生 polar + angleAxis/radiusAxis 或 series[].coordinateSystem === 'polar'
    if (chartType === 'BarChart' && input.polarRing === undefined) {
      const hasPolar = isPlainObject(input.polar)
        || (Array.isArray(input.series) && input.series.some((s) => s && s.coordinateSystem === 'polar'));
      if (hasPolar) {
        input.polarRing = true;
        const r0 = firstObj(input.radiusAxis);
        const a0 = firstObj(input.angleAxis);
        if (input.xAxisData === undefined) {
          if (isPlainObject(a0) && Array.isArray(a0.data)) input.xAxisData = clone(a0.data);
          else if (isPlainObject(r0) && Array.isArray(r0.data)) input.xAxisData = clone(r0.data);
        }
        delete input.polar;
        delete input.angleAxis;
        delete input.radiusAxis;
      }
    }
  }

  // 4) 饼图变体：原生 radius / roseType / 多系列 自动映射为 shape
  if (chartType === 'PieChart' && input.shape === undefined && Array.isArray(input.series) && input.series.length > 0) {
    const hasRose = input.series.some((s) => s && s.roseType);
    const hasRing = input.series.some((s) => s && Array.isArray(s.radius) && s.radius.length === 2);
    if (hasRose) {
      input.shape = 'rose';
      input.series.forEach((s) => { if (s && s.roseType) delete s.roseType; });
    } else if (input.series.length >= 2) {
      input.shape = 'multiRing';
    } else if (hasRing) {
      input.shape = 'ring';
    }
  }

  // 5) 进度图：原生 series: [{ data: [{ name, value }] }] + xAxis.max
  if (chartType === 'ProcessChart') {
    if (input.data === undefined && Array.isArray(input.series) && input.series[0] && Array.isArray(input.series[0].data)) {
      input.data = clone(input.series[0].data);
      delete input.series;
    }
    const x0 = firstObj(input.xAxis);
    if (input.max === undefined && isPlainObject(x0) && typeof x0.max === 'number') {
      input.max = x0.max;
      if (Object.keys(x0).length === 1) delete input.xAxis;
    }
  }

  return input;
}

export async function applyDataOnly(contract, chartType, theme = 'light', options = {}) {
  await loadBundle();
  validateArgs(chartType, theme);

  const normalized = normalizeNativeOption(contract, chartType);
  const skeleton = bundleCache.buildSkeleton(normalized, chartType, theme);
  const warnings = validateContract(skeleton, chartType);
  checkContractTypos(normalized, warnings);

  // 用户已在契约中显式设置 gauge min/max 时，跳过"默认 0-100"例行提示
  const userMinMax = (skeleton.series || []).some((s) => s && (s.min !== undefined || s.max !== undefined));
  const before = clone(skeleton);
  const target = clone(skeleton);
  await runPipeline(target, chartType, theme, options, warnings, { gaugeDefaultHint: !userMinMax });

  // LLM 只关心业务语义问题；例行信息（formatter 替换等）留给 applyAndReport 的 report
  const businessWarnings = warnings.filter((w) => !w.startsWith('bundle 注入') && !w.startsWith('保留 bundle'));

  const changes = [];
  diff(before, target, '', changes);

  return {
    option: target,
    warnings: businessWarnings,
    report: {
      chartType,
      theme,
      specVersion: bundleCache.VERSION,
      changed: changes.length,
      changes,
      warnings,
      truncated: changes.length >= 400,
    },
  };
}

/**
 * 独立自定义 ECharts option 通道（非内置标准规范图表，如 scatter / pictorialBar / heatmap / sankey 等）
 * 不强制归类为 BarChart/LineChart/PieChart，仅按浅/深色主题补齐 ICT 色板、坐标轴字色与 .ict-tt-* tooltip 样式。
 */
export async function applyCustomTheme(rawOption, theme = 'light', options = {}) {
  if (!['light', 'dark'].includes(theme)) {
    throw new Error(`未知主题 "${theme}"，可用：light, dark`);
  }
  const isDark = theme === 'dark';
  const target = clone(rawOption || {});
  const textColor = isDark ? '#C9C9C9' : '#777777';
  const lineColor = isDark ? '#333333' : '#DFDFDF';

  if (!target.color) {
    target.color = ['#2070F3', '#09AA71', '#F4840C', '#715AFB', '#38BDF8', '#E02128', '#FCC800', '#14B8A6'];
  }

  if (target.tooltip !== false) {
    const tt = isPlainObject(target.tooltip) ? target.tooltip : {};
    target.tooltip = {
      trigger: tt.trigger || 'item',
      backgroundColor: isDark ? '#262626' : '#FFFFFF',
      borderColor: isDark ? '#3A3A3A' : '#E5E5E5',
      borderWidth: 1,
      padding: [10, 12],
      textStyle: { color: isDark ? '#F3F3F3' : '#191919', fontSize: 12, ...(tt.textStyle || {}) },
      extraCssText: 'box-shadow:0 4px 12px rgba(0,0,0,0.12);border-radius:8px;',
      formatter: tt.formatter || options.formatter || portableFormatter,
      ...tt,
    };
  }

  if (isPlainObject(target.legend) && target.legend.show !== false) {
    target.legend.textStyle = { color: textColor, fontSize: 12, ...(target.legend.textStyle || {}) };
  }

  const t = getToken(theme);
  const patchAxis = (axis, key) => {
    if (!isPlainObject(axis)) return;
    const spec = getRectAxisStrongSpec(t, key);
    axis.axisLine = {
      ...spec.axisLine,
      ...(axis.axisLine || {}),
      lineStyle: { ...spec.axisLine.lineStyle, ...(axis.axisLine?.lineStyle || {}) },
    };
    axis.axisTick = {
      ...spec.axisTick,
      ...(axis.axisTick || {}),
      lineStyle: { ...spec.axisTick.lineStyle, ...(axis.axisTick?.lineStyle || {}) },
    };
    if (axis.splitLine?.show !== false) {
      axis.splitLine = {
        ...spec.splitLine,
        ...(axis.splitLine || {}),
        lineStyle: { ...spec.splitLine.lineStyle, ...(axis.splitLine?.lineStyle || {}) },
      };
    }
    axis.axisLabel = { ...spec.axisLabel, ...(axis.axisLabel || {}) };
    axis.nameTextStyle = { ...spec.nameTextStyle, ...(axis.nameTextStyle || {}) };
    if (axis.nameGap === undefined) axis.nameGap = spec.nameGap;
  };
  const hasCartesian = Boolean(target.xAxis || target.yAxis);
  if (hasCartesian && !target.grid) {
    target.grid = { top: 32, right: 16, bottom: 8, left: 2, containLabel: true };
  }
  for (const key of ['xAxis', 'yAxis']) {
    if (Array.isArray(target[key])) target[key].forEach((a) => patchAxis(a, key));
    else if (isPlainObject(target[key])) patchAxis(target[key], key);
  }

  const warnings = [];
  const y0 = Array.isArray(target.yAxis) ? target.yAxis[0] : target.yAxis;
  const x0 = Array.isArray(target.xAxis) ? target.xAxis[0] : target.xAxis;
  const hasTitleText = isPlainObject(target.title) && typeof target.title.text === 'string' && target.title.text.trim().length > 0;
  if (isPlainObject(y0) && y0.show !== false && !hasTitleText) {
    const isHorizontal = y0.type === 'category';
    const hasYName = typeof y0.name === 'string' && y0.name.trim().length > 0;
    const hasXName = isPlainObject(x0) && typeof x0.name === 'string' && x0.name.trim().length > 0;
    if (!hasYName && !(isHorizontal && hasXName)) {
      warnings.push('自定义含 yAxis 图表缺少 yAxis.name：请为 yAxis 补充指标名称或单位（如 "万元"、"ms"），引擎会自动转化为标准左上角标题');
    }
  }

  applyYAxisNameToTitle(target);
  applyLegendIconSpec(target, t);
  applyCartesianGridTop(target);

  return { option: target, warnings };
}

/* ============================ 契约键名纠错 ============================ */

// 契约顶层已知键（契约专用 + ECharts 常用组件透传）
const KNOWN_CONTRACT_KEYS = [
  'xAxisData', 'xAxisName', 'yAxisName', 'orientation', 'radarIndicator', 'series',
  'legend', 'title', 'dataZoom', 'toolbox', 'visualMap', 'grid', 'tooltip', 'color',
  'textStyle', 'backgroundColor', 'xAxis', 'yAxis', 'polar', 'angleAxis', 'radiusAxis',
  'radar', 'data', 'unit', 'currency', 'max', 'state', 'markLine', 'shape', 'effect', 'mini',
  'waterfall', 'steps', 'mirror', 'polarRing', 'chartType', 'theme',
  'axisPointer', 'animation', 'dataset', 'graphic', 'brush',
];

// 编辑距离 ≤1（单字符增/删/改，含相邻换位）判定——typo 检测专用
function editDistanceAtMost1(a, b) {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    // 等长：单字符差异，或相邻两位互换（legned ↔ legend）
    const diff = [];
    for (let k = 0; k < la; k++) {
      if (a[k] !== b[k]) diff.push(k);
      if (diff.length > 2) return false;
    }
    if (diff.length === 1) return true;
    if (diff.length === 2) {
      const [i, j] = diff;
      return j === i + 1 && a[i] === b[j] && a[j] === b[i];
    }
    return false;
  }
  const [short, long] = la < lb ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) { i++; j++; continue; }
    if (skipped) return false;
    skipped = true;
    j++;
  }
  return true;
}

/**
 * 契约顶层键 typo 检测：未知键与已知键编辑距离 ≤1（如 legned/serie/xAxisDta）时提示修正，
 * 避免拼写错误被 ECharts 静默忽略。其余未知键视为合法透传（幂等兼容完整 option 字段），不提示。
 */
function checkContractTypos(contract, warnings) {
  for (const key of Object.keys(contract)) {
    if (KNOWN_CONTRACT_KEYS.includes(key)) continue;
    for (const known of KNOWN_CONTRACT_KEYS) {
      if (editDistanceAtMost1(key, known)) {
        warnings.push(`契约顶层键 "${key}" 疑似 "${known}" 的拼写错误（当前写法会被 ECharts 静默忽略）：请修正键名`);
        break;
      }
    }
  }
}

/**
 * 契约级业务校验（JS 兜不住的业务语义，用 warning 提示 LLM 修正）
 */
function validateContract(option, chartType) {
  const warnings = [];
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const seriesList = Array.isArray(option.series) ? option.series : [];

  if (chartType !== 'ProcessChart' && seriesList.length === 0) {
    warnings.push(`${chartType} 缺少有效 series 数据：请在契约中提供非空 series 数组`);
  }

  if (chartType === 'BarChart' || chartType === 'LineChart') {
    const firstX = first(option.xAxis);
    const firstY = first(option.yAxis);
    const catData = firstY && firstY.type === 'category'
      ? firstY.data
      : (firstX && firstX.type === 'category' ? firstX.data : null);
    if (Array.isArray(catData)) {
      seriesList.forEach((s, i) => {
        if (s && Array.isArray(s.data) && s.data.length !== catData.length) {
          warnings.push(`series[${i}].data 长度（${s.data.length}）与类目轴数据长度（${catData.length}）不一致，请对齐 series.data 与类目轴 data`);
        }
      });
    }
    // 双轴刻度：缺刻度 → 提示补全或留空自动对齐；全显式但档数不一致 → 断言失败
    const firstYAxis = first(option.yAxis);
    if (Array.isArray(option.yAxis) && option.yAxis.length > 1 && firstYAxis && firstYAxis.type !== 'category') {
      const ticks = [];
      let complete = true;
      option.yAxis.forEach((axis, i) => {
        if (axis && axis.min !== undefined && axis.max !== undefined && axis.interval !== undefined) {
          ticks[i] = (axis.max - axis.min) / axis.interval;
        } else {
          complete = false;
          warnings.push(`yAxis[${i}] 双轴刻度未对齐：请显式设置 min/max/interval（左右轴档数必须相等），或全部留空由规范按系列数据自动选择等档数刻度；部分显式部分留空无法自动对齐。示例：左 [{min:0,max:2000,interval:500}] 右 [{min:0,max:50,interval:12.5}]`);
        }
      });
      if (complete && ticks.length >= 2 && Math.abs(ticks[0] - ticks[1]) > 1e-6) {
        warnings.push(`双轴档数不一致：yAxis[0] ${Math.round(ticks[0] * 100) / 100} 档 vs yAxis[1] ${Math.round(ticks[1] * 100) / 100} 档——左右轴 (max-min)/interval 必须相等（如左 [{min:0,max:2000,interval:500}] 右 [{min:0,max:50,interval:12.5}] 各 4 档），否则刻度线错位`);
      }
    }
  }

  // 镜像/上下分向柱误用 stack：堆叠圆角模型按同向设计（非顶层一律平角、顶层按堆叠总和符号），
  // 正负混堆时负值柱拿不到「远离 0 线」的正确圆角。检测同一 stack 内跨系列正负混用并提示规范写法。
  if (chartType === 'BarChart') {
    const stackSigns = {};
    seriesList.forEach((s) => {
      if (!s || !s.stack) return;
      if (!stackSigns[s.stack]) stackSigns[s.stack] = new Set();
      (s.data || []).forEach((d) => {
        const v = (typeof d === 'object' && d !== null) ? d.value : d;
        if (typeof v === 'number' && v !== 0) stackSigns[s.stack].add(v > 0 ? 1 : -1);
      });
    });
    for (const [stack, signs] of Object.entries(stackSigns)) {
      if (signs.size > 1) {
        warnings.push(`stack "${stack}" 正负系列混用：上下分向/镜像柱不要用 stack——堆叠圆角按同向设计（非顶层一律平角、顶层按堆叠总和符号），负值系列会拿错圆角。请改为各系列独立不堆叠 + barGap:'-100%' 重叠单列（两侧刻度不同时用双 y 轴、0 刻度共中线），postProcess 会按各系列自身正负号自动注入圆角（正 [4,4,0,0] / 负 [0,0,4,4]）`);
      }
    }
  }

  // 百分比堆叠语义校验（BarChart / LineChart）：疑似百分比堆叠（全部值 0~100 且 ≥2 组合计≈100）时，偏离组 warning
  if (chartType === 'BarChart' || chartType === 'LineChart') {
    const stackGroups = {};
    seriesList.forEach((s) => {
      if (s && s.stack) (stackGroups[s.stack] ||= []).push(s);
    });
    for (const [stack, list] of Object.entries(stackGroups)) {
      if (list.length < 2) continue;
      // 跳过区间带（含透明下轨）
      const hasTransparentBand = list.some((s) => s.areaStyle && (s.areaStyle.color === 'transparent' || s.areaStyle.color === 'rgba(0,0,0,0)'));
      if (hasTransparentBand) continue;
      const len = Math.max(...list.map((s) => (s.data || []).length));
      if (len < 2) continue;
      const valOf = (s, i) => {
        const d = (s.data || [])[i];
        const v = d !== null && typeof d === 'object' ? d.value : d;
        return typeof v === 'number' ? v : null;
      };
      let allPercent = true;
      for (const s of list) {
        for (let i = 0; i < (s.data || []).length; i++) {
          const v = valOf(s, i);
          if (v === null || v < 0 || v > 100) { allPercent = false; break; }
        }
        if (!allPercent) break;
      }
      if (!allPercent) continue;
      const sums = [];
      for (let i = 0; i < len; i++) {
        let sum = 0; let full = true;
        for (const s of list) {
          const v = valOf(s, i);
          if (v === null) { full = false; break; }
          sum += v;
        }
        sums.push(full ? sum : null);
      }
      const nearCount = sums.filter((x) => x !== null && Math.abs(x - 100) <= 1).length;
      if (nearCount < 2) continue;
      const badIdx = [];
      sums.forEach((x, i) => {
        if (x !== null && Math.abs(x - 100) > 1) badIdx.push(i + 1);
      });
      if (badIdx.length) {
        warnings.push(`stack "${stack}" 疑似百分比堆叠，但第 ${badIdx.join('/')} 组各系列合计 ≠ 100（${badIdx.map((i) => Math.round(sums[i - 1] * 10) / 10).join('/')}）：请保证每组之和恒等于 100，或改用绝对值堆叠`);
      }
    }
  }

  // 区间带（布林带/置信区间）包含性校验（LineChart）：透明下轨 + 宽度堆叠时，对照线必须落在带内
  if (chartType === 'LineChart') {
    const bandGroups = {};
    seriesList.forEach((s, i) => {
      if (s && s.stack) (bandGroups[s.stack] ||= []).push(i);
    });
    for (const idxs of Object.values(bandGroups)) {
      if (idxs.length !== 2) continue;
      const lo = seriesList[idxs[0]];
      const band = seriesList[idxs[1]];
      const loTrans = lo && lo.areaStyle
        && (lo.areaStyle.color === 'transparent' || lo.areaStyle.color === 'rgba(0,0,0,0)');
      if (!loTrans || !band || !band.areaStyle) continue;
      const ref = seriesList.find((s) => s && !s.stack && Array.isArray(s.data)
        && (lo.data || []).length === s.data.length);
      if (!ref) continue;
      const num = (arr, i) => {
        const d = (arr || [])[i];
        const v = d !== null && typeof d === 'object' ? d.value : d;
        return typeof v === 'number' ? v : null;
      };
      const bad = [];
      (ref.data || []).forEach((_, i) => {
        const v = num(ref.data, i);
        const l = num(lo.data, i);
        const w = num(band.data, i);
        if (v !== null && l !== null && w !== null && (v < l - 1e-9 || v > l + w + 1e-9)) bad.push(i + 1);
      });
      if (bad.length) {
        warnings.push(`区间带系列 "${lo.name}/${band.name}" 的对照线 "${ref.name}" 第 ${bad.join('/')} 组数据超出 [下轨, 下轨+宽度]：请保证对照线（如收盘价）落在区间带内，否则渲染穿带`);
      }
    }
  }

  // 柱状圆角：borderRadius 由 postProcess 按「堆叠层级×方向×正负值」动态计算，契约显式指定会被
  // 「用户已设则保留」规则放行，负值/镜像柱将拿错圆角位置。validateContract 在 skeleton 阶段运行
  // （管线尚未注入计算值），此时 itemStyle.borderRadius 只可能来自契约本身，检测无歧义；
  // applyAndReport（完整 option 校对流程）不经过此处，不会误伤合法的已计算值。
  if (chartType === 'BarChart') {
    seriesList.forEach((s, i) => {
      if (s && s.itemStyle && s.itemStyle.borderRadius !== undefined) {
        warnings.push(`series[${i}].itemStyle.borderRadius：柱圆角由规范按「堆叠层级×方向×正负值」动态计算，契约显式指定会跳过该修正（负值/镜像柱圆角位置会错）；无特殊业务需求请从契约中删除（把完整 option 幂等回灌时可忽略本条）`);
      }
    });
  }

  if (chartType === 'RadarChart' && option.radar && Array.isArray(option.radar.indicator)) {
    const n = option.radar.indicator.length;
    seriesList.forEach((s, i) => {
      if (!s) return;
      (s.data || []).forEach((d, j) => {
        const vals = d && typeof d === 'object' ? d.value : d;
        if (Array.isArray(vals) && vals.length !== n) {
          warnings.push(`series[${i}].data[${j}].value 长度（${vals.length}）与 radarIndicator 数量（${n}）不一致，请对齐`);
        }
      });
    });
  }

  if (chartType === 'GaugeChart') {
    seriesList.forEach((s, i) => {
      if (!s || s.type !== 'gauge' || s.min === undefined || s.max === undefined) return;
      (s.data || []).forEach((d) => {
        const v = d && typeof d === 'object' ? d.value : d;
        if (typeof v === 'number' && (v > s.max || v < s.min)) {
          warnings.push(`series[${i}] 数据值 ${v} 超出 min/max [${s.min}, ${s.max}]：非百分比指标请覆盖契约中的 min/max 并配置 detail.formatter`);
        }
      });
    });
  }

  // 饼图形态：饼状（默认）/ 环状 / 多重圆环 / 玫瑰图（shape 声明，其余形态不支持）
  if (chartType === 'PieChart') {
    const PIE_SHAPES = ['pie', 'ring', 'multiRing', 'rose'];
    if (option.shape !== undefined && !PIE_SHAPES.includes(option.shape)) {
      warnings.push(`shape "${option.shape}" 不支持：饼图仅支持四种形态 —— pie（饼状，默认）/ ring（环状）/ multiRing（多重圆环）/ rose（玫瑰图）`);
    }
    const pieSeries = (option.series || []).filter((s) => s && s.type === 'pie');
    if (option.shape === 'multiRing' && pieSeries.length < 2) {
      warnings.push('多重圆环（multiRing）需要 ≥2 个 series（外环在前、内环依次排列），当前只有 1 个');
    }
    if (!['multiRing', 'rose'].includes(option.shape) && pieSeries.length > 1) {
      warnings.push(`饼状/环状仅支持单系列（当前 ${pieSeries.length} 个 pie 系列）：多系列嵌套请改用 shape: 'multiRing'（多重圆环），多系列对比可用 shape: 'rose'（玫瑰图）`);
    }
    (option.series || []).forEach((s, i) => {
      if (s && s.roseType && option.shape !== 'rose') {
        warnings.push(`series[${i}].roseType：玫瑰图请用契约 shape: 'rose' 声明（roseType 由规范统一注入），请删除系列级 roseType（把完整 option 幂等回灌时可忽略本条）`);
      }
    });
  }

  // 进度图：负值 / 超满刻度 / state 键非法 / markLine 越界（业务语义由 LLM 修正）
  if (chartType === 'ProcessChart') {
    const raw = Array.isArray(option.data) ? option.data
      : (option.series && Array.isArray(option.series) && option.series[0] && option.series[0].data);
    const maxNum = Number(option.max);
    const maxValue = option.max !== undefined && Number.isFinite(maxNum) && maxNum > 0 ? maxNum : 100;
    if (option.max !== undefined && !Number.isFinite(maxNum)) {
      warnings.push(`max "${option.max}" 不是有效数值：满刻度必须是正数（数字或数字字符串），已按默认 ${maxValue} 处理，请修正契约`);
    }
    if (Array.isArray(raw)) {
      raw.forEach((it, i) => {
        const v = it !== null && typeof it === 'object' ? it.value : it;
        if (typeof v === 'number' && v < 0) {
          warnings.push(`data[${i}] 数值 ${v} 为负：进度图为单向占比形态，不支持负值，请核对数据或改用 BarChart`);
        }
        if (typeof v === 'number' && v > maxValue) {
          warnings.push(`data[${i}] 数值 ${v} 超出满刻度 max=${maxValue}：请在契约中显式设置 max（如数据最大值或业务满刻度），或核对数据`);
        }
      });
    }
    if (option.state && typeof option.state === 'object') {
      const validKeys = ['error', 'warning', 'subwarning', 'success'];
      const badKeys = Object.keys(option.state).filter((k) => !validKeys.includes(k));
      if (badKeys.length) {
        warnings.push(`state 存在非法键 [${badKeys.join(', ')}]：仅支持 ${validKeys.join(' / ')}（阈值按数值升序映射状态色，低于最小阈值为 success）`);
      }
    }
    if (option.markLine !== undefined) {
      const mv = option.markLine && option.markLine.value;
      const markVal = typeof mv === 'string' && mv.endsWith('%')
        ? maxValue * (parseFloat(mv) / 100)
        : (typeof mv === 'string' ? parseInt(mv, 10) : mv);
      if (typeof markVal === 'number' && Number.isFinite(markVal) && (markVal < 0 || markVal > maxValue)) {
        warnings.push(`markLine 阈值 ${mv} 超出刻度范围 [0, ${maxValue}]：请调整为 0~max 之间的数值或百分比`);
      }
    }
  }

  return warnings;
}

/**
 * 完整 option 校对流程（LLM 已生成完整 option 时使用）
 *
 * @param {object} option       ECharts option（不会被原地修改）
 * @param {string} chartType    BarChart / LineChart / PieChart / RadarChart / GaugeChart / ProcessChart
 * @param {string} theme        light / dark
 * @param {object} [options]
 * @param {Function} [options.formatter] 自定义 tooltip formatter（替代可移植默认实现）
 * @param {boolean}  [options.keepBundleFormatter] 保留 bundle 注入的闭包（仅同包内运行时可用）
 * @param {number}   [options.width] 容器宽度（px），饼图 radius 换算 / title 居中使用
 * @param {number}   [options.height] 容器高度（px），同上
 * @returns {Promise<{option: object, report: object}>}
 */
export async function applyAndReport(option, chartType, theme = 'light', options = {}) {
  await loadBundle();
  validateArgs(chartType, theme);

  const target = clone(option);
  const warnings = [];
  await runPipeline(target, chartType, theme, options, warnings);

  const changes = [];
  diff(option, target, '', changes);

  const spec = bundleCache.getChartSpec(chartType, theme);
  return {
    option: target,
    report: {
      chartType,
      theme,
      specVersion: bundleCache.VERSION,
      changed: changes.length,
      changes,
      warnings,
      truncated: changes.length >= 400,
      snapshotRules: spec.rules,
    },
  };
}

/** 只要 option，不要报告 */
export async function apply(option, chartType, theme = 'light', options = {}) {
  return (await applyAndReport(option, chartType, theme, options)).option;
}

/* ============================ 校对已有配置 ============================ */

/**
 * 与快照逐字段比对，不修改 option。用于"审查现有配置"而不是套用规范。
 * @returns {{path: string, expected: any, actual: any, kind: string}[]}
 */
export async function lint(option, chartType, theme = 'light') {
  await loadBundle();
  const spec = getSpec(chartType, theme);
  const issues = [];
  const check = (path, expected, actual, kind = 'strong') => {
    if (JSON.stringify(expected) !== JSON.stringify(actual)) issues.push({ path, expected, actual, kind });
  };
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

  check('color', spec.strong.color, option.color);

  for (const key of ['backgroundColor', 'borderRadius', 'textStyle.color', 'textStyle.fontSize']) {
    check(`tooltip.${key}`, get(spec.strong.tooltip, key), get(option.tooltip || {}, key));
  }

  const axes = [
    ['xAxis', option.xAxis],
    ['yAxis', option.yAxis],
  ];
  for (const [name, axis] of axes) {
    if (!axis) continue;
    const list = Array.isArray(axis) ? axis : [axis];
    list.forEach((a, i) => {
      if (!a) return;
      const p = Array.isArray(axis) ? `${name}[${i}]` : name;
      check(`${p}.axisLabel.color`, get(spec.strong[name] || spec.strong.xAxis || {}, 'axisLabel.color'), get(a, 'axisLabel.color'));
      check(`${p}.axisLabel.fontSize`, get(spec.strong[name] || spec.strong.xAxis || {}, 'axisLabel.fontSize'), get(a, 'axisLabel.fontSize'));
      check(`${p}.axisLine.lineStyle.color`, get(spec.strong[name] || spec.strong.xAxis || {}, 'axisLine.lineStyle.color'), get(a, 'axisLine.lineStyle.color'));
      check(`${p}.splitLine.lineStyle.color`, get(spec.strong[name] || spec.strong.xAxis || {}, 'splitLine.lineStyle.color'), get(a, 'splitLine.lineStyle.color'));
    });
  }

  const seriesLabelSpec = spec.strong.series && spec.strong.series.label;
  (option.series || []).forEach((s, i) => {
    if (!s || !s.label || !seriesLabelSpec) return;
    check(`series[${i}].label.color`, seriesLabelSpec.color, s.label.color);
    check(`series[${i}].label.fontSize`, seriesLabelSpec.fontSize, s.label.fontSize);
  });

  if (option.legend) {
    check('legend.textStyle.color', spec.conditional.legend.textStyle.color, get(option.legend, 'textStyle.color'), 'conditional');
    check('legend.textStyle.fontSize', spec.conditional.legend.textStyle.fontSize, get(option.legend, 'textStyle.fontSize'), 'conditional');
  }
  if (option.title) {
    // BarChart/LineChart 由 applyYAxisNameToTitle 生成的轴单位标题（top:0, left:0, fontWeight:'normal'）复用轴名样式，而非 28px 主标题样式
    const isAxisUnitTitle = (chartType === 'BarChart' || chartType === 'LineChart')
      && option.title.top === 0 && option.title.left === 0
      && get(option.title, 'textStyle.fontWeight') === 'normal';
    const expectedColor = isAxisUnitTitle
      ? get(spec.strong, 'yAxis.nameTextStyle.color')
      : spec.conditional.title.textStyle.color;
    const expectedFontSize = isAxisUnitTitle
      ? get(spec.strong, 'yAxis.nameTextStyle.fontSize')
      : spec.conditional.title.textStyle.fontSize;
    check('title.textStyle.color', expectedColor, get(option.title, 'textStyle.color'), 'conditional');
    check('title.textStyle.fontSize', expectedFontSize, get(option.title, 'textStyle.fontSize'), 'conditional');
  }

  return issues;
}

/* ============================ 序列化 ============================ */

const JS_KEYWORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false',
  'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'let',
  'new', 'null', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw',
  'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'async',
  'arguments', 'from', 'as', 'get', 'set',
]);

const JS_GLOBALS = new Set([
  'Array', 'BigInt', 'Boolean', 'Date', 'Error', 'EvalError', 'Function',
  'Infinity', 'Intl', 'JSON', 'Map', 'Math', 'NaN', 'Number', 'Object',
  'Promise', 'Proxy', 'RangeError', 'ReferenceError', 'Reflect', 'RegExp',
  'Set', 'String', 'Symbol', 'SyntaxError', 'TypeError', 'URIError',
  'WeakMap', 'WeakSet', 'console', 'decodeURI', 'decodeURIComponent',
  'document', 'echarts', 'encodeURI', 'encodeURIComponent', 'globalThis',
  'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined', 'window',
]);

function stripJsLiteralsAndComments(code) {
  let out = '';
  const n = code.length;
  let i = 0;
  let prevNonSpace = '';
  const tplBraceStack = [];

  const isRegexAllowedAfter = (ch) =>
    !ch || '=([,;:!&|?+-*/%^~<>{\n'.includes(ch);

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && code[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }
    // Single / double quoted string
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      while (i < n && code[i] !== quote) {
        if (code[i] === '\\') i++;
        i++;
      }
      i++;
      out += '""';
      prevNonSpace = '"';
      continue;
    }
    // Template literal
    if (ch === '`') {
      i++;
      out += ' ';
      while (i < n && code[i] !== '`') {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === '$' && code[i + 1] === '{') {
          i += 2;
          tplBraceStack.push(0);
          out += ' ( ';
          prevNonSpace = '(';
          break;
        }
        i++;
      }
      if (i < n && code[i] === '`') {
        i++;
        out += ' ';
        prevNonSpace = '"';
      }
      continue;
    }
    // Inside template ${ ... }
    if (tplBraceStack.length > 0) {
      if (ch === '{') {
        tplBraceStack[tplBraceStack.length - 1]++;
      } else if (ch === '}') {
        if (tplBraceStack[tplBraceStack.length - 1] === 0) {
          tplBraceStack.pop();
          i++;
          out += ' ) ';
          prevNonSpace = ')';
          // Resume scanning rest of template literal
          while (i < n && code[i] !== '`') {
            if (code[i] === '\\') {
              i += 2;
              continue;
            }
            if (code[i] === '$' && code[i + 1] === '{') {
              i += 2;
              tplBraceStack.push(0);
              out += ' ( ';
              prevNonSpace = '(';
              break;
            }
            i++;
          }
          if (i < n && code[i] === '`') {
            i++;
            out += ' ';
            prevNonSpace = '"';
          }
          continue;
        }
        tplBraceStack[tplBraceStack.length - 1]--;
      }
    }
    // Regex literal
    if (ch === '/' && next !== '/' && next !== '*' && isRegexAllowedAfter(prevNonSpace)) {
      i++;
      let inClass = false;
      while (i < n) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === '[') inClass = true;
        else if (code[i] === ']') inClass = false;
        else if (code[i] === '/' && !inClass) {
          i++;
          while (i < n && /[a-z]/i.test(code[i])) i++;
          break;
        }
        i++;
      }
      out += '""';
      prevNonSpace = '"';
      continue;
    }
    out += ch;
    if (!/\s/.test(ch)) prevNonSpace = ch;
    i++;
  }
  return out;
}

function collectPatternBindings(patternStr, outSet) {
  let depth = 0;
  let inDefault = false;
  const s = patternStr.trim();
  const len = s.length;
  let i = 0;
  while (i < len) {
    const ch = s[i];
    if (ch === '(') { depth++; i++; continue; }
    if (ch === ')') { depth = Math.max(0, depth - 1); i++; continue; }
    if (ch === '=' && depth === 0) { inDefault = true; i++; continue; }
    if ((ch === ',' || ch === '}' || ch === ']') && depth === 0) {
      inDefault = false;
      i++;
      continue;
    }
    if (!inDefault && /[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[\w$]/.test(s[j])) j++;
      const name = s.slice(i, j);
      let k = j;
      while (k < len && /\s/.test(s[k])) k++;
      // In `{ key: alias }`, skip `key` and keep `alias`
      if (s[k] !== ':' && !JS_KEYWORDS.has(name)) {
        outSet.add(name);
      }
      i = j;
      continue;
    }
    i++;
  }
}

export function findExternalClosures(fn) {
  if (typeof fn !== 'function' || fn === portableFormatter) return [];
  const raw = fn.toString().trim();
  if (!raw || raw.includes('[native code]')) return [];
  const stripped = stripJsLiteralsAndComments(raw);
  const declared = new Set();

  // 1) Function declarations & expressions: function foo(a, b)
  const fnRe = /\bfunction\s*([A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/g;
  let m;
  while ((m = fnRe.exec(stripped)) !== null) {
    if (m[1]) declared.add(m[1]);
    collectPatternBindings(m[2], declared);
  }
  // 2) Method shorthand at start: formatter(p) { ... }
  const methodStart = /^(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/.exec(stripped);
  if (methodStart && !JS_KEYWORDS.has(methodStart[1])) {
    declared.add(methodStart[1]);
    collectPatternBindings(methodStart[2], declared);
  }
  // 3) Arrow functions: (a, b) => or a =>
  const arrowParenRe = /\(([^()]*)\)\s*=>/g;
  while ((m = arrowParenRe.exec(stripped)) !== null) {
    collectPatternBindings(m[1], declared);
  }
  const arrowSingleRe = /\b([A-Za-z_$][\w$]*)\s*=>/g;
  while ((m = arrowSingleRe.exec(stripped)) !== null) {
    if (!JS_KEYWORDS.has(m[1])) declared.add(m[1]);
  }
  // 4) catch (err)
  const catchRe = /\bcatch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g;
  while ((m = catchRe.exec(stripped)) !== null) {
    declared.add(m[1]);
  }
  // 5) var / let / const declarations (including destructuring and comma-separated declarators)
  const declRe = /\b(?:var|let|const)\s+([^;)\n]+)/g;
  while ((m = declRe.exec(stripped)) !== null) {
    const stmt = m[1];
    // Stop before `in` / `of` in for-in / for-of
    const loopCut = stmt.replace(/\s+\b(?:in|of)\b[\s\S]*$/, '');
    let depth = 0;
    let inInit = false;
    let segStart = 0;
    for (let idx = 0; idx <= loopCut.length; idx++) {
      const c = loopCut[idx] || ',';
      if (c === '{' || c === '[' || c === '(') depth++;
      else if (c === '}' || c === ']' || c === ')') depth = Math.max(0, depth - 1);
      else if (c === '=' && depth === 0 && loopCut[idx + 1] !== '=' && loopCut[idx - 1] !== '!' && loopCut[idx - 1] !== '<' && loopCut[idx - 1] !== '>') {
        if (!inInit) {
          collectPatternBindings(loopCut.slice(segStart, idx), declared);
          inInit = true;
        }
      } else if (c === ',' && depth === 0) {
        if (!inInit) collectPatternBindings(loopCut.slice(segStart, idx), declared);
        inInit = false;
        segStart = idx + 1;
      }
    }
  }

  // 6) Scan identifier references
  const freeVars = new Set();
  const idRe = /\b([A-Za-z_$][\w$]*)\b/g;
  while ((m = idRe.exec(stripped)) !== null) {
    const name = m[1];
    if (JS_KEYWORDS.has(name) || JS_GLOBALS.has(name) || declared.has(name)) continue;
    const start = m.index;
    const end = start + name.length;
    // Skip property access: obj.prop or obj?.prop
    let p = start - 1;
    while (p >= 0 && /\s/.test(stripped[p])) p--;
    if (p >= 0 && stripped[p] === '.') continue;
    // Skip object literal key: { prop: val } or , prop: val
    let q = end;
    while (q < stripped.length && /\s/.test(stripped[q])) q++;
    if (stripped[q] === ':' && (p < 0 || stripped[p] === '{' || stripped[p] === ',')) continue;
    freeVars.add(name);
  }
  return [...freeVars];
}

export function checkOptionClosures(option, warnings) {
  const seen = new Set();
  const walk = (val, path) => {
    if (typeof val === 'function') {
      const freeVars = findExternalClosures(val);
      if (freeVars.length) {
        const key = `${path}:${freeVars.join(',')}`;
        if (!seen.has(key)) {
          seen.add(key);
          warnings.push(
            `函数 ${path} 引用了外部作用域变量 [${freeVars.join(', ')}]，离线序列化后运行时会报 ReferenceError；请将辅助函数/常量内联到函数体内，或把字段挂在 series.data 项上通过 params.data 读取`
          );
        }
      }
      return;
    }
    if (!val || typeof val !== 'object') return;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const k of Object.keys(val)) {
      walk(val[k], path ? `${path}.${k}` : k);
    }
  };
  walk(option, '');
}

/**
 * 把 option 输出成"纯 JS 字面量 + 无闭包函数"的源码，可直接内联进产物文件。
 * 函数用 toString() 输出——portableFormatter 无外部依赖，因此产物不需要 import。
 */
export function serializeOption(option, indent = 0, ctx = null) {
  const pad = '  '.repeat(indent);
  const pad1 = '  '.repeat(indent + 1);
  const value = option;
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'function') {
    if (ctx && ctx.sharedFormatterName && value === portableFormatter) {
      ctx.usedSharedFormatter = true;
      return ctx.sharedFormatterName;
    }
    const src = value.toString().trim();
    // 对象方法简写（如 formatter(p) { ... } 或 async formatter(p) { ... }）需补全 function 关键字才能作为独立表达式求值
    const isArrowOrFn = /^(?:async\s+)?function\b/.test(src)
      || /^(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.test(src);
    if (isArrowOrFn) return `(${src})`;
    const normalized = src.startsWith('async ')
      ? `async function ${src.slice(6).trimStart()}`
      : `function ${src}`;
    return `(${normalized})`;
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const primitive = value.every((v) => ['string', 'number', 'boolean'].includes(typeof v));
    if (primitive) {
      const flat = `[${value.map((v) => JSON.stringify(v)).join(', ')}]`;
      if (flat.length <= 96) return flat;
    }
    return `[\n${value.map((v) => pad1 + serializeOption(v, indent + 1, ctx)).join(',\n')}\n${pad}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined);
    if (!keys.length) return '{}';
    return `{\n${keys
      .map((k) => pad1 + (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ': ' + serializeOption(value[k], indent + 1, ctx))
      .join(',\n')}\n${pad}}`;
  }
  return JSON.stringify(String(value));
}

export default {
  initClient,
  getSpec,
  getSnapshot,
  listChartTypes,
  apply,
  applyDataOnly,
  applyAndReport,
  lint,
  portableFormatter,
  portableFormatterSource,
  tooltipCss,
  serializeOption,
};


/* ============================ CLI 命令行入口 ============================ */

async function runCli() {
  /**
   * cli.mjs — ICT 图表规范离线编译 CLI（纯源码执行，无 UMD 依赖）
   *
   * 支持单图（--type + --input）与批量（--batch），输入推荐使用 .mjs 模块（支持 formatter 等函数，兼容 .json），
   * 中转文件放于 {skill-dir}/scripts/charts/.tmp/ 时，0 警告编译成功后自动清理。
   */


  const args = process.argv.slice(2);

  function getArg(flag, short) {
    const idx = args.findIndex((a) => a === flag || (short && a === short));
    if (idx === -1) return undefined;
    return args[idx + 1];
  }

  function hasFlag(flag) {
    return args.includes(flag);
  }

  function parseSize(raw) {
    if (!raw) return {};
    if (typeof raw === 'object' && raw !== null) {
      const out = {};
      if (typeof raw.width === 'number') out.width = raw.width;
      if (typeof raw.height === 'number') out.height = raw.height;
      return out;
    }
    const m = String(raw).match(/^(\d+)\s*[xX×,]\s*(\d+)$/);
    if (!m) return {};
    return { width: Number(m[1]), height: Number(m[2]) };
  }

  async function readStdin() {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8').trim();
  }

  function isRoutineBundleWarning(w) {
    return typeof w === 'string' && (w.startsWith('bundle 注入') || w.startsWith('保留 bundle'));
  }

  function isUnitTitle(title) {
    return (
      title &&
      typeof title === 'object' &&
      !Array.isArray(title) &&
      title.top === 0 &&
      title.textStyle?.fontSize === 12
    );
  }

  function restoreUnitTitle(option, origTitle, theme) {
    if (!option || !isUnitTitle(origTitle)) return;
    option.title = {
      text: origTitle.text,
      top: origTitle.top ?? 0,
      left: origTitle.left ?? 0,
      padding: origTitle.padding || [2, 0, 0, 2],
      textStyle: {
        ...(origTitle.textStyle || {}),
        color: theme === 'dark' ? '#C9C9C9' : '#777777',
        fontSize: 12,
        fontWeight: origTitle.textStyle?.fontWeight || 'normal',
      },
    };
  }

  // 对依赖参考尺寸换算像素环宽/分级字号的图型提供内置默认尺寸
  const DEFAULT_CHART_SIZES = {
    PieChart: { width: 360, height: 240 },
    GaugeChart: { width: 320, height: 260 },
  };

  async function runSingle(payload, chartType, mode, theme, sizeOpt) {
    if (mode === 'lint') {
      const issues = await lint(payload, chartType, theme === 'dark' ? 'dark' : 'light');
      return { issues };
    }
    const effectiveSize = (sizeOpt && (sizeOpt.width || sizeOpt.height))
      ? sizeOpt
      : (DEFAULT_CHART_SIZES[chartType] || {});
    const isCustom = chartType === 'custom';
    const runner = isCustom ? (p, _t, th, opt) => applyCustomTheme(p, th, opt) : (mode === 'full' ? applyAndReport : applyDataOnly);
    const runTheme = async (th) => {
      const res = await runner(payload, chartType, th, effectiveSize);
      restoreUnitTitle(res.option, payload?.title, th);
      const rawWarnings = mode === 'full' ? (res.report?.warnings || []) : (res.warnings || []);
      const warnings = rawWarnings.filter((w) => !isRoutineBundleWarning(w));
      checkOptionClosures(res.option, warnings);
      return { option: res.option, warnings };
    };

    if (theme === 'both') {
      const light = await runTheme('light');
      const dark = await runTheme('dark');
      const warnings = [...new Set([...light.warnings, ...dark.warnings])];
      return { option: { light: light.option, dark: dark.option }, warnings };
    }
    return runTheme(theme);
  }

  if (hasFlag('--list-cases')) {
    for (const c of CHART_EXAMPLES) {
      console.log(`${c.id.padEnd(22)} | ${c.type.padEnd(13)} | ${c.title} — ${c.whenToUse}`);
    }
    process.exit(0);
  }

  if (hasFlag('--help') || hasFlag('-h') || args.length === 0) {
    console.log(`ICT Chart Spec CLI — unified --type: case, ${listChartTypes().join(', ')}, custom`);
    console.log('Cases : node "{skill-dir}/scripts/charts/cli.mjs" --list-cases');
    console.log('Single: node "{skill-dir}/scripts/charts/cli.mjs" --type <case|ChartType|custom> [--case-id <id>] --input <file.js|.json> [--theme light|dark|both] [--out <file.js>]');
    console.log('Batch : node "{skill-dir}/scripts/charts/cli.mjs" --batch <file.js|.json> [--theme light|dark|both] [--out <module.js>]');
    process.exit(0);
  }

  function mergeCaseOption(baseOption, overrideOption) {
    const merged = clone(baseOption);
    if (!overrideOption || typeof overrideOption !== 'object') return merged;

    // 1) 原生 title 对象合并（保留案例原有单位标题布局）
    if (overrideOption.title && typeof overrideOption.title === 'object') {
      merged.title = { ...(merged.title || {}), ...overrideOption.title };
    }

    // 2) 原生 xAxis / yAxis 对象合并（保留原轴线/刻度/字色样式）
    if (overrideOption.xAxis && typeof overrideOption.xAxis === 'object' && !Array.isArray(overrideOption.xAxis)) {
      merged.xAxis = { ...(merged.xAxis || {}), ...overrideOption.xAxis };
    }
    if (overrideOption.yAxis && typeof overrideOption.yAxis === 'object' && !Array.isArray(overrideOption.yAxis)) {
      merged.yAxis = { ...(merged.yAxis || {}), ...overrideOption.yAxis };
    }

    // 3) series 逐项合并：保留案例模板中的 stack / barWidth / borderRadius / lineStyle / areaStyle / emphasis / markArea
    if (Array.isArray(overrideOption.series)) {
      const baseSeries = Array.isArray(merged.series) ? merged.series : [];
      merged.series = overrideOption.series.map((item, idx) => {
        const tpl = clone(baseSeries[idx] || baseSeries[baseSeries.length - 1] || {});
        const mergedItem = { ...tpl, ...item };
        // 原生 series[i].markArea.data 合并：保留案例中的胶囊标签与背景样式，仅覆盖起止点与 name
        if (item && item.markArea && tpl.markArea && Array.isArray(tpl.markArea.data?.[0]) && Array.isArray(item.markArea.data?.[0])) {
          const tplPair = clone(tpl.markArea.data[0]);
          const ovPair = item.markArea.data[0];
          if (ovPair[0] && tplPair[0]) {
            tplPair[0] = {
              ...tplPair[0],
              ...ovPair[0],
              itemStyle: { ...(tplPair[0].itemStyle || {}), ...(ovPair[0].itemStyle || {}) },
              label: { ...(tplPair[0].label || {}), ...(ovPair[0].label || {}) },
            };
          }
          if (ovPair[1] && tplPair[1]) {
            tplPair[1] = { ...tplPair[1], ...ovPair[1] };
          }
          mergedItem.markArea = { ...tpl.markArea, ...item.markArea, data: [tplPair, ...item.markArea.data.slice(1)] };
        }
        return mergedItem;
      });
    }

    // 4) 透传其余可选原生字段（如 legend / color / grid / tooltip 等）
    for (const [k, v] of Object.entries(overrideOption)) {
      if (['title', 'xAxis', 'yAxis', 'series'].includes(k)) continue;
      if (v === null) delete merged[k];
      else merged[k] = v;
    }
    return merged;
  }

  function resolvePayloadFromCase(caseId, overrideData) {
    const ex = getChartExample(caseId);
    if (!ex) {
      console.error(`FAIL  Unknown case "${caseId}". Run --list-cases to see available cases.`);
      process.exit(1);
    }
    const baseOption = ex.getOption();
    return { example: ex, payload: mergeCaseOption(baseOption, overrideData) };
  }

  function resolveChartDispatch({ type, caseId, option, mode, sizeOpt }) {
    // 统一三分支分派（全部由 type 驱动）：
    // 1) type === "case"（兼容旧写法：type 直接为 caseId）→ 案例模板复用 + 原生 option 覆盖
    // 2) type === "custom" → 非标图亮暗主题与轴类规范通道
    // 3) type 为内置标准图型 → 规范引擎编译
    if (type === 'case') {
      if (!caseId) {
        console.error('FAIL  type "case" requires "caseId" (or --case-id). Run --list-cases to see available cases.');
        process.exit(1);
      }
      const resolved = resolvePayloadFromCase(caseId, option);
      const finalSize = Object.keys(sizeOpt || {}).length
        ? sizeOpt
        : (resolved.example.defaultSize ? parseSize(resolved.example.defaultSize) : {});
      return {
        chartType: resolved.example.type,
        payload: resolved.payload,
        mode: mode || 'full',
        sizeOpt: finalSize,
      };
    }

    const legacyCase = type ? getChartExample(type) : null;
    if (legacyCase) {
      const resolved = resolvePayloadFromCase(legacyCase.id, option);
      const finalSize = Object.keys(sizeOpt || {}).length
        ? sizeOpt
        : (resolved.example.defaultSize ? parseSize(resolved.example.defaultSize) : {});
      return {
        chartType: resolved.example.type,
        payload: resolved.payload,
        mode: mode || 'full',
        sizeOpt: finalSize,
      };
    }

    if (type === 'custom') {
      return {
        chartType: 'custom',
        payload: option,
        mode: 'data',
        sizeOpt: sizeOpt || {},
      };
    }

    return {
      chartType: type,
      payload: option,
      mode: mode || 'data',
      sizeOpt: sizeOpt || {},
    };
  }

  const batchPath = getArg('--batch', '-b');
  const outPath = getArg('--out', '-o');
  const theme = getArg('--theme', '-t') || 'both';
  const allowWarnings = hasFlag('--allow-warnings');

  function parseJsonText(text) {
    return JSON.parse(String(text || '').replace(/^\uFEFF/, '').trim());
  }

  function needsRingTitleSync(opt) {
    if (!opt || typeof opt !== 'object') return false;
    if (opt.light || opt.dark) return needsRingTitleSync(opt.light) || needsRingTitleSync(opt.dark);
    if (!opt.title || Array.isArray(opt.title)) return false;
    if (!opt.title.text && !opt.title.subtext) return false;
    if (opt.title.textVerticalAlign !== 'top') return false;
    if (!Array.isArray(opt.series) || opt.series.length !== 1) return false;
    const s0 = opt.series[0];
    if (!s0 || !Array.isArray(s0.center)) return false;
    const isRingPie = s0.type === 'pie' && Array.isArray(s0.radius);
    const isGauge = s0.type === 'gauge';
    if (!isRingPie && !isGauge) return false;
    return typeof s0.center[1] === 'string' && s0.center[1].includes('%');
  }

  const RING_TITLE_HELPER_SOURCE = `export function syncRingTitle(ecInstance, dom, option) {
  if (!ecInstance || ecInstance.isDisposed?.() || !dom || dom.clientWidth <= 0 || dom.clientHeight <= 0) return;
  const opt = option || ecInstance.getOption();
  const title = Array.isArray(opt?.title) ? opt.title[0] : opt?.title;
  const s0 = Array.isArray(opt?.series) ? opt.series[0] : null;
  if (!title || !s0 || !Array.isArray(s0.center)) return;
  const isRingPie = s0.type === 'pie' && Array.isArray(s0.radius);
  const isGauge = s0.type === 'gauge';
  if (!isRingPie && !isGauge) return;
  const [cxRaw, cyRaw] = s0.center;
  if (typeof cyRaw !== 'string' || !cyRaw.includes('%')) return;
  if (title.textVerticalAlign !== 'top') return;
  const minSide = Math.min(dom.clientWidth, dom.clientHeight);
  const toR = (v) => (typeof v === 'string' && v.includes('%') ? (parseFloat(v) / 100) * (minSide / 2) : Number(v));
  let innerR = 0;
  if (isRingPie) {
    innerR = toR(s0.radius[0]);
  } else {
    const outerR = toR(s0.radius != null ? s0.radius : '70%');
    const barW = (s0.progress && typeof s0.progress.width === 'number' && s0.progress.width > 0) ? s0.progress.width : 16;
    innerR = outerR - barW;
  }
  const stripRich = (text) => String(text || '').replace(/\{[A-Za-z0-9_]+\|([^}]*)\}/g, '$1');
  const measure = (text, fs) => {
    const plain = stripRich(text);
    if (!plain) return 0;
    let w = 0;
    for (const ch of plain) w += ch.charCodeAt(0) > 255 ? fs : fs * 0.55;
    return w;
  };
  const pick = (text, scale, availW, minFs) => {
    if (!text || !(availW > 0)) return scale[scale.length - 1];
    for (const sz of scale) {
      if (measure(text, sz) <= availW) return sz;
    }
    const smallest = scale[scale.length - 1];
    const w = measure(text, smallest);
    return w > availW ? Math.max(minFs, Math.floor((smallest * availW) / w)) : smallest;
  };
  const availW = innerR > 0 ? 2 * innerR * 0.8 : 0;
  const hasMain = Boolean(title.text);
  const hasSub = Boolean(title.subtext);
  const mainSize = hasMain ? pick(title.text, [48, 32, 24], availW, 12) : 0;
  const subSize = hasSub ? pick(title.subtext, [14, 12], availW, 10) : 0;
  const mainLineH = hasMain ? (isGauge ? mainSize : Math.round(mainSize * 1.1)) : 0;
  const subLineH = hasSub ? (isGauge ? subSize : Math.round(subSize * 1.2)) : 0;
  const itemGap = typeof title.itemGap === 'number' ? title.itemGap : 0;
  const textH = mainLineH + (subLineH > 0 ? (mainLineH > 0 ? itemGap : 0) + subLineH : 0);
  if (textH <= 0) return;
  const cy = (parseFloat(cyRaw) / 100) * dom.clientHeight;
  const top = Math.round((cy - textH / 2) * 10) / 10;
  const left = typeof cxRaw === 'string' && cxRaw.includes('%') ? cxRaw : title.left;
  const patch = { left, top };
  if (hasMain) {
    patch.textStyle = { fontSize: mainSize, lineHeight: mainLineH };
    if (title.textStyle && title.textStyle.rich && (title.textStyle.rich.value || title.textStyle.rich.unit)) {
      const unitBottomPad = Math.max(2, Math.round((mainSize - subSize) * 0.15));
      patch.textStyle.rich = {
        value: { fontSize: mainSize, lineHeight: mainLineH },
        unit: { fontSize: subSize || 12, padding: [0, 0, unitBottomPad, 2] },
      };
    }
  }
  if (hasSub) patch.subtextStyle = { fontSize: subSize, lineHeight: subLineH };
  ecInstance.setOption({ title: patch }, false);
}`;

  const __chartsDir = dirname(fileURLToPath(import.meta.url));
  const __tmpDir = resolve(__chartsDir, '.tmp');

  async function loadInputFile(filePath) {
    const absPath = resolve(filePath);
    const ext = extname(absPath).toLowerCase();
    if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
      const url = `${pathToFileURL(absPath).href}?t=${Date.now()}`;
      const mod = await import(url);
      return mod.default !== undefined ? mod.default : mod;
    }
    return parseJsonText(await readFile(absPath, 'utf8'));
  }

  async function cleanupTempInput(filePath, forceClean) {
    if (!filePath) return;
    const absPath = resolve(filePath);
    const prefix = __tmpDir + sep;
    const inTmp = process.platform === 'win32'
      ? absPath.toLowerCase().startsWith(prefix.toLowerCase())
      : absPath.startsWith(prefix);
    if (!inTmp && !forceClean) return;
    try {
      await rm(absPath, { force: true });
      if (inTmp) {
        const rest = await readdir(__tmpDir);
        if (rest.length === 0) await rm(__tmpDir, { recursive: true, force: true });
      }
    } catch { /* ignore cleanup errors */ }
  }

  function toExportIdent(outFilePath, explicitKey) {
    if (explicitKey && /^[A-Za-z_$][\w$]*$/.test(explicitKey)) return explicitKey;
    const stem = basename(outFilePath, extname(outFilePath));
    const camel = stem
      .replace(/[^A-Za-z0-9_$]+([A-Za-z0-9_$])/g, (_, ch) => ch.toUpperCase())
      .replace(/[^A-Za-z0-9_$]/g, '');
    if (!camel) return 'chartOption';
    return /^[0-9]/.test(camel) ? `chart${camel}` : camel;
  }

  function formatStandaloneModule(serialized, helpers, exportIdent) {
    const helperPrefix = helpers.length ? `${helpers.join('\n\n')}\n\n` : '';
    return `${helperPrefix}const ${exportIdent} = ${serialized};\n\nexport default ${exportIdent};\n`;
  }

  const rmInput = hasFlag('--rm-input');

  if (batchPath) {
    const raw = await loadInputFile(batchPath);
    const entries = Array.isArray(raw)
      ? raw.map((item) => [item.key || item.name, item])
      : Object.entries(raw);

    const lines = [
      '// Auto-generated by ict-coder/scripts/charts/cli.mjs (ICT hdesign spec)',
      '// 可直接传给 <Chart option={...} />，也可在页面 JS 中与动态数据/事件逻辑组合覆盖使用',
      '',
    ];
    const bodyLines = [];
    const serCtx = { sharedFormatterName: 'formatChartTooltip', usedSharedFormatter: false };
    let usedRingTitleSync = false;
    let perEntryCount = 0;
    const allWarnings = [];

    for (const [key, cfg] of entries) {
      if (!key || !/^[A-Za-z_$][\w$]*$/.test(key)) {
        console.error(`FAIL  Invalid export key "${key}" in batch input`);
        process.exit(1);
      }
      const itemTheme = cfg.theme || theme;
      const dispatched = resolveChartDispatch({
        type: cfg.type,
        caseId: cfg.caseId,
        option: cfg.option,
        mode: cfg.mode,
        sizeOpt: parseSize(cfg.size),
      });

      if (!dispatched.chartType || !dispatched.payload) {
        console.error(`FAIL  Batch entry "${key}" requires "type" (case | <ChartType> | custom) + "option"`);
        process.exit(1);
      }
      const res = await runSingle(dispatched.payload, dispatched.chartType, dispatched.mode, itemTheme, dispatched.sizeOpt);
      if (res.warnings?.length) {
        for (const w of res.warnings) allWarnings.push(`[${key}:${dispatched.chartType}] ${w}`);
      }

      if (cfg.out) {
        const entryCtx = { sharedFormatterName: 'formatChartTooltip', usedSharedFormatter: false };
        const serialized = serializeOption(res.option, 0, entryCtx);
        const helpers = [];
        if (entryCtx.usedSharedFormatter) {
          helpers.push(`export ${portableFormatterSource.replace(/^function\s+portableFormatter/, 'function formatChartTooltip')}`);
        }
        if (needsRingTitleSync(res.option)) {
          helpers.push(RING_TITLE_HELPER_SOURCE);
        }
        const absEntryOut = resolve(cfg.out);
        const exportIdent = toExportIdent(absEntryOut, key);
        await mkdir(dirname(absEntryOut), { recursive: true });
        await writeFile(absEntryOut, formatStandaloneModule(serialized, helpers, exportIdent), 'utf8');
        console.log(`OK    Generated ${key} (${dispatched.chartType}) -> ${absEntryOut}`);
        perEntryCount++;
      } else {
        if (needsRingTitleSync(res.option)) usedRingTitleSync = true;
        bodyLines.push(`export const ${key} = ${serializeOption(res.option, 0, serCtx)};`);
        bodyLines.push('');
      }
    }

    if (bodyLines.length) {
      if (serCtx.usedSharedFormatter) {
        lines.push(`export ${portableFormatterSource.replace(/^function\s+portableFormatter/, 'function formatChartTooltip')}`);
        lines.push('');
      }
      if (usedRingTitleSync) {
        lines.push(RING_TITLE_HELPER_SOURCE);
        lines.push('');
      }
      lines.push(...bodyLines);

      const output = lines.join('\n');
      if (outPath) {
        const absOut = resolve(outPath);
        await mkdir(dirname(absOut), { recursive: true });
        await writeFile(absOut, output, 'utf8');
        console.log(`OK    Generated ${entries.length - perEntryCount} chart option(s) -> ${absOut}`);
      } else if (perEntryCount === 0) {
        process.stdout.write(output);
      }
    }

    if (allWarnings.length) {
      console.error(`WARN  ${allWarnings.length} chart spec warning(s):`);
      for (const w of allWarnings) console.error(`  - ${w}`);
      if (!allowWarnings) process.exit(1);
    }
    await cleanupTempInput(batchPath, rmInput);
    process.exit(0);
  }

  // Single chart mode (unified --type <case|ChartType|custom>)
  const rawType = getArg('--type');
  const caseIdArg = getArg('--case-id');
  const explicitMode = getArg('--mode', '-m');
  const rawSizeOpt = parseSize(getArg('--size', '-s'));
  const inputPath = getArg('--input', '-i');
  const jsonInline = getArg('--json', '-j');

  if (!rawType) {
    console.error('FAIL  Missing --type <case|ChartType|custom>. Run --list-cases or use:', ['case', ...listChartTypes(), 'custom'].join(', '));
    process.exit(1);
  }

  const isCaseFlow = rawType === 'case' || Boolean(getChartExample(rawType));
  let parsedInput = null;
  if (jsonInline) {
    parsedInput = parseJsonText(jsonInline);
  } else if (inputPath) {
    parsedInput = await loadInputFile(inputPath);
  } else if (!isCaseFlow && !process.stdin.isTTY) {
    const stdinText = await readStdin();
    if (stdinText) parsedInput = parseJsonText(stdinText);
  }

  if (!parsedInput && !isCaseFlow) {
    console.error('FAIL  Provide option via --input (<file.js|.mjs|.json>), --json, or stdin');
    process.exit(1);
  }

  const dispatched = resolveChartDispatch({
    type: rawType,
    caseId: caseIdArg,
    option: parsedInput,
    mode: explicitMode,
    sizeOpt: rawSizeOpt,
  });
  const chartType = dispatched.chartType;
  const mode = dispatched.mode;
  const res = await runSingle(dispatched.payload, chartType, mode, theme, dispatched.sizeOpt);

  if (mode === 'lint') {
    console.log(JSON.stringify(res.issues, null, 2));
    await cleanupTempInput(inputPath, rmInput);
    process.exit(res.issues.length ? 1 : 0);
  }

  if (outPath) {
    const serCtx = { sharedFormatterName: 'formatChartTooltip', usedSharedFormatter: false };
    const serialized = serializeOption(res.option, 0, serCtx);
    const helpers = [];
    if (serCtx.usedSharedFormatter) {
      helpers.push(`export ${portableFormatterSource.replace(/^function\s+portableFormatter/, 'function formatChartTooltip')}`);
    }
    if (needsRingTitleSync(res.option)) {
      helpers.push(RING_TITLE_HELPER_SOURCE);
    }
    const absOut = resolve(outPath);
    const exportIdent = toExportIdent(absOut);
    await mkdir(dirname(absOut), { recursive: true });
    await writeFile(absOut, formatStandaloneModule(serialized, helpers, exportIdent), 'utf8');
    console.log(`OK    Generated ${chartType} (${theme}) -> ${absOut}`);
  } else {
    process.stdout.write(serializeOption(res.option) + '\n');
  }

  if (res.warnings?.length) {
    console.error(`WARN  ${res.warnings.length} chart spec warning(s):`);
    for (const w of res.warnings) console.error(`  - ${w}`);
    if (!allowWarnings) process.exit(1);
  }
  await cleanupTempInput(inputPath, rmInput);

}

const __selfPath = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(__selfPath)) {
  await runCli();
}
