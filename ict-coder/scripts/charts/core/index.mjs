/**
 * 图表规范应用器
 *
 * 使用场景：大模型生成 ECharts option 后，需要用强规范替换 option 中的内容，
 * 弱规范则在大模型未生成时使用默认值。
 *
 * 用法：
 *   import { applySpec } from './spec';
 *   const finalOption = applySpec(llmOption, 'BarChart', 'light');
 *
 * - 强规范：强制覆盖（无论 LLM 是否生成，最终值 = 规范值）
 * - 弱规范：仅当 LLM 未生成对应字段时才填入默认值
 */

import { getToken } from './theme.mjs';
import { applyLegendIconSpec, applyCartesianGridTop } from './common.mjs';
import { getStrongSpec as getBarStrong, getWeakSpec as getBarWeak, postProcess as postProcessBar } from '../specs/BarChart.mjs';
import { getStrongSpec as getLineStrong, getWeakSpec as getLineWeak, postProcess as postProcessLine } from '../specs/LineChart.mjs';
import { getStrongSpec as getPieStrong, getWeakSpec as getPieWeak, postProcess as postProcessPie } from '../specs/PieChart.mjs';
import { getStrongSpec as getRadarStrong, getWeakSpec as getRadarWeak, postProcess as postProcessRadar } from '../specs/RadarChart.mjs';
import { getStrongSpec as getGaugeStrong, getWeakSpec as getGaugeWeak, postProcess as postProcessGauge } from '../specs/GaugeChart.mjs';
import { getStrongSpec as getProcessStrong, getWeakSpec as getProcessWeak, postProcess as postProcessProcess } from '../specs/ProcessChart.mjs';

const CHART_MAP = {
  BarChart: { getStrong: getBarStrong, getWeak: getBarWeak, postProcess: postProcessBar },
  LineChart: { getStrong: getLineStrong, getWeak: getLineWeak, postProcess: postProcessLine },
  PieChart: { getStrong: getPieStrong, getWeak: getPieWeak, postProcess: postProcessPie },
  RadarChart: { getStrong: getRadarStrong, getWeak: getRadarWeak, postProcess: postProcessRadar },
  GaugeChart: { getStrong: getGaugeStrong, getWeak: getGaugeWeak, postProcess: postProcessGauge },
  ProcessChart: { getStrong: getProcessStrong, getWeak: getProcessWeak, postProcess: postProcessProcess },
};

/**
 * 判断值是否为"未定义"（null / undefined）
 */
function isNil(val) {
  return val === null || val === undefined;
}

/**
 * 判断是否为普通对象
 */
function isPlainObject(val) {
  return Object.prototype.toString.call(val) === '[object Object]';
}

/**
 * 判断是否为数组
 */
function isArray(val) {
  return Array.isArray(val);
}

/**
 * 深拷贝（避免多 series 共享同一个嵌套对象引用）
 */
function deepClone(val) {
  if (isNil(val)) return val;
  if (isArray(val)) return val.map((item) => deepClone(item));
  if (isPlainObject(val)) {
    const obj = {};
    for (const key in val) {
      if (Object.hasOwnProperty.call(val, key)) {
        obj[key] = deepClone(val[key]);
      }
    }
    return obj;
  }
  return val;
}

/**
 * 强制合并：将 spec 的值强制写入 target（覆盖已有值）
 * - 普通对象：递归合并
 * - 数组：逐元素强制合并（spec[i] 覆盖 target[i]）
 * - 基础类型 / null：直接赋值（spec 值优先）
 *
 * @param {object|array} target 被覆盖的目标（LLM 生成的 option）
 * @param {object|array} spec 强规范值
 */
function forceMerge(target, spec) {
  if (isNil(spec)) return target;

  if (isArray(spec)) {
    if (!isArray(target)) {
      // target 不是数组，直接用 spec 数组（但深拷贝非对象元素）
      return spec.map((item) => (isPlainObject(item) ? { ...item } : item));
    }
    // 逐元素强制合并
    const result = [...target];
    spec.forEach((specItem, i) => {
      if (isPlainObject(specItem)) {
        result[i] = result[i] && isPlainObject(result[i]) ? forceMerge(result[i], specItem) : { ...specItem };
      } else if (!isNil(specItem)) {
        result[i] = specItem;
      }
    });
    return result;
  }

  if (isPlainObject(spec)) {
    if (!isPlainObject(target)) {
      // target 不是对象，用 spec 初始化
      const obj = {};
      for (const key in spec) {
        const specVal = spec[key];
        if (isArray(specVal)) {
          obj[key] = specVal.map((item) => (isPlainObject(item) ? { ...item } : item));
        } else if (isPlainObject(specVal)) {
          obj[key] = { ...specVal };
        } else {
          obj[key] = specVal;
        }
      }
      return obj;
    }
    // 递归强制覆盖
    for (const key in spec) {
      const specVal = spec[key];
      if (isNil(specVal)) continue;
      if (isArray(specVal)) {
        target[key] = forceMerge(target[key], specVal);
      } else if (isPlainObject(specVal)) {
        target[key] = forceMerge(target[key] || {}, specVal);
      } else {
        target[key] = specVal;
      }
    }
    return target;
  }

  // 基础类型
  return spec;
}

/**
 * 填充合并：仅当 target 中缺少对应字段时，才用 spec 填入默认值
 * - 若 target[key] 为 undefined/null：用 spec[key] 填充
 * - 若两者都是对象：递归填充
 * - 若 target[key] 已有值：保留 target[key]，不动
 *
 * @param {object|array} target 目标（LLM 生成的 option）
 * @param {object|array} spec 弱规范默认值
 */
function fillMerge(target, spec) {
  if (isNil(spec)) return target;
  if (isNil(target)) {
    // target 没有值，整体用 spec（深拷贝，避免多 series 共享引用）
    if (isArray(spec)) return deepClone(spec);
    if (isPlainObject(spec)) return deepClone(spec);
    return spec;
  }

  if (isArray(spec) && isArray(target)) {
    // 数组：逐元素填充
    const result = [...target];
    spec.forEach((specItem, i) => {
      if (isPlainObject(specItem)) {
        result[i] = fillMerge(result[i], specItem);
      } else if (isNil(result[i])) {
        result[i] = specItem;
      }
    });
    return result;
  }

  if (isPlainObject(spec) && isPlainObject(target)) {
    for (const key in spec) {
      const specVal = spec[key];
      if (isNil(specVal)) continue;
      if (isNil(target[key])) {
        // target 没有该字段，填入默认值（深拷贝，避免多 series 共享引用）
        if (isArray(specVal)) {
          target[key] = deepClone(specVal);
        } else if (isPlainObject(specVal)) {
          target[key] = deepClone(specVal);
        } else {
          target[key] = specVal;
        }
      } else if (isPlainObject(specVal) && isPlainObject(target[key])) {
        // 都是对象，递归填充
        fillMerge(target[key], specVal);
      }
      // 其他情况：target 已有值，保留不动
    }
    return target;
  }

  return target;
}

/**
 * 对 series 数组应用规范（柱线组合场景：BarChart 中的 line 系列套用 LineChart 规范，不强灌柱属性）
 * @param {array} targetSeries LLM 生成的 series 数组
 * @param {object} seriesSpec 强规范或弱规范中的 series 片段
 * @param {'force'|'fill'} mode force = 强制覆盖，fill = 仅填充缺失
 * @param {object} [altLineSpec] BarChart 中 type === 'line' 系列的替代规范
 */
