/**
 * 公共强规范 —— 所有图表共有的强制规范项
 *
 * 分为两类：
 * - 无条件强规范：color、tooltip —— 图表基本组件，总是需要
 * - 条件强规范：legend、dataZoom、visualMap、toolbox、title —— 仅当 option 中已存在时才覆盖样式
 */

import { tooltipFormatter } from './tooltip.mjs';

// trigger 为 item 的图表类型（其余为 axis）
const ITEM_TRIGGER_CHARTS = [
  'PieChart', 'GaugeChart', 'RadarChart', 'FunnelChart',
  'LiquidfillChart', 'PolarBarChart',
  'SunburstChart', 'BulletChart', 'HeatMapChart',
  'WordCloudChart', 'AssembleBubbleChart', 'ProcessChart',
];

/**
 * 获取 tooltip 强规范（根据 chartName 区分 trigger/axisPointer）
 * @param {object} t theme token
 * @param {string} chartName 图表名称
 * @returns {object} tooltip 强规范
 */
function getTooltipStrongSpec(t, chartName) {
  const isItemTrigger = ITEM_TRIGGER_CHARTS.includes(chartName);
  const isBar = chartName === 'BarChart';

  return {
    trigger: isItemTrigger ? 'item' : 'axis',
    triggerOn: 'mousemove',
    confine: true,
    borderRadius: t.containerBoderRadius,
    borderWidth: t.borderWidthNone,
    padding: t.paddingLG,
    backgroundColor: t.colorBgContainerSecondary,
    className: 'hui-charts-tooltip-container',
    textStyle: {
      color: t.colorLabel,
      fontSize: t.textFontSize,
    },
    extraCssText: `box-shadow:0 ${t.shadowOffsetYContainer}px ${t.shadowBlurContainer}px 0 ${t.colorShadowContainer};`,
    axisPointer: {
      z: 0,
      type: isBar ? 'shadow' : 'line',
      ...(isBar ? {} : {
        lineStyle: {
          type: t.axisPointerLineType,
          width: t.axisPointerLineWidth,
          color: t.colorAxisPointerLine,
        },
      }),
      shadowStyle: {
        color: t.colorShadowHover,
      },
    },
    // 自定义 formatter 由 postProcess 注入（仅当 LLM 未设时）
    // formatter: (params) => tooltipFormatter(params, t, { hideEmpty: undefined }),
  };
}

/**
 * 获取无条件公共强规范（总是注入/覆盖）
 * @param {object} t theme token
 * @param {string} chartName 图表名称（用于区分 tooltip trigger）
 * @returns {object} 强规范 option 片段
 */
export function getCommonStrongSpec(t, chartName) {
  return {
    // 提示框 tooltip（容器层 + 自定义 formatter）
    tooltip: getTooltipStrongSpec(t, chartName),
  };
}

/**
 * 公共 tooltip 后处理：仅当 LLM 未提供 formatter 时，注入与组件库一致的 tooltip formatter
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 */
export function applyTooltipFormatter(option, t) {
  if (!option.tooltip) return;
  if (option.tooltip.formatter !== undefined) return; // 用户已设 formatter，保留
  const fn = (params) => tooltipFormatter(params, t, { hideEmpty: undefined });
  fn.__huiBundleFormatter = true; // 标记：client 据此识别并替换为可移植版
  option.tooltip.formatter = fn;
}

/**
 * 获取条件强规范（仅当 option 中已存在对应字段时才覆盖样式，不存在则不注入）
 * @param {object} t theme token
 * @param {boolean} isPolar 是否为极坐标图表（饼图/仪表盘），使用中心标题 token
 * @returns {object} 条件强规范 option 片段
 */
