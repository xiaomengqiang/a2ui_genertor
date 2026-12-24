/**
 * 仪表盘 GaugeChart —— 强规范 + 弱规范默认值
 *
 * 规范来源：src/components/GaugeChart/{BaseOption,handleSeries}.js
 * - 轨道/进度条宽度 barWidth（16），进度条 roundCap
 * - 大刻度 splitLine：默认隐藏（a2ui 默认），契约 series 显式 splitLine.show=true 时显示（length 7 / distance 0，有 itemStyle.width 时 length=width / distance=-width）
 * - 刻度数值 axisLabel（distance = barWidth + 6，fontSize 14，fontWeight 400）
 * - 中心主副文本（detail.rich 与 option.title）：字号跟随环形圆盘图规则（主 [48,32,24]、副 [14,12]，按内径 2*innerR*0.8 自适应），主副间隙统一固定为 4
 * - 数据为 0 时进度条 roundCap 关闭（避免 0 值出现圆点）
 */

import {
  getCommonStrongSpec,
  getConditionalStrongSpec,
  getGaugeAxisStrongSpec,
  applyTooltipFormatter,
  pickCenterTextSizes,
  applyCenterTitleLayout,
} from '../core/common.mjs';

/** 半径（'70%' 或数值）→ 外半径 px */
function toOuterRadiusPx(radius, minSide) {
  const r = parseFloat(radius);
  if (!Number.isFinite(r)) return null;
  if (typeof radius === 'string' && radius.includes('%')) {
    return typeof minSide === 'number' && minSide > 0 ? (minSide / 2) * (r / 100) : null;
  }
  return r;
}

/**
 * 获取仪表盘强规范
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'GaugeChart');
  const gaugeAxis = getGaugeAxisStrongSpec(t);
  return {
    ...common,
    _conditional: getConditionalStrongSpec(t, true),
    series: {
      ...gaugeAxis,
      label: {
        color: t.colorLabel,
        fontSize: t.labelFontSize,
      },
    },
  };
}

/**
 * 获取仪表盘弱规范默认值
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段
 */
export function getWeakSpec(t) {
  return {
    series: {
      type: 'gauge',
      startAngle: 225,
      endAngle: -45,
      min: 0,
      max: 100,
      // -1：不分割刻度（a2ui 默认——组件 handleSplitLine 在 splitLine.show=false 时置 splitNumber=-1；
      // 显示刻度线时组件取 4 或用户值，契约 series 显式给 splitNumber 即可覆盖）
      splitNumber: -1,
      radius: '70%',
      center: ['50%', '50%'],
      axisLine: {
        roundCap: true,
        lineStyle: {
          width: t.barWidth,
        },
      },
      progress: {
        show: true,
        roundCap: true,
        width: t.barWidth,
      },
      // 刻度线默认隐藏（a2ui 默认，feature/a2ui/gaugeChart.js: splitLine: { show: false }）；
      // 弱规范 → 契约 series 显式写 splitLine: { show: true } 可开启（与组件一致），length/distance/lineStyle 为开启时的样式
      splitLine: {
        show: false,
        length: 7,
        distance: 0,
        lineStyle: {
          width: 2,
        },
      },
      axisTick: {
        show: false,
        distance: 0,
        length: 10,
        lineStyle: {
          color: 'transparent',
          width: 2,
        },
      },
      axisLabel: {
        distance: t.barWidth + 6,
        fontSize: 14,
        fontWeight: 400,
      },
      pointer: {
        show: false,
        length: 16,
        width: 12,
        offsetCenter: [0, '-108%'],
      },
      title: {
        show: false,
      },
      detail: {
        valueAnimation: true,
        offsetCenter: [0, 0],
      },
    },
  };
}

/**
 * 后处理：
 * 1. 注入 tooltip formatter
 * 2. 中心文本：detail.rich 按直径分级字号/间距，detail.formatter 默认输出「数值 + 名称」
 * 3. 数据值为 0 时关闭进度条 roundCap
 * 4. itemStyle.width 存在时刻度线长度/间距与刻度数值间距跟随（复刻 handleSplitLine）
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 * @param {{width?: number, height?: number}} [ctx] 容器尺寸（px）
 */
