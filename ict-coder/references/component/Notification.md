# Notification 通知提醒使用规范

用于展示较复杂的通知内容，从页面角落滑出，可手动关闭。

## Don't

- 不要调用 `notification.xxx()`/`useNotification()` 等命令式 API，用声明式 state 驱动。
- 不要设置 `stack`/`maxCount`/`pauseOnHover`。
- 不要设置通知体 `onClick`。
- 不要设置 `closeIcon`/`getContainer`/`rtl`。
- 不要调用 `notification.config()`。
