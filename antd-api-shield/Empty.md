# Empty — antd API 屏蔽清单

- **antd → eview-react**: Empty
- **antd 完整 API**: `image`、`description`、`imageStyle`、`children`、`Empty.PRESENTED_IMAGE_DEFAULT`/`SIMPLE`
- **eview-react 可转换**: `type('success'|'fail')`、`description`、`icon`/`imgSrc`
- **需屏蔽**:
  - `image` — spec 已禁（全局配置接管）；eview 用 `type`/`imgSrc`/`icon`
  - `imageStyle` — eview 无该 prop
  - `Empty.PRESENTED_IMAGE_*` — eview 无对应常量，用 `type` 枚举

> 总览、横切类与决策汇总见 [README.md](./README.md)
