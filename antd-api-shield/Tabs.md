# Tabs — antd API 屏蔽清单

- **antd → eview-react**: Tab / TabItem
- **antd 完整 API**: `items[{key,label,children,disabled,closable,icon}]`/`activeKey`/`defaultActiveKey`/`onChange(key)`/`type('line'|'card'|'line-card'|'editable-card')`/`size`/`centered`/`tabPosition`/`tabBarGutter`/`tabBarExtraContent`/`tabBarStyle`/`tabItemStyle`/`destroyInactiveTabPane`/`animated`/`indicator`/`addIcon`/`removeIcon`/`onEdit`/`onTabClick`/`onTabScroll`/`renderTabBar`/`moreIcon`/`popupClassName`/`ghost`/`keyboard`；JSX `<Tabs><TabPane/></Tabs>`
- **eview-react 可转换**: `selectedIndex`/`onClick(index,title,event)`/`onClose(index,event,title)`/`type('main'|'sub')`/`position('top'|'bottom'|'left'|'right')`/`draggable`(默认 true)/`lazyLoad`/`isShowCloseBtns`/`headStyle`/`tabContentStyle`；TabItem: `title`/`closable`/`disabled`/`icon`/`titleExtraContent`
- **需屏蔽**:
  - `type="editable-card"`/`type="line-card"` — spec 已禁 / eview 无对应（仅 main/sub）
  - `size` — eview Tab 无 size prop
  - `centered`/`tabBarGutter`/`animated`/`indicator`/`addIcon`/`removeIcon`/`onTabScroll`/`renderTabBar`/`moreIcon`/`popupClassName`/`ghost`/`keyboard` — 均无对等
  - `onEdit`（add 语义） — eview 新增页签由业务维护数组，无组件级 add API
  - `tabBarExtraContent` — eview 无此 prop，增加页签靠业务数组 push
- **默认值反向坑（高危）**: `draggable` 默认 **true**，必须显式 `draggable={false}`，否则页签被拖乱
- **高危**: `onClick(index,title,event)` 不是 `onChange`，参数是 index 非 key；遍历 TabItem 必须判空兜底 `(tabs||[]).map(...)` 否则白屏崩溃
- **可重命名（不屏蔽）**: `items`→map TabItem children、`activeKey`→`selectedIndex`、`tabPosition`→`position`、`type="line"`→`type="main"`、`type="card"`→`type="sub"`

> 总览、横切类与决策汇总见 [README.md](./README.md)
