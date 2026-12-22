/**
 * 柱状图 BarChart —— 强规范 + 弱规范默认值
 */

import { getCommonStrongSpec, getConditionalStrongSpec, getRectAxisStrongSpec, applyTooltipFormatter, applyYAxisNameToTitle } from '../core/common.mjs';

/**
 * 获取柱状图强规范
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段（将强制覆盖到 option）
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'BarChart');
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
 * 获取柱状图弱规范默认值
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段（仅当 LLM 未生成时填入）
 * 注：borderRadius 不在此静态填入，由 postProcess 根据 stack/方向动态计算
 */
export function getWeakSpec(t) {
  return {
    series: {
      // 不设置 barWidth：交给 ECharts 在 [barMinWidth, barMaxWidth] 区间内
      // 按系列数与容器宽度自适应，避免多系列/窄容器时柱宽被锁死。
      barGap: '25%',
      barMaxWidth: t.barMaxWidth,
      barMinWidth: t.barMinWidth,
      label: {
        position: 'top',
        offset: [0, -4],
      },
      // 注意：borderRadius 不在此静态填入。
      // 一旦这里写入默认值，postProcess 会因"用户已设置"而跳过，
      // 导致横向/堆叠/负值场景全部拿到竖向正值的圆角。
      // 统一交给 postProcess 按 stack / 方向 / 正负值计算。
    },
  };
}

/**
 * 判断是否为横向柱状图
 * 横向：yAxis 是 category，或 xAxis 是 value
 */
function isHorizontal(option) {
  const yAxis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
  const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
  if (yAxis && yAxis.type === 'category') return true;
  return false;
}