export function getConditionalStrongSpec(t, isPolar = false) {
  return {
    // 图例 legend —— 原option有legend才覆盖样式（含show:false时保留不显示）
    // 位置强规范：top 2 / right 6 / left 'auto'
    legend: {
      top: 2,
      right: 6,
      left: 'auto',
      textStyle: {
        color: t.colorLegendName,
        fontSize: t.subtextFontSize,
        padding: [t.containerGap - 1, 0, 0, t.legendTextAndIconSpace],
      },
      itemGap: t.legendSpace,
      itemWidth: t.legendItemSize * 6,
      itemHeight: t.legendCircleItemSize,
      inactiveColor: t.colorIconInactive,
      inactiveBorderColor: t.colorNone,
      inactiveBorderWidth: t.borderWidthNone,
      borderWidth: t.borderWidthNone,
      itemStyle: {
        borderWidth: t.borderWidthNone,
      },
      pageTextStyle: {
        color: t.colorLabel,
      },
      pageIconColor: t.colorIcon,
      pageIconInactiveColor: t.colorIconInactive,
      padding: t.paddingNone,
    },

    // 数据缩放器 dataZoom —— 用户主动开启时才覆盖手柄/背景等样式
    dataZoom: {
      borderColor: t.colorZoomBorder,
      borderRadius: 0,
      backgroundColor: t.colorZoomBg,
      fillerColor: t.colorZoomFill,
      handleSize: '68%',
      handleIcon: 'path://M0 0 L5 0 L5 12 L0 12 L0 0 Z',
      showDetail: false,
      brushSelect: false,
      moveHandleSize: '0',
      handleStyle: {
        color: t.colorZoomHandle,
        shadowColor: t.colorShadowHandle,
        shadowBlur: t.shadowBlurHandle,
        shadowOffsetX: 0,
        shadowOffsetY: t.shadowOffsetYHandle,
        opacity: 1,
        borderColor: t.colorZoomHandleBorder,
        borderWidth: 6,
        borderJoin: 'round',
      },
      emphasis: {
        handleStyle: {
          color: t.colorZoomHandle,
          borderColor: t.colorZoomHandleBorder,
        },
      },
      dataBackground: {
        lineStyle: {
          width: t.zoomDataAreaBorderWidth,
          color: t.colorZoomDataAreaBorder,
          join: 'round',
          cap: 'round',
        },
        areaStyle: {
          opacity: 1,
          color: t.colorZoomDataAreaFill,
        },
      },
      selectedDataBackground: {
        lineStyle: {
          width: t.zoomDataAreaBorderWidth,
          color: t.colorZoomSelectDataAreaBorder,
        },
        areaStyle: {
          opacity: 1,
          color: t.colorZoomSelectDataAreaFill,
        },
      },
    },

    // 工具箱 toolbox —— 用户配置时才覆盖提示样式
    toolbox: {
      tooltip: {
        borderRadius: t.containerBoderRadius,
        textStyle: {
          color: t.colorLabel,
          fontSize: t.textFontSize,
        },
        borderWidth: t.borderWidthNone,
        padding: t.paddingLG,
        backgroundColor: t.colorBgContainerSecondary,
        extraCssText: `box-shadow:0 ${t.shadowOffsetYContainer}px ${t.shadowBlurContainer}px 0 ${t.colorShadowContainer};`,
      },
    },

    // 视觉映射 visualMap —— 用户配置时才覆盖文本样式
    visualMap: {
      textStyle: {
        color: t.colorLabel,
        fontSize: t.labelFontSize,
      },
    },

    // 标题 title —— 用户配置时才覆盖文字样式
    // 极坐标图表（饼图/仪表盘）使用中心标题，top/left 由 postProcess 根据图例位置动态设置
    title: isPolar ? {
      textAlign: 'center',
      itemGap: t.centerTitleSpace,
      textStyle: {
        color: t.colorCenterValue,
        fontSize: 48,
        fontWeight: 'normal',
      },
      subtextStyle: {
        color: t.colorCenterName,
        fontSize: t.centerNameFontSize,
      },
    } : {
      // 位置强规范：[20, 0, 0, left]，left 与 grid.left 对齐（grid.left = 2）
      top: 20,
      left: 2,
      itemGap: t.centerTitleSpace,
      textStyle: {
        color: t.colorTitle,
        fontSize: t.titleFontSize,
      },
      subtextStyle: {
        color: t.colorSubTitle,
        fontSize: t.subtitleFontSize,
      },
    },
  };
}

