# ColorPicker — antd API 屏蔽清单

- **antd → eview-react**: **无对应**
- **antd 完整 API**: `value`/`defaultValue`/`onChange(color)`/`onChangeComplete`/`format('hex'|'rgb'|'hsl'|'hsb')`/`showText`/`presets`/`disabled`/`disabledAlpha`/`size`/`trigger`/`open`/`onOpenChange`/`allowClear`/`destroyOnClose`
- **需屏蔽**: 全部 antd 特有 API
- **整组件屏蔽**: **是**。改用原生 `<input type="color">` 或业务手写

> 总览、横切类与决策汇总见 [README.md](./README.md)
