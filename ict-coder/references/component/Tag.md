# Tag 标签使用规范

用于标记状态、分类或属性。

## 使用规则

- 状态/分类色一律走 antd `<Tag color="preset">` 的 `color` prop，皮肤已映射到 token、暗色自动跟随。

```jsx
<Tag color={color}>{label}</Tag>
```

- 标签前置图标直接写在 children 里：`<Tag><Icon/>文字</Tag>`。

## Don't
- 不要把 status / 业务枚举 / 数据值插值成 `className`，如 `` className={`st st-${kind}`} ``、`` className={`st ${cond ? "st-a" : "st-b"}`} ``。
- 不要为每种状态新建 CSS 类（如 `.st-warning` / `.st-success`），也不要重定义 `--color-tag-*` token。
- 不要设置 `closeIcon` / `closable` 属性；如果用户要求标签可关闭/可移除，用原生 HTML + CSS 自行实现。
- 不要使用 `Tag.CheckableTag`——无对应实现，需要可选中标签用 `Tag` + `onClick` + `color` 切换选中态。
