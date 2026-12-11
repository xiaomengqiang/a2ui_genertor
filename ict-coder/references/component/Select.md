# Select 选择器使用规范

用于从一组选项中选择一个或多个值，支持搜索。

## Don't

- 不要使用 `prefix` 前缀装饰；附加内容用控件外的独立文本。
- 不要设置 `tagRender`/`optionRender`/`dropdownRender`，不支持自定义渲染钩子。
- 不要设置 `loading`。
- 不要设置 `fieldNames`，选项字段固定为 `text`/`value`。
- 不要设置 `open`/`defaultActiveFirstOption`，展开状态由组件内部管理。
- 不要设置 `tokenSeparators`，不支持分隔符自动建项。
- 不要设置 `labelInValue`，`value` 即值本身。
- 不要设置 `variant`。
- 不要设置 `mode="tags"`，不支持标签新建模式。
