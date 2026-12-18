import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  isIconName,
  fetchSvg,
  resolveTransformOptions,
  resolveSize as coreResolveSize,
  transformSvgSync,
  svgToBase64,
} from "./core/index.js";
import { useApp } from "@/context.jsx";

// Icon —— 统一图标组件（一个入口，按 src 内部分流）。
//   - 路径 / URL / .svg / .png（lucide 本地图标）→ CSS-mask（currentColor 继承，暗色自动跟随，不联网）
//   - 图标名（IconPlus `ic_...`）→ transform 烘焙管线（getIconInfo 取模板 → ICON_TYPE_TO_STYLE 选 variant 分支
//     + __COLOR__ 代入烘焙色 → 内联/base64），读 useApp().isDark 派生主题色，主题切换重烘焙
// src 为空渲染 null。

// 无 color 时的默认色：跟随主题文本色（eview-ui aui3-1 规范值，可按设计 token 调）
const SURFACE_TEXT = { light: "#191919", dark: "#DFDFDF" };

// 路径分支 size → rem 字符串；数字（设计画布 px）兜底转换为 rem
function resolvePathSize(size) {
  if (typeof size === "number") {
    console.warn(
      `[Icon] size={${size}} is a number — use rem string instead (e.g. size="${(size / 16).toFixed(4).replace(/\.?0+$/, "")}rem")`
    );
    return `${parseFloat((size / 16).toFixed(4))}rem`;
  }
  return size;
}

// ---- 名分支（IconPlus 烘焙管线，沿用 SvgIcon.jsx 渲染逻辑 + isDark 色派生）----
function IconPlusRenderer({
  src,
  type,
  color,
  size,
  renderMode = "svg",
  weight,
  filledStrokeColor,
  rotate,
  spin,
  hoverColor,
  className,
  style,
  onClick,
  title,
  id,
  ...rest
}) {
  const { isDark } = useApp();
  const mounted = useRef(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [svgXml, setSvgXml] = useState("");
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!src) return;
    let disposed = false;
    setLoading(true);
    setError(null);
    fetchSvg(src)
      .then((xml) => {
        if (!disposed && mounted.current) {
          setSvgXml(xml);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!disposed && mounted.current) {
          setError(err);
          setLoading(false);
        }
      });
    return () => {
      disposed = true;
    };
  }, [src]);

  const sizeResult = useMemo(() => coreResolveSize(size), [size]);

  // color 未传 → 跟随主题文本色（与 useIcon 一致）；传 color → 烘焙不随主题
  const resolvedColor = useMemo(() => {
    if (color) return color;
    return isDark ? SURFACE_TEXT.dark : SURFACE_TEXT.light;
  }, [color, isDark]);

  // hover 色仅作用于单色类型（lined/filled）
  const isSingleType = type === "filled" || type === undefined || type === "lined";
  const activeColor = useMemo(() => {
    if (hovering && hoverColor && isSingleType) return hoverColor;
    return resolvedColor;
  }, [hovering, hoverColor, isSingleType, resolvedColor]);

  const inner = useMemo(() => {
    if (!svgXml) return "";
    const options = resolveTransformOptions({ type, size, color: activeColor, weight, filledStrokeColor });
    return transformSvgSync(svgXml, options);
  }, [svgXml, type, size, activeColor, weight, filledStrokeColor]);

  const wrapStyle = {
    display: "inline-block",
    fontStyle: "normal",
    lineHeight: 0,
    textAlign: "center",
    cursor: onClick ? "pointer" : "inherit",
    width: sizeResult.cssValue,
    height: sizeResult.cssValue,
    ...style,
  };
  if (rotate !== undefined) wrapStyle.transform = `rotate(${rotate}deg)`;
  if (spin) wrapStyle.animation = "svg-icon-loading-circle 1s infinite linear";

  const base64Src = useMemo(() => {
    if (renderMode !== "base64" || !inner) return "";
    return svgToBase64(inner);
  }, [renderMode, inner]);

  if (error) {
    return (
      <span id={id} className={className} style={wrapStyle} title={error.message} {...rest} />
    );
  }

  return (
    <span
      id={id}
      className={className}
      style={wrapStyle}
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      {...rest}
    >
      {renderMode === "base64" ? (
        <img src={base64Src} style={{ width: "100%", height: "100%" }} alt="icon" />
      ) : (
        <span
          style={{ display: "inline-flex", width: "100%", height: "100%" }}
          dangerouslySetInnerHTML={{ __html: inner }}
        />
      )}
    </span>
  );
}

// ---- 统一入口 ----
export function Icon({
  src,
  size = "1rem",
  type,
  color,
  renderMode,
  weight,
  filledStrokeColor,
  rotate,
  spin,
  hoverColor,
  className = "",
  style,
  onClick,
  title,
  id,
  ...rest
}) {
  if (!src) return null;

  // 分流：图标名（IconPlus）→ 烘焙管线；路径/URL（lucide）→ CSS-mask
  if (isIconName(src)) {
    return (
      <IconPlusRenderer
        src={src}
        type={type}
        color={color}
        size={size}
        renderMode={renderMode}
        weight={weight}
        filledStrokeColor={filledStrokeColor}
        rotate={rotate}
        spin={spin}
        hoverColor={hoverColor}
        className={className}
        style={style}
        onClick={onClick}
        title={title}
        id={id}
        {...rest}
      />
    );
  }

  // 路径/URL 按扩展名判定：.svg → CSS-mask，.png/.jpg → <img>
  const resolvedSize = resolvePathSize(size);
  const mergedStyle = onClick ? { cursor: "pointer", ...style } : style;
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
