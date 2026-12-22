/**
 * 饼图 PieChart —— 强规范 + 弱规范默认值
 */

import { getCommonStrongSpec, getConditionalStrongSpec, applyTooltipFormatter, applyCenterTitleLayout } from '../core/common.mjs';

/**
 * 获取饼图强规范
 * @param {object} t theme token
 * @returns {object} 强规范 option 片段
 */
export function getStrongSpec(t) {
  const common = getCommonStrongSpec(t, 'PieChart');
  return {
    ...common,
    _conditional: getConditionalStrongSpec(t, true),
    series: {
      label: {
        color: t.colorLabel,
        fontSize: t.labelFontSize,
      },
    },
  };
}

/**
 * 获取饼图弱规范默认值
 * @param {object} t theme token
 * @returns {object} 弱规范 option 片段
 */
export function getWeakSpec(t) {
  return {
    series: {
      type: 'pie',
      roundCap: true,
      // 默认半径（图例下方布局）
      // 实际应根据图例位置和容器尺寸调整，见 dynamicRules.layout
      radius: ['0%', '50%'],
      center: ['50%', '45%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderWidth: t.borderWidthLG,
        borderColor: t.colorMask,
        borderRadius: t.borderRadiusNone,
      },
      labelLine: {
        lineStyle: {
          color: t.colorLabelLine,
        },
        length: t.labelLineLength,
        length2: t.labelLineLength / 2,
      },
      selectedMode: false,
      roseType: false,
    },
  };
}

/**
 * 后处理：
 * 1. 注入 tooltip formatter
 * 2. 圆环型 radius 计算：外径（百分比按容器短边换算成 px），内径 = 外径 - (16 + borderWidth)，确保扣除居中描边后颜色显示宽度恒为 16px
 * 3. title 按文本宽高计算位置，水平保持圆心百分比（响应式居中），垂直随容器高度精确居中
 *
 * @param {object} option 已经过弱规范填充 + 强规范覆盖后的 option
 * @param {object} t theme token
 * @param {{width?: number, height?: number}} [ctx] 容器尺寸（px）
 */
