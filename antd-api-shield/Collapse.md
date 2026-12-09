# Collapse — antd API 屏蔽清单

- **antd → eview-react**: Panel / PanelItem；**ict-coder 当前已 banned**
- **antd 完整 API**: `items[{key,label,children,collapsible,showArrow,forceRender}]`/`defaultActiveKey`/`activeKey`/`accordion`/`onChange(key)`/`bordered`/`ghost`/`collapsible`/`expandIcon`/`expandIconPosition`/`destroyInactivePanel`/`size`；旧 `Collapse.Panel`(header/key/disabled/showArrow/extra)
- **eview-react 可转换**: `Panel`: `selectedIndex`(索引数组)/`enableMultiExpand`(默认 false=手风琴)/`onExpand(index,event)`/`onClose(index,event,collapsed)`/`destroyInactivePanel`；`PanelItem`: `title`/`expanded`(非受控初始)/`closable`(默认 true)
- **需屏蔽**:
  - `activeKey`/`defaultActiveKey` 用 key 字符串/数组 — eview 用 `selectedIndex` 索引数组
  - `accordion` — 语义取反（antd true=手风琴；eview `enableMultiExpand={false}`=手风琴）
  - `onChange(key)` — eview 拆成 onExpand/onClose，参数 key→index
  - `PanelItem.expanded` 用作受控展开 — 官方明确禁止，受控走 `selectedIndex`
  - `PanelItem.closable` 默认 true 显示移除按钮 — 须显式 `closable={false}`
  - `collapsible="header"/"disabled"/"icon"` — eview 无对应
  - `ghost`/`expandIcon`/`expandIconPosition`/`forceRender`/`bordered`/`size`/`classNames`/`styles` — 均无对应
  - `items` 数组形态 / 旧 `Collapse.Panel` — eview 是 children 驱动 `<PanelItem title>`
- **整组件屏蔽**: **是**（ict-coder 已 banned）。语义反转密集，用原生 HTML+CSS；eview Panel 仅作迁移目标

> 总览、横切类与决策汇总见 [README.md](./README.md)
