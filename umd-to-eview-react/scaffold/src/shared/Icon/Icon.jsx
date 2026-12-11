import React, { useState, useEffect } from "react";

// Icon — icon-plus 在线图标组件（内网环境，icon-plus 恒可达，无离线兜底）
// 渲染时按 name 查 icon-plus 接口取 SVG 文本注入；config 单例缓存色板/样式。

const ICON_API_BASE = "https://octo.hdesign.huawei.com";
const GET_CONFIG = `${ICON_API_BASE}/assetRepository/iconPlus/getConfig`;
const GET_ICON_INFO = `${ICON_API_BASE}/assetRepository/iconPlus/getIconInfo`;
const GET_ICON = `${ICON_API_BASE}/assetRepository/iconPlus/getIcon`;

// 动态获取当前 rem 基准 px（html font-size 随视口媒体查询变化：12/14/16/20px）
function getRootFontSize() {
  if (typeof document === "undefined") return 16;
  const fs = getComputedStyle(document.documentElement).fontSize;
  return parseFloat(fs) || 16;
}
// 方案A：getIcon 接口的 size 参数需数字 px。源 size 可能是 rem/px/数字，转 px 后吸附到 icon+ 标准尺寸。
// （icon+ 静态 import 的 iconSize 支持 rem，无需转换；仅此 shim 的 API 调用要数字）
const API_SIZES = [12, 14, 16, 20, 24, 32, 36, 40, 48, 60];
function toApiSize(size) {
  let n = null;
  if (size != null) {
    const m = String(size).trim().match(/(-?\d+(?:\.\d+)?)\s*(rem|px)?/i);
    if (m) {
      n = Number(m[1]);
      if (m[2] && m[2].toLowerCase() === "rem") n = n * getRootFontSize();
    }
  }
  if (n == null || Number.isNaN(n)) return 16;
  let best = API_SIZES[0], bestDiff = Math.abs(n - best);
  for (const s of API_SIZES) {
    const d = Math.abs(n - s);
    if (d < bestDiff) { bestDiff = d; best = s; }
  }
  return best;
}

let plusState = null; // null = probing, true = ready, false = probe failed
let plusPromise = null; // singleton getConfig probe promise
let iconConfig = null;
let defaultColorId = "";
const iconInfoMap = {}; // name -> { name, url } (结果缓存)
const iconInfoPromiseMap = {}; // name -> 进行中 Promise (in-flight 去重)
const svgCache = new Map(); // "name&variant&color" -> svg text (结果缓存)
const svgPromiseMap = new Map(); // "name&variant&color" -> 进行中 Promise (in-flight 去重)

// variant prop -> getConfig style key (matches previewpc's shapeToStyleKey)
const STYLE_KEY = {
  lined: "border",
  filled: "filled",
  "two-tone": "two_colors1",
  circle: "round_bottom2",
  square: "square_bottom2",
};

function getStyleValue(styleKey) {
  return iconConfig?.style?.find((s) => s.key === styleKey)?.value || styleKey;
}

// 颜色探针（惰性创建并常驻 DOM）：借 getComputedStyle 把任意合法 CSS 颜色串
// （#hex / rgb() / rgba() / 命名色 / hsl() / var()）解析为 rgb() 形式
let _probe = null;
function ensureProbe() {
  if (_probe) return;
  _probe = document.createElement("div");
  _probe.style.display = "none"; // 不参与布局；不影响 computed color 与 var 自定义属性继承
  document.documentElement.appendChild(_probe);
}

// computed color 形如 rgb(r, g, b) / rgba(r, g, b, a)（旧浏览器逗号）或 rgb(r g b) / rgb(r g b / a)
// （新浏览器 CSS Color 4 空格+斜杠）。统一提取前 3 个数值、去 alpha → 大写 #RRGGBB
function parseRgb(c) {
  const m = c.match(/^rgba?\(([^)]+)\)$/i);
  if (!m) return null;
  const nums = m[1].match(/\d+(?:\.\d+)?%?/g);
  if (!nums || nums.length < 3) return null;
  const rgb = nums.slice(0, 3).map((p) => {
    const n = p.endsWith("%") ? parseFloat(p) * 2.55 : parseFloat(p);
    if (Number.isNaN(n)) return null;
    return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  });
  if (rgb.some((x) => x == null)) return null;
  return "#" + rgb.join("").toUpperCase();
}

