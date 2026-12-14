# Breadcrumb

## 设计规范

# Breadcrumb 面包屑使用规范

用于展示当前页面在层级结构中的位置。

## 使用规则

- 详情页、报告页和深层配置页使用；一级工作台或无层级页面不使用。

## 布局

- 放在页面标题或内容区上方，视觉权重低于页面标题。
- 路径过长时折叠或下拉，名称截断为单行，不挤压标题和操作区。

## Don't

- 不要用 Breadcrumb 替代主导航、Tabs 或 Steps。
- 不要为了凑层级添加虚假路径。
- 不要使用开发组件不存在的属性或枚举值。
- 不要在 `items` 数据里设置 `menu` 属性，也不要在 `title` / label 中包 `<Dropdown>` 实现下拉。
- 不要设置 `items[].dropdownProps`/`items[].className`/。
- 不要使用 `itemRender` 自定义单项渲染。
- 不要使用 `<Breadcrumb.Item>` 子元素形态（含 `overlay`）——用 `items` 数据驱动。