/**
 * 折线图/柱状图：yAxis.name 转化为 title
 *
 * 规则：当 yAxis（横向柱图为 xAxis）存在 name 时，将该 name 转化为轴单位 title（复用轴 nameTextStyle，字号 12），
 * 并清空轴 name（避免重复显示）：
 * - 若 option.title 无 text：直接生成单个 title（top=0 / left=0 / padding=[2, 0, 0, grid.left]）；
 * - 若 option.title 已有主标题（单对象或数组）：保留原有 title，将轴 name 转为另一个 title 合并为数组，
 *   自动置于主标题下方并抬高 grid.top 避免重叠。
 *
 * @param {object} option 已经过强规范覆盖后的 option（grid 已就位）
 */
export function applyYAxisNameToTitle(option) {
  const isObj = (v) => Object.prototype.toString.call(v) === '[object Object]';
  const yAxis = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis;
  const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
  // 横向柱图（yAxis 为类目轴、xAxis 为值轴）时迁移 xAxis.name，避免被 grid.right: 2 裁切在视口外
  const isHorizontal = isObj(yAxis) && yAxis.type === 'category';
  const targetAxis = isHorizontal ? xAxis : yAxis;
  if (!isObj(targetAxis) || typeof targetAxis.name !== 'string' || !targetAxis.name.trim()) return;

  const axisName = targetAxis.name.trim();
  const gridObj = Array.isArray(option.grid) ? option.grid[0] : option.grid;
  const gridLeft = isObj(gridObj) && !isNilLocal(gridObj.left) ? gridObj.left : 2;
  const unitTextStyle = { ...(isObj(targetAxis.nameTextStyle) ? targetAxis.nameTextStyle : {}) };
  if (unitTextStyle.color === undefined) unitTextStyle.color = '#777777';
  if (unitTextStyle.fontSize === undefined) unitTextStyle.fontSize = 12;
  unitTextStyle.fontWeight = 'normal';

  const existingTitles = Array.isArray(option.title)
    ? option.title.filter((it) => isObj(it) && (it.text || it.subtext))
    : (isObj(option.title) && (option.title.text || option.title.subtext) ? [option.title] : []);

  if (existingTitles.length === 0) {
    const title = isObj(option.title) ? option.title : {};
    title.text = axisName;
    title.top = 0;
    title.left = 0;
    title.padding = [2, 0, 0, gridLeft];
    title.textStyle = unitTextStyle;
    option.title = title;
    targetAxis.name = '';
    return;
  }

  // 幂等保护：已存在同名 title 时仅清空轴 name，不重复追加
  if (existingTitles.some((it) => String(it.text || '').trim() === axisName)) {
    targetAxis.name = '';
    return;
  }

  // 计算已有主标题占据的底部位置，将轴单位 title 放在其下方并抬高 grid.top 防止重叠
  let maxTitleBottom = 0;
  for (const tItem of existingTitles) {
    const tTop = typeof tItem.top === 'number' ? tItem.top : 0;
    const mainFs = (tItem.textStyle && typeof tItem.textStyle.fontSize === 'number') ? tItem.textStyle.fontSize : 20;
    const subFs = tItem.subtext
      ? ((tItem.subtextStyle && typeof tItem.subtextStyle.fontSize === 'number') ? tItem.subtextStyle.fontSize : 14)
      : 0;
    const gap = tItem.subtext ? (typeof tItem.itemGap === 'number' ? tItem.itemGap : 8) : 0;
    maxTitleBottom = Math.max(maxTitleBottom, tTop + mainFs + gap + subFs);
  }
  const unitTop = Math.round(maxTitleBottom + 8);
  const axisUnitTitle = {
    text: axisName,
    top: unitTop,
    left: 0,
    padding: [2, 0, 0, gridLeft],
    textStyle: unitTextStyle,
  };

  option.title = [...existingTitles, axisUnitTitle];
  if (isObj(gridObj)) {
    const minGridTop = unitTop + Math.max(24, (unitTextStyle.fontSize || 12) + 14);
    const curGridTop = typeof gridObj.top === 'number' ? gridObj.top : 32;
    if (curGridTop < minGridTop) gridObj.top = minGridTop;
  }
  targetAxis.name = '';
}

