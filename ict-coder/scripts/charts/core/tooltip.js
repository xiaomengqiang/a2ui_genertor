/**
 * tooltip formatter —— 复刻组件库 src/option/config/tooltip/formatter.js
 *
 * 生成与 huicharts 一致的 tooltip HTML 结构：
 *   <div class="hui-charts-tooltip-container">
 *     <div class="hui-charts-tooltip-title">标题</div>
 *     <div style="flex item">
 *       <div style="icon + name">...</div>
 *       <div style="value + unit">...</div>
 *     </div>
 *     ...
 *   </div>
 */

/** XSS 防护：转义 HTML 特殊字符 */
function escapeHtml(string) {
  const str = `${string}`;
  const match = /["'&<>/]/.exec(str);
  if (!match) return str;
  let html = '';
  let index;
  let lastIndex = 0;
  for (index = match.index; index < str.length; index++) {
    let escape = '';
    switch (str.charCodeAt(index)) {
      case 34: escape = '&quot;'; break;
      case 38: escape = '&amp;'; break;
      case 39: escape = '&#x27;'; break;
      case 60: escape = '&lt;'; break;
      case 62: escape = '&gt;'; break;
      case 47: escape = '&#x2F;'; break;
      default: continue;
    }
    if (lastIndex !== index) html += str.substring(lastIndex, index);
    lastIndex = index + 1;
    html += escape;
  }
  return lastIndex !== index ? html + str.substring(lastIndex, index) : html;
}

function escapeVal(v) {
  if (typeof v === 'string') return escapeHtml(v);
  return v;
}

function formatValue(value) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    value = value.value;
  }
  if (value === null || value === undefined || value === '') return '--';
  if (Array.isArray(value)) return value.join(', ');
  return value;
}

/**
 * 生成单个数据项的 HTML
 */
function getDataHtmlStr(dataConfig, t) {
  const {
    iconColor, name, nameColor = t.colorLabelSecondary,
    value, valueColor = t.colorLabel,
    unit = '', unitColor = t.colorLabel, type,
  } = dataConfig;

  let iconStr = '';
  let unitStr = '';
  let iconStyle = '';

  if (type === 'line') {
    iconStyle = `width:${t.legendCircleItemSize + 2}px;height:2px;`;
  } else {
    iconStyle = `width:${t.legendCircleItemSize}px;height:${t.legendCircleItemSize}px;border-radius:50%;`;
  }
  if (iconColor) {
    iconStr = `<div style="background-color:${escapeVal(iconColor)};${iconStyle}"></div>`;
  }
  if (unit) {
    unitStr = `<span style="font-weight:bold;color:${escapeVal(unitColor)};">${escapeVal(unit)}</span>`;
  }

  const validateVal = formatValue(value);
  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:${t.tipValueGap}px">
    <div style="display:flex;gap:${t.tipIconGap}px;align-items:center;">
      ${iconStr}
      <span style="display:inline-block;color:${escapeVal(nameColor)};">${escapeVal(name)}</span>
    </div>
    <div style="display:flex;">
      <span style="font-weight:bold;color:${escapeVal(valueColor)};">${escapeVal(validateVal)}</span>
      ${unitStr}
    </div>
  </div>`;
}

/**
 * tooltip formatter 主函数
 *
 * @param {object|array} params ECharts 传入的 params（axis 模式为数组，item 模式为对象）
 * @param {object} t theme token
 * @param {object} tooltipOpt tooltip option（用于读取 order、hideEmpty 等）
 * @returns {string} HTML 字符串
 */
export function tooltipFormatter(params, t, tooltipOpt = {}) {
  const paramArr = Array.isArray(params) ? params : [params];
  if (paramArr.length === 0) return '';

  const { tooltipTitleColor = t.colorSubTitle, hideEmpty } = tooltipOpt;

  // 提取标题
  const title = paramArr[0].name || '';

  let content = '';
  if (title !== null && title !== undefined && title !== '') {
    content = `<div class="hui-charts-tooltip-title" style="color:${escapeVal(tooltipTitleColor)}">${escapeVal(title)}</div>`;
  }

  // 排序（跳过瀑布图透明占位 / 置信带透明下轨系列）
  let children = paramArr
    .filter((p) => p && p.color !== 'transparent' && p.color !== 'rgba(0,0,0,0)')
    .map((p) => ({
      iconColor: p.color,
      name: p.seriesName || '',
      value: p.value,
      type: p.seriesType,
    }));

  if (tooltipOpt.order === 'seriesDesc') {
    children = children.reverse();
  }

  if (children && children.length !== 0) {
    for (let i = 0; i < children.length; i++) {
      const item = children[i];
      if (hideEmpty && (item.value === null || item.value === undefined || item.value === '')) continue;
      content += getDataHtmlStr(item, t);
    }
  }

  return `<div class="hui-charts-tooltip-container" style="display:flex;flex-direction:column;gap:${t.tipItemGap}px;">${content}</div>`;
}

export default tooltipFormatter;
