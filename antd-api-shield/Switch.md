# Switch — antd API 屏蔽清单

- **antd → eview-react**: Toggle（需二次确认用 Switch，同 API 超集）
- **antd 完整 API**: `autoFocus`/`checked`/`checkedChildren`/`defaultChecked`/`disabled`/`loading`/`size('default'|'small')`/`onChange(checked, event)`/`onClick(checked, event)`/`unCheckedChildren`
- **eview-react 可转换**: `toggled`/`onToggle(value)`/`data([关值,开值])`/`label`/`labelPosition`/`taggledChildren`/`unTaggledChildren`/`disabled`/`required`；Switch 超集：`isControlToggled`(二次确认)
- **需屏蔽**:
  - `loading` — Toggle 无 loading 态（用 disabled+业务状态）
  - `size`（small） — Toggle 无 size prop
  - `onClick` — Toggle 只有 onToggle
  - `autoFocus` — 无对应
- **可重命名（不屏蔽）**: `checked`→`toggled`、`onChange`→`onToggle`、`checkedChildren`→`taggledChildren`、`unCheckedChildren`→`unTaggledChildren`（注意拼写）；`disabled` 保留正确拼写

> 总览、横切类与决策汇总见 [README.md](./README.md)
