# Modal 模态弹窗使用规范

用于强打断型操作或重要详情确认的弹窗。

## 使用规则

- 必须设置 `centered` 使弹窗垂直居中。

## 布局

- 主体内容保持单一焦点，避免在弹窗内再堆叠复杂多栏布局；信息较多时改用抽屉或独立页面。
- 底部按钮组靠右排列，主操作在最右，顺序通常为：取消 / 次要操作 / 主操作。

## Don't

- 不要设置 `closable={false}`；右上角关闭 X 使用默认行为。
- 不要用 Modal 承载需要常驻或并行查看的内容；常驻内容用页面区域或抽屉。
- 不要让两个 Modal 同时打开承担同一流程；嵌套弹窗会破坏焦点与可达性。
- 不要设置 `modalRender`/`forceRender`/`afterOpenChange`/`afterClose`。
- 不要设置 `getContainer` 函数形态。
- 不要调用 `Modal.useModal()`/`Modal.confirm()` 等命令式方法及 instance 的 `.update()`/`.close()`/`.destroy()`，用声明式 state 驱动。
- 不要设置 `okType` 为 `link`/`dashed`/`ghost`/`text`。
- 不要在 `okButtonProps`/`cancelButtonProps` 里设置 `loading`/`icon`/`htmlType`。