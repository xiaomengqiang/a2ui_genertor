# Spin 加载中使用规范

用于页面局部或全局的加载等待状态。必须按场景显式传 `size`，不要裸用默认档：

- `small`：行内轻量加载（表格行内、筛选区、按钮旁）
- `default`：卡片/面板级局部加载
- `large`：页面级、弹窗主体、大块空白区域

## Don't

- 不要设置 `delay`，不支持延迟显示。
- 不要设置 `percent`，不支持进度语义。
- 不要设置 `fullscreenIndicator`，不支持全屏指示器替换。
- 不要设置 `wrapperClassName`，不生成包裹层 DOM。
