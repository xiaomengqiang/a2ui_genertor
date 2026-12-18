// 图标模块（统一）—— 一个 <Icon> 组件按 src 内部分流：
//   - 路径/URL（lucide）→ CSS-mask，currentColor 继承，暗色自动跟随，不联网
//   - 图标名（IconPlus `ic_...`）→ transform 烘焙 variant+color（getIconInfo 取模板，内网）
// useIcon(src,{type,color,size}) —— string 型 icon prop 的主题响应式 base64 hook（src 收路径或名）。
// import { Icon, useIcon } from "@/shared/Icon";
export { Icon } from "./Icon.jsx";
export { default } from "./Icon.jsx";
export { useIcon } from "./useIcon.js";
