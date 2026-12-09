# Spin — antd API 屏蔽清单

- **antd → eview-react**: Loading（Loader 同组件）
- **antd 完整 API**: `spinning`/`size('small'|'default'|'large')`/`tip`/`delay`/`wrapperClassName`/`fullscreen`/`fullscreenIndicator`/`indicator`/`percent`/`className`/`style`；包裹模式 `<Spin spinning><Table/></Spin>`
- **eview-react 可转换**: `isOpen`/`type('global'|'local'|'micro')`/`desc`/`iconUrl`/`textClassName`；local 需父容器 `position:relative`
- **需屏蔽**:
  - `size`('small'|'default'|'large') — eview 用 type 语义分(global/local/micro)非视觉尺寸枚举
  - `delay`(延迟显示) — eview isOpen 立即生效
  - `percent`(进度百分比) — eview 无进度条语义
  - `fullscreenIndicator` — eview 用 type="global"，无单独全屏指示器替换 prop
  - `wrapperClassName`(包裹模式容器样式) — eview 局部遮罩靠父容器 relative + type="local"，不生成 wrapper DOM
- **可重命名（不屏蔽）**: `spinning`→`isOpen`、`tip`→`desc`、`fullscreen`→`type="global"`、`indicator`→`iconUrl`

> 总览、横切类与决策汇总见 [README.md](./README.md)
