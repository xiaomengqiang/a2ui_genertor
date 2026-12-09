# Badge — antd API 屏蔽清单

- **antd → eview-react**: Badge
- **antd 完整 API**: `count`、`overflowCount`、`dot`、`showZero`、`status('success'|'processing'|'error'|'default'|'warning')`、`color`、`text`、`offset`、`size('default'|'small')`、`title`、`children`
- **eview-react 可转换**: `content`、`dot`、`max`、`showZero`、`status('default'|'success'|'error'|'warning'|'off')`、`text`、`offset`
- **需屏蔽**:
  - `color` — eview 无 color prop（spec 已禁，只用默认红色）
  - `size` — eview 无 size prop
  - `status="processing"` — eview status 枚举无 processing（蓝色脉冲态）
  - `status`（整体） — spec 规定只用默认红色形态
  - `title` — eview 无 title prop

> 总览、横切类与决策汇总见 [README.md](./README.md)