function applySeriesSpec(targetSeries, seriesSpec, mode, altLineSpec) {
  if (!isArray(targetSeries) || (!seriesSpec && !altLineSpec)) return targetSeries;
  const mergeFn = mode === 'force' ? forceMerge : fillMerge;
  targetSeries.forEach((seriesItem) => {
    if (!isPlainObject(seriesItem)) return;
    const specToUse = (seriesItem.type === 'line' && altLineSpec) ? altLineSpec : seriesSpec;
    if (specToUse) mergeFn(seriesItem, specToUse);
  });
  return targetSeries;
}

/** 判断是否为极坐标 BarChart（polarRing / 手写 polar）：跳过直角坐标系 grid/xAxis/yAxis 注入 */
function isPolarBarOption(option, chartType) {
  if (chartType !== 'BarChart') return false;
  return !isNil(option.polar) || (isArray(option.series) && option.series.some((s) => isPlainObject(s) && s.coordinateSystem === 'polar'));
}

/**
 * 应用条件强规范（仅当 option 中已存在对应字段时才覆盖样式，不存在则不注入）
 * 用于 dataZoom / visualMap / toolbox / title 等用户主动开启才需要的组件
 *
 * @param {object} option LLM 生成的 option
 * @param {object} conditionalSpec 条件强规范片段 { dataZoom: {...}, visualMap: {...}, ... }
 */
function applyConditionalStrong(option, conditionalSpec) {
  if (!conditionalSpec || !isPlainObject(conditionalSpec)) return;
  for (const key in conditionalSpec) {
    const specVal = conditionalSpec[key];
    if (isNil(specVal)) continue;
    // option 中不存在该字段 → 不注入（用户未开启此组件）
    if (isNil(option[key])) continue;
    // dataZoom / title 可能是数组或单对象：已转化的轴单位标题（fontSize: 12 + fontWeight: normal）不被大标题强规范覆盖为 28
    const isAxisUnitTitle = (item) =>
      key === 'title' && isPlainObject(item) && item.textStyle
      && item.textStyle.fontSize === 12 && item.textStyle.fontWeight === 'normal';
    if (isArray(option[key])) {
      option[key].forEach((item) => {
        if (isPlainObject(item) && isPlainObject(specVal) && !isAxisUnitTitle(item)) {
          forceMerge(item, specVal);
        }
      });
    } else if (isPlainObject(option[key]) && isPlainObject(specVal) && !isAxisUnitTitle(option[key])) {
      forceMerge(option[key], specVal);
    }
  }
}

/**
 * 应用规范到 option
 *
 * @param {object} option LLM 生成的 ECharts option
 * @param {string} chartType 图表类型：'BarChart' | 'LineChart' | 'PieChart' | 'RadarChart' | 'GaugeChart'
 * @param {'light'|'dark'} theme 主题，默认 'light'（使用 hdesign 主题）
 * @param {{width?: number, height?: number}} [ctx] 容器尺寸（px），饼图 radius 换算 / title 居中使用
 * @returns {object} 处理后的 option（原对象被修改并返回）
 */
export function applySpec(option, chartType, theme = 'light', ctx = {}) {
  if (!option || !isPlainObject(option)) {
    throw new Error('applySpec: option 必须是一个对象');
  }

  const chartEntry = CHART_MAP[chartType];
  if (!chartEntry) {
    throw new Error(`applySpec: 不支持的图表类型 "${chartType}"，支持：${Object.keys(CHART_MAP).join(', ')}`);
  }

  const t = getToken(theme);
  const strongSpec = chartEntry.getStrong(t);
  const weakSpec = chartEntry.getWeak(t);
  const polarBar = isPolarBarOption(option, chartType);
  const altLineWeak = chartType === 'BarChart' ? getLineWeak(t).series : null;
  const altLineStrong = chartType === 'BarChart' ? getLineStrong(t).series : null;

  // -------- 第一步：弱规范填充（仅 LLM 未生成的字段才填默认值） --------
  // 色板 color 弱规范：未指定时按数据/系列长度从 t.colorGroup 截取
  if (isNil(option.color) && Array.isArray(t.colorGroup) && t.colorGroup.length > 0) {
    let colorCount = 1;
    if (
      chartType === 'PieChart' ||
      chartType === 'ProcessChart' ||
      polarBar
    ) {
      const dataLen = Array.isArray(option.data)
        ? option.data.length
        : (Array.isArray(option.series) && option.series[0] && Array.isArray(option.series[0].data)
          ? option.series[0].data.length
          : 1);
      colorCount = Math.max(1, dataLen);
    } else if (chartType === 'RadarChart') {
      const radarCount = Array.isArray(option.series)
        ? option.series.reduce((sum, s) => sum + (s && Array.isArray(s.data) ? s.data.length : 0), 0)
        : 1;
      colorCount = Math.max(1, radarCount);
    } else if (Array.isArray(option.series)) {
      colorCount = Math.max(1, option.series.length);
    }
    option.color = Array.from({ length: colorCount }, (_, i) => t.colorGroup[i % t.colorGroup.length]);
  }

  // 对非 series 的顶层字段做填充（option[key] 为数组时逐元素填充，兼容双轴）
  for (const key in weakSpec) {
    if (key === 'series') continue;
    if (polarBar && (key === 'grid' || key === 'xAxis' || key === 'yAxis')) continue;
    if (isNil(option[key])) {
      // 整体缺失，直接填入
      const val = weakSpec[key];
      option[key] = isArray(val) ? val.map((i) => (isPlainObject(i) ? { ...i } : i)) : isPlainObject(val) ? { ...val } : val;
    } else if (isPlainObject(weakSpec[key])) {
      if (isArray(option[key])) {
        option[key].forEach((item) => {
          if (isPlainObject(item)) fillMerge(item, weakSpec[key]);
        });
      } else if (isPlainObject(option[key])) {
        fillMerge(option[key], weakSpec[key]);
      }
    }
  }
  // 对 series 数组做弱规范填充
  if ((weakSpec.series || altLineWeak) && isArray(option.series)) {
    applySeriesSpec(option.series, weakSpec.series, 'fill', altLineWeak);
  }

  // -------- 第二步：强规范强制覆盖（无论 LLM 是否生成，最终值 = 规范值） --------
  // 提取条件强规范（dataZoom/visualMap/toolbox/title），单独处理
  const conditionalSpec = strongSpec._conditional;
  // 对非 series 的顶层字段做强制覆盖（跳过 _conditional；option[key] 为数组时逐元素覆盖，兼容双轴）
  for (const key in strongSpec) {
    if (key === 'series' || key === '_conditional') continue;
    if (polarBar && (key === 'grid' || key === 'xAxis' || key === 'yAxis')) continue;
    if (isNil(option[key])) {
      // LLM 未生成该模块，直接创建
      const val = strongSpec[key];
      option[key] = isArray(val) ? val.map((i) => (isPlainObject(i) ? { ...i } : i)) : isPlainObject(val) ? { ...val } : val;
    } else if (isPlainObject(strongSpec[key])) {
      if (isArray(option[key])) {
        option[key].forEach((item) => {
          if (isPlainObject(item)) forceMerge(item, strongSpec[key]);
        });
      } else {
        forceMerge(option[key], strongSpec[key]);
      }
    } else if (isArray(strongSpec[key])) {
      option[key] = forceMerge(option[key], strongSpec[key]);
    } else {
      option[key] = strongSpec[key];
    }
  }
  // 对 series 数组做强规范强制覆盖
  if ((strongSpec.series || altLineStrong) && isArray(option.series)) {
    applySeriesSpec(option.series, strongSpec.series, 'force', altLineStrong);
  }
  // 条件强规范：仅当 option 中已存在 dataZoom/visualMap/toolbox/title 时才覆盖样式
  applyConditionalStrong(option, conditionalSpec);

  // -------- 第三步：后处理（动态计算需要根据 option 实际内容决定的规范） --------
  if (chartEntry.postProcess) {
    chartEntry.postProcess(option, t, ctx);
  }
  applyLegendIconSpec(option, t);
  applyCartesianGridTop(option);

  // -------- 第四步：迷你模式（契约 mini: true）—— 复刻组件 feature/mini/*，最后执行、覆盖前面所有布局 --------
  applyMini(option, chartType);

  return option;
}

