# Tree 结构树使用规范

用于浏览和选择具有父子关系的层级数据。

## 使用规则

- Tree 用于组织、资源、设备和文件目录；页面导航使用 Menu。
- 不使用 `showLine` 属性；用户明确要求连接竖线时，不用 Tree 组件，用原生 HTML + CSS 自行实现。

## 布局

- 长节点名截断并提供 Tooltip 或详情。
- 节点很多时在 Tree 外提供搜索或分组。

## Don't

- 禁止 `showLine` 属性。
- 不要用 Tree 替代普通 Select、主导航或表格。
- 不要在节点内放复杂表单、图表或多行说明。
- 不要设置 `fieldNames`。
- 不要设置 `filterTreeNode`/`treeDataSimpleMode`。
- 不要设置 `titleRender`。
- 不要使用 `defaultExpandAll`/`defaultExpandedKeys`/`defaultCheckedKeys`/`defaultSelectedKeys`/`autoExpandParent`。
- 不要使用 `defaultExpandParent`。
- 不要设置 `showIcon`/`icon`/`switcherIcon`。
- 不要设置 `loadedKeys`/`onLoad` 与节点级 `selectable={false}`/`disableCheckbox`。