# Dropdown

## 设计规范

# Dropdown 下拉菜单使用规范

用于从当前上下文展开一组操作或轻量导航入口。

## 使用规则

- 更多操作、导出、下载、复制和行操作使用 Dropdown；选择表单值使用 Select。
- 菜单项使用短动词或名词短语，同组语法保持一致。

## 布局

- 浮层贴近触发器并与其边缘对齐，靠近视口边缘时选择不会溢出的 `placement`。
- 菜单宽度容纳最长菜单项，文字保持单行。

## Don't

- 不要用 Dropdown 替代 Select、主导航或复杂层级选择。
- 不要在菜单项内放表单、图表或长段说明。
- 不要在 `menu` 属性的 `items` 数据里设置 `danger` 属性。
- 不要嵌套 `children` 实现多级子菜单；仅支持一级菜单。
- 不要设置 `trigger=["contextMenu"]`。
- 不要设置 `open`/`onOpenChange` 受控展开；展开状态由组件内部管理。
- 不要设置 `placement="topCenter"/"bottomCenter"/"left"/"right"`。
- 不要设置 `menu.selectable`/`menu.multiple`/`menu.selectedKeys`；Dropdown 是操作菜单，选值用 Select。
- 不要设置 `menu.onSelect`。
- 不要设置 `arrow`/`autoFocus`/`getPopupContainer`/`mouseEnterDelay`/`mouseLeaveDelay`/`destroyPopupOnHide`/`overlayClassName`/`overlayStyle`。