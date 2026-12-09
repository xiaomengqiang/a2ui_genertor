# Input — antd API 屏蔽清单

- **antd → eview-react**: TextField（@/shared 包壳）
- **antd 完整 API**: `value`/`defaultValue`/`placeholder`/`onChange(event)`/`onPressEnter`/`onInput`/`maxLength`/`size`/`disabled`/`readOnly`/`prefix`/`suffix`/`addonAfter`/`addonBefore`/`allowClear`/`showCount`/`status`/`variant`/`bordered`/`type`；`Input.Search`(enterButton/loading/onSearch)、`Input.Password`(visibilityToggle/iconRender)
- **eview-react 可转换**: `value`/`placeholder`/`onChange(value, oldValue, event)`/`onBlur(event, value)`/`type('text'|'password')`/`maxLength`/`prefix`(包壳)/`suffix`/`disabled`/`readOnly`/`size`/`required`/`validator`
- **需屏蔽**:
  - `allowClear` — eview 无清除按钮
  - `onPressEnter` — TextField 无回车回调（搜索回车走 SearchInput）
  - `addonAfter`/`addonBefore` — eview 无附加包装槽
  - `showCount` — TextField 无字数计数（`maxLength` 只截断）
  - `status`/`variant`/`bordered` — eview 用 `validator`+`hintType` 表达校验态
  - `Input.Password` 的 `visibilityToggle`/`iconRender` — eview 密码框内部管理
  - `Input.Search`（enterButton/loading/onSearch） — 形态不同，须整体改用 SearchInput
- **回调签名本质不同（强制换参，非屏蔽但高危）**: `onChange(event)`→`onChange(value, oldValue, event)`，首参从 event 变 value

> 总览、横切类与决策汇总见 [README.md](./README.md)