function isNilLocal(v) { return v === null || v === undefined; }

/**
 * 获取直角坐标系强规范（xAxis / yAxis）
 * @param {object} t theme token
 * @param {'xAxis'|'yAxis'} axisName
 * @returns {object} 单个坐标轴的强规范
 */
export function getRectAxisStrongSpec(t, axisName) {
  const prefix = axisName === 'xAxis' ? 'xAxis' : 'yAxis';
  // xAxis 和 yAxis 在 hdesign 中使用同一套 token，前缀仅用于语义区分
  return {
    axisLine: {
      lineStyle: {
        color: t.colorAxisLine,
        width: t.axisLineWidth,
        type: t.axisLineType,
      },
    },
    axisTick: {
      length: t.axisTickLineLength,
      lineStyle: {
        color: t.colorAxisTickLine,
        width: t.axisTickLineWidth,
        type: t.axisTickLineType,
      },
    },
    splitLine: {
      lineStyle: {
        color: t.colorAxisSplitLine,
        width: t.axisSplitLineWidth,
        type: t.axisSplitLineType,
      },
    },
    axisLabel: {
      color: t.colorAxisLabel,
      fontSize: t.subtextFontSize,
    },
    nameTextStyle: {
      color: t.colorTextName,
      fontSize: t.subtextFontSize,
    },
    nameGap: t.axisNameSpace,
  };
}

/**
 * 获取雷达坐标轴强规范
 * @param {object} t theme token
 * @returns {object} radar 强规范
 */
export function getRadarStrongSpec(t) {
  return {
    axisLine: {
      lineStyle: {
        color: t.colorAxisLine,
        width: t.axisLineWidthSecondary,
        type: t.axisLineType,
      },
    },
    axisTick: {
      lineStyle: {
        color: t.colorAxisTickLine,
        width: t.axisTickLineWidth,
        type: t.axisTickLineType,
      },
    },
    splitLine: {
      lineStyle: {
        color: t.colorAxisSplitLineSecondary,
        width: t.axisSplitLineWidth,
        type: t.axisSplitLineTypeSecondary,
      },
    },
    axisLabel: {
      color: t.colorAxisLabel,
      fontSize: t.subtextFontSize,
    },
    axisName: {
      color: t.colorTextName,
      fontSize: t.subtextFontSize,
    },
  };
}

/**
 * 获取仪表盘坐标轴强规范
 * @param {object} t theme token
 * @returns {object} 仪表盘 series 强规范
 */
export function getGaugeAxisStrongSpec(t) {
  return {
    axisLine: {
      lineStyle: {
        color: [[1, t.colorPlaceholder]],
      },
    },
    splitLine: {
      lineStyle: {
        color: t.colorAxisTickLine,
      },
    },
    axisLabel: {
      color: t.colorTextName,
      fontSize: t.subtextFontSize,
    },
    title: {
      color: t.colorCenterName,
    },
    detail: {
      color: t.colorCenterValue,
      rich: {
        value: {
          color: t.colorCenterValue,
        },
        name: {
          color: t.colorCenterName,
        },
        unit: {
          color: t.colorCenterUnit,
        },
      },
    },
  };
}

const CENTER_MAIN_FONT_SIZES = [64, 48, 32, 24];
const CENTER_SUB_FONT_SIZES = [16, 14, 12];

