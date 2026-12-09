# Steps — antd API 屏蔽清单

- **antd → eview-react**: Steps（非包壳）
- **antd 完整 API**: `current`/`direction`/`initial`/`labelPlacement`/`size('default'|'small')`/`status('wait'|'process'|'finish'|'error')`/`type('default'|'primary'|'dot'|'navigation'|'inline')`/`percent`/`currentLabel`/`responsive`/`items[{title,description,status,disabled,icon}]`/`onChange(current)`/`progressDot`；JSX `<Steps><Step/></Steps>`
- **eview-react 可转换**: `data[{text,value,description,iconUrl,status,className}]`/`currentStep`(对应 `data[].value` 非下标)/`disabled`/`size('mini'|'small'|'middle'|'large')`/`onClick(index)`(只允许回跳)/`labelPlacement('vertical'|'horizontal'`，默认 vertical)/`direction`
- **需屏蔽**:
  - `type="inline"`/`type="navigation"` — spec 已禁；eview 无对应
  - `type="primary"` — eview 无 type 概念，整个 `type` prop 不用；形态区分走 `size`（`type="dot"`→`size="mini"`、`type="default"` 不写 type）
  - `percent` — eview 无进度百分比
  - `initial` — eview 无起始序号偏移
  - `currentLabel`/`responsive`/`progressDot` — eview 无对等（dot 形态改 `size="mini"`）
  - `<Step>` 子元素形态 — 需转 data 数组
- **默认值反向坑（高危）**: `labelPlacement` 默认值反转（antd 默认 `horizontal`=文字在右，eview 默认 `vertical`=文字在下），必须显式写 `labelPlacement="horizontal"`
- **可重命名（不屏蔽）**: `current`→`currentStep`、`items`→`data`、`type="dot"`→`size="mini"`

> 总览、横切类与决策汇总见 [README.md](./README.md)
