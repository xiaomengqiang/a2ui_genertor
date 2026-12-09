# Popover — antd API 屏蔽清单

- **antd → eview-react**: TipBox
- **antd 完整 API**: `content`/`title`/`trigger('hover'|'click'|'focus'|'contextMenu',可数组)`/`placement`/`arrow`/`open`/`onOpenChange`/`overlayStyle`/`overlayClassName`/`overlayInnerStyle`/`mouseEnterDelay`/`mouseLeaveDelay`/`zIndex`/`getPopupContainer`/`fresh`/`destroyTooltipOnHide`/`align`/`autoAdjustOverflow`/`builtinPlacements`
- **eview-react 可转换**: 包裹式 `<TipBox content trigger direction><目标/></TipBox>`；`content`/`title`/`trigger('hover'|'click'|'focus')`/`direction`(12 方位)/`arrowDirection`/`type('normal'|'simple')`/`isMouseLeaveClose`/`isClosable`/`onClose`/`disposeTimeOut`/`display`/`position`
- **需屏蔽**:
  - `trigger="contextMenu"` — TipBox 无右键触发
  - `open`/`onOpenChange`(与 children 并用) — 有 children 时 display 不生效，无法受控显隐
  - `mouseEnterDelay`/`mouseLeaveDelay` — TipBox 无延迟参数
  - `overlayStyle`/`overlayClassName`/`overlayInnerStyle`(浮层样式分区) — eview 有 style/className/titleStyle 但无分区
  - `getPopupContainer`/`fresh`/`destroyTooltipOnHide`/`align`/`autoAdjustOverflow`/`builtinPlacements` — 均无对应
  - `zIndex` — TipBox 用 autoZindex 自动管理
  - `arrow={ {pointAtCenter} }` — TipBox arrowDirection 仅控方向/隐藏

> 总览、横切类与决策汇总见 [README.md](./README.md)
