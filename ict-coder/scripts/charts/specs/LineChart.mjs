/**
 * 折线图 LineChart —— 强规范 + 弱规范默认值
 */

import { getCommonStrongSpec, getConditionalStrongSpec, getRectAxisStrongSpec, applyTooltipFormatter, applyYAxisNameToTitle } from '../core/common.mjs';

/**
 * 获取折线图强规范
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'LineChart');
  return {
    ...common,
    _conditional: getConditionalStrongSpec(t),
    // 布局强规范：grid [top 32, right 2, bottom 0, left 2]
    grid: {
      top: 32,
      right: 2,
      bottom: 0,
      left: 2,
      containLabel: true,
    },
    xAxis: getRectAxisStrongSpec(t, 'xAxis'),
    yAxis: getRectAxisStrongSpec(t, 'yAxis'),
    series: {
      label: {
        color: t.colorLabel,
        fontSize: t.labelFontSize,
      },
    },
  };
}

/**
 * 获取折线图弱规范默认值
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段
 */
export function getWeakSpec(t) {
  return {
    series: {
      symbol: 'circle',
      symbolSize: t.symbolSize,
      showSymbol: false,
      lineStyle: {
        width: t.lineWidth,
        cap: 'butt',
        join: 'butt',
      },
      itemStyle: {
        opacity: 0,
      },
      // hover 圆圈默认样式（LLM 直接复制即可）
      // 注意：borderColor 不在此静态填入——否则 postProcess 会因"已设置"而跳过，
      // 多系列全部拿到第一个系列色。由 postProcess 按 index 从 color 轮取。
      emphasis: {
        itemStyle: {
          borderWidth: t.borderWidthLG,
          color: t.colorMask,
          opacity: 1,
        },
      },
      smooth: false,
      step: false,
    },
  };
}

// ---- 工具函数 ----

function isNil(v) { return v === null || v === undefined; }
function isArray(v) { return Array.isArray(v); }
function codeToRGB(code, opacity) {
  if (!code) return undefined;
  if (code.includes('rgb')) return code;
  const r = parseInt(code.substring(1, 3), 16);
  const g = parseInt(code.substring(3, 5), 16);
  const b = parseInt(code.substring(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}
function getColor(colors, index) { return colors[index % colors.length]; }
function max(arr) { return arr.length ? Math.max.apply(null, arr) : undefined; }
function min(arr) { return arr.length ? Math.min.apply(null, arr) : undefined; }

/**
 * 后处理：为含 areaStyle 的折线 series 注入渐变面积色
 *
 * 复刻组件库 topArea.js 的 defaultArea 逻辑：
 * - 取 series 对应的 color（按 index 从 option.color 轮取）
 * - 用 colorAlpha（0.15）生成从顶到底的线性渐变
 * - 正值数据：colorFrom(顶部，alpha) → colorTo(底部，透明)
 * - 含负值数据：顶 alpha → 0 线透明 → 底 alpha
 *
 * 仅当 series 已有 areaStyle（用户/LLM 指定了面积）且 areaStyle 无 color 时才注入
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 */
export function postProcess(option, t) {
  applyTooltipFormatter(option, t);
  applyYAxisNameToTitle(option);
  if (!option.series || !isArray(option.series)) return;
  if (!option.color || !isArray(option.color)) return;

  const colorAlpha = t.colorAlpha; // 0.15

  option.series.forEach((item, index) => {
    if (!item || !item.areaStyle) return;
    // 用户已自定义 areaStyle.color → 保留
    if (!isNil(item.areaStyle.color)) return;
    if (!item.data) return;

    // 取数据纯值
    const seriesData = item.data.map((d) => (typeof d === 'object' && d !== null ? d.value : d)).filter((v) => typeof v === 'number');
    const maxValue = max(seriesData);
    const minValue = min(seriesData);
    if (maxValue === undefined || minValue === undefined) return;

    const color = getColor(option.color, index);
    const colorTo = codeToRGB(color, 0);
    const colorFrom = codeToRGB(color, colorAlpha);

    let colorStops;
    if (minValue < 0 && maxValue > 0) {
      // 跨 0 线：顶 alpha → 0 线透明 → 底 alpha
      const zeroPercent = Math.abs((maxValue - 0) / (maxValue - minValue));
      colorStops = [
        { offset: 0, color: colorFrom },
        { offset: zeroPercent, color: colorTo },
        { offset: 1, color: colorFrom },
      ];
    } else if (maxValue <= 0 && minValue < 0) {
      // 全负值：顶透明 → 底 alpha
      colorStops = [
        { offset: 0, color: colorTo },
        { offset: 1, color: colorFrom },
      ];
    } else {
      // 全正值：顶 alpha → 底透明
      colorStops = [
        { offset: 0, color: colorFrom },
        { offset: 1, color: colorTo },
      ];
    }

    item.areaStyle = {
      opacity: 1,
      color: {
        type: 'linear',
        x: 0, y: 0, x2: 0, y2: 1,
        colorStops,
      },
    };
  });

  // ---- hover 数据点圆圈样式 ----
  // 复刻组件库 setItemBorderColor：emphasis.itemStyle.borderColor 设为系列颜色
  // 圆圈效果：白色填充(borderColor=系列色) + 描边系列色
  option.series.forEach((item, index) => {
    if (!item || item.type !== 'line') return;
    if (!item.emphasis) item.emphasis = {};
    if (!item.emphasis.itemStyle) item.emphasis.itemStyle = {};

    // 用户已自定义 emphasis.itemStyle.borderColor → 保留
    if (isNil(item.emphasis.itemStyle.borderColor)) {
      item.emphasis.itemStyle.borderColor = getColor(option.color, index);
    }
  });
}