/**
 * 仅应用强规范（强制覆盖）
 */
export function applyStrongSpec(option, chartType, theme = 'light', ctx = {}) {
  if (!option || !isPlainObject(option)) {
    throw new Error('applyStrongSpec: option 必须是一个对象');
  }
  const chartEntry = CHART_MAP[chartType];
  if (!chartEntry) {
    throw new Error(`applyStrongSpec: 不支持的图表类型 "${chartType}"`);
  }
  const t = getToken(theme);
  const strongSpec = chartEntry.getStrong(t);
  const conditionalSpec = strongSpec._conditional;
  const polarBar = isPolarBarOption(option, chartType);
  const altLineStrong = chartType === 'BarChart' ? getLineStrong(t).series : null;

  for (const key in strongSpec) {
    if (key === 'series' || key === '_conditional') continue;
    if (polarBar && (key === 'grid' || key === 'xAxis' || key === 'yAxis')) continue;
    if (isNil(option[key])) {
      const val = strongSpec[key];
      option[key] = isArray(val) ? val.map((i) => (isPlainObject(i) ? { ...i } : i)) : isPlainObject(val) ? { ...val } : val;
    } else if (isPlainObject(strongSpec[key])) {
      if (isArray(option[key])) {
        option[key].forEach((item) => {
          if (isPlainObject(item)) forceMerge(item, strongSpec[key]);
        });
      } else {
        forceMerge(option[key], strongSpec[key]);
      }
    } else if (isArray(strongSpec[key])) {
      option[key] = forceMerge(option[key], strongSpec[key]);
    } else {
      option[key] = strongSpec[key];
    }
  }
  if ((strongSpec.series || altLineStrong) && isArray(option.series)) {
    applySeriesSpec(option.series, strongSpec.series, 'force', altLineStrong);
  }
  applyConditionalStrong(option, conditionalSpec);
  if (chartEntry.postProcess) {
    chartEntry.postProcess(option, t, ctx);
  }
  return option;
}

/**
 * 仅应用弱规范（填充默认值）
 */
export function applyWeakSpec(option, chartType, theme = 'light', ctx = {}) {
  if (!option || !isPlainObject(option)) {
    throw new Error('applyWeakSpec: option 必须是一个对象');
  }
  const chartEntry = CHART_MAP[chartType];
  if (!chartEntry) {
    throw new Error(`applyWeakSpec: 不支持的图表类型 "${chartType}"`);
  }
  const t = getToken(theme);
  const weakSpec = chartEntry.getWeak(t);
  const polarBar = isPolarBarOption(option, chartType);
  const altLineWeak = chartType === 'BarChart' ? getLineWeak(t).series : null;

  for (const key in weakSpec) {
    if (key === 'series') continue;
    if (polarBar && (key === 'grid' || key === 'xAxis' || key === 'yAxis')) continue;
    if (isNil(option[key])) {
      const val = weakSpec[key];
      option[key] = isArray(val) ? val.map((i) => (isPlainObject(i) ? { ...i } : i)) : isPlainObject(val) ? { ...val } : val;
    } else if (isPlainObject(weakSpec[key])) {
      if (isArray(option[key])) {
        option[key].forEach((item) => {
          if (isPlainObject(item)) fillMerge(item, weakSpec[key]);
        });
      } else if (isPlainObject(option[key])) {
        fillMerge(option[key], weakSpec[key]);
      }
    }
  }
  if ((weakSpec.series || altLineWeak) && isArray(option.series)) {
    applySeriesSpec(option.series, weakSpec.series, 'fill', altLineWeak);
  }
  if (chartEntry.postProcess) {
    chartEntry.postProcess(option, t, ctx);
  }
  return option;
}

// ============================================================
// getSpec：返回强规范 + 弱规范 + 动态规则，供大模型参考生成 option
// ============================================================

