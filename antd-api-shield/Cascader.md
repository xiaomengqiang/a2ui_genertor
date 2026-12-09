# Cascader — antd API 屏蔽清单

- **antd → eview-react**: Cascader（@/shared 手写兼容件，API 基本同 antd）
- **antd 完整 API**: `options`/`value`/`defaultValue`/`onChange(value, selectedOptions[])`/`changeOnSelect`/`expandTrigger`/`showSearch`/`allowClear`/`disabled`/`placeholder`/`fieldNames`/`loadData`/`multiple`/`displayRender`/`open`/`onDropdownVisibleChange`/`suffixIcon`/`size`/`prefix`/`bordered`/`variant`/`notFoundContent`/`popupClassName`/`listHeight`/`virtual`/`tagRender`
- **eview-react 可转换**: 手写件近乎完全对标 antd——`options`/`value`/`defaultValue`/`onChange`/`placeholder`/`disabled`/`allowClear`/`showSearch`/`changeOnSelect`/`multiple`/`fieldNames`/`expandTrigger`/`loadData`/`displayRender`/`open`/`onDropdownVisibleChange`/`placement`/`suffixIcon`/`expandIcon`/`clearIcon`/`removeIcon`/`notFoundContent`/`popupClassName`/`popupStyle`/`popupRender`/`getPopupContainer`/`maxTagCount`/`maxTagPlaceholder`/`showCheckedStrategy`/`size`/`status`/`variant`/`bordered`/`loading` 均保留 antd 写法（仅 `virtual`/`listHeight`/`tagRender` 除外）
- **需屏蔽**:
  - `prefix` — spec 已禁；手写件未声明
  - 无 children 的内置选择框形态 — spec 要求包裹形态
  - `virtual`/`listHeight`/`tagRender` — 手写件未实现（无虚拟滚动、多选标签走内部渲染）；其余 antd Cascader API 手写件已支持
- **整组件屏蔽**: 否（手写兼容件 API 近乎完全对标 antd，仅 `virtual`/`listHeight`/`tagRender` 未实现）

> 总览、横切类与决策汇总见 [README.md](./README.md)
