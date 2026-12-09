# Segmented — antd API 屏蔽清单

- **antd → eview-react**: SelectCard（**导出名是 SelectCard，不是 Segmented**）
- **antd 完整 API**: `options(string[]|{label,value,disabled?,icon?}[])`/`value`/`defaultValue`/`onChange(value)`/`size`/`block`/`disabled`/`vertical`/`name`
- **eview-react 可转换**: `data({value,text,disable?,tipsText?})`/`value`/`onChange(value, event)`/`type('default'|'small')`/`disable`(整体禁用)/`isTipShow`/`label`/`required`/`itemStyle`
- **需屏蔽**:
  - `block` — eview 无 block prop，宽度走 style/itemStyle
  - `size="large"` / `size="small"` — spec 限 middle；eview 仅 `type='default'|'small'`，无 large
  - `vertical` — spec 已禁；eview SelectCard 无竖向形态
  - `options[].icon`（独立 icon 字段） — SelectCard data 无 icon 字段，须并入 text
  - `name` — eview SelectCard 无 name，data 驱动选值无需表单语义 name
- **可重命名（不屏蔽）**: `options`→`data`、`label`→`text`、`disabled`→`disable`

> 总览、横切类与决策汇总见 [README.md](./README.md)