// 各图表的 postProcess 动态规则描述（文本，供 LLM 理解逻辑）
const POST_PROCESS_RULES = {
  BarChart: [
    'yAxis.name 转化为 title：当 yAxis 有 name 且 option.title 无 text 时转为单 title（fontSize:12）；若已有主标题，则将轴 name 转为第二个 title 并以数组形式共存，同时抬高 grid.top 避免重叠，并清空 yAxis.name',
    'borderRadius 动态计算：竖向非堆叠柱顶部圆角 [r,r,0,0]；横向非堆叠柱右侧圆角 [0,r,r,0]；堆叠仅顶层有圆角其余 [0,0,0,0]；负值柱圆角反向（竖向底部 [0,0,r,r] / 横向左侧 [r,0,0,r]）；瀑布堆叠组（同 stack 含透明占位系列）可见悬浮柱四角全圆 [r,r,r,r]；仅当 series 未设 borderRadius 时填入',
    'tooltip formatter：仅当 LLM 未设 formatter 时注入，生成与组件库一致的 HTML 结构（标题 + 图标 + 名称 + 数值）',
    '图例图标：非折线系列默认圆点（icon:"circle"），折线系列默认线型（纯折线 rect 12×2；柱线混合时折线项单独线型图标）',
    '迷你模式（mini 契约声明，管线最后执行、覆盖以上布局）：grid [1,0,1,0] 且 containLabel:false，图例/标题/tooltip 隐藏，坐标轴隐藏；xAxis.boundaryGap 保持 true，yAxis.max="dataMax"（柱状保留 0 基线）',
  ],
  LineChart: [
    'yAxis.name 转化为 title：当 yAxis 有 name 且 option.title 无 text 时转为单 title（fontSize:12）；若已有主标题，则将轴 name 转为第二个 title 并以数组形式共存，同时抬高 grid.top 避免重叠，并清空 yAxis.name',
    'areaStyle 渐变色：仅当 series 已有 areaStyle 且无 color 时注入，按数据 min/max + colorAlpha(0.15) 计算线性渐变（全正值顶 alpha→底透明；含负值顶 alpha→0 线透明→底 alpha）',
    'emphasis.itemStyle.borderColor：按 series index 从 color 轮取系列色，设为 hover 圆圈描边色（仅当未设时）',
    'tooltip formatter：同 BarChart',
    '迷你模式（mini 契约声明，管线最后执行、覆盖以上布局）：grid [1,0,1,0] 且 containLabel:false，图例/标题/tooltip/dataZoom 隐藏，坐标轴隐藏；xAxis.boundaryGap:false，yAxis.max="dataMax" / yAxis.min="dataMin"（去掉 0 基线，小幅波动不再压成平线）',
  ],
  PieChart: [
    'tooltip formatter：同 BarChart，item 触发模式',
    '饼图图例布局：legend 存在时图标强制圆点；orient="vertical" → 右侧上下居中（占右 40%，饼图移至左 60% 居中 ["30%","50%"]）；否则 → 底部居中（饼图 ["50%","45%"]）',
    '饼图四形态（shape 契约声明，消费后剥离）：pie 饼状（默认实心，radius ["0%","50%"]）；ring 环状 → 单环环宽 16（有容器尺寸时外径换算 px、内径 = 外径 − 16）；multiRing 多重圆环 → 各 series 依次内收（外环在前，每环 16 宽 + 2 间隙）；rose 玫瑰图 → 统一注入 roseType:"radius"（多系列叠放对比合法）；已是环 radius / 已有 roseType（契约显式/幂等回灌）不重算',
    '迷你模式（mini 契约声明，管线最后执行、覆盖以上布局）：各 series 居中 ["50%","50%"]、label / labelLine 隐藏，图例/标题/tooltip 隐藏',
  ],
  RadarChart: [
    'radar tooltip formatter（复刻组件 handleFormatter，自包含内联样式）：标题 = series.data.name；正文 = radar.indicator[n]: series.data.value[n] 逐维度展示，圆点 8px/圆角 5px、维度名 min-width 60/12px、数值 14px、行距 4，缺省值占位 "-"；产物不依赖页面 CSS',
    'radar 坐标系：axisNameGap 15、splitArea/axisTick/axisLabel 隐藏（弱规范兜底）',
    '每个数据项注入 emphasis.itemStyle.borderColor：按数据序从色板轮取（hover 圆点描边与系列配色一致，仅未设置时填入）',
    '迷你模式（mini 契约声明，管线最后执行）：radar.axisName 隐藏，图例/tooltip 隐藏',
  ],
  GaugeChart: [
    'tooltip formatter：同 BarChart，item 触发模式',
    'splitLine 刻度线默认隐藏（弱规范，a2ui 默认 feature/a2ui/gaugeChart.js）：契约 series 显式 splitLine: { show: true } 可开启，length / distance / lineStyle 由弱规范补齐',
    'splitNumber 默认 -1（弱规范，a2ui 默认）：不分割刻度；契约 series 显式给 splitNumber 即保留（组件在刻度线显示时取 4 或用户值）',
    '中心主副文本（detail.rich 与 option.title）：字号跟随环形圆盘图规则，按内环可用宽度 2*innerR*0.8 从主字号 [48,32,24] / 副字号 [14,12] 选取最大不溢出字号，主副间隙统一固定为 4',
    'detail.formatter 默认输出「{value|数值}\\n{name|名称}」（名称以字面量内嵌，自包含可序列化；用户已设则保留）',
    '数据值为 0 时 progress.roundCap 置 false（0 值圆角会渲染成圆点）',
    'itemStyle.width 存在时：progress/axisLine 宽度、splitLine 长度=width/距离=-width、axisLabel 距离=width+6 跟随',
    '迷你模式（mini 契约声明，管线最后执行）：仅隐藏中心文本（detail.show=false）',
  ],
  ProcessChart: [
    '契约 data/unit/max/state/markLine → 三系列结构：seriesName（透明占位柱+左上名称标签）、background（满刻度轨道+右上「数值+单位」标签）、data（实际进度逐条着色）',
    '满刻度：契约 max（默认 100）；单位：契约 unit（默认 %，空串表示无单位）',
    '进度条颜色：state 契约按阈值区间取状态色（error/warning/subwarning/success），否则按色板轮取',
    'markLine 契约：scatter roundRect 阈值标线（值可为数字或 "80%"），进度压过标线时标线转白',
    '轴全部隐藏（yAxis 类目 inverse / xAxis 数值 max dataMax），grid [50,20,50,20] containLabel false',
    'tooltip：item 触发 + axisPointer none，formatter 输出「名称 + 数值 + 单位」（自包含，值/色以字面量内嵌）',
    '迷你模式（mini 契约声明，管线最后执行、覆盖以上布局）：grid [1,0,1,0] 且 containLabel:false，图例/标题隐藏（tooltip 保留），坐标轴隐藏，系列名称/数值标签隐藏',
  ],
};

/**
 * 获取指定图表类型 + 主题的规范配置
 *
 * 返回三个部分：
 * - strongSpec：强规范配置项（硬性规定，生成 option 时必须遵守，优先级最高）
 * - weakSpec：弱规范配置项（默认值，LLM 未指定时使用，优先级最低）
 * - dynamicRules：动态计算规则描述（postProcess 逻辑，LLM 需理解并按规则生成）
 *
 * @param {string} chartType 图表类型
 * @param {'light'|'dark'} theme 主题
 * @returns {{ strongSpec: object, weakSpec: object, dynamicRules: string[] }}
 */
export function getSpec(chartType, theme = 'light') {
  const chartEntry = CHART_MAP[chartType];
  if (!chartEntry) {
    throw new Error(`getSpec: 不支持的图表类型 "${chartType}"，支持：${Object.keys(CHART_MAP).join(', ')}`);
  }

  const t = getToken(theme);
  const strongSpec = chartEntry.getStrong(t);
  const weakSpec = chartEntry.getWeak(t);
  const dynamicRules = POST_PROCESS_RULES[chartType] || [];

  // 提取条件强规范（从 _conditional 字段）
  const conditionalSpec = strongSpec._conditional;
  const cleanStrong = {};
  for (const key in strongSpec) {
    if (key !== '_conditional') {
      cleanStrong[key] = strongSpec[key];
    }
  }

  return {
    // 强规范：硬性规定，必须遵守
    strongSpec: deepClone(cleanStrong),
    // 条件强规范：仅当 option 中已存在对应模块时才覆盖样式（如 legend/dataZoom/visualMap/toolbox/title）
    conditionalSpec: conditionalSpec ? deepClone(conditionalSpec) : {},
    // 弱规范：默认值，LLM 未指定时使用
    weakSpec: deepClone(weakSpec),
    // 动态规则：postProcess 逻辑描述
    dynamicRules,
    // 主题 token（供 LLM 查询具体色值）
    token: t,
  };
}

export { getToken };

// ============================================================
// getChartSpec：精简版入口，返回纯 ECharts option 片段（无函数，可 JSON 序列化）
// ============================================================

/**
 * 获取图表规范 —— 返回纯 ECharts option 片段（嵌套结构，无函数，可直接 JSON 序列化）
 *
 * LLM 调用此函数，拿到 strong / weak / conditional 三个 option 片段，
 * 直接合并到业务 option 中即可，无需做任何 key 转换。
 *
 * @param {string} chartType 'BarChart' | 'LineChart' | 'PieChart' | 'RadarChart' | 'GaugeChart'
 * @param {'light'|'dark'} theme 主题
 * @returns {object} { chartType, theme, strong, weak, conditional, rules }
 */
export function getChartSpec(chartType, theme = 'light') {
  const { strongSpec, conditionalSpec, weakSpec, dynamicRules } = getSpec(chartType, theme);

  // deepClone 已确保无函数引用，但需进一步清除 tooltip.formatter（函数）
  // strong 中的 tooltip 可能含 formatter 函数，移除它（LLM 不需要，postProcess 会注入）
  const strong = deepClone(strongSpec);
  if (strong.tooltip && typeof strong.tooltip.formatter === 'function') {
    delete strong.tooltip.formatter;
  }

  const weak = deepClone(weakSpec);
  const conditional = deepClone(conditionalSpec);

  return {
    chartType,
    theme,
    // 强规范：纯 option 片段（嵌套结构），必须写入，不可修改
    strong,
    // 弱规范：纯 option 片段（嵌套结构），未指定时填入默认值
    weak,
    // 条件强规范：option 中有 legend/dataZoom/visualMap/toolbox/title 时覆盖样式
    conditional,
    // 动态规则描述
    rules: dynamicRules,
  };
}

// ============================================================
// buildSkeleton：数据契约 → 结构完整骨架
// 供 applyDataOnly / 大模型数据驱动流程使用
// ============================================================

export const VERSION = '1.8.0';

export const CHART_TYPES = ['BarChart', 'LineChart', 'PieChart', 'RadarChart', 'GaugeChart', 'ProcessChart'];

