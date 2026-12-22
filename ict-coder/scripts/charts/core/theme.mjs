/**
 * hdesign 主题 token —— 完全自包含，不依赖组件库
 *
 * token 计算链（精简后，保留语义化映射）：
 *   board（色板原始值）
 *     → globalToken（字号/间距/边框/尺寸/圆角 + grayScale）
 *       → sceneToken（场景色，区分 light/dark）
 *         → aliasToken（语义化变量，即最终 token）
 *
 * 强规范：强制覆盖到 ECharts option 中（即使大模型生成了对应字段，也会被替换）
 * 弱规范：仅当大模型未生成对应字段时，才填入默认值
 */

// ============================================================
// 1. 工具函数
// ============================================================

/** 十六进制转 rgba，如 codeToRGB('#191919', 0.1) → 'rgba(25,25,25,0.1)' */
function codeToRGB(code, opacity) {
  if (!code) return undefined;
  if (code.includes('rgb')) return code;
  const r = parseInt(code.substring(1, 3), 16);
  const g = parseInt(code.substring(3, 5), 16);
  const b = parseInt(code.substring(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}

// ============================================================
// 2. board —— 色板原始值（仅保留 spec 实际消费的色系）
//    来源：src/feature/token/color/hdesign/board.js
// ============================================================

const gray = {
  colorGray0: '#FFFFFF',
  colorGray5: '#F3F3F3',
  colorGray10: '#DFDFDF',
  colorGray20: '#C9C9C9',
  colorGray30: '#AEAEAE',
  colorGray40: '#939393',
  colorGray50: '#777777',
  colorGray60: '#595959',
  colorGray70: '#393939',
  colorGray80: '#2A2A2A',
  colorGray90: '#191919',
  colorGray100: '#000000',
};

const transparent = { colorTransparent: 'rgba(255,255,255,0)' };

const green = {
  colorGreen5: '#F2FBE9', colorGreen10: '#DFF4CC', colorGreen20: '#C6E9A8',
  colorGreen30: '#A8DB81', colorGreen40: '#87C859', colorGreen50: '#62B42E',
  colorGreen60: '#488E20', colorGreen70: '#316614', colorGreen80: '#1B3E0A', colorGreen90: '#0C2004',
};
const mint = {
  colorMint5: '#E7FBF2', colorMint10: '#BCF2DB', colorMint20: '#8FE5C2',
  colorMint30: '#63D5A8', colorMint40: '#36C18D', colorMint50: '#09AA71',
  colorMint60: '#058358', colorMint70: '#036142', colorMint80: '#02422E', colorMint90: '#00291D',
};
const cyan = {
  colorCyan5: '#E8FCFD', colorCyan10: '#C9F6F9', colorCyan20: '#A4ECF1',
  colorCyan30: '#7DDFE7', colorCyan40: '#55CCD9', colorCyan50: '#2CB8C9',
  colorCyan60: '#1C94A4', colorCyan70: '#127180', colorCyan80: '#094C57', colorCyan90: '#04282F',
};
const blue = {
  colorBlue5: '#EEF3FE', colorBlue10: '#D0D8FD', colorBlue20: '#B0BFFD',
  colorBlue30: '#8CA3FA', colorBlue40: '#668CF7', colorBlue50: '#2070F3',
  colorBlue60: '#1F55B5', colorBlue70: '#1B3F86', colorBlue80: '#112857', colorBlue90: '#081635',
};
const indigo = {
  colorIndigo5: '#EEEEFE', colorIndigo10: '#D5D3FD', colorIndigo20: '#BFB9FA',
  colorIndigo30: '#A89FF9', colorIndigo40: '#8E81F4', colorIndigo50: '#715AFB',
  colorIndigo60: '#5531EB', colorIndigo70: '#3F21B5', colorIndigo80: '#281675', colorIndigo90: '#160B48',
};
const purple = {
  colorPurple5: '#F7EDFE', colorPurple10: '#E8CFFE', colorPurple20: '#D9B1FD',
  colorPurple30: '#CB8EFB', colorPurple40: '#BF68FA', colorPurple50: '#B62BF7',
  colorPurple60: '#8A21BC', colorPurple70: '#651B8B', colorPurple80: '#41125A', colorPurple90: '#260937',
};
const rose = {
  colorRose5: '#FEE5F2', colorRose10: '#FCC3E0', colorRose20: '#F99AC7',
  colorRose30: '#F470AB', colorRose40: '#ED448A', colorRose50: '#E61866',
  colorRose60: '#C40054', colorRose70: '#811439', colorRose80: '#540D24', colorRose90: '#330614',
};
const red = {
  colorRed5: '#FEE7E8', colorRed10: '#FABDC1', colorRed20: '#F59297',
  colorRed30: '#EE696F', colorRed40: '#E7434A', colorRed50: '#E02128',
  colorRed60: '#C7000B', colorRed70: '#850F12', colorRed80: '#59080A', colorRed90: '#350305',
};
const orange = {
  colorOrange5: '#FEF5E8', colorOrange10: '#FDE2BD', colorOrange20: '#FCCE92',
  colorOrange30: '#F9B766', colorOrange40: '#F69E39', colorOrange50: '#F4840C',
  colorOrange60: '#C76207', colorOrange70: '#954304', colorOrange80: '#642802', colorOrange90: '#3D1601',
};
const yellow = {
  colorYellow5: '#FEFCE0', colorYellow10: '#FEF8B8', colorYellow20: '#FEF08A',
  colorYellow30: '#FDE55C', colorYellow40: '#FCD72E', colorYellow50: '#FCC800',
  colorYellow60: '#D19F00', colorYellow70: '#9E7400', colorYellow80: '#614500', colorYellow90: '#2E1F00',
};
const brand = {
  colorBrand5: '#E6F2FD', colorBrand10: '#B8D9F9', colorBrand20: '#8ABEF3',
  colorBrand30: '#5CA2E9', colorBrand40: '#2E86DE', colorBrand50: '#0067D1',
  colorBrand60: '#004EA8', colorBrand70: '#003D83', colorBrand80: '#002E6A', colorBrand90: '#00214B',
};

const board = {
  gray, transparent, green, mint, cyan, blue, indigo, purple, rose, orange, yellow, brand, red,
};

// ============================================================
// 3. globalToken —— 基础变量（仅保留 aliasToken 实际引用的常量）
//    来源：src/feature/token/factory/globalToken/*.js
// ============================================================

const globalToken = {
  // font
  fontSizeBase: 12, fontSizeMd: 14, fontSizeLg: 16,
  fontSize2xl: 20, fontSize4xl: 28, fontSize5xl: 30,
  // space
  spaceNone: 0, space05x: 2, spaceBase: 4, space2x: 8,
  space3x: 12, space4x: 16, space6x: 24,
  // border
  borderNone: 0, borderBase: 1, border2x: 2,
  // size
  size05x: 2, sizeBase: 4, size2x: 8, size4x: 16, size6x: 24,
  // borderRadius
  borderRadiusNone: 0, borderRadiusBase: 4, borderRadiusLg: 8,
  // lineType
  lineTypeSolid: 'solid',
};

// ============================================================
// 4. sceneToken —— 场景色（区分 light / dark，仅保留被消费的字段）
//    来源：src/feature/token/theme/hdesign/getSceneToken.js
// ============================================================

function getSceneToken(gt, isLight) {
  const { colorGray0, colorGray5, colorGray10, colorGray20, colorGray30, colorGray40, colorGray50, colorGray60, colorGray70, colorGray80, colorGray90, colorGray100, colorTransparent, space2x, spaceNone, space6x, space3x } = gt;
  return {
    colorBgMask: isLight ? colorGray0 : colorGray90,
    colorBgSecondary: isLight ? colorGray0 : colorGray70,
    colorBgPlaceholder: isLight ? colorGray5 : codeToRGB(colorGray5, 0.05),
    colorBgHover: isLight ? colorGray5 : colorGray80,
    colorBgHandle: isLight ? colorGray0 : colorGray60,
    colorBgActive: isLight ? colorGray5 : codeToRGB(colorGray0, 0.1),
    colorTextPrimary: isLight ? colorGray90 : colorGray0,
    colorTextSecondary: isLight ? colorGray50 : colorGray20,
    colorTextPlaceholder: isLight ? colorGray30 : colorGray40,
    colorIconPrimary: isLight ? colorGray90 : colorGray10,
    colorIconDisabled: isLight ? colorGray20 : colorGray40,
    colorLine: isLight ? colorGray10 : codeToRGB(colorGray5, 0.1),
    colorLineSecondary: isLight ? colorGray5 : codeToRGB(colorGray5, 0.1),
    colorLinePointer: isLight ? colorGray10 : codeToRGB(colorGray5, 0.1),
    colorFillNone: colorTransparent,
    colorFill: isLight ? colorGray10 : colorGray70,
    colorFillSelect: codeToRGB(blue.colorBlue50, 0.1),
    colorFillSelectSecondary: isLight ? codeToRGB(blue.colorBlue30, 0.2) : codeToRGB(blue.colorBlue70, 0.3),
    colorFillHover: isLight ? codeToRGB(colorGray90, 0.05) : codeToRGB(colorGray5, 0.1),
    colorFillHandle: isLight ? colorGray90 : colorGray10,
    colorBorder: isLight ? colorGray10 : colorGray70,
    colorBorderSelect: isLight ? codeToRGB(blue.colorBlue30, 0.2) : codeToRGB(blue.colorBlue70, 0.3),
    colorShadowPrimary: isLight ? codeToRGB(colorGray100, 0.08) : codeToRGB(colorGray100, 0.5),
    colorShadowSecondary: isLight ? codeToRGB(colorGray100, 0.08) : codeToRGB(colorGray100, 0.5),
    shadowOffsetYPrimary: space2x,
    shadowOffsetYSecondary: spaceNone,
    shadowBlurPrimary: space6x,
    shadowBlurSecondary: space3x,
  };
}

// ============================================================
// 5. aliasToken —— 语义化变量（最终 token，仅保留 spec 消费的 77 个字段）
//    来源：src/feature/token/theme/hdesign/getAliasToken.js
// ============================================================

function getAliasToken(gt, st, isLight) {
  const {
    fontSizeBase, fontSizeMd, fontSizeLg, space05x, space2x, spaceBase, lineTypeSolid,
    borderNone, borderBase, borderRadiusBase, border2x,
    borderRadiusNone, fontSize4xl, size2x, size4x, sizeBase,
    spaceNone, space4x, size6x, size05x, borderRadiusLg, fontSize5xl, fontSize2xl,
  } = gt;

  return {
    // ---- 品牌层 ----
    colorGroup: getColorGroup(isLight),

    // ---- 状态色（进度图阈值状态 / 仪表盘阈值线，区分 light/dark） ----
    colorState: {
      colorError: isLight ? red.colorRed50 : red.colorRed40,
      colorAlert: orange.colorOrange50,
      colorWarning: isLight ? yellow.colorYellow50 : yellow.colorYellow40,
      colorSuccess: isLight ? mint.colorMint50 : mint.colorMint60,
    },

    // ---- 坐标系层（颜色） ----
    colorAxisLine: st.colorLine,
    colorAxisTickLine: st.colorLine,
    colorAxisSplitLine: st.colorLineSecondary,
    colorAxisSplitLineSecondary: st.colorLine,
    colorAxisPointerLine: st.colorLinePointer,

    // ---- 坐标系层（粗细/类型/长度） ----
    axisLineWidth: border2x,
    axisLineWidthSecondary: borderBase,
    axisTickLineWidth: border2x,
    axisTickLineLength: border2x + borderBase,
    axisSplitLineWidth: borderBase,
    axisPointerLineWidth: borderBase,
    axisLineType: lineTypeSolid,
    axisTickLineType: lineTypeSolid,
    axisSplitLineType: lineTypeSolid,
    axisSplitLineTypeSecondary: lineTypeSolid,
    axisPointerLineType: lineTypeSolid,

    // ---- 容器层 tooltip ----
    colorBgContainerSecondary: st.colorBgSecondary,
    colorShadowContainer: st.colorShadowPrimary,
    colorShadowHover: st.colorFillHover,
    shadowOffsetYContainer: st.shadowOffsetYPrimary,
    shadowBlurContainer: st.shadowBlurPrimary,

    // ---- 容器层 legend ----
    colorLegendName: st.colorTextSecondary,
    colorIcon: st.colorIconPrimary,
    colorIconInactive: st.colorIconDisabled,
    legendSpace: space4x,
    legendTextAndIconSpace: -space05x * 3 + spaceBase,
    legendItemSize: size05x,
    legendCircleItemSize: size2x,

    // ---- 容器层 dataZoom ----
    colorZoomBg: st.colorBgHover,
    colorZoomBorder: st.colorBgHover,
    colorZoomDataAreaBorder: st.colorBorder,
    colorZoomDataAreaFill: st.colorFill,
    colorZoomFill: st.colorFillSelect,
    colorZoomSelectDataAreaBorder: st.colorBorderSelect,
    colorZoomSelectDataAreaFill: st.colorFillSelectSecondary,
    colorZoomHandle: st.colorFillHandle,
    colorZoomHandleBorder: st.colorBgHandle,
    colorShadowHandle: st.colorShadowSecondary,
    shadowOffsetYHandle: st.shadowOffsetYSecondary,
    shadowBlurHandle: st.shadowBlurSecondary,
    zoomDataAreaBorderWidth: borderBase,

    // ---- 容器层 toolbox ----
    // (colorBgContainer 已在 tooltip 复用 colorBgContainerSecondary)
    // 仪表盘状态徽标底色（内置状态仪表盘）
    colorBgControl: st.colorBgActive,

    // ---- 文字层（颜色） ----
    colorTextName: st.colorTextSecondary,
    colorAxisLabel: st.colorTextPlaceholder,
    colorLabel: st.colorTextPrimary,
    colorLabelLine: st.colorLinePointer,
    colorTitle: st.colorTextPrimary,
    colorSubTitle: st.colorTextSecondary,
    colorCenterValue: st.colorTextPrimary,
    colorCenterUnit: st.colorTextPrimary,
    colorCenterName: st.colorTextSecondary,
    colorNone: st.colorFillNone,
    colorPlaceholder: st.colorBgPlaceholder,
    colorMask: st.colorBgMask,
    symbolFillHover: st.colorBgMask,
    colorLabelSecondary: st.colorTextPrimary,

    // ---- 文字层（字号） ----
    textFontSize: fontSizeMd,
    subtextFontSize: fontSizeBase,
    titleFontSize: fontSize4xl,
    subtitleFontSize: fontSizeLg,
    labelFontSize: fontSizeBase,
    centerValueFontSize: fontSize5xl * 2,
    centerNameFontSize: fontSize2xl,

    // ---- 间距 ----
    axisNameSpace: space2x,
    containerGap: spaceBase,
    centerTitleSpace: space4x,
    tipItemGap: size2x,
    tipIconGap: size2x,
    tipValueGap: size4x,
    paddingNone: spaceNone,
    paddingLG: space4x,

    // ---- 圆角 ----
    containerBoderRadius: borderRadiusLg,
    borderRadiusNone,
    borderRadius: borderRadiusBase,

    // ---- 边框 ----
    borderWidthLG: border2x,
    borderWidthNone: borderNone,
    borderWidth: borderBase,
    symbolBorderWidthNone: borderNone,
    symbolBorderWidth: border2x,

    // ---- 尺寸 ----
    symbolSize: size2x,
    symbolSizeSecondary: size2x - 2,
    barWidth: size4x,
    barMinWidth: size05x,
    barMaxWidth: size4x,
    barWidthSecondary: size4x,
    labelLineLength: size6x,

    // ---- 线宽 ----
    lineWidth: border2x,

    // ---- 透明度 ----
    colorAlpha: 0.15,
  };
}

// ============================================================
// 6. colorGroup —— 图表色板（区分 light / dark）
//    来源：src/feature/token/color/hdesign/{light,dark}.js
// ============================================================

function getColorGroup(isLight) {
  if (isLight) {
    return [
      blue.colorBlue50, green.colorGreen50, indigo.colorIndigo50, cyan.colorCyan50,
      orange.colorOrange40, brand.colorBrand30, purple.colorPurple40, rose.colorRose40,
      indigo.colorIndigo20, yellow.colorYellow60, brand.colorBrand10, green.colorGreen60,
      purple.colorPurple20, cyan.colorCyan60, orange.colorOrange20, rose.colorRose60,
      cyan.colorCyan20, blue.colorBlue60, green.colorGreen20, indigo.colorIndigo70,
      rose.colorRose10, cyan.colorCyan70, yellow.colorYellow20, purple.colorPurple70, mint.colorMint20,
    ];
  }
  return [
    blue.colorBlue50, green.colorGreen50, indigo.colorIndigo50, cyan.colorCyan50,
    orange.colorOrange40, brand.colorBrand30, purple.colorPurple60, rose.colorRose40,
    indigo.colorIndigo60, yellow.colorYellow60, brand.colorBrand60, green.colorGreen60,
    purple.colorPurple70, cyan.colorCyan60, orange.colorOrange70, rose.colorRose40,
    cyan.colorCyan70, blue.colorBlue60, green.colorGreen70, indigo.colorIndigo70,
    rose.colorRose70, cyan.colorCyan30, yellow.colorYellow70, purple.colorPurple50, mint.colorMint70,
  ];
}

// ============================================================
// 7. 构建完整 token
// ============================================================

function buildToken(isLight) {
  const gt = { ...globalToken, ...gray, ...transparent, colorBoard: board };
  const st = getSceneToken(gt, isLight);
  return getAliasToken(gt, st, isLight);
}

const LIGHT_TOKEN = buildToken(true);
const DARK_TOKEN = buildToken(false);

/**
 * 获取指定主题的 token
 * @param {'light'|'dark'} theme
 * @returns {object} token 对象
 */
export function getToken(theme = 'light') {
  return theme === 'dark' ? DARK_TOKEN : LIGHT_TOKEN;
}

export { LIGHT_TOKEN, DARK_TOKEN };
