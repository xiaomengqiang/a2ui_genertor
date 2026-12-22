/**
 * 进度图 ProcessChart —— 横向进度条（基础形态）
 *
 * 规范来源：src/components/ProcessChart/{BaseOption,handleSeries,handleOption,handleData}.js
 *
 * 数据契约（LLM 只写业务语义，结构由 postProcess 组装）：
 *   {
 *     data: [{ name: 'CPU使用率', value: 72 }, ...],   // 必填
 *     unit: '%',                // 可选，默认 '%'；'' 表示无单位
 *     max: 100,                 // 可选，满刻度（默认 100）
 *     state: { error: 90, warning: 70 },  // 可选，阈值→状态色（error/warning/subwarning/success）
 *     markLine: { value: 60 },  // 可选，阈值标线（数字或 '80%'；status 默认 success）
 *   }
 *
 * postProcess 将契约展开为组件库一致的三系列结构：
 *   seriesName 系列（透明占位柱 + 左上名称标签）
 *   background 系列（满刻度轨道 + 右上「数值+单位」标签）
 *   data 系列（实际进度，zlevel 2，逐条按色板/状态色着色）
 *   markLine 系列（scatter roundRect 阈值标线，可选）
 * 轴全部隐藏：yAxis 类目（inverse）、xAxis 数值（max dataMax），grid containLabel false。
 */

import { getCommonStrongSpec, getConditionalStrongSpec } from '../core/common.mjs';

/** 状态键 → 语义色 token（组件库 getThemeStateColorGroup） */
function stateColorOf(state, t) {
  const cs = t.colorState || {};
  switch (state) {
    case 'error': return cs.colorError;
    case 'warning': return cs.colorAlert;
    case 'subwarning': return cs.colorWarning;
    case 'success': return cs.colorSuccess;
    default: return undefined;
  }
}

/** state 契约 → 按阈值升序的 [{state, value}]（组件库 getStateList） */
function getStateList(state) {
  const list = [];
  for (const k of Object.keys(state)) {
    list.push({ state: k, value: state[k] });
  }
  list.sort((a, b) => a.value - b.value);
  return list;
}

/** 按阈值区间取状态色（左闭右开：低于最小阈值为 success，命中或超过最大阈值为 max.state） */
function getStateBarColor(value, stateList, t) {
  const cs = t.colorState || {};
  const min = stateList[0];
  const max = stateList[stateList.length - 1];
  if (value < min.value) return cs.colorSuccess;
  if (value >= max.value) return stateColorOf(max.state, t);
  let matched = min;
  for (let i = 0; i < stateList.length; i++) {
    if (value >= stateList[i].value) matched = stateList[i];
    else break;
  }
  return stateColorOf(matched.state, t);
}

/** markLine 阈值解析：数字 / '80%' / 缺省取满刻度一半（保留 0 值） */
function getMarkValue(value, maxValue) {
  if (value === undefined || value === null || value === '') return maxValue / 2;
  if (typeof value === 'string') {
    return value.endsWith('%') ? maxValue * (parseFloat(value) / 100) : parseInt(value, 10);
  }
  return value;
}

/** 标线颜色：进度条压过标线时用白色，否则状态色/自定义色（组件库 getMarkColor） */
function getMarkColor(dataValue, markVal, markLine, t) {
  if (dataValue && dataValue > markVal) return '#FFFFFF';
  if (markLine.color) return markLine.color;
  return stateColorOf(markLine.status || 'success', t);
}

/** 文本宽度估算：全角 ≈ fontSize，半角 ≈ 0.6 × fontSize（替代 canvas getTextWidth） */
function measureText(str, fontSize) {
  if (!str) return 0;
  let w = 0;
  for (const ch of String(str)) {
    w += ch.charCodeAt(0) > 255 ? fontSize : fontSize * 0.6;
  }
  return w;
}