const SERIES_TYPE_MAP = {
  BarChart: 'bar',
  LineChart: 'line',
  PieChart: 'pie',
  RadarChart: 'radar',
  GaugeChart: 'gauge',
  ProcessChart: 'bar',
};

// 契约专用字段：先提取消费，再从 option 中剥离（避免残留进最终产物）
const CONTRACT_ONLY_KEYS = ['xAxisData', 'xAxisName', 'yAxisName', 'orientation', 'radarIndicator', 'waterfall', 'steps', 'mirror', 'polarRing'];

const isRectChart = (chartType) => chartType === 'BarChart' || chartType === 'LineChart';

// ============================================================
// 迷你模式（契约 mini: true）
// 复刻 HUICharts 组件 feature/mini/*（以 ict-coder 所用 a2ui 构建对应的源码线 origin/dev-261025 为准）：
// 小尺寸场景（KPI 卡等）隐藏图例 / 标题 / 坐标轴 / 标签等非必要图元，让图形铺满容器；
// 折线去掉 0 基线（max dataMax / min dataMin），否则小幅波动会压成贴顶平线。
// 与组件一致：在管线最后执行、覆盖之前所有布局；六种图表均有对应 mini 处理：
//   折线 / 柱状 / 进度：grid [1,0,1,0] 且 containLabel:false、坐标轴隐藏
//   饼图：居中、隐藏标签与引导线    雷达：隐藏维度名    仪表盘：仅隐藏中心文本
// tooltip：折线 / 柱状 / 饼图 / 雷达隐藏，进度图保留（组件 miniProcess 未隐藏），仪表盘不变。
// grid 上下各留 1px：折线峰值贴边时线宽的一半会被容器裁切。
// ============================================================

const MINI_CHART_TYPES = ['BarChart', 'LineChart', 'PieChart', 'RadarChart', 'GaugeChart', 'ProcessChart'];

function applyMini(option, chartType) {
  if (isNil(option.mini)) return option;
  const mini = option.mini === true;
  delete option.mini;
  if (!mini) return option;
  if (!MINI_CHART_TYPES.includes(chartType)) {
    throw new Error(`applySpec: ${chartType} 不支持 mini（仅 ${MINI_CHART_TYPES.join(' / ')} 提供迷你模式）`);
  }

  const each = (key, fn) => {
    if (isNil(option[key])) return;
    (isArray(option[key]) ? option[key] : [option[key]]).forEach((item) => {
      if (isPlainObject(item)) fn(item);
    });
  };
  const hide = (key) => each(key, (item) => { item.show = false; });

  if (chartType === 'PieChart') {
    each('series', (s) => Object.assign(s, {
      center: ['50%', '50%'],
      label: { ...(isPlainObject(s.label) ? s.label : {}), show: false },
      labelLine: { ...(isPlainObject(s.labelLine) ? s.labelLine : {}), show: false },
    }));
    hide('legend');
    hide('title');
    hide('tooltip');
    return option;
  }
  if (chartType === 'RadarChart') {
    each('radar', (r) => {
      r.axisName = { ...(isPlainObject(r.axisName) ? r.axisName : {}), show: false };
    });
    hide('legend');
    hide('title');
    hide('tooltip');
    return option;
  }
  if (chartType === 'GaugeChart') {
    each('series', (s) => {
      if (isPlainObject(s.detail)) s.detail.show = false;
    });
    hide('legend');
    hide('title');
    return option;
  }

  // 直角系：柱状 / 折线 / 进度（按类目轴/值轴实际方向设置，兼容横向柱图与进度图）
  each('grid', (g) => Object.assign(g, { top: 1, right: 0, bottom: 1, left: 0, containLabel: false }));
  hide('legend');
  hide('title');
  if (chartType !== 'ProcessChart') hide('tooltip');
  const firstY = isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
  const horizontal = chartType === 'ProcessChart' || (isPlainObject(firstY) && firstY.type === 'category');
  const catAxisKey = horizontal ? 'yAxis' : 'xAxis';
  const valAxisKey = horizontal ? 'xAxis' : 'yAxis';
  // 类目轴 boundaryGap：柱状留边（true），折线 / 进度不留（false）
  each(catAxisKey, (a) => Object.assign(a, { show: false, boundaryGap: chartType === 'BarChart' }));
  // 值轴：折线取数据上下界（去掉 0 基线），柱状 / 进度保留 0 基线仅取上界
  each(valAxisKey, (a) => {
    a.show = false;
    a.max = 'dataMax';
    if (chartType === 'LineChart') a.min = 'dataMin';
  });
  if (chartType === 'LineChart') hide('dataZoom');
  // 进度图：名称 / 数值标签隐藏
  if (chartType === 'ProcessChart') {
    each('series', (s) => {
      s.label = { ...(isPlainObject(s.label) ? s.label : {}), show: false };
    });
  }
  return option;
}

// ============================================================
// BarChart 契约级形态声明展开（瀑布 / 镜像柱 / 极坐标环柱）
// 数据 + 声明 → 完整结构：占位基座 / 取反 / 极坐标轴 / 对称双轴全部由 JS 计算，
// LLM 不再手算结构或写样式字段（旧手写配方仍合法，幂等兼容）
// ============================================================

// 瀑布图语义色：起始汇总 / 中间扣减与增补 / 最终净值
const WATERFALL_COLORS = {
  total: '#2070F3',
  step: '#62B42E',
  final: '#F69E39',
};

// 1-2-2.5-5 阶梯：取 ≥ v 的最小"漂亮"步长
function niceStep(v) {
  if (!(v > 0)) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v) + 1e-9));
  const m = v / pow;
  const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return step * pow;
}

// 阶梯下一档：1 → 2 → 2.5 → 5 → 10 → 20 …
function nextNiceStep(s) {
  const pow = Math.pow(10, Math.floor(Math.log10(s) + 1e-9));
  const m = s / pow;
  const seq = [1, 2, 2.5, 5, 10];
  const idx = seq.findIndex((x) => Math.abs(x - m) < 1e-9);
  if (idx < 0 || idx === seq.length - 1) return s * 2;
  return seq[idx + 1] * pow;
}

/**
 * 瀑布图：steps → 透明占位 + 可见悬浮两系列（同 stack，圆角由 postProcess 四角全圆）
 * steps 支持数字数组（类目名来自 xAxisData）或 [名称, 数值] 二元组数组
 * 首项 = 起始总额（正），中间负数 = 扣减 / 正数 = 增补，末项 = 最终净值（正）
 * 数值必须平账：首项 + 中间项合计 = 末项，否则 fail loud
 */
