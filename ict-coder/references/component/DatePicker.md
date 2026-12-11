# DatePicker 日期选择器使用规范

用于选择日期、日期范围、周、月、季度或年份。

## Don't

- 不使用 `presets` 属性；预设快捷选项用原生 HTML + CSS 自行实现。
- 不要使用 `disabledDate`（禁周末、特定日期列表等复杂逻辑）。
- 不要设置 `allowClear`、`open`/`onOpenChange`、`disabledTime`、`variant`。
- 不要设置 `cellRender`/`dateRender`、`defaultPickerValue`。
- 不要设置 `pickerValue`。
- 不要在单选模式使用 `onOk`——`onOkClick` 仅 range 模式可用。
- 不要设置 RangePicker 的 `ranges`/`separator`/数组 `placeholder`/`order`。
- 不要设置 `suffixIcon`/`inputReadOnly`/`placement`/`onSelect`/`mode`/`getPopupContainer`/`popupClassName`/`bordered`。
- 不要设置 `nextIcon`/`prevIcon`。