/**
 * 后处理：根据堆叠层级、方向、正负值动态计算每个 series / 数据点的 borderRadius
 *
 * 圆角规则（borderRadius 顺序 [左上, 右上, 右下, 左下]）：
 * - 竖向正值：顶部两角 [r, r, 0, 0]（远离 0 线）
 * - 竖向负值：底部两角 [0, 0, r, r]（远离 0 线）
 * - 横向正值：右侧两角 [0, r, r, 0]（远离 0 线）
 * - 横向负值：左侧两角 [r, 0, 0, r]（远离 0 线）
 * - 堆叠非顶层：无圆角 [0, 0, 0, 0]
 * - 堆叠顶层：按该位置堆叠总和的符号决定圆角方向（逐数据点）
 * - 瀑布堆叠组（同 stack 存在透明占位系列）：可见悬浮柱上下边缘均外露，四角全圆 [r, r, r, r]
 *
 * 仅当 series / 数据点未设置 borderRadius 时才填入（用户已设则保留）
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 */
export function postProcess(option, t) {
  applyTooltipFormatter(option, t);
  applyYAxisNameToTitle(option);
  // 柱状图图例图标统一为圆点（折线图保留 ECharts 默认线型图标）
  if (option.legend) {
    option.legend.icon = 'circle';
    option.legend.itemWidth = t.legendCircleItemSize;
    option.legend.itemHeight = t.legendCircleItemSize;
  }
  if (!option.series || !Array.isArray(option.series)) return;

  const horizontal = isHorizontal(option);
  const r = t.borderRadius;

  // 正值圆角 / 负值圆角
  const positiveRadius = horizontal ? [0, r, r, 0] : [r, r, 0, 0];
  const negativeRadius = horizontal ? [r, 0, 0, r] : [0, 0, r, r];

  // 收集同 stack 组中最后一个 series 的 index（即顶层/最远端层；只统计柱系列，柱线组合时线系列不参与）
  const stackTopIndex = {};
  option.series.forEach((s, i) => {
    if (s && s.type === 'bar' && s.stack) {
      stackTopIndex[s.stack] = i;
    }
  });

  // 检测瀑布堆叠组：同 stack 中存在透明占位系列（瀑布图配方：透明基座 + 可见悬浮柱）。
  // 悬浮柱上下边缘均外露 → 可见柱四角全圆，不适用「堆叠仅顶层有圆角」的常规规则。
  const isTransparent = (s) => s && s.itemStyle
    && (s.itemStyle.color === 'transparent' || s.itemStyle.color === 'rgba(0,0,0,0)');
  const waterfallStacks = new Set();
  option.series.forEach((s) => {
    if (s && s.type === 'bar' && s.stack && isTransparent(s)) {
      waterfallStacks.add(s.stack);
    }
  });

  // 计算每个 stack 组在各数据点的堆叠总和（用于判断顶层圆角方向）
  const stackSums = {};
  option.series.forEach((s) => {
    if (s && s.type === 'bar' && s.stack) {
      if (!stackSums[s.stack]) {
        const len = s.data ? s.data.length : 0;
        stackSums[s.stack] = new Array(len).fill(0);
      }
      if (s.data) {
        s.data.forEach((d, i) => {
          const val = (typeof d === 'object' && d !== null) ? d.value : d;
          if (typeof val === 'number') {
            stackSums[s.stack][i] = (stackSums[s.stack][i] || 0) + val;
          }
        });
      }
    }
  });

  // 取数值
  function getVal(d) {
    return (typeof d === 'object' && d !== null) ? d.value : d;
  }

  option.series.forEach((s, i) => {
    if (!s || typeof s !== 'object') return;
    // 柱线组合场景：线系列补齐 hover 描边色（与 LineChart 保持一致）
    if (s.type === 'line') {
      if (Array.isArray(option.color) && option.color.length) {
        if (!s.emphasis) s.emphasis = {};
        if (!s.emphasis.itemStyle) s.emphasis.itemStyle = {};
        if (s.emphasis.itemStyle.borderColor === undefined) {
          s.emphasis.itemStyle.borderColor = option.color[i % option.color.length];
        }
      }
      return;
    }
    if (s.type !== 'bar') return; // 圆角只作用于柱系列
    if (!s.itemStyle) s.itemStyle = {};

    // 用户/LLM 已设置 series 级 borderRadius → 保留
    if (s.itemStyle.borderRadius !== undefined) return;

    const isStacked = !!s.stack;
    const isStackTop = isStacked && stackTopIndex[s.stack] === i;
    const data = s.data || [];

    // 瀑布图可见悬浮柱：四角全圆（透明基座不处理，走下方非顶层平角分支）
    if (isStacked && waterfallStacks.has(s.stack) && !isTransparent(s)) {
      s.itemStyle.borderRadius = [r, r, r, r];
      return;
    }

    if (isStacked && !isStackTop) {
      // 堆叠非顶层：无圆角
      s.itemStyle.borderRadius = [0, 0, 0, 0];
      return;
    }

    // 非堆叠 或 堆叠顶层：逐数据点判断正负
    const signAt = (d, idx) => {
      if (isStackTop && isStacked) {
        const sum = (stackSums[s.stack] || [])[idx] || 0;
        return sum > 0 ? 1 : sum < 0 ? -1 : 0;
      }
      const val = getVal(d);
      return typeof val === 'number' ? (val > 0 ? 1 : val < 0 ? -1 : 0) : 0;
    };

    const signs = data.map((d, idx) => signAt(d, idx));
    const hasNegative = signs.includes(-1);
    const hasPositive = signs.includes(1);

    if (!hasNegative) {
      // 全正（或 0）：series 级正值圆角
      s.itemStyle.borderRadius = positiveRadius;
      return;
    }
    if (!hasPositive) {
      // 全负：series 级负值圆角
      s.itemStyle.borderRadius = negativeRadius;
      return;
    }

    // 正负混合：series 默认正值圆角，负值数据点逐条覆盖
    s.itemStyle.borderRadius = positiveRadius;
    data.forEach((d, idx) => {
      if (signs[idx] >= 0) return;
      if (typeof d === 'object' && d !== null) {
        if (!d.itemStyle) d.itemStyle = {};
        if (d.itemStyle.borderRadius === undefined) {
          d.itemStyle.borderRadius = negativeRadius;
        }
      } else {
        data[idx] = { value: d, itemStyle: { borderRadius: negativeRadius } };
      }
    });
  });
}
