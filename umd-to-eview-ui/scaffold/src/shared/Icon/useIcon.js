/**
 * useIcon —— string 型 icon prop 的主题响应式 base64 预载 hook（通用：src 收路径或图标名）。
 *
 * 用于 eview-ui 收 string（图片路径 / base64 data URL）的图标 prop：
 * Button.leftIcon/rightIcon、Card.icon、Crumbs.icon、Tab.icon、Accordion.icon、
 * PageMessage.icon、Tree.iconLeaf ……（详见 references/components/Icon.md 一类表）。
 *
 * src 收两种：
 *   - 图标名（IconPlus `ic_xxx`）—— getIconInfo 取模板 → transform 烘焙 variant+color → base64
 *   - 路径（lucide `/uploads/icons/x.svg`）—— fetch 平 SVG → transform 兜底烘色（fallbackRecolor
 *     替换 currentColor 为解析色）→ base64（string 位隔离 <img> 不再渲染成黑色）
 *
 * - 传 `color`：按指定色烘焙，不随主题变（Button 彩色 status（primary/risk 固定白文本）必须传 '#fff'，不传则烘 surface 文本色落彩色底=深图标；
 *   light/dark 两套主题都对）。
 * - 不传 `color`：默认跟随主题文本色翻转（on-surface），主题切换瞬时换色、无闪烁。
 *
 * 调用侧：
 *   const icon = useIcon('ic_public_search', { size: 16, type: 'filled', color: '#fff' }); // IconPlus, Button primary
 *   const icon = useIcon('/uploads/icons/star.svg', { size: 14 });                          // lucide, 跟随主题
 *
 * 缓存：base64 按 `${src}|${color}|${size}|${type}` 缓存；命中时同步返回
 *（`return cache.get(key) || url`），主题切换那一刻即拿到新色 base64，无空帧。
 * 原始 SVG XML 走 core/fetch.js 的 svgCache，重烘焙不重新请求网络。
 */
import { useEffect, useState } from 'react';
// 直接从 core 引入，避免经 barrel(index.jsx) 形成循环依赖
import { getIconBase64 } from './core/index.js';
import { useApp } from '@/context.jsx';

// 无 color 时的默认色：跟随主题文本色（eview-ui aui3-1 规范值，可按设计 token 调）
const SURFACE_TEXT = { light: '#191919', dark: '#DFDFDF' };

const cache = new Map(); // `${name}|${color}|${size}|${type}` → base64 data URL

export function useIcon(src, { size = 16, color, type } = {}) {
  const { isDark } = useApp();
  const resolved = color || (isDark ? SURFACE_TEXT.dark : SURFACE_TEXT.light);
  const key = `${src}|${resolved}|${size}|${type}`;

  const [url, setUrl] = useState(() => (src ? cache.get(key) || '' : ''));
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const hit = cache.get(key);
    if (hit) { setUrl(hit); return; }
    getIconBase64(src, { color: resolved, size, type }).then((u) => {
      if (!alive || !u) return;
      cache.set(key, u);
      setUrl(u);
    });
    return () => { alive = false; };
  }, [key]);

  // 命中缓存时同步返回：主题切换瞬时拿到新色 base64，无异步等待、无空帧闪烁
  return src ? (cache.get(key) || url) : '';
}
