# Modal — antd API 屏蔽清单

- **antd → eview-react**: Dialog（声明式）；`Modal.confirm/info/success/warning/error` → MessageDialog
- **antd 完整 API**: `open`/`title`/`closable`/`closeIcon`/`onCancel`/`onOk`/`okText`/`cancelText`/`okType`/`okButtonProps`/`cancelButtonProps`/`confirmLoading`/`footer`/`centered`/`width`/`mask`/`maskClosable`/`getContainer`/`keyboard`/`destroyOnClose`/`zIndex`/`wrapClassName`/`modalRender`/`forceRender`/`afterClose`/`afterOpenChange`/`loading`/`styles`/`classNames`；命令式 `Modal.confirm({...})` 返回 instance(.update()/.close()/.destroy())；`Modal.destroyAll()`；`Modal.useModal()`
- **eview-react 可转换**: `Dialog`: `isOpen`/`onClose`(不自动关)/`title`/`children`/`buttons=[{text,status,onClick,disabled}]`/`size=[w,h]`/`position`/`modal`/`closable`/`closeOnEscape`/`movable`/`resizable`/`destroyOnClose`(默认 true)/`zindex`(默认 9999)/`mountId`；`MessageDialog`: `type`(info/success/error/warn/confirm/risk/highRisk)/`isOpen`/`content`/`buttons={{ok,cancel}}`/`hasChecked`/`iconLocation`(必须显式 "title")
- **需屏蔽**:
  - `modalRender`/`forceRender`/`afterOpenChange`/`afterClose` — eview 无对应
  - `closeIcon`（自定义 ReactNode） — eview `closable` 仅 boolean
  - `getContainer` 函数形式 — eview 仅 `mountId`(字符串 id)
  - `zIndex > 9999` — eview Dialog zindex 禁止超过 9999
  - `Modal.useModal()`(Context Hook) — eview 无 Context 注入命令式 API
  - `Modal.destroyAll()` — 无全局销毁 API
  - `okType:"link"/"dashed"/"ghost"/"text"` — eview Button status 仅 default/primary/risk/text
  - `okButtonProps`/`cancelButtonProps` 带 loading/icon/htmlType — eview buttons 项仅 text/status/disabled/onClick
  - 命令式 instance `.update()/.close()/.destroy()` — 无 eview 对应，须重构为 state 驱动
  - `styles`/`classNames`(header/body/footer 分区) — eview 仅整体样式
- **可重命名（不屏蔽）**: `open`→`isOpen`、`footer`→`buttons` 数组、`onClose` 不自动关

> 总览、横切类与决策汇总见 [README.md](./README.md)
