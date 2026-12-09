# Checkbox — antd API 屏蔽清单

- **antd → eview-react**: Checkbox
- **antd 完整 API**: `checked`/`defaultChecked`/`disabled`/`indeterminate`/`onChange(e)`/`autoFocus`/`value`/`name`/`title`
- **eview-react 可转换**: `label`/`value`/`checked`/`halfChecked`/`disabled`/`labelPosition`/`onChange(value, checked, event, additionalData)`/`onPreChange`/`tipText`/`name`
- **需屏蔽**:
  - `autoFocus` — eview 无对应
  - `onChange(e)` / `e.target.checked` 写法 — 回调签名本质不同（首参 value、次参才是 checked）
- **可重命名（不屏蔽）**: `indeterminate`→`halfChecked`、`children`→`label`、`title`→`tipText`

> 总览、横切类与决策汇总见 [README.md](./README.md)