export function postProcess(option, t, ctx = {}) {
  applyTooltipFormatter(option, t);

  if (!option.series || !Array.isArray(option.series)) return;

  const pieSeriesList = option.series.filter((s) => s && s.type === 'pie');
  const pieSeries = pieSeriesList[0];
  if (!pieSeries) return;

  // ---- 饼图图例布局 ----
  // 默认圆点图标；两种布局由契约 legend.orient 触发：
  //   legend: {}                                   → 底部居中（横向）
  //   legend: { orient: 'vertical' }               → 右侧上下居中（图例占右 40%，饼图在左 60% 居中）
  if (option.legend) {
    const isRight = option.legend.orient === 'vertical';
    // 圆点图标：itemWidth === itemHeight，统一为圆点尺寸
    option.legend.icon = 'circle';
    option.legend.itemWidth = t.legendCircleItemSize;
    option.legend.itemHeight = t.legendCircleItemSize;

    if (isRight) {
      // 右侧布局：图例占右 40%，垂直居中，内容靠左
      option.legend.orient = 'vertical';
      option.legend.left = '60%';
      option.legend.right = 'auto';
      option.legend.top = 'middle';
      option.legend.bottom = 'auto';
      option.legend.align = 'left';
      // 全部饼图系列图形区在左侧 60% 居中（兼容 multiRing / 多系列 rose）
      pieSeriesList.forEach((s) => {
        s.center = ['30%', '50%'];
      });
    } else {
      // 底部居中布局
      option.legend.orient = 'horizontal';
      option.legend.left = 'center';
      option.legend.right = 'auto';
      option.legend.top = 'auto';
      option.legend.bottom = 0;
      // 饼图在容器中略上偏，为底部图例留空间
      pieSeriesList.forEach((s) => {
        if (!Array.isArray(s.center) || s.center[1] === '45%') {
          s.center = ['50%', '45%'];
        }
      });
    }
  }

  const hasSize = typeof ctx.width === 'number' && ctx.width > 0
    && typeof ctx.height === 'number' && ctx.height > 0;

  // ---- 三种形态：pie 饼状（默认）/ ring 环状 / multiRing 多重圆环 ----
  // shape 由契约声明（postProcess 消费后剥离）；已是环 radius（幂等回灌/契约显式）不重算
  const shape = option.shape;
  delete option.shape;
  const isRingRadius = (s) => Array.isArray(s.radius) && parseFloat(s.radius[0]) > 0;

  // ---- 3D 投影（effect: 'projection' 声明，消费后剥离）：阴影模拟立体大屏效果，仅补缺不覆盖 ----
  const effect = option.effect;
  delete option.effect;
  if (effect === 'projection') {
    pieSeriesList.forEach((s) => {
      if (!s.itemStyle) s.itemStyle = {};
      if (s.itemStyle.shadowBlur === undefined) s.itemStyle.shadowBlur = 24;
      if (s.itemStyle.shadowColor === undefined) s.itemStyle.shadowColor = 'rgba(0,0,0,0.30)';
      if (s.itemStyle.shadowOffsetY === undefined) s.itemStyle.shadowOffsetY = 12;
    });
  }

  if (shape === 'ring') {
    // 环状：单环，颜色显示宽度恒 16（几何环宽自动补偿 itemStyle.borderWidth，即 inner = outer - (16 + borderW)）
    pieSeriesList.forEach((s) => {
      if (isRingRadius(s)) return;
      const outer = Array.isArray(s.radius) ? s.radius[1] : (s.radius || '50%');
      if (hasSize) {
        const minSide = Math.min(ctx.width, ctx.height);
        const outerPx = typeof outer === 'string' && outer.includes('%')
          ? (parseFloat(outer) / 100) * (minSide / 2)
          : Number(outer);
        if (outerPx > 20) {
          const borderW = s.itemStyle && typeof s.itemStyle.borderWidth === 'number' && s.itemStyle.borderWidth > 0
            ? s.itemStyle.borderWidth
            : 0;
          s.radius = [Math.max(outerPx - (16 + borderW), 4), outerPx];
          s._barWidth = 16;
        }
      } else {
        const outerPct = typeof outer === 'string' && outer.includes('%') ? outer : '50%';
        s.radius = ['42%', outerPct];
        s._barWidth = 16;
      }
    });
  } else if (shape === 'multiRing') {
    // 多重圆环：各 series 依次内收（外环在前），默认每环 16 宽 + 2 间隙；容器偏小时等比缩放，避免内环退化为实心饼
    const count = pieSeriesList.length;
    if (hasSize) {
      const minSide = Math.min(ctx.width, ctx.height);
      const maxOuter = minSide / 4;
      const defaultFits = maxOuter - (count - 1) * 18 - 16 >= 4;
      const step = defaultFits ? 18 : Math.max(4, (maxOuter - 4) / Math.max(count, 1));
      const gap = defaultFits ? 2 : Math.min(2, step * 0.15);
      const ringW = defaultFits ? 16 : Math.max(2, step - gap);
      pieSeriesList.forEach((s, i) => {
        if (isRingRadius(s)) return;
        const outerPx = Math.max(ringW + 2, maxOuter - i * step);
        const innerPx = Math.max(2, outerPx - ringW);
        s.radius = [innerPx, outerPx];
        s._barWidth = ringW;
      });
    } else {
      const defaultFits = 50 - (count - 1) * 12 - 10 >= 4;
      const step = defaultFits ? 12 : Math.max(4, (50 - 4) / Math.max(count, 1));
      const ringW = defaultFits ? 10 : Math.max(2, step - 2);
      pieSeriesList.forEach((s, i) => {
        if (isRingRadius(s)) return;
        const outerPct = Math.max(ringW + 2, Math.round((50 - i * step) * 10) / 10);
        const innerPct = Math.max(2, Math.round((outerPct - ringW) * 10) / 10);
        s.radius = [`${innerPct}%`, `${outerPct}%`];
        s._barWidth = 16;
      });
    }
  } else if (shape === 'rose') {
    // 玫瑰图：roseType 统一注入（'radius' 半径正比数值；多系列叠放对比合法）
    // 弱规范默认 roseType:false，因此用 falsy 判断（false/未设都注入；用户显式 'area' 等真值保留）
    pieSeriesList.forEach((s) => {
      if (!s.roseType) s.roseType = 'radius';
    });
  }

  // ---- 圆环型环宽计算 ----
  // 规则：series.type === 'pie' 且 radius 为数组、内径 > 0，即为环状，颜色显示宽度默认 16（几何环宽自动补偿 itemStyle.borderWidth；小容器 multiRing 沿用缩放后的 _barWidth）。
  // 有容器尺寸：外径按百分比 × 容器短边换算成 px，内径 = 外径 - (barWidth + borderWidth)（写入像素值）
  // 无容器尺寸：百分比形式仅标记 _barWidth；数值形式直接写内径 = 外径 - (barWidth + borderWidth)
  // 处理 option.series 中全部 pie 系列（嵌套双层/子母饼的每个环都生效）
  if (Array.isArray(option.series)) {
    for (const s of option.series) {
      if (!s || s.type !== 'pie' || !Array.isArray(s.radius) || s.radius.length !== 2) continue;
      const [inner, outer] = s.radius;
      const barWidth = typeof s._barWidth === 'number' && s._barWidth > 0 ? s._barWidth : 16;
      const borderW = s.itemStyle && typeof s.itemStyle.borderWidth === 'number' && s.itemStyle.borderWidth > 0
        ? s.itemStyle.borderWidth
        : 0;
      const geomWidth = barWidth + borderW;
      const innerNum = parseFloat(inner);
      if (!(innerNum > 0)) continue; // 实心饼不处理

      if (hasSize) {
        const minSide = Math.min(ctx.width, ctx.height);
        let outerPx;
        if (typeof outer === 'string' && outer.includes('%')) {
          outerPx = (parseFloat(outer) / 100) * minSide / 2;
        } else if (typeof outer === 'number') {
          outerPx = outer;
        }

        if (typeof outerPx === 'number' && outerPx > geomWidth) {
          s.radius = [outerPx - geomWidth, outerPx];
          s._barWidth = barWidth;
        }
      } else if (typeof outer === 'number') {
        s.radius = [outer - geomWidth, outer];
        s._barWidth = barWidth;
      } else {
        // 百分比无法直接减 px，仅标记环宽，运行时按容器尺寸重算
        s._barWidth = barWidth;
      }
    }
  }

  // ---- title 位置：按文本宽高计算，放置在圆环中心居中 ----
  if (option.title && pieSeries.center) {
    const innerR = Array.isArray(pieSeries.radius) && typeof pieSeries.radius[0] === 'number'
      ? pieSeries.radius[0]
      : null;
    applyCenterTitleLayout(option, pieSeries.center, innerR, ctx);
  }
}
