# Tooltip — antd API 屏蔽清单

- **antd → eview-react**: TipBox
- **antd 完整 API**: `title`/`open`/`onOpenChange`/`placement`/`arrow`/`trigger`/`color`/`overlayClassName`/`overlayStyle`/`overlayInnerStyle`/`getPopupContainer`/`mouseEnterDelay`/`mouseLeaveDelay`/`zIndex`/`fresh`/`destroyTooltipOnHide`/`builtinPlacements`/`align`/`autoAdjustOverflow`
- **eview-react 可转换**: 同 Popover（`<TipBox content trigger direction>`，`content` 对应 antd `title`，`type="simple"` 简洁气泡）
- **需屏蔽**:
  - `trigger="contextMenu"` — 无右键触发
  - `color`(自定义背景/文字色) — TipBox 无 color/主题色覆写
  - `open`/`onOpenChange`(与 children 并用) — 无法受控
  - `mouseEnterDelay`/`mouseLeaveDelay` — 无延迟参数
  - `overlayStyle`/`overlayClassName`/`overlayInnerStyle` — 无浮层样式分区
  - `getPopupContainer`/`fresh`/`destroyTooltipOnHide`/`align`/`autoAdjustOverflow`/`builtinPlacements` — 均无对应
  - `zIndex` — autoZindex 自动管理
  - `arrow={ {pointAtCenter} }` — 无动态指向

> 总览、横切类与决策汇总见 [README.md](./README.md)