function expandWaterfall(option, contract) {
  const steps = contract.steps;
  if (!isArray(steps) || steps.length < 3) {
    throw new Error('buildSkeleton: waterfall 需要 steps 契约字段（≥3 项：首项起始总额、中间扣减/增补、末项最终净值）');
  }
  const asPair = (s) => isArray(s) && s.length === 2;
  if (!steps.every((s) => typeof s === 'number' || asPair(s))) {
    throw new Error('buildSkeleton: waterfall 的 steps 项必须是数字或 [名称, 数值] 二元组');
  }
  if (!isNil(contract.series)) {
    throw new Error('buildSkeleton: waterfall 与 series 契约互斥——数据请写在 steps（展开时自动生成占位/悬浮双系列）');
  }
  const names = steps.map((s) => (asPair(s) ? s[0] : null));
  const vals = steps.map((s) => (asPair(s) ? s[1] : s));
  const hasOwnNames = names.some((n) => n !== null);

  // 类目名：steps 二元组自带 > xAxisData；两者同给必须一致
  const catNames = hasOwnNames ? names.map((n) => n || '') : contract.xAxisData;
  if (!isArray(catNames) || catNames.length !== steps.length) {
    throw new Error('buildSkeleton: waterfall 需要与 steps 等长的类目名（steps 二元组自带或 xAxisData）');
  }

  // 平账校验（fail loud）
  if (!(vals[0] > 0)) throw new Error('buildSkeleton: waterfall steps 首项必须为正的起始总额');
  if (!(vals[vals.length - 1] > 0)) throw new Error('buildSkeleton: waterfall steps 末项必须为正的最终净值');
  let cum = 0;
  for (let i = 1; i < vals.length - 1; i++) {
    if (typeof vals[i] !== 'number') throw new Error('buildSkeleton: waterfall steps 中间项必须为数字');
    cum += vals[i];
  }
  const expect = vals[0] + cum;
  const last = vals[vals.length - 1];
  if (Math.abs(expect - last) > 1e-6) {
    throw new Error(`buildSkeleton: waterfall steps 不平账：首项 ${vals[0]} + 中间项合计 ${cum} = ${expect} ≠ 末项 ${last}，请修正数据`);
  }

  // 展开：透明占位（正数累计基座）+ 可见悬浮柱（语义色）
  const base = [];
  const visible = [];
  let running = vals[0];
  base.push(0);
  visible.push({ value: vals[0], itemStyle: { color: WATERFALL_COLORS.total } });
  for (let i = 1; i < vals.length - 1; i++) {
    const v = vals[i];
    base.push(Math.min(running, running + v));
    visible.push({ value: Math.abs(v), itemStyle: { color: WATERFALL_COLORS.step } });
    running += v;
  }
  base.push(0);
  visible.push({ value: last, itemStyle: { color: WATERFALL_COLORS.final } });

  option.series = [
    { name: '占位', stack: '瀑布', itemStyle: { color: 'transparent' }, data: base },
    { name: '金额', stack: '瀑布', data: visible },
  ];
  // steps 自带类目名时直接落轴数据（无 contract.xAxisData 的场景）
  if (hasOwnNames) {
    const xAxis = isPlainObject(option.xAxis) ? option.xAxis : {};
    if (isNil(xAxis.type)) xAxis.type = 'category';
    if (isNil(xAxis.data)) xAxis.data = catNames;
    option.xAxis = xAxis;
  }
}

/**
 * 镜像柱：两正数系列 → 上/下对称双轴（各 4 档，0 刻度共中线），向下系列自动取反 + barGap:-100% 重叠单列
 * 刻度对齐：两轴各取 [-U,U] / [-D,D]，U/D 为 4×niceStep(max/4)，档数恒等 → 网格线重合
 */
function expandMirror(option, contract) {
  if (!isArray(option.series) || option.series.length !== 2) {
    throw new Error('buildSkeleton: mirror 恰好需要 2 个系列（第一个向上、第二个向下，data 均为正数量值）');
  }
  if (option.series.some((s) => s && s.stack)) {
    throw new Error('buildSkeleton: mirror 展开为不堆叠双系列（barGap:-100% 重叠单列），契约 series 不要写 stack');
  }
  const [up, down] = option.series;
  const nums = (s) => (s.data || []).map((d) => (isPlainObject(d) && typeof d.value === 'number' ? d.value : d))
    .filter((v) => typeof v === 'number');
  const upVals = nums(up);
  const downVals = nums(down);
  if (!upVals.length || !downVals.length) {
    throw new Error('buildSkeleton: mirror 两个系列都需要数值型 data');
  }
  if (upVals.some((v) => v < 0) || downVals.some((v) => v < 0)) {
    throw new Error('buildSkeleton: mirror 的 series.data 均为正数量值（向下系列由 JS 自动取反），不要预先写负数');
  }

  const U = 4 * niceStep(Math.max(...upVals) / 4);
  const D = 4 * niceStep(Math.max(...downVals) / 4);
  option.yAxis = [
    {
      type: 'value',
      min: -U,
      max: U,
      interval: U / 2,
      axisLabel: { formatter: function (v) { return v >= 0 ? v : ''; } },
    },
    {
      type: 'value',
      min: -D,
      max: D,
      interval: D / 2,
      position: 'right',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { formatter: function (v) { return v < 0 ? -v : ''; } },
    },
  ];

  up.barGap = '-100%';
  up.yAxisIndex = 0;
  down.barGap = '-100%';
  down.yAxisIndex = 1;
  down.data = (down.data || []).map((d) => {
    if (isPlainObject(d) && typeof d.value === 'number') {
      return { ...d, value: -d.value };
    }
    return typeof d === 'number' ? -d : d;
  });
  // 镜像柱 tooltip 还原正值（复刻组件库 setDoubleSides，自包含可序列化，用户已设则保留）
  if (!isPlainObject(option.tooltip)) option.tooltip = {};
  if (option.tooltip.formatter === undefined) {
    option.tooltip.formatter = function mirrorTooltipFormatter(params) {
      const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;',
      }[ch]));
      const list = (Array.isArray(params) ? params : [params])
        .filter((it) => it && it.color !== 'transparent' && it.color !== 'rgba(0,0,0,0)');
      if (!list.length) return '';
      const first = list[0] || {};
      const head = first.axisValueLabel || first.axisValue || first.name || '';
      const rows = list.map((it) => {
        const val = it && it.value;
        const raw = Array.isArray(val) ? val.join(', ')
          : (val !== null && typeof val === 'object' ? val.value : val);
        const num = raw == null || raw === '' || Number.isNaN(Number(raw))
          ? String(raw == null || raw === '' ? '-' : raw)
          : Math.abs(Number(raw)).toLocaleString('zh-CN', { maximumFractionDigits: 4 });
        const name = it.seriesName || (head ? '' : (it.name || ''));
        const color = it.color || 'transparent';
        return '<div class="hui-tt-row"><span class="hui-tt-dot" style="background:' + esc(color) + '"></span>'
          + '<span class="hui-tt-name">' + esc(name) + '</span>'
          + '<span class="hui-tt-val">' + esc(num) + '</span></div>';
      }).join('');
      return (head ? '<div class="hui-tt-title">' + esc(head) + '</div>' : '') + rows;
    };
  }
}

/**
 * 极坐标环柱（24h 时段环）：普通类目 + series → polar/angleAxis/radiusAxis 由 JS 生成
 * 卡片尺寸推导的 barMaxWidth 16 由弱规范兜底，柱宽约束不变
 */
function expandPolarRing(option, contract) {
  if (!isNil(contract.xAxisName)) {
    throw new Error('buildSkeleton: polarRing 不支持 xAxisName（极坐标无 x 轴名，单位语义可写进 series.name）');
  }
  if (!isArray(contract.xAxisData) || !contract.xAxisData.length) {
    throw new Error('buildSkeleton: polarRing 需要 xAxisData（角度轴类目，如 24 小时）');
  }
  if (!isArray(option.series) || !option.series.length) {
    throw new Error('buildSkeleton: polarRing 需要 series（普通柱数据，JS 自动挂 coordinateSystem: polar）');
  }
  if (option.series.some((s) => s && s.stack)) {
    throw new Error('buildSkeleton: polarRing 为单列环形柱，series 不要写 stack');
  }
  if (isNil(option.polar)) option.polar = {};
  if (isNil(option.angleAxis)) {
    option.angleAxis = { type: 'category', data: deepClone(contract.xAxisData), startAngle: 90 };
  }
  if (isNil(option.radiusAxis)) option.radiusAxis = {};
  if (!isNil(contract.yAxisName)) option.radiusAxis.name = contract.yAxisName;
  option.series.forEach((s) => {
    if (isPlainObject(s) && isNil(s.coordinateSystem)) s.coordinateSystem = 'polar';
  });
  // 直角轴结构对极坐标无意义，清掉契约残留（applySpec 会重建纯样式轴对象，无 type/data，渲染无害）
  delete option.xAxis;
  delete option.yAxis;
}

