# InputNumber — antd API 屏蔽清单

- **antd → eview-react**: Spinner（@/shared 包壳）
- **antd 完整 API**: `value`/`defaultValue`/`min`/`max`/`step`/`precision`/`onChange(value)`/`onChangeComplete`/`onPressEnter`/`disabled`/`readOnly`/`controls(boolean|{upIcon,downIcon})`/`formatter`/`parser`/`prefix`/`addonAfter`/`addonBefore`/`size`/`status`/`variant`/`bordered`/`stringMode`/`decimalSeparator`/`keyboard`/`autoFocus`
- **eview-react 可转换**: `value`/`min`/`max`/`step`/`precision`/`onChange(value)`(仅有效值)/`onInputError(value)`(无效值)/`onBlur(value)`/`onPressEnter(value)`/`required`/`disabled`/`doNotFocusWhenValueUpdate`/`type`/`customPrefix`
- **需屏蔽**:
  - `controls`（尤其 `controls={false}` 隐藏加减按钮） — Spinner 恒带加减按钮
  - `formatter`/`parser` — 无格式化/解析钩子
  - `addonAfter`/`addonBefore`/`prefix` — 无附加槽
  - `size` — Spinner 不在 eview size 支持清单
  - `status`/`variant`/`bordered` — 无对应
  - `stringMode`/`decimalSeparator`/`keyboard`/`autoFocus` — 无对应
  - `onChangeComplete`/`onAfterChange` — Spinner 只有 onChange
- **用法约束（高危）**: eview `onChange` 只在**有效值**触发，无效中间态走 `onInputError`；生成时必须同时配 `onInputError`

## 待确认项（未决策）

- **【未决策·待定】`mode="spinner"`+`variant="outlined"`（ict-coder spec 自定义约定）→ 建议移除该约定**。
  理由：antd 5.29.3 标准 InputNumber **无 `mode` prop**，`variant` 存在但 `mode` 是无效属性；该 spec 约定与 eview 转换无关且会写出非法 prop。spec 应改为标准 antd InputNumber 用法（`min`/`max`/`step`/`precision`/`onChange`），迁移时由 umd-to-eview 转 Spinner。
  > 此项未采纳写入 spec，待用户最终定夺。

> 总览、横切类与决策汇总见 [README.md](./README.md)