/**
 * 获取进度图强规范（结构全部由 postProcess 组装，此处仅公共项）
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'ProcessChart');
  return {
    ...common,
    _conditional: getConditionalStrongSpec(t),
  };
}

/**
 * 获取进度图弱规范默认值（结构化的 series/axis/grid 由 postProcess 按契约组装）
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段
 */
export function getWeakSpec() {
  return {};
}

/**
 * 后处理：数据契约 → 组件库一致的进度图结构
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 * @param {{width?: number, height?: number}} [ctx] 容器尺寸（px），名称标签截断宽度换算
 */
export function postProcess(option, t, ctx = {}) {
  // tooltip：item 触发 + 无指示器（组件库 handleTooltip）
  if (option.tooltip) {
    option.tooltip.trigger = 'item';
    option.tooltip.axisPointer = { type: 'none' };
  }

  // 幂等回灌检测：已展开的三系列结构不重组（applyAndReport 校对已有配置场景）
  const head = option.series && option.series[0];
  if (head && head.name === 'seriesName' && option.series.length >= 3) return;
  if (!option.series || !Array.isArray(option.series)) return;

  // ---- 契约提取 ----
  const raw = Array.isArray(option.data) ? option.data : (option.series[0] && option.series[0].data);
  if (!Array.isArray(raw) || raw.length === 0) return;

  const items = raw.map((it) => {
    const isObj = it !== null && typeof it === 'object';
    return {
      name: isObj ? (it.name !== undefined ? `${it.name}` : '') : '',
      value: isObj ? it.value : it,
    };
  });
  const values = items.map((it) => it.value);
  const names = items.map((it) => it.name);

  const unit = option.unit !== undefined ? option.unit : '%';
  const maxNum = Number(option.max);
  const maxValue = option.max !== undefined && Number.isFinite(maxNum) && maxNum > 0 ? maxNum : 100;
  const stateList = option.state && typeof option.state === 'object' ? getStateList(option.state) : null;
  const markLine = option.markLine;

  // ---- 每条进度的颜色：状态色优先，否则色板轮取（组件库 getBarColor） ----
  const colors = items.map((it, i) => {
    if (stateList && stateList.length) {
      return getStateBarColor(it.value, stateList, t);
    }
    return t.colorGroup[i % t.colorGroup.length];
  });

  const barWidth = t.barWidth;
  const fontSize = t.textFontSize;
  // 名称与数值标签统一在柱上方：offset = fontSize + 8（组件库 getOffsetY）
  const offset = fontSize + 8;

  // ---- 名称标签截断宽度：容器宽 - 数值区宽 - 16 间隙（组件库 setNameSeriesWidth） ----
  let nameWidth;
  if (typeof ctx.width === 'number' && ctx.width > 0) {
    let maxLen = 0;
    values.forEach((v) => {
      const len = v !== null && v !== undefined && v !== '' ? `${v}`.length : 0;
      if (len >= maxLen) maxLen = len;
    });
    const valueWidth = measureText('8'.repeat(maxLen) + unit, fontSize);
    const domWidth = ctx.width; // grid left/right 各 0
    nameWidth = Math.max(60, domWidth - valueWidth - 16);
  }

  // ---- ① seriesName 系列：透明占位柱 + 左上名称标签 ----
  const nameSeries = {
    name: 'seriesName',
    type: 'bar',
    barWidth,
    barGap: '-100%',
    silent: true,
    label: {
      show: true,
      color: t.colorLabelSecondary,
      position: [0, -offset],
      fontSize,
      overflow: 'truncate',
      formatter: function (params) {
        const n = params.name;
        return n === 'null' || n === 'undefined' || n === undefined || n === '' ? '' : n;
      },
    },
    data: items.map(() => 0),
  };
  if (nameWidth !== undefined) nameSeries.label.width = nameWidth;

  // ---- ② background 系列：满刻度轨道 + 右上「数值+单位」标签 ----
  const bgSeries = {
    name: 'background',
    type: 'bar',
    barWidth,
    barGap: '-100%',
    itemStyle: {
      color: t.colorPlaceholder,
      borderRadius: t.borderRadius,
    },
    cursor: 'auto',
    emphasis: {
      disabled: true,
    },
    label: {
      distance: 0,
      show: true,
      color: t.colorLabel,
      offset: [0, -offset],
      position: 'insideTopRight',
      fontSize,
      formatter: new Function('params', `
        var vals = ${JSON.stringify(values)};
        var d = params && params.data && typeof params.data === 'object' ? params.data : null;
        var v = d && d.rawValue !== undefined ? d.rawValue : vals[params.dataIndex];
        if (v === null || v === undefined || v === '') return '';
        return '' + v + ${JSON.stringify(unit)};
      `),
    },
    data: items.map(() => maxValue),
  };

  // ---- ③ data 系列：实际进度（逐条着色，预计算写入数据项） ----
  const dataSeries = {
    name: 'data',
    type: 'bar',
    zlevel: 2,
    barWidth,
    cursor: 'pointer',
    itemStyle: {
      borderRadius: t.borderRadius,
    },
    data: items.map((it, i) => ({ value: it.value, name: it.name, itemStyle: { color: colors[i] } })),
  };

  option.series = [nameSeries, bgSeries, dataSeries];

  // ---- ④ markLine 系列：scatter 阈值标线（可选） ----
  if (markLine) {
    const markVal = getMarkValue(markLine.value, maxValue);
    option.series.push({
      type: 'scatter',
      symbol: 'roundRect',
      name: 'markLine',
      silent: true,
      symbolSize: [2, barWidth / 2],
      zlevel: 999,
      data: items.map((it) => ({
        name: it.name,
        value: markVal,
        itemStyle: {
          color: getMarkColor(it.value, markVal, markLine, t),
        },
      })),
    });
  }

  // ---- 轴 + grid（组件库 handleXaxis/handleYaxis/handleGrid，默认 padding [50,20,50,20]） ----
  option.yAxis = [{
    type: 'category',
    inverse: true,
    show: false,
    data: names,
  }];
  option.xAxis = [{
    type: 'value',
    show: false,
    max: 'dataMax',
  }];
  if (option.grid === undefined) {
    option.grid = { top: 12, right: 0, bottom: 0, left: 0, containLabel: false };
  }

  // ---- tooltip formatter：优先读取实时 params.data（支持运行时动态改数据），兜底静态快照 ----
  if (option.tooltip && option.tooltip.formatter === undefined) {
    option.tooltip.formatter = new Function('params', `
      var esc = function (v) {
        return String(v).replace(/[&<>"']/g, function (ch) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[ch];
        });
      };
      var names = ${JSON.stringify(names)};
      var vals = ${JSON.stringify(values)};
      var colors = ${JSON.stringify(colors)};
      var unit = ${JSON.stringify(unit)};
      var p = params;
      if (p && typeof p === 'object' && Array.isArray(p)) p = p[0] || {};
      var i = p.dataIndex;
      var d = p.data && typeof p.data === 'object' ? p.data : null;
      var isLiveData = p.seriesName === 'data';
      var n = (isLiveData && p.name) || (d && d.name) || names[i] || p.name;
      var v = isLiveData
        ? (d && d.value !== undefined ? d.value : p.value)
        : (d && d.rawValue !== undefined ? d.rawValue : vals[i]);
      if (v === undefined || v === null) v = p.value;
      var c = (isLiveData && typeof p.color === 'string' && p.color)
        || (d && d.itemStyle && d.itemStyle.color)
        || colors[i]
        || 'transparent';
      if (v === null || v === undefined || v === '' || n === 'null' || n === 'undefined') return '';
      return '<div class="hui-tt-row"><span class="hui-tt-dot" style="background:' + esc(c) + '"></span>'
        + '<span class="hui-tt-name">' + esc(n) + '</span>'
        + '<span class="hui-tt-val">' + esc('' + v + unit) + '</span></div>';
    `);
  }

  // ---- 契约专用字段剥离（避免残留进最终产物） ----
  delete option.data;
  delete option.unit;
  delete option.max;
  delete option.state;
  delete option.markLine;
}