/**
 * 双轴刻度自动对齐：yAxis 恰为两根值轴且均未显式给 min/max/interval 时，
 * 按各自系列数据自动选 4 档 nice 刻度，左右轴档数恒等 → 刻度线对齐
 * 部分显式（缺 min 或 max 或 interval）→ 不动，交由 client warning 提示补全
 */
function autoAlignDualAxes(option, chartType) {
  if (!isArray(option.yAxis) || option.yAxis.length !== 2) return;
  const [a0, a1] = option.yAxis;
  const implicit = (a) => isPlainObject(a) && isNil(a.min) && isNil(a.max) && isNil(a.interval);
  if (!implicit(a0) || !implicit(a1)) return;

  const collect = (idx) => {
    const vals = [];
    const stackPos = {};
    const stackNeg = {};
    let hasBar = false;
    (option.series || []).forEach((s) => {
      if (!isPlainObject(s) || (s.yAxisIndex || 0) !== idx || !isArray(s.data)) return;
      const effType = s.type || (chartType === 'BarChart' ? 'bar' : 'line');
      if (effType === 'bar') hasBar = true;
      if (s.stack) {
        const key = String(s.stack);
        if (!stackPos[key]) { stackPos[key] = []; stackNeg[key] = []; }
        s.data.forEach((d, i) => {
          const v = isPlainObject(d) ? d.value : d;
          if (typeof v !== 'number') return;
          if (v >= 0) stackPos[key][i] = (stackPos[key][i] || 0) + v;
          else stackNeg[key][i] = (stackNeg[key][i] || 0) + v;
        });
      } else {
        s.data.forEach((d) => {
          const v = isPlainObject(d) ? d.value : d;
          if (typeof v === 'number') vals.push(v);
        });
      }
    });
    for (const arr of Object.values(stackPos)) {
      arr.forEach((v) => { if (typeof v === 'number') vals.push(v); });
    }
    for (const arr of Object.values(stackNeg)) {
      arr.forEach((v) => { if (typeof v === 'number') vals.push(v); });
    }
    return { vals, hasBar };
  };
  const c0 = collect(0);
  const c1 = collect(1);
  if (!c0.vals.length || !c1.vals.length) return;

  alignAxis(a0, c0.vals, 4, c0.hasBar);
  alignAxis(a1, c1.vals, 4, c1.hasBar);
}

// 单轴 4 档 nice 刻度：柱轴强制包含 0 基线；平坦等值数据退化为以 0 为基线；4×interval 覆盖数据
function alignAxis(axis, vals, intervals = 4, anchorZero = false) {
  let dMin = Math.min(...vals);
  let dMax = Math.max(...vals);
  if (anchorZero || dMin === dMax) {
    dMin = Math.min(0, dMin);
    dMax = Math.max(0, dMax);
  }
  if (dMin === 0 && dMax === 0) {
    axis.min = 0;
    axis.max = intervals;
    axis.interval = 1;
    return;
  }
  let interval = niceStep((dMax - dMin) / intervals);
  let min = Math.floor(dMin / interval) * interval;
  let max = min + interval * intervals;
  let guard = 0;
  while (max < dMax && guard++ < 4) {
    interval = nextNiceStep(interval);
    min = Math.floor(dMin / interval) * interval;
    max = min + interval * intervals;
  }
  axis.min = Object.is(min, -0) ? 0 : min;
  axis.max = max;
  axis.interval = interval;
}

/**
 * 数据契约 → 结构完整的 option 骨架
 *
 * 契约字段（全部可选，LLM 按需给）：
 * - xAxisData: string[]          类目轴数据（BarChart / LineChart）
 * - xAxisName / yAxisName        轴名（单位语义，如 '万元'）
 * - orientation: 'horizontal'    横向柱（值轴在 x，类目轴在 y）
 * - radarIndicator: [{name,max}] 雷达指标
 * - waterfall: true + steps      瀑布声明：steps=[数值] 或 [[名称,数值]]（首末为正、必须平账），JS 展开占位/悬浮双系列
 * - mirror: true                 镜像柱声明：两正数系列自动取反 + 对称双轴等档数刻度
 * - polarRing: true              极坐标环柱声明：JS 生成 polar/angleAxis/radiusAxis
 * - mini: true                   迷你模式声明（六种图表均支持）：隐藏图例/标题/坐标轴/标签等非必要图元，图形铺满容器
 * - shape / effect               饼图形态（pie/ring/multiRing/rose）/ 特效（projection 3D 投影）
 * - series: [{ name, data, ... }]业务数据 + 系列级自定义（stack/min/max 等）
 * - 其余字段原样透传（等价于 option 片段），已有值不被覆盖（幂等）
 *
 * 结构补齐规则（仅缺省时填入）：
 * - 直角系：xAxis.type='category' / yAxis.type='value'（横向时互换），series.type 按图表类型
 * - 双轴：两根值轴均未显式给 min/max/interval 时，按系列数据自动选 4 档 nice 刻度（左右档数恒等）
 * - 雷达：radar.indicator
 * - 其余规范（弱规范/强规范/条件强规范/postProcess）由 applySpec 兜底
 *
 * @param {object} contract 数据契约
 * @param {string} chartType 图表类型
 * @param {'light'|'dark'} theme 主题
 * @returns {object} 结构完整的骨架 option（未跑 applySpec）
 */
