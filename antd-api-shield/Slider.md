# Slider — antd API 屏蔽清单

- **antd → eview-react**: DragInput（导出名非 Slider）
- **antd 完整 API**: `min`/`max`/`step`/`marks({value:label})`/`range`/`value`/`defaultValue`/`onChange(value)`/`onChangeComplete`/`onAfterChange`/`tooltip`/`included`/`disabled`/`vertical`/`reverse`/`trackStyle`/`handleStyle`/`railStyle`/`dotStyle`/`draggableTrack`/`keyboard`/`autoFocus`
- **eview-react 可转换**: `value`(数组)/`type('single'|'range')`/`min`/`max`/`precision`/`onChange(value[],changeValue?)`/`markIndexes(number[])`/`unit`/`labelFormat`/`displayInput`(默认 true)/`disabled`/`stickStyle`/`barStyle`/`inputStyle`
- **需屏蔽**:
  - `step` — DragInput 无 step（仅 precision）
  - `marks`（对象形式 `{value: label}`） — eview 只有 `markIndexes`(位置数组)+`labelFormat`，无法为任意 value 给独立文字
  - `tooltip` — DragInput 无 tooltip
  - `vertical`/`reverse` — 无对应
  - `trackStyle`/`handleStyle`/`railStyle`/`dotStyle` — 仅局部样式，粒度不同
  - `included` — 无可选区间段概念
  - `draggableTrack`/`keyboard`/`autoFocus` — 无对应
  - `onAfterChange`/`onChangeComplete` — 只有 onChange
- **用法约束（高危）**: value 必须数组（单滑块 `[v]`）；`displayInput` 默认 true，单独使用须显式 `displayInput={false}`

> 总览、横切类与决策汇总见 [README.md](./README.md)