// 单色段 → 大写 canonical #RRGGBB（去 alpha）；不可解析返回 null
// 统一交 getComputedStyle 解析：#hex / rgb()/rgba() / 命名色 / hsl() / var() 均原生支持。
// var(--x[, fallback]) 由浏览器在 computed 阶段展开（业务侧 var 恒定义、不嵌套）。
// currentColor：跟随文本色，shim 无法感知 → 短路 null；未知格式/空 → null
function toHexSingle(seg) {
  if (seg == null) return null;
  const s = String(seg).trim();
  if (!s) return null;
  if (s.toLowerCase() === "currentcolor") return null;
  ensureProbe();
  _probe.style.color = "";
  _probe.style.color = s;
  if (!_probe.style.color) return null; // specified 为空 → 浏览器拒绝（未知色/格式错误）
  return parseRgb(getComputedStyle(_probe).color);
}

// 输入 -> canonical hex 的记忆缓存：同色只触发一次 getComputedStyle/style recalc。
// 页面上大量图标共用少量主题色时，把数百次 computed 查询压到 ~主题色数。
const _hexCache = new Map();

// color（字符串或数组）→ 大写 canonical hex；多色逗号拼接；不可解析返回 null
// 类型即语义：数组 = 多色（恒 hex 数组，逐段归一化）；字符串 = 单色（整体交 toHexSingle，
// rgb()/hsl() 的内部逗号由浏览器解析，不在 JS 侧拆分）。结果按输入缓存。
function toHexColor(color) {
  if (color == null) return null;
  const key = Array.isArray(color) ? "\x01" + color.join(",") : String(color);
  if (_hexCache.has(key)) return _hexCache.get(key);
  let out;
  if (Array.isArray(color)) {
    if (!color.length) out = null;
    else {
      const hexes = color.map((v) => toHexSingle(v));
      out = hexes.some((h) => h == null) ? null : hexes.join(",");
    }
  } else {
    out = toHexSingle(color);
  }
  _hexCache.set(key, out);
  return out;
}

// resolve an API color id from the requested color against getConfig colors
// 输入归一化为大写 canonical hex（多色逗号拼接）；调色板原样、仅 sort+忽略大小写比对；
// 命中 → 返回调色板 id；未命中 → 返回原始 canonical hex（交 fetchSvg 的 encodeURIComponent 编码）；
// color 缺失/不可解析 → 退 defaultColorId（行为不变）
function resolveColorId(variant, colorHex) {
  const styleValue = getStyleValue(STYLE_KEY[variant] || "border");
  const colors = (iconConfig?.colors || []).filter((c) => c.style === styleValue);
  const hex = toHexColor(colorHex);
  if (hex) {
    const inputKey = hex.split(",").map((s) => s.trim().toLowerCase()).sort().join(",");
    const m = colors.find((c) => {
      const palKey = c.value.split(",").map((v) => v.trim().toLowerCase()).sort().join(",");
      return palKey === inputKey;
    });
    if (m) return m.id;
    return hex;
  }
  return defaultColorId || colors[0]?.id || "";
}

// getConfig probe == 联通可用性验证 (same as previewpc fetchIconConfig)
function ensurePlus() {
  if (plusPromise) return plusPromise;
  plusPromise = (async () => {
    try {
      const resp = await fetch(GET_CONFIG);
      if (!resp.ok) {
        plusState = false;
        return false;
      }
      iconConfig = await resp.json();
      const linear = iconConfig.colors?.find(
        (c) => c.type === "linear" || c.type === "通用色"
      );
      defaultColorId =
        linear?.id || iconConfig.colors?.[0]?.id || "";
      plusState = true;
      return true;
    } catch (e) {
      plusState = false;
      return false;
    }
  })();
  return plusPromise;
}

// pick the best icon-plus match for a keyword (prefer system-icon group, then name contains keyword, else first)
function selectBestIcon(icons, keyword) {
  return (
    icons.find(
      (i) => Array.isArray(i.group) && i.group.some((g) => g.includes("系统图标"))
    ) ||
    icons.find((i) => i.name?.toLowerCase().includes(keyword.toLowerCase())) ||
    icons[0]
  );
}

