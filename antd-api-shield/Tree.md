# Tree — antd API 屏蔽清单

- **antd → eview-react**: Tree（非包壳）
- **antd 完整 API**: `treeData`/`fieldNames`/`checkable`/`checkedKeys`/`onCheck(checkedKeys, e)`/`selectedKeys`/`onSelect(keys, e)`/`expandedKeys`/`onExpand(keys, e)`/`autoExpandParent`/`defaultExpandAll`/`multiple`/`checkStrictly`/`draggable`/`showLine`/`showIcon`/`icon`/`switcherIcon`/`blockNode`/`virtual`/`height`/`loadData`/`loadedKeys`/`onLoad`/`filterTreeNode`/`titleRender`/`selectable`/`treeDataSimpleMode`
- **eview-react 可转换**: `data`(TreeNode[])`/`nodeKey`(默认 'id')`/`selectedKeys`/`onSelect(keys, node, event)`/`enableMultiSelect`(默认 true)`/`enableCheckbox`/`checkedKeys`/`onCheck(keys, node)`/`expandedKeys`/`onExpand(keys, node)`/`enableMultiExpand`/`disabelCheckAssociated`(默认 true)`/`loadData(itemData, callback)`/`height`/`connectLine`/`disabled`/`draggable`/`iconLeaf`/`iconExpanded`/`iconCollapsed`/`ref.findLevelNodes(value)`
- **需屏蔽**:
  - `fieldNames`（全字段映射） — eview 用 `nodeKey`(仅一个)，其余字段固定 `text`/`children`
  - `showLine` 连接线 — spec 已硬性禁
  - `titleRender` 自定义节点渲染 — eview 无对应
  - `filterTreeNode` 函数过滤 — eview 无对应（走 `ref.findLevelNodes`）
  - `treeDataSimpleMode` 扁平转树 — eview 无对应
  - `autoExpandParent`/`defaultExpandAll`/`defaultExpandParent`/`defaultExpandedKeys`/`defaultCheckedKeys`/`defaultSelectedKeys` — eview 纯受控，无 default 系列
  - 节点 `disableCheckbox` — eview 用 `hideRootCheckbox`，语义不完全等价
  - `onCheck(checkedKeys, info)` 第二参 info 含 checked/checkedNodes/halfCheckedKeys — eview 签名不同
  - 节点 `selectable={false}` 单节点禁选 — eview 无节点级 selectable
  - `showIcon`/`icon`/`switcherIcon` — eview 用三态 iconLeaf/iconExpanded/iconCollapsed
  - `loadedKeys`/`onLoad` — eview loadData 无 loadedKeys 概念
- **默认值反向坑（高危）**: `enableMultiSelect` 默认 **true**（antd 默认单选），单选导航树必须显式 `enableMultiSelect={false}`，否则 Ctrl 多选导致 `keys[0]` 错乱
- **强约束写法**: 字段用 `id`/`text`（禁 `key`/`title`）；`onExpand` 必须接（只传 expandedKeys 不接回调用户点箭头展开不了）；勾选用 `enableCheckbox`（禁 demo 的 `checkable`）；关闭父子联动用拼错的 `disabelCheckAssociated={false}`

> 总览、横切类与决策汇总见 [README.md](./README.md)
