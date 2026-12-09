# Rate — antd API 屏蔽清单

- **antd → eview-react**: Rating
- **antd 完整 API**: `allowClear`/`allowHalf`/`character`/`characterRender`/`count`/`defaultValue`/`disabled`/`tooltips`/`value`/`onChange(value)`/`onHoverChange(value)`/`autoFocus`
- **eview-react 可转换**: `value`/`starCount`/`half`/`disabled`/`size`/`starColor`/`iconName`/`onClick(value)`/`onMouseOver(value)`/`onMouseLeave(value)`
- **需屏蔽**:
  - **`onChange`** — eview Rating 取值是 `onClick(value)`，**无 onChange**，用 onChange 永远收不到回调
  - `allowClear` — 无再次点击清零能力
  - `characterRender`/`character`（函数式） — 仅 `iconName` 支持替换，无任意 ReactNode 渲染钩子
  - `tooltips` — 无每星悬浮文案
  - `autoFocus` — 无对应
- **可重命名（不屏蔽）**: `count`→`starCount`、`allowHalf`→`half`、`onHoverChange`→`onMouseOver`+`onMouseLeave`

> 总览、横切类与决策汇总见 [README.md](./README.md)