// name -> { name, url } via getIconInfo (结果缓存在 iconInfoMap；并发去重靠 iconInfoPromiseMap)
async function resolveIconInfo(name) {
  if (iconInfoMap[name]) return iconInfoMap[name];
  // 同 name 并发请求共享同一个进行中 Promise，避免 N 个相同图标各发一次 getIconInfo
  if (iconInfoPromiseMap[name]) return iconInfoPromiseMap[name];
  const p = (async () => {
    try {
      const resp = await fetch(
        `${GET_ICON_INFO}?keyword=${encodeURIComponent(name)}&topK=2&source_id=6`
      );
      const data = await resp.json(); // [{ keyword, icons: [{ icon_id, name, category, group[], url }] }]
      const entry = (Array.isArray(data) ? data : [data]).find(
        (d) => d.icons?.length
      );
      const selected = selectBestIcon(entry?.icons || [], name);
      if (!selected?.url) return null;
      iconInfoMap[name] = { name: selected.name, url: selected.url };
      return iconInfoMap[name];
    } catch (e) {
      return null;
    }
  })();
  iconInfoPromiseMap[name] = p;
  // 落定后清除 in-flight 条目（失败也清除，允许下次重试，不永久缓存 rejected 结果）
  p.finally(() => {
    delete iconInfoPromiseMap[name];
  });
  return p;
}

// fetch the SVG text for a name via getIcon (url + size + variant + colorId + fileType=svg)
// 结果缓存在 svgCache；并发去重靠 svgPromiseMap，相同 key 共享同一进行中 Promise
// key 含 size：不同尺寸取回的 SVG 不同，不可复用
function fetchSvg(name, variant, colorHex, size) {
  const key = `${name}&${variant}&${colorHex}&${size}`;
  if (svgCache.has(key)) return Promise.resolve(svgCache.get(key));
  if (svgPromiseMap.has(key)) return svgPromiseMap.get(key);
  const p = (async () => {
    const info = await resolveIconInfo(name);
    if (!info) return "";
    const styleValue = getStyleValue(STYLE_KEY[variant] || "border");
    const colorId = resolveColorId(variant, colorHex);
    try {
      const resp = await fetch(
        `${GET_ICON}?url=${encodeURIComponent(info.url)}&size=${toApiSize(size)}&style=${encodeURIComponent(
          styleValue
        )}&color=${encodeURIComponent(colorId)}&fileType=svg`
      );
      const data = await resp.json(); // { url, name, data } or array
      const item = Array.isArray(data) ? data[0] : data;
      return item?.data || ""; // raw SVG text, injected as-is
    } catch (e) {
      return "";
    }
  })();
  svgPromiseMap.set(key, p);
  // 落定后写入结果缓存并清除 in-flight 条目；空结果（失败）不缓存，允许下次重试
  p.then((s) => {
    if (s) svgCache.set(key, s);
  }).finally(() => {
    svgPromiseMap.delete(key);
  });
  return p;
}

export default function Icon({
  name,
  src,
  size = 16,
  color,
  className = "",
  style,
  variant = "lined",
}) {
  const [plus, setPlus] = useState(plusState); // reuse already-probed result
  const [svg, setSvg] = useState(
    () => svgCache.get(`${name}&${variant}&${color}&${size}`) || ""
  );

  useEffect(() => {
    if (src) return; // user-asset mode: no network needed
    let alive = true;
    ensurePlus().then((ok) => {
      if (!alive) return;
      setPlus(ok);
      if (!ok) return; // probe failed → render nothing (internal network assumed)
      const key = `${name}&${variant}&${color}&${size}`;
      if (svgCache.has(key)) {
        setSvg(svgCache.get(key));
        return;
      }
      fetchSvg(name, variant, color, size).then((s) => {
        if (!alive || !s) return; // 空结果（失败）不写入 state，允许下次重试
        setSvg(s);
      });
    });
    return () => {
      alive = false;
    };
  }, [src, name, variant, color, size]);

  // user-provided asset (svg/png/jpg) via relative path — overrides name when both are set
  if (src) {
    // width/height 走 CSS style 而非 img 属性:HTML img 的 width/height 属性只认纯数字 px,
    // 会丢弃 rem 单位(width="2rem" → 2px);放到 style 里 rem/px/数字都能正确渲染
    return React.createElement("img", {
      src: src,
      className: className,
      alt: "",
      "aria-hidden": true,
      style: { ...style, display: "inline-block", verticalAlign: "middle", width: size, height: size },
    });
  }

  // probe not finished yet, or probe failed → render nothing
  if (plus !== true) return null;

  // icon-plus available → render fetched SVG text as-is (only width/height on the wrapper)
  if (!svg) {
    return React.createElement("span", {
      className,
      "aria-hidden": true,
      style: { ...style, display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "middle", lineHeight: 0, width: size, height: size },
    });
  }

  return React.createElement("span", {
    className,
    "aria-hidden": true,
    style: { ...style, display: "inline-flex", alignItems: "center", justifyContent: "center", verticalAlign: "middle", lineHeight: 0, width: size, height: size },
    dangerouslySetInnerHTML: { __html: svg },
  });
}
