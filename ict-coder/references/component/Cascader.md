# Cascader 级联选择使用规范

用于从多层级联数据中逐级选择（省市区、设备树等场景）。

## Don't

- 不要使用 `prefix` 前缀装饰；附加内容用控件外的独立文本。
- 不要设置 `virtual`/`listHeight`/`tagRender`。
