# Rate 评分使用规范

用于对事物进行星级评价。

## Don't

- 不要设置 `allowClear`，不支持再次点击清零。
- 不要设置 `characterRender`/`character`（含节点式 `character={<Icon/>}`、字符串与函数式任一形态），不支持自定义图标渲染。
- 不要设置 `tooltips`，不支持每星悬浮文案。
- 不要设置 `autoFocus`。
