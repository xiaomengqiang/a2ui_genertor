# Menu — antd API 屏蔽清单

- **antd → eview-react**: `mode="inline"`/默认垂直 → Accordion（@/shared 包壳）；`mode="horizontal"` → 手写
- **antd 完整 API**: `mode('inline'|'horizontal'|'vertical')`/`items[{key,label,icon,disabled,danger,children,type}]`/`selectedKeys`/`openKeys`/`onOpenChange`/`onClick({key,keyPath,item,domEvent})`/`onSelect`/`inlineCollapsed`/`inlineIndent`/`theme`/`multiple`/`selectable`/`expandIcon`
- **eview-react 可转换**(Accordion): `data`(AccordionItem[])`/`selectedValue`(单 string)`/`onClick(node)`/`expanded`(默认 false，true=收起)`/`onExpand(flag)`/`enableExpand`/`hideIcons`/`hideTitleBar`/`enableMultiOpen`；AccordionItem: `title`/`value`/`icon`/`disabled`/`children`
- **需屏蔽**:
  - **`mode="horizontal"` 横向菜单** — eview 无横向菜单组件，**整场景屏蔽**（spec 已禁，用原生 HTML+CSS）
  - `items` 字段 `key`/`label` — 必须映射 `value`/`title`（嵌套 children 逐层映射）
  - `selectedKeys` 数组 — eview `selectedValue` 单 string
  - `onClick({key,keyPath,item,domEvent})` — eview `onClick(node)`，首参是数据对象，取 `node.value`，只叶子才选中
  - `onSelect`/`onDeselect` — eview 无对应
  - `openKeys`/`defaultOpenKeys`/`onOpenChange` — eview 父节点展开内部管理，无 openKeys
  - `inlineCollapsed` — **语义反转**（antd true=收起；eview `expanded=true`=收起）
  - `danger`/`type="group"`/`type="divider"`/`theme="dark"`/`inlineIndent`/`expandIcon`/`multiple`/`selectable` — 均无对应
  - 迁移默认必加 `hideTitleBar`(true)+`hideIcons`(单层平铺 true/可收起 false)，漏配样式错乱

> 总览、横切类与决策汇总见 [README.md](./README.md)