function measureCenterTextWidth(text, fontSize) {
  if (!text) return 0;
  let w = 0;
  for (const ch of String(text)) {
    w += ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.55;
  }
  return w;
}

function pickCenterFontSize(text, scale, availableW, fallback) {
  if (!text || availableW == null) return fallback;
  for (const size of scale) {
    if (measureCenterTextWidth(text, size) <= availableW) return size;
  }
  return scale[scale.length - 1];
}

/**
 * 环形图 / 仪表盘共用的中心主副文本字号与行高计算规则：
 * - 主文本字号档位 [64, 48, 32, 24]（行高 1.1），副文本字号档位 [16, 14, 12]（行高 1.2）
 * - 按内环可用宽度 2 * innerR * 0.8 从大到小选取不溢出的最大字号；无尺寸时回退 24 / 12
 */
export function pickCenterTextSizes(mainText, subText, innerR) {
  const availableW = typeof innerR === 'number' && innerR > 0 ? 2 * innerR * 0.8 : null;
  const mainSize = pickCenterFontSize(mainText, CENTER_MAIN_FONT_SIZES, availableW, 24);
  const subSize = pickCenterFontSize(subText, CENTER_SUB_FONT_SIZES, availableW, 12);
  return {
    mainSize,
    subSize,
    mainLineH: Math.round(mainSize * 1.1),
    subLineH: Math.round(subSize * 1.2),
  };
}

/**
 * 环形图 / 仪表盘共用的 option.title 中心主副标题排版（字号、行高、间隙 0、居中定位）
 */
export function applyCenterTitleLayout(option, center, innerR, ctx = {}, itemGap = 0) {
  if (!option.title || !Array.isArray(center) || center.length < 2) return;
  const [cxRaw, cyRaw] = center;
  const hasSize = typeof ctx.width === 'number' && ctx.width > 0
    && typeof ctx.height === 'number' && ctx.height > 0;
  const { mainSize, subSize, mainLineH, subLineH } = pickCenterTextSizes(
    option.title.text,
    option.title.subtext,
    innerR
  );

  if (!option.title.textStyle) option.title.textStyle = {};
  option.title.textStyle.fontSize = mainSize;
  option.title.textStyle.lineHeight = mainLineH;

  if (!option.title.subtextStyle) option.title.subtextStyle = {};
  option.title.subtextStyle.fontSize = subSize;
  option.title.subtextStyle.lineHeight = subLineH;

  // 主副标题间隙由调用方指定（环形饼图默认 0，仪表盘为 4），去掉 ECharts 默认 5px padding 避免居中偏移
  option.title.itemGap = itemGap;
  option.title.padding = 0;

  if (hasSize) {
    const toPxX = (v) => (typeof v === 'string' && v.includes('%') ? (parseFloat(v) / 100) * ctx.width : v);
    const toPxY = (v) => (typeof v === 'string' && v.includes('%') ? (parseFloat(v) / 100) * ctx.height : v);
    const cx = toPxX(cxRaw);
    const cy = toPxY(cyRaw);

    if (typeof cx === 'number' && typeof cy === 'number') {
      const hasMain = Boolean(option.title.text);
      const hasSub = Boolean(option.title.subtext);
      const textH = (hasMain ? mainLineH : 0) + (hasSub ? subLineH : 0) + (hasMain && hasSub ? itemGap : 0);

      option.title.left = typeof cxRaw === 'string' && cxRaw.includes('%') ? cxRaw : cx;
      option.title.textAlign = 'center';
      option.title.textVerticalAlign = 'top';
      option.title.top = Math.round((cy - textH / 2) * 10) / 10;
    }
  } else {
    option.title.left = cxRaw;
    option.title.textAlign = 'center';
    option.title.top = cyRaw === '50%' ? 'middle' : cyRaw;
    option.title.textVerticalAlign = 'middle';
  }
}
