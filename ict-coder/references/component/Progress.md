# Progress 进度条使用规范

**整组件禁用**：不要使用 antd Progress；进度展示用原生 HTML + CSS实现。

用于展示任务或操作的当前进度。

## Don't

- 不使用 `steps` 属性；分段进度用原生 HTML + CSS 自行实现。
- 不使用 `type="dashboard"` 形态；仪表盘形态用 `GaugeChart` 或原生 HTML + CSS 自行实现。
