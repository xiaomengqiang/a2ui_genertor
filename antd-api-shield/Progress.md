# Progress — antd API 屏蔽清单

- **antd → eview-react**: **无对应组件**（handwrite-templates §8 仅手写最小集：line + `percent` + `status('normal'|'error'|'success')`，固定颜色/固定 `{p}%` 文案）
- **antd 完整 API**: `percent`、`type('line'|'circle'|'dashboard')`、`status('success'|'exception'|'normal'|'active')`、`steps`、`showInfo`、`strokeColor`/`strokeWidth`/`trailColor`、`format`、`gapDegree`/`gapPosition`、`width`、`success.percent`
- **需屏蔽（全部）**:
  - `type="circle"`/`type="dashboard"` — 手写模板仅 line
  - `steps` — 分段进度无对应
  - `strokeColor`/`strokeWidth`/`trailColor` — 手写颜色按 status 硬编码
  - `format` — 文案固定 `{p}%`
  - `status="active"` — 无动画态
  - `gapDegree`/`gapPosition`/`width`/`success.percent` — 均无对应
- **整组件屏蔽**: **是**。若业务强需进度条，仅允许 line + `percent` + `status('normal'|'success'|'error')` + `showInfo` 手写最小集

> 总览、横切类与决策汇总见 [README.md](./README.md)
