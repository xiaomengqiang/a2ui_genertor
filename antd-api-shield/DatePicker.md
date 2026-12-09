# DatePicker — antd API 屏蔽清单

- **antd → eview-react**: DatePicker（@/shared 包壳）
- **antd 完整 API**: `value`(dayjs)/`defaultValue`/`onChange(date, dateString)`/`format`(dayjs token)/`picker('date'|'week'|'month'|'quarter'|'year')`/`showTime`/`disabledDate(current)`/`allowClear`/`open`/`onOpenChange`/`disabledTime`/`status`/`variant`/`cellRender`/`dateRender`/`defaultPickerValue`/`onOk`/`suffixIcon`/`inputReadOnly`/`placement`/`size`/`presets`；RangePicker：`ranges`/`placeholder[]`/`separator`/`order`；JSX `DatePicker.RangePicker` / bare `RangePicker`
- **eview-react 可转换**: `type('date'|'datetime'|'month'|'quarter'|'year'|'week')`/`format`(固定模式)/`value`(Date|string|number)/`defaultValue`/`dateRange`/`range([])`/`onChange(dateString, date?, target?, dstDate?)`/`onOkClick`/`onBlur`/`required`/`disabled`/`readOnly`/`size`/`placeholder`/`timeFormat`/`amPm`/`showNow`/`popupDirection`/`ref.getValue()`
- **需屏蔽**:
  - `presets` — spec 已禁；eview 无对等
  - `format` 任意 dayjs token — eview format 只接受按 type 的固定模式，禁止逐 token 转换
  - `disabledDate`（复杂逻辑：禁周末/特定日期列表/非连续） — eview `dateRange` 仅支持一个连续区间
  - `allowClear` — eview 无清除按钮
  - `open`/`onOpenChange` — eview 无受控面板开关
  - `disabledTime` — eview datetime 无法禁用时分秒
  - `status`/`variant` — eview 无表单态 prop
  - `cellRender`/`cellsRender`/`dateRender` — eview 不支持自定义单元格渲染
  - `defaultPickerValue`/`pickerValue` — eview 无法控制面板默认月/年
  - `onOk`（单选 datetime） — eview `onOkClick` 仅 range 模式
  - `suffixIcon`/`inputReadOnly`(→readOnly)/`placement`(→popupDirection 有损)/`onSelect`/`mode`/`getPopupContainer`/`popupClassName`/`bordered`/`nextIcon`/`prevIcon` — 均无对等或重命名
  - RangePicker.`ranges`/`placeholder[]`(数组)/`separator`/`order` — eview 无对等
  - range 模式 `picker="month"/"quarter"/"year"/"week"` — eview range 只支持 `type="date"`/`"datetime"`
  - `<DatePicker.RangePicker>` / bare `<RangePicker>` JSX — 必须改 `<DatePicker range={...}>`
- **回调签名本质不同（高危）**: `onChange(date, dateString)`→`onChange(dateString, date, target?, dstDate?)`，参数顺序反转；value 类型 dayjs→native Date（须 `.toDate()`）

> 总览、横切类与决策汇总见 [README.md](./README.md)
