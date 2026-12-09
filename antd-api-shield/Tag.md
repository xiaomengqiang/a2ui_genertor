# Tag — antd API 屏蔽清单

- **antd → eview-react**: Tag（@/shared 包壳，调用点保留 antd 写法）
- **antd 完整 API**: `color`、`closable`、`onClose`、`closeIcon`、`icon`、`bordered`、`children`、`Tag.CheckableTag`
- **eview-react 可转换**: `color`（预设/状态/自定义 hex）、`closable`、`onClose`、`icon`（改写到 children 最前）
- **需屏蔽**:
  - `Tag.CheckableTag` — eview 无子组件导出，改 `Tag`+`onClick`+`color` 切换选中态
  - `closeIcon`（自定义关闭图标） — eview 无该 prop，自定义图标功能丢失
  - `bordered` — eview 接收但忽略，传入无效果
  - `icon` prop（组件节点形态） — 建议生成阶段直接写 `<Tag><IconPlusIc*/>文字</Tag>`（icon 前置到 children），避免遗漏改写

> 总览、横切类与决策汇总见 [README.md](./README.md)
