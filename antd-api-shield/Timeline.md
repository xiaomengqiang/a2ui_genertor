# Timeline — antd API 屏蔽清单

- **antd → eview-react**: Timeline（@/shared 手写 antd v6 兼容件）
- **antd 完整 API**: `mode('left'|'right'|'alternate')`/`items[{color,dot,label,children}]`/`reverse`/`pending`/`pendingDot`；`Timeline.Item`(color/dot/label/children/position)
- **eview-react 可转换**: 与 antd API 基本一致（`items`/`mode`/`reverse`/`pending`/`pendingDot`/`orientation`/`variant`/`Timeline.Item` 子元素形态）
- **需屏蔽**: 无（兼容件 API 近零改动）
- **约束**: `color` 只用预设 `blue`/`red`/`green`/`gray` 或合法 CSS 色值，不用 antd 已废弃的 `cyan`/`gold`/`purple` 等预设

> 总览、横切类与决策汇总见 [README.md](./README.md)
