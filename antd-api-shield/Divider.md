# Divider — antd API 屏蔽清单

- **antd → eview-react**: Divider（API 基本一致）
- **antd 完整 API**: `type('horizontal'|'vertical')`、`dashed`、`orientation('left'|'right'|'center')`、`orientationMargin`、`plain`、`variant('dashed'|'dotted'|'solid')`、`children`
- **eview-react 可转换**: `type`、`dashed`、`orientation`、`children`
- **需屏蔽**:
  - `orientationMargin` — eview 无该 prop
  - `plain` — eview 无 plain（弱化文字样式）
  - `variant`（尤其 `variant="dotted"`） — eview 无 variant，虚线统一走 `dashed` boolean

> 总览、横切类与决策汇总见 [README.md](./README.md)
