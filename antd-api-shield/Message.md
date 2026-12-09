# Message — antd API 屏蔽清单

- **antd → eview-react**: DivMessage
- **antd 完整 API**: 命令式 `message.open/loading/success/error/info/warning/warn({content,duration,onClose,icon,key,onClick,className,style,type})`；`message.loading(content,duration,onClose)` 返回 close 函数；`message.destroy(key)`/`message.destroy()`；`message.useMessage()`；`message.config({top,duration,maxCount,prefixCls,getContainer,rtl})`
- **eview-react 可转换**: DivMessage 同上；type 映射：`message.info()`→`type="default"`、`success`→`success`、`error`→`error`、`warning`/`warn()`→`warn`、`loading()`→`type="default"`+`enableDisposeTimeOut={false}`
- **需屏蔽**:
  - **`message.info()`** — DivMessage 无 info 枚举，须转 `type="default"`（生成阶段直接禁止 info）
  - **`message.warning()`** — 须转 `type="warn"`（禁止 warning 拼写残留）
  - `message.loading()` 配合 key 后 `message.success(key)` 替换的链式更新 — eview 无命令式 instance、无按 key 替换，须重构为 state 驱动
  - `message.useMessage()`(Context Hook) — 无 Context 注入命令式 API
  - `message.destroy()`/`message.destroy(key)` — 无全局销毁
  - `message.config()` — 无全局 config
  - `onClick`(config)/`getContainer`/`maxCount`/`top`/`rtl` — 均无对应
- **高危**: DivMessage 通知浮层会与表单输入组件争焦点（重渲染导致 TextField/Select 失焦），须在输入回调中 `setNotice(null)` 或 `createPortal` 抽离

---

> 总览、横切类与决策汇总见 [README.md](./README.md)
