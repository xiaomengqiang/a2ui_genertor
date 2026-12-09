# TimePicker — antd API 屏蔽清单

- **antd → eview-react**: TimePicker（@/shared 包壳；根导出名 TimeSelector）
- **antd 完整 API**: `value`(dayjs)/`defaultValue`/`onChange(time, timeString)`/`format`/`use12Hours`/`disabled`/`disabledTime`/`allowClear`/`open`/`onOpenChange`/`size`/`suffixIcon`/`placement`/`showNow`/`hideDisabledOptions`/`hourStep`/`minuteStep`/`secondStep`/`presets`/`popupClassName`/`bordered`/`variant`/`status`；`TimePicker.RangePicker`
- **eview-react 可转换**: `time`(数字数组 `[h,m,s]`)/`onChange(string[])`/`format('hh:mm:ss'|'hh:mm'|'mm:ss'` 小写)/`disabled`/`display`/`size`/`label`/`required`/`amPm`/`supportEmptyTime`/`direction`/`timeEmbedded`/`getValue()`
- **需屏蔽**:
  - `TimePicker.RangePicker`（及 `ranges`/`order`/`placeholder[]`） — spec 已禁；eview 无 RangePicker
  - `value`/`defaultValue`（dayjs 类型） — eview 用 `time` 数字数组
  - `allowClear` — eview 无清除 prop（空值用 `supportEmptyTime` + `time=[]`）
  - `open`/`onOpenChange` — eview 无受控面板
  - `disabledTime`/`hideDisabledOptions`/`hourStep`/`minuteStep`/`secondStep`/`presets`/`showNow`/`suffixIcon`/`placement`/`popupClassName`/`bordered`/`variant`/`status` — 均无对等（`showNow` "现在"按钮丢失，需则组件旁加 Button 调 `time={[h,m,s]}` 取 new Date()）
  - `format` 大写 `HH:mm:ss` — eview 必须小写 `hh:mm:ss`
- **回调签名本质不同（高危）**: `onChange(time, timeString)` dayjs → `onChange(string[])`；value 形态 dayjs→数字数组

> 总览、横切类与决策汇总见 [README.md](./README.md)
