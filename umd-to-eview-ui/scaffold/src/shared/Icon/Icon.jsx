import React from "react";

// Icon —— lucide 本地图标组件（CSS mask 方案）。
// 仅收路径 / URL / .svg / .png，不收图标名（IconPlus 走 @/shared/SvgIcon）。
//   1. 本地 lucide SVG 路径（"/uploads/icons/x.svg"）—— CSS-mask，currentColor 继承，暗色自动跟随，不联网
//   2. .png / .jpg —— <img>（不支持颜色继承）
// src 为空渲染 null。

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

export function Icon({ src, size = "1rem", className = "", style, onClick, title, id, ...rest }) {
  if (!src) return null;

  const resolvedSize = resolveSize(size);
  const mergedStyle = onClick ? { cursor: "pointer", ...style } : style;

  // 路径/URL 按扩展名判定：.svg → CSS-mask，.png/.jpg → <img>
  const isSvg = /\.svg(\?.*)?$/i.test(src);

  // SVG → CSS mask（颜色从父元素 currentColor 继承，支持暗色切换）
  if (isSvg) {
    return React.createElement("span", {
      id,
      className,
      "aria-hidden": true,
      onClick,
      title,
      ...rest,
      style: {
        ...mergedStyle,
        display: "inline-block",
        width: resolvedSize,
        height: resolvedSize,
        backgroundColor: "currentColor",
        maskImage: `url(${src})`,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskImage: `url(${src})`,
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
    ...rest,
    style: {
      ...mergedStyle,
      display: "inline-block",
      verticalAlign: "middle",
      width: resolvedSize,
      height: resolvedSize,
    },
  });
}

export default Icon;
