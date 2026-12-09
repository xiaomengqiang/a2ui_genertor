# TreeSelect — antd API 屏蔽清单

- **antd → eview-react**: TreeSelector（@/shared 包壳）
- **antd 完整 API**: `treeData({title,value,key,children,disabled?,selectable?,isLeaf?})`/`value`/`defaultValue`/`onChange(value, label, extra)`/`multiple`/`treeCheckable`/`treeCheckStrictly`/`showCheckedStrategy`/`treeDefaultExpandAll`/`treeDefaultExpandedKeys`/`expandedKeys`/`onTreeExpand`/`allowClear`/`showSearch`/`treeNodeFilterProp`/`labelInValue`/`maxTagCount`/`maxTagPlaceholder`/`size`/`placeholder`/`disabled`/`fieldNames`/`prefix`/`virtual`/`listHeight`/`loadData`/`onSearch`/`notFoundContent`/`suffixIcon`
- **eview-react 可转换**: `treeData({id,text,children?,isLeaf?})`/`value`(string|string[])/`onChange(value, checkedKeys?)`/`enableCheckbox`(多选)/`clearable`/`required`/`disabled`/`size`/`expandedKeys`/`isClickableNonLeaf`/`onlySelect`/`showLeafText`/`onSearch`/`nodeKey`
- **需屏蔽**:
  - `labelInValue`（value 为 `{value,label}` 对象） — eview value 是 id 字符串/数组
  - value 传节点对象数组形态 — eview 多选 value 是 id 字符串数组
  - `treeCheckStrictly` — eview 无父子不联动对应
  - `showCheckedStrategy`(SHOW_ALL/SHOW_PARENT/SHOW_CHILD) — eview 无回填策略 prop
  - `fieldNames`（自定义字段名） — eview 节点固定 `id`/`text`/`children`
  - 受控 `expandedKeys` + `onTreeExpand` — eview `expandedKeys` 仅默认展开、无 `onTreeExpand`
  - `maxTagCount`/`maxTagPlaceholder` — 无对应
  - `virtual`/`listHeight` — 无虚拟滚动/列表高度
  - `treeNodeFilterProp` — 与 `nodeKey` 语义不等价，屏蔽；按默认 `text` 过滤或业务层自行过滤 treeData
  - `prefix` — spec 已禁
  - `suffixIcon`/`notFoundContent` — 无对应
  - **多选受控回填/清空场景** — eview 文档自标未验证，高风险；建议多选仅采集不回填
- **强约束写法**: `treeData` 字段 `title`/`value`/`key`→`text`/`id`、`multiple`/`treeCheckable`→`enableCheckbox`；onChange 只依赖首参 id

> 总览、横切类与决策汇总见 [README.md](./README.md)
