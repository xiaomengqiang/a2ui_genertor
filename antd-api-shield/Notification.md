# Notification — antd API 屏蔽清单

- **antd → eview-react**: DivMessage
- **antd 完整 API**: 命令式 `notification.open/success/info/warning/error({message,description,icon,btn,key,placement,duration,onClick,onClose,closeIcon,className,style,stack,maxCount,top,bottom,getContainer})`；`notification.destroy()`/`notification.destroy(key)`；`notification.useNotification()`；`notification.config({placement,top,bottom,getContainer,closeIcon,maxCount,duration,pauseOnHover,rtl,stack})`
- **eview-react 可转换**: `display`/`type('default'|'success'|'error'|'warn')`/`text`/`title`/`children`/`disposeTimeOut`/`enableDisposeTimeOut`/`onClose`/`closeIconDisplay`/`showIcon`/`icon`/`size`；**无命令式 API**，命令式→渲染式 + 外层 position:fixed 居中；**不脱离文档流**(非 portal)
- **需屏蔽**:
  - `placement`('topLeft'等) — DivMessage 不管定位，无角落滑入
  - `top`/`bottom` — 无内置偏移
  - `stack`(堆叠/分组)/`maxCount` — 无队列/堆叠
  - `pauseOnHover` — 无悬停暂停
  - `onClick`(点击通知体) — DivMessage 无 body onClick，仅 onClose
  - `closeIcon`(自定义)/`getContainer`/`rtl` — 均无对应
  - `notification.info()` — DivMessage type 无 info 枚举，须转 `type="default"`
  - `notification.useNotification()`(Context Hook) — eview 无 Context 注入命令式 API
  - `notification.destroy()`/`notification.destroy(key)` — 无全局销毁，须逐个 setDisplay(false)
  - `notification.config()` — 无全局 config

> 总览、横切类与决策汇总见 [README.md](./README.md)