export function buildSkeleton(contract, chartType, theme = 'light') {
  if (!isPlainObject(contract)) {
    throw new Error('buildSkeleton: contract 必须是一个对象');
  }
  if (!CHART_MAP[chartType]) {
    throw new Error(`buildSkeleton: 不支持的图表类型 "${chartType}"，支持：${CHART_TYPES.join(', ')}`);
  }

  const option = deepClone(contract);

  // 剥离契约专用字段
  for (const key of CONTRACT_ONLY_KEYS) {
    delete option[key];
  }
  delete option.chartType;
  delete option.theme;

  const horizontal = contract.orientation === 'horizontal';

  // ---- BarChart 契约级形态声明：瀑布 / 镜像柱 / 极坐标环柱（结构由 JS 展开，LLM 只写数据） ----
  let polarMode = false;
  const hasDecl = (k) => !isNil(contract[k]);
  if (chartType === 'BarChart') {
    // waterfall 与 steps 属同一声明（steps 是瀑布的数据），mirror / polarRing 各为一种
    const hasWaterfall = hasDecl('waterfall') || hasDecl('steps');
    const declaredCount = (hasWaterfall ? 1 : 0) + (hasDecl('mirror') ? 1 : 0) + (hasDecl('polarRing') ? 1 : 0);
    if (declaredCount > 1) {
      throw new Error('buildSkeleton: waterfall / mirror / polarRing 声明互斥，一次只能用一种');
    }
    if (hasWaterfall) {
      if (horizontal) throw new Error('buildSkeleton: waterfall 不支持 orientation: horizontal');
      expandWaterfall(option, contract);
    } else if (hasDecl('mirror')) {
      if (horizontal) throw new Error('buildSkeleton: mirror 不支持 orientation: horizontal');
      expandMirror(option, contract);
    } else if (hasDecl('polarRing')) {
      expandPolarRing(option, contract);
      polarMode = true;
    }
  } else if (hasDecl('waterfall') || hasDecl('steps') || hasDecl('mirror') || hasDecl('polarRing')) {
    throw new Error(`buildSkeleton: ${chartType} 不支持 waterfall/steps/mirror/polarRing 契约字段（BarChart 专用）`);
  }

  // ---- mini：迷你模式声明（六种图表均支持，与组件 feature/mini 一致）----
  // true 时保留为内部标记，由 applySpec 第四步 applyMini 消费并剥离
  if (!isNil(contract.mini)) {
    if (typeof contract.mini !== 'boolean') {
      throw new Error('buildSkeleton: mini 必须是布尔值（mini: true 开启迷你模式）');
    }
    if (!MINI_CHART_TYPES.includes(chartType)) {
      throw new Error(`buildSkeleton: ${chartType} 不支持 mini 契约字段（仅 ${MINI_CHART_TYPES.join(' / ')} 提供迷你模式）`);
    }
    if (contract.mini && polarMode) {
      throw new Error('buildSkeleton: mini 不支持 polarRing（极坐标无直角坐标系可隐藏）');
    }
  }
  if (contract.mini !== true) delete option.mini;

  // ---- 直角系：轴结构 + 轴名（兼容数组形式的双轴，只处理第一根）----
  if (isRectChart(chartType) && !polarMode) {
    const xAxisData = contract.xAxisData;

    if (horizontal) {
      // 横向：类目轴在 y，值轴在 x
      const yAxisArr = Array.isArray(option.yAxis);
      const yAxis = yAxisArr ? option.yAxis[0] : (isPlainObject(option.yAxis) ? option.yAxis : {});
      if (isNil(yAxis.type)) yAxis.type = 'category';
      if (!isNil(xAxisData) && isNil(yAxis.data)) yAxis.data = deepClone(xAxisData);
      option.yAxis = yAxisArr ? option.yAxis : yAxis;

      const xAxis = isPlainObject(option.xAxis) ? option.xAxis : {};
      if (isNil(xAxis.type)) xAxis.type = 'value';
      if (!isNil(contract.xAxisName) && isNil(xAxis.name)) xAxis.name = contract.xAxisName;
      option.xAxis = xAxis;
    } else {
      const xAxisArr = Array.isArray(option.xAxis);
      const xAxis = xAxisArr ? option.xAxis[0] : (isPlainObject(option.xAxis) ? option.xAxis : {});
      if (isNil(xAxis.type)) xAxis.type = 'category';
      if (!isNil(xAxisData) && isNil(xAxis.data)) xAxis.data = deepClone(xAxisData);
      option.xAxis = xAxisArr ? option.xAxis : xAxis;

      const yAxisArr = Array.isArray(option.yAxis);
      const yAxis = yAxisArr ? option.yAxis[0] : (isPlainObject(option.yAxis) ? option.yAxis : {});
      if (isNil(yAxis.type)) yAxis.type = 'value';
      if (!isNil(contract.yAxisName) && isNil(yAxis.name)) yAxis.name = contract.yAxisName;
      if (!yAxisArr) {
        if ((option.series || []).some((s) => isPlainObject(s) && s.yAxisIndex === 1)) {
          // 系列引用了第二根值轴而契约未给 yAxis 数组 → 自动补齐双轴结构（刻度由 autoAlignDualAxes 对齐）
          option.yAxis = [yAxis, { type: 'value' }];
        } else {
          option.yAxis = yAxis;
        }
      }
      // 契约已给 yAxis 数组 → 原样保留（首轴引用 yAxis 即 option.yAxis[0]，无引用丢失）
    }

    // ---- 双轴刻度自动对齐：两根值轴均未显式给 min/max/interval 时，按系列数据自动选等档数 nice 刻度 ----
    if (!horizontal) autoAlignDualAxes(option, chartType);
  } else if (!polarMode && (!isNil(contract.xAxisName) || !isNil(contract.yAxisName))) {
    // 非直角系图表不接受轴名契约字段（polarRing 已在 expandPolarRing 中消费 yAxisName 并拒绝 xAxisName）
    throw new Error(`buildSkeleton: ${chartType} 不支持 xAxisName/yAxisName 契约字段`);
  }

  // ---- radar.indicator ----
  if (chartType === 'RadarChart') {
    if (!isNil(contract.radarIndicator)) {
      const radar = isPlainObject(option.radar) ? option.radar : {};
      if (isNil(radar.indicator)) radar.indicator = deepClone(contract.radarIndicator);
      option.radar = radar;
    }
    if (isNil(option.radar) || isNil(option.radar.indicator)) {
      throw new Error('buildSkeleton: RadarChart 需要 radarIndicator 契约字段或 radar.indicator');
    }
  } else if (!isNil(contract.radarIndicator)) {
    throw new Error(`buildSkeleton: ${chartType} 不支持 radarIndicator 契约字段`);
  }

  // ---- ProcessChart 专用契约字段处理 ----
  if (chartType === 'ProcessChart') {
    const seriesData = isArray(option.series)
      && option.series[0] && isPlainObject(option.series[0]) && option.series[0].data;
    if (isNil(contract.data) && !seriesData) {
      throw new Error('buildSkeleton: ProcessChart 需要 data 契约字段（[{ name, value }]）');
    }
    if (!isNil(contract.data) && (!isArray(contract.data) || contract.data.length === 0)) {
      throw new Error('buildSkeleton: ProcessChart 的 data 必须是非空数组');
    }
    if (isNil(option.series)) {
      option.series = [{ type: SERIES_TYPE_MAP.ProcessChart, data: deepClone(contract.data) }];
    }
  } else if (!isNil(contract.data) || !isNil(contract.unit)
    || !isNil(contract.state) || !isNil(contract.markLine) || !isNil(contract.max)) {
    throw new Error(`buildSkeleton: ${chartType} 不支持 data/unit/state/markLine/max 契约字段`);
  }

  // ---- PieChart：shape 形态 / effect 特效声明（饼状 pie / 环状 ring / 多重圆环 multiRing / 玫瑰图 rose / 投影 projection） ----
  if (chartType !== 'PieChart' && (!isNil(contract.shape) || !isNil(contract.effect))) {
    throw new Error(`buildSkeleton: ${chartType} 不支持 shape/effect 契约字段（PieChart 专用：shape=pie/ring/multiRing/rose，effect=projection）`);
  }

  // ---- series：保证数组 + 补 type ----
  if (!isNil(option.series) && !isArray(option.series)) {
    option.series = [option.series];
  }
  if (!isNil(option.series)) {
    option.series.forEach((item) => {
      if (isPlainObject(item) && isNil(item.type)) {
        item.type = SERIES_TYPE_MAP[chartType];
      }
    });
  }

  // ---- 多系列默认开启 legend（对齐组件库 setDefaultLegend：用户未显式配置 legend 时，≥2 可见系列自动展示图例） ----
  if (option.legend === undefined && isArray(option.series)) {
    const isTransparentHelper = (s) => isPlainObject(s) && (
      (isPlainObject(s.itemStyle) && (s.itemStyle.color === 'transparent' || s.itemStyle.color === 'rgba(0,0,0,0)'))
      || (isPlainObject(s.areaStyle) && (s.areaStyle.color === 'transparent' || s.areaStyle.color === 'rgba(0,0,0,0)'))
    );
    if (chartType === 'BarChart' || chartType === 'LineChart') {
      const visibleNamed = option.series.filter((s) => isPlainObject(s) && !isTransparentHelper(s) && s.name);
      if (visibleNamed.length >= 2) option.legend = {};
    } else if (chartType === 'RadarChart') {
      const radarItems = option.series.reduce((acc, s) => acc + (isPlainObject(s) && isArray(s.data) ? s.data.length : 0), 0);
      if (radarItems >= 2) option.legend = {};
    }
  }

  return option;
}

export default { applySpec, applyStrongSpec, applyWeakSpec, getSpec, getChartSpec, buildSkeleton, getToken, VERSION, CHART_TYPES };
