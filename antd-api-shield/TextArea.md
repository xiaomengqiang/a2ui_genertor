# TextArea — antd API 屏蔽清单

- **antd → eview-react**: TextArea（@/shared 包壳）
- **antd 完整 API**: `value`/`defaultValue`/`placeholder`/`onChange(event)`/`onPressEnter`/`onResize`/`autoSize(boolean|{minRows,maxRows})`/`rows`/`cols`/`maxLength`/`showCount`/`allowClear`/`disabled`/`readOnly`/`size`/`status`/`variant`/`bordered`
- **eview-react 可转换**: `value`/`placeholder`/`onChange(targetValue, value, event)`/`onBlur(event)`/`rows`/`cols`/`maxLength`(自带右下角计数)/`required`/`validator`/`disabled`/`readOnly`/`inputStyle`(可设 resize)/`sizeAuto`
- **需屏蔽**:
  - `autoSize`（尤其 `{minRows, maxRows}`） — eview 无自适应行高
  - `allowClear` — 无清除按钮
  - `onPressEnter` — 无回车回调
  - `onResize` — 无 resize 事件回调
  - `status`/`variant`/`bordered`/`size` — 无对应，校验走 `validator`+`hintType`

> 总览、横切类与决策汇总见 [README.md](./README.md)