export function postProcess(option, t, ctx = {}) {
  applyTooltipFormatter(option, t);
  // 仪表盘不显示图例
  if (option.legend && typeof option.legend === 'object') {
    option.legend.show = false;
  } else {
    option.legend = { show: false };
  }
  if (!option.series || !Array.isArray(option.series)) return;

  const radiusSize = typeof ctx.width === 'number' && typeof ctx.height === 'number'
    ? Math.min(ctx.width, ctx.height)
    : null;

  option.series.forEach((s) => {
    if (!s || s.type !== 'gauge') return;

    // ---- 仪表盘统一不分割刻度：保持 splitNumber = -1 ----
    s.splitNumber = -1;

    // ---- itemStyle.width：进度条/轨道宽度 + 刻度线 + 刻度数值间距跟随 ----
    const width = s.itemStyle && typeof s.itemStyle.width === 'number' ? s.itemStyle.width : null;
    if (width !== null) {
      if (s.progress && (s.progress.width === undefined || s.progress.width === t.barWidth)) s.progress.width = width;
      if (s.axisLine && s.axisLine.lineStyle && (s.axisLine.lineStyle.width === undefined || s.axisLine.lineStyle.width === t.barWidth)) {
        s.axisLine.lineStyle.width = width;
      }
      if (s.splitLine) {
        if (s.splitLine.length === undefined || s.splitLine.length === 7) s.splitLine.length = width;
        if (s.splitLine.distance === undefined || s.splitLine.distance === 0) s.splitLine.distance = -width;
      }
      if (s.axisLabel && (s.axisLabel.distance === undefined || s.axisLabel.distance === t.barWidth + 6)) {
        s.axisLabel.distance = width + 6;
      }
    }

    // ---- 数值为 0：关闭进度条圆角（0 值 roundCap 会渲染成圆点） ----
    const d0 = Array.isArray(s.data) ? s.data[0] : null;
    const value0 = d0 && typeof d0 === 'object' ? d0.value : d0;
    if (value0 === 0 && s.progress && s.progress.roundCap === true) {
      s.progress.roundCap = false;
    }

    // ---- 中心主副文本：统一跟随圆盘图规则（按内径 2*innerR*0.8 选字号，行高 1.1/1.2，主副间隙 0） ----
    const outerR = toOuterRadiusPx(s.radius !== undefined ? s.radius : '70%', radiusSize);
    const barW = (s.progress && typeof s.progress.width === 'number' && s.progress.width > 0)
      ? s.progress.width
      : (s.axisLine && s.axisLine.lineStyle && typeof s.axisLine.lineStyle.width === 'number' && s.axisLine.lineStyle.width > 0
        ? s.axisLine.lineStyle.width
        : t.barWidth);
    const innerR = outerR !== null && outerR > barW ? outerR - barW : null;
    const name0 = d0 && typeof d0 === 'object' && d0.name ? `${d0.name}` : '';
    const mainSample = value0 !== null && value0 !== undefined
      ? `${value0}${s.min === 0 && s.max === 100 ? '%' : ''}`
      : '';
    const { mainSize, subSize } = pickCenterTextSizes(mainSample, name0, innerR);

    s.detail = s.detail || {};
    s.detail.padding = 0;
    s.detail.rich = s.detail.rich || {};
    const rich = s.detail.rich;

    // 数值：主字号 / 紧贴行高 / bolder / 底部对齐 / 零间隙
    rich.value = rich.value || {};
    if (rich.value.fontSize === undefined) rich.value.fontSize = mainSize;
    rich.value.lineHeight = rich.value.fontSize;
    if (rich.value.fontWeight === undefined) rich.value.fontWeight = 'bolder';
    if (rich.value.verticalAlign === undefined) rich.value.verticalAlign = 'bottom';
    rich.value.padding = [0, 0, 0, 0];

    // 名称：副字号 / 紧贴行高 / normal / 与主文本间隙统一为 4
    rich.name = rich.name || {};
    if (rich.name.fontSize === undefined) rich.name.fontSize = subSize;
    rich.name.lineHeight = rich.name.fontSize;
    if (rich.name.fontWeight === undefined) rich.name.fontWeight = 'normal';
    rich.name.padding = [4, 0, 0, 0];

    // 单位：副字号 / 底部对齐（补偿大字号数字下伸留白，使单位与数字底部视觉平齐）
    rich.unit = rich.unit || {};
    if (rich.unit.fontSize === undefined) rich.unit.fontSize = subSize;
    if (rich.unit.verticalAlign === undefined) rich.unit.verticalAlign = 'bottom';
    if (rich.unit.padding === undefined) {
      const unitBottomPad = Math.max(2, Math.round((mainSize - subSize) * 0.15));
      rich.unit.padding = [0, 0, unitBottomPad, 2];
    }

    // 默认 formatter：数值 + 名称（名称以字面量内嵌，函数自包含可序列化）
    if (s.detail.formatter === undefined) {
      const nameLiteral = JSON.stringify(name0);
      // eslint-disable-next-line no-new-func
      s.detail.formatter = new Function('value', `
        if (Number.isFinite(value)) {
          return '{value|' + value + '}\\n{name|' + ${nameLiteral} + '}';
        }
        return '{name|' + ${nameLiteral} + '}';
      `);
    }
  });

  // ---- option.title 中心主副标题：字号/粗细/单位样式/4px 间隙与 detail.rich 形态完全一致 ----
  const firstGauge = option.series.find((s) => s && s.type === 'gauge');
  if (firstGauge && option.title && !Array.isArray(option.title) && option.title.show !== false
    && (option.title.text || option.title.subtext)) {
    const outerR = toOuterRadiusPx(firstGauge.radius !== undefined ? firstGauge.radius : '70%', radiusSize);
    const barW = (firstGauge.progress && typeof firstGauge.progress.width === 'number' && firstGauge.progress.width > 0)
      ? firstGauge.progress.width
      : (firstGauge.axisLine && firstGauge.axisLine.lineStyle && typeof firstGauge.axisLine.lineStyle.width === 'number'
        ? firstGauge.axisLine.lineStyle.width
        : t.barWidth);
    const innerR = outerR !== null && outerR > barW ? outerR - barW : null;
    applyCenterTitleLayout(option, firstGauge.center || ['50%', '50%'], innerR, ctx, 4);

    // 对齐 detail.rich：主数字加粗、紧贴行高；若为「数值+单位」形态则拆为 {value|...}{unit|...} 保持单位副字号底对齐
    const ts = option.title.textStyle || (option.title.textStyle = {});
    const ss = option.title.subtextStyle || (option.title.subtextStyle = {});
    const mainSize = ts.fontSize || 24;
    const subSize = ss.fontSize || 12;
    ts.fontWeight = 'bolder';
    ts.lineHeight = mainSize;
    ss.lineHeight = subSize;
    if (typeof option.title.text === 'string' && !/\{value\|/.test(option.title.text)) {
      const m = /^([+-]?\d[\d,]*(?:\.\d+)?)\s*([^\d\s].*)$/.exec(option.title.text.trim());
      if (m) {
        const unitBottomPad = Math.max(2, Math.round((mainSize - subSize) * 0.15));
        option.title.text = `{value|${m[1]}}{unit|${m[2]}}`;
        ts.rich = {
          value: {
            color: t.colorCenterValue,
            fontSize: mainSize,
            lineHeight: mainSize,
            fontWeight: 'bolder',
            verticalAlign: 'bottom',
            padding: [0, 0, 0, 0],
          },
          unit: {
            color: t.colorCenterUnit,
            fontSize: subSize,
            verticalAlign: 'bottom',
            padding: [0, 0, unitBottomPad, 2],
          },
        };
      }
    }
    // 行高紧贴后按新高度重算垂直居中 top
    if (typeof ctx.height === 'number' && ctx.height > 0 && option.title.textVerticalAlign === 'top') {
      const cyRaw = (firstGauge.center || ['50%', '50%'])[1];
      const cy = typeof cyRaw === 'string' && cyRaw.includes('%') ? (parseFloat(cyRaw) / 100) * ctx.height : Number(cyRaw);
      if (Number.isFinite(cy)) {
        const hasMain = Boolean(option.title.text);
        const hasSub = Boolean(option.title.subtext);
        const textH = (hasMain ? mainSize : 0) + (hasSub ? subSize : 0) + (hasMain && hasSub ? 4 : 0);
        option.title.top = Math.round((cy - textH / 2) * 10) / 10;
      }
    }
    // 已使用 option.title 表达中心主副标题时，默认关闭 detail 避免中心文本重叠
    if (firstGauge.detail && firstGauge.detail.show === undefined) {
      firstGauge.detail.show = false;
    }
  }
}
