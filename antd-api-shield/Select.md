# Select — antd API 屏蔽清单

- **antd → eview-react**: 单选→Select；多选→MultipleSelect；可输入过滤→InputSelect（均 @/shared 包壳）
- **antd 完整 API**: `mode('default'|'multiple'|'tags')`/`showSearch`/`filterOption`/`optionFilterProp`/`options`/`<Select.Option>`/`value`/`defaultValue`/`onChange(value, option)`/`onSelect`/`onDeselect`/`onClear`/`placeholder`/`allowClear`/`maxTagCount`/`tagRender`/`labelInValue`/`optionLabelProp`/`virtual`/`listHeight`/`size`/`variant`/`status`/`loading`/`disabled`/`suffixIcon`/`defaultActiveFirstOption`/`showAction`/`open`/`onDropdownVisibleChange`/`notFoundContent`/`dropdownRender`/`popupMatchSelectWidth`/`fieldNames`/`optionRender`/`tokenSeparators`
- **eview-react 可转换**:
  - Select(单选): `options([{text,value,icon,iconActive,tipData}])`/`value`/`defaultLabel`/`onChange(value,oldValue,text,oldText,event)`五参/`enableClear`/`virtualScroll`/`size`/`required`/`disabled`
  - MultipleSelect: `options([{text,value,disabled}])`/`value[]`/`placeholder`/`onChange(value[],changeValue[],event)`三参/`selectAll`/`searchable`/`enableCloseIcon`/`displayItems`/`virtualScroll`
  - InputSelect: `options([{text,value}])`/`value`/`onlySelect`/`placeholder`/`onChange(value,oldValue)`两参/`onInputEnter`/`enableClear`
- **需屏蔽**:
  - `mode="tags"`（输入新建标签能力） — eview MultipleSelect 不支持新建，能力丢失
  - `tagRender`/`optionRender`/`dropdownRender` — eview 无 render 钩子
  - `loading` — eview 三形态均无 loading prop
  - `defaultActiveFirstOption` — 无对应（eview 硬约束必须设默认选中 value）
  - `tokenSeparators` — 无分隔符自动建项
  - `open`（受控展开） — eview 展开由组件内部管理
  - `labelInValue` — value 即值本身，建议禁用以值驱动
  - `status`/`variant` — 无对应
  - `fieldNames` — 字段固定 `text`/`value`，须数据层映射
- **可重命名（不屏蔽）**: `placeholder`→`defaultLabel`(Select)/保留(MultipleSelect/InputSelect)、`allowClear`→`enableClear`/`enableCloseIcon`、`maxTagCount`→`displayItems`、`<Select.Option>`→`options` 数组

> 总览、横切类与决策汇总见 [README.md](./README.md)
