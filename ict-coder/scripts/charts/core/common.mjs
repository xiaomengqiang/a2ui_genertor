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
 * 规则：当 yAxis 存在 name 时，将该 name 转化为 title.text，
 * title.textStyle 复用 yAxis.nameTextStyle 的样式，
 * title 位置固定为 top=0 / left=0 / padding=[20, 0, 0, grid.left]，
 * 并清空 yAxis.name（避免重复显示）。
 *
 * 仅当 option.title 未设置 text 时转化；用户已写 title.text 则保留不动。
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
  // 用户已写 title.text → 保留用户标题，不转化
  if (isObj(option.title) && option.title.text) return;

  const gridLeft = isObj(option.grid) && !isNilLocal(option.grid.left) ? option.grid.left : 2;
  const title = isObj(option.title) ? option.title : {};
  title.text = targetAxis.name;
  title.top = 0;
  title.left = 0;
  title.padding = [2, 0, 0, gridLeft];
  // 复用轴 nameTextStyle 样式（color / fontSize 等），并固定 fontWeight
  title.textStyle = { ...(isObj(targetAxis.nameTextStyle) ? targetAxis.nameTextStyle : {}) };
  if (title.textStyle.color === undefined) title.textStyle.color = '#777777';
  if (title.textStyle.fontSize === undefined) title.textStyle.fontSize = 12;
  title.textStyle.fontWeight = 'normal';
  option.title = title;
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
