# Button — antd API 屏蔽清单

- **antd → eview-react**: Button
- **antd 完整 API**: `type('primary'|'default'|'dashed'|'link'|'text')`、`variant`、`danger`、`size('small'|'middle'|'large')`、`shape('circle'|'round'|'default')`、`icon`、`iconPosition('start'|'end')`、`loading`、`htmlType('button'|'submit'|'reset')`、`disabled`、`onClick`、`href`/`target`、`block`、`ghost`、`autoFocus`、`children`
- **eview-react 可转换**: `status('default'|'primary'|'risk'|'text')`、`size('small'|'middle'|'large')`、`disabled`、`text`/`children`、`leftIcon`/`rightIcon`、`onClick(event, additionalData)`
- **需屏蔽**:
  - `type="dashed"` / `variant="dashed"` — eview 无虚线形态
  - `htmlType`（尤其 submit/reset） — eview 无 htmlType，无法触发原生表单 submit/reset
  - `ghost` — eview 无透明背景形态
  - `href`/`target` — eview Button 无 href；链接形态一律用 `<a>` + `var(--interactive-link)`
  - `loading` — eview 无 loading prop（须改 disabled+文案切换表达处理中）
  - `shape="circle"` + 纯图标（无 children） — spec 已禁；目标态剥外壳走 `<IconPlusIc* onClick title/>`
  - `type="link"` — spec 已禁，用 `<a>`

> 总览、横切类与决策汇总见 [README.md](./README.md)
