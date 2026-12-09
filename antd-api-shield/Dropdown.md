# Dropdown — antd API 屏蔽清单

- **antd → eview-react**: DropDown
- **antd 完整 API**: `menu({items,onClick,selectable,selectedKeys,multiple})`/`trigger(数组)`/`placement`/`arrow`/`open`/`onOpenChange`/`disabled`/`overlay`(deprecated)/`overlayClassName`/`overlayStyle`/`getPopupContainer`/`autoFocus`/`destroyPopupOnHide`/`mouseEnterDelay`/`mouseLeaveDelay`/`children`
- **eview-react 可转换**: `data`(DropDownItem[])`/`children`/`onItemClick(item, e)`/`trigger('click'|'hover' 单字符串)`/`disabled`/`position('left'|'right'|'auto')`/`popupDirection('top'|'bottom'|'auto')`/`onDropDown(display)`/`onClosePopup()`/`selectedIndex`；DropDownItem: `text`/`value`/`disabled`/`label`(true=分组标题/分割线)
- **需屏蔽**:
  - **多级子菜单（菜单项 `children` 嵌套）** — DropDown 仅一级，**禁用多级 Dropdown 菜单**
  - `trigger` 数组 — eview 单字符串，且 antd 默认 hover、eview 默认 click，必须显式写
  - `open`/`onOpenChange` 受控展开 — eview 展开内部管理，**禁用受控展开 Dropdown**
  - `placement="topCenter"/"bottomCenter"/"left"/"right"` — eview 拆成 popupDirection+position，无 center；`position="left"` 有 CSS 偏移 1rem bug
  - `menu.items` 字段 `key`/`label` — 映射 `value`/`text`，分组标题用 `label:true`
  - `menu.onClick({key,domEvent})`/`menu.onSelect` — eview `onItemClick(item,event)`，首参是菜单项，`value=0` 有效不能用 `if(item.value)` 判缺失
  - `menu.selectable`/`menu.multiple`/`menu.selectedKeys` — DropDown 是操作菜单不是选值控件，**禁用 Dropdown 作选值用途**
  - `arrow`/`autoFocus`/`destroyPopupOnHide`/`mouseEnterDelay`/`mouseLeaveDelay`/`getPopupContainer`/`overlayClassName`/`overlayStyle` — 均无对应
  - `trigger="context"` 右键 — eview 仅 click/hover，**禁用右键菜单 Dropdown**
  - 菜单项 `danger` — spec 已禁；eview 无对应

> 总览、横切类与决策汇总见 [README.md](./README.md)
