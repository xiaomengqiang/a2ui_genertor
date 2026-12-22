/**
 * 雷达图 RadarChart —— 强规范 + 弱规范默认值
 *
 * 规范来源：src/components/RadarChart/{BaseOption,handleSeries}.js
 * - 雷达坐标系：circle 形态、splitNumber 4、axisNameGap 15、splitArea/axisTick/axisLabel 隐藏
 * - 系列：symbolSize 次级（6）、线宽 2、面积 0.15、hover 面积 0.3
 * - 每个 data 项注入 emphasis.itemStyle.borderColor（按数据序从色板轮取，hover 圆点描边）
 */

import { getCommonStrongSpec, getConditionalStrongSpec, getRadarStrongSpec } from '../core/common.mjs';

/**
 * 获取雷达图强规范
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'RadarChart');
  return {
    ...common,
    _conditional: getConditionalStrongSpec(t),
    radar: getRadarStrongSpec(t),
    series: {
      label: {
        color: t.colorLabel,
        fontSize: t.labelFontSize,
      },
    },
  };
}

/**
 * 获取雷达图弱规范默认值
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段
 */
export function getWeakSpec(t) {
  return {
    radar: {
      center: ['50%', '50%'],
      radius: '50%',
      shape: 'circle',
      splitNumber: 4,
      axisNameGap: 15,
      axisTick: {
        show: false,
      },
      axisLabel: {
        show: false,
      },
      splitArea: {
        show: false,
      },
    },
    series: {
      symbolSize: t.symbolSizeSecondary,
      itemStyle: {
        borderWidth: t.symbolBorderWidthNone,
        borderColor: t.colorNone,
      },
      lineStyle: {
        width: t.lineWidth,
      },
      areaStyle: {
        opacity: 0.15,
      },
      emphasis: {
        focus: 'none',
        areaStyle: {
          opacity: 0.3,
        },
        itemStyle: {
          color: t.symbolFillHover,
          borderWidth: t.symbolBorderWidth,
        },
      },
    },
  };
}

/**
 * 注入雷达专用 tooltip formatter（自包含，维度名/token 色以字面量内嵌，可序列化）
 *
 * 复刻组件库 RadarChart/handleOptipn.js handleFormatter：
 * - 标题 = params.data.name（series.data.name），margin-bottom 4 + 标题色 token
 * - 正文 = 每个维度一行（radar.indicator[n]: series.data.value[n]）：
 *   圆点 8px border-radius 5px + 维度名 min-width 60 / font-size 12 + 数值 font-size 14，行距 4
 * - 缺省值 checkValue：val || val===0 ? val : '-'
 * - 全内联样式，产物不依赖页面 CSS；不挂 __huiBundleFormatter 标记，client 不替换
 * 仅当用户未设置 formatter 时注入。
 *
 * @param {object} option 已经过强规范覆盖后的 option
 * @param {object} t theme token
 */
function injectRadarTooltipFormatter(option, t) {
  if (!option.tooltip) return;
  if (option.tooltip.formatter !== undefined) return; // 用户已设 formatter，保留
  const radarOpt = Array.isArray(option.radar) ? option.radar[0] : option.radar;
  const dims = radarOpt && Array.isArray(radarOpt.indicator)
    ? radarOpt.indicator.map((i) => (i && i.name !== undefined ? `${i.name}` : ''))
    : [];
  const dotSize = t.legendCircleItemSize; // 圆点尺寸（8px）
  const iconGap = t.tipIconGap; // 圆点与名称间距（8px）
  const titleColor = t.colorSubTitle; // 标题色
  option.tooltip.formatter = new Function('params', `
    var esc = function (v) {
      return String(v).replace(/[&<>"']/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[ch];
      });
    };
    var dims = ${JSON.stringify(dims)};
    var p = params && Array.isArray(params) ? params[0] : params;
    if (!p) return '';
    var d = p.data || {};
    var dataName = d.name !== undefined ? d.name : p.name;
    var rawVal = d.value !== undefined ? d.value : p.value;
    var vals = Array.isArray(rawVal) ? rawVal : (rawVal !== undefined && rawVal !== null ? [rawVal] : []);
    var color = p.color || 'transparent';
    var html = '<div class="hui-charts-tooltip-title" style="margin-bottom:4px;color:${titleColor};">' + esc(dataName) + '</div>';
    var len = Math.max(dims.length, vals.length);
    for (var i = 0; i < len; i++) {
      var v = vals[i];
      if (!(v || v === 0)) v = '-';
      var mb = (i + 1 === len) ? '' : 'margin-bottom:4px;';
      html += '<div class="hui-charts-tooltip-item" style="' + mb + '">'
        + '<div style="display:inline-block;vertical-align:middle;">'
        + '<span style="display:inline-block;width:${dotSize}px;height:${dotSize}px;margin-right:${iconGap}px;border-radius:5px;background-color:' + esc(color) + ';"></span>'
        + '<span style="display:inline-block;margin-right:8px;min-width:60px;font-size:12px">' + esc(dims[i] || '') + '</span>'
        + '</div>'
        + '<span style="font-size:14px;">' + esc(v) + '</span>'
        + '</div>';
    }
    return html;
  `);
}

/**
 * 后处理：
 * 1. 注入雷达专用 tooltip formatter（标题 = series.data.name，正文逐维度 indicator[n]: value[n]，内联样式自包含）
 * 2. 每个雷达数据项注入 emphasis.itemStyle.borderColor（按数据序从色板轮取，
 *    与系列配色一致，复刻 setEmphasisItemStyleBorderColor；仅未设置时填入）
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 */
export function postProcess(option, t) {
  injectRadarTooltipFormatter(option, t);
  if (!option.series || !Array.isArray(option.series)) return;

  let dataIdx = 0;
  option.series.forEach((s) => {
    if (!s || s.type !== 'radar' || !Array.isArray(s.data)) return;
    s.data.forEach((d) => {
      const idx = dataIdx++;
      if (!d || typeof d !== 'object') return;
      if (d.emphasis && d.emphasis.itemStyle && d.emphasis.itemStyle.borderColor !== undefined) return;
      d.emphasis = d.emphasis || {};
      d.emphasis.itemStyle = d.emphasis.itemStyle || {};
      d.emphasis.itemStyle.borderColor = t.colorGroup[idx % t.colorGroup.length];
    });
  });
}
