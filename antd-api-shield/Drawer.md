# Drawer — antd API 屏蔽清单

- **antd → eview-react**: Drawer
- **antd 完整 API**: `open`/`onClose`/`title`/`placement`/`width`/`height`/`closable`/`closeIcon`/`destroyOnClose`/`forceRender`/`getContainer`/`mask`/`maskClosable`/`keyboard`/`push`/`size`/`extra`/`footer`/`footerStyle`/`headerStyle`/`bodyStyle`/`autoFocus`/`afterOpenChange`/`loading`/`styles`/`classNames`
- **eview-react 可转换**: `visible`/`onClose(isShowDrawer)`(不自动关)/`title`/`showTitle`/`tipData`/`placement`/`width`/`height`/`showMask`/`isClickMask`/`showClose`/`destroyOnClose`(默认 false)/`isMountBody`/`mountId`/`sizeDraggable`/`contentClassName`
- **需屏蔽**:
  - `extra`(头部额外内容) — eview 头部仅 title/tipData
  - `push`(多抽屉推挤) — eview 嵌套抽屉各自独立 visible
  - `size`('default'|'large') — eview 用 width/height 数字
  - `loading`(内置 Spin) — eview 无内置 loading，须自挂 `Loading type="local"`
  - `footer`+`footerStyle`(内置底部栏) — eview 无内置 footer，须自写 `<div className="app-drawer-footer">`
  - `autoFocus`/`forceRender`/`afterOpenChange`/`keyboard`(ESC) — eview Drawer 无 closeOnEscape
  - `getContainer` 函数形式 — eview `mountId` 字符串
  - `closeIcon`(自定义) — eview `showClose` 仅 boolean
  - `styles`/`classNames`(分段) — eview 仅整体
- **可重命名（不屏蔽）**: `open`→`visible`、`onClose` 不自动关、`destroyOnClose` 默认值同为 false（无反转坑）

> 总览、横切类与决策汇总见 [README.md](./README.md)
