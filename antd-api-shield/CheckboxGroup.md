# CheckboxGroup — antd API 屏蔽清单

- **antd → eview-react**: CheckboxGroup
- **antd 完整 API**: `options(string[]|{label,value,disabled?}[])`/`value`/`defaultValue`/`onChange(checkedValues)`/`disabled`/`name`；children 嵌套 `<Checkbox.Group><Checkbox/></Checkbox.Group>`
- **eview-react 可转换**: `data({value,text,checked?,tipText?})`/`value[]`/`onChange(value, oldValue, event)`/`selectAll`/`rows`/`required`/`disabled`/`validtor`/`hintType`
- **需屏蔽**:
  - `options[].disabled`（单项禁用） — eview `data` 项无 disable/disabled 字段，只能整组 disabled
  - children 嵌套形态 — eview 不支持 children，必须 data 驱动
  - `name` — eview CheckboxGroup 无 name，data 驱动选值无需表单语义 name
- **可重命名（不屏蔽）**: `options`→`data`、`label`→`text`

> 总览、横切类与决策汇总见 [README.md](./README.md)
