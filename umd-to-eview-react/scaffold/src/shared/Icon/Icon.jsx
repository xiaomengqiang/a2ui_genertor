import React from "react";

// Icon — 本地图标组件（CSS mask 方案）
// .svg 文件 → mask-image 渲染，颜色通过 currentColor 继承，暗色模式自动跟随
// .png/.jpg 文件 → img 标签渲染，不支持颜色继承
// icon+ 图标请使用 @hui/icon-plus 的静态 import（IconPlusIc* 组件）

// size → rem 字符串；数字（设计画布 px）兜底转换为 rem
function resolveSize(size) {
  if (typeof size === "number") {
    console.warn(
      `[Icon] size={${size}} is a number — use rem string instead (e.g. size="${(size / 16).toFixed(4).replace(/\.?0+$/, "")}rem")`
    );
    return `${parseFloat((size / 16).toFixed(4))}rem`;
  }
  return size;
}

export default function Icon({ src, size = "1rem", className = "", style, onClick, title, id }) {
  if (!src) return null;

  const resolvedSize = resolveSize(size);
  const mergedStyle = onClick ? { cursor: "pointer", ...style } : style;
  const isSvg = /\.svg(\?.*)?$/i.test(src);

  // SVG → CSS mask（颜色从父元素 currentColor 继承，支持暗色切换）
  if (isSvg) {
    // 从 src 路径提取图标名（如 "/uploads/icons/chevron-down.svg" → "chevron-down"）
    const iconNameMatch = src.match(/\/icons\/([a-z0-9-]+)\.svg/i);
    const iconName = iconNameMatch ? iconNameMatch[1] : null;
    // Vite 下 ICON_DATA 未定义 → 回落到 src 路径（mask-image: url(/uploads/icons/x.svg)）
    const dataUri = (typeof ICON_DATA !== "undefined" && ICON_DATA[iconName]) || src;
    return React.createElement("span", {
      id,
      className,
      "aria-hidden": true,
      onClick,
      title,
      style: {
        ...mergedStyle,
        display: "inline-block",
        width: resolvedSize,
        height: resolvedSize,
        backgroundColor: "currentColor",
        maskImage: `url(${dataUri})`,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskImage: `url(${dataUri})`,
        WebkitMaskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
      },
    });
  }

  // PNG / JPG → img 标签（不支持颜色继承）
  return React.createElement("img", {
    src,
    id,
    className,
    alt: "",
    "aria-hidden": true,
    onClick,
    title,
    style: {
      ...mergedStyle,
      display: "inline-block",
      verticalAlign: "middle",
      width: resolvedSize,
      height: resolvedSize,
    },
  });
}
