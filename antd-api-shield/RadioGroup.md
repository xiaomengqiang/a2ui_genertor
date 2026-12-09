# RadioGroup — antd API 屏蔽清单

- **antd → eview-react**: RadioGroup（**必须 `import RadioGroup from '@nce/eview-react/RadioGroup'` 默认导入**）
- **antd 完整 API**: `options`/`value`/`defaultValue`/`onChange(e)`/`size`/`name`/`disabled`/`optionType('default'|'button')`/`buttonStyle('outline'|'solid')`/children 形态/`Radio.Button`
- **eview-react 可转换**: `data({value,text,checked?})`/`value`/`onChange`(参数顺序冲突，须兼容写法)/`isControlled`(受控必传)/`required`/`disabled`/`type('vertical'|'horizontal')`/`rows`
- **需屏蔽**:
  - `optionType="button"` / `Radio.Button` / `buttonStyle` — spec 已禁；eview 无按钮形态（按钮形态归 SelectCard）
  - `size` — eview RadioGroup 无 size prop
  - `onChange(e)` / `e.target.value` 写法 — 回调签名本质不同（首参即选中值）
  - children 嵌套形态 — eview 不支持 children，必须 data
  - `name` — eview RadioGroup 无 name，data 驱动选值无需表单语义 name
- **可重命名（不屏蔽）**: `options`→`data`、`label`→`text`

> 总览、横切类与决策汇总见 [README.md](./README.md)
