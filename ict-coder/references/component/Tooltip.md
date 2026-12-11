# Tooltip 文字提示使用规范

用于鼠标悬浮时显示简短提示信息。

## Don't

- 不要设置 `color`。
- 不要使用 `trigger="contextMenu"`。
- 不要设置 `open`/`onOpenChange`。
- 不要设置 `mouseEnterDelay`/`mouseLeaveDelay`。
- 不要设置 `overlayStyle`/`overlayClassName`/`overlayInnerStyle`。
- 不要设置 `getPopupContainer`/`align`/`fresh`/`destroyTooltipOnHide`/`autoAdjustOverflow`/`builtinPlacements`/`zIndex`。
- 不要设置 `arrow={{ pointAtCenter: true }}`。
