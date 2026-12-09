# Anchor — antd API 屏蔽清单

- **antd → eview-react**: **无对应**
- **antd 完整 API**: `items({key,href,title,target?})`/`direction`/`targetOffset`/`onClick(e, link)`/`onChange(link)`/`getContainer`/`affix`/`bounds`/`offsetTop`/`showInkInSlider`/`replace`/`getCurrentAnchor`
- **需屏蔽**: 全部 antd 特有 API；`direction="horizontal"` spec 已禁
- **整组件屏蔽**: **是**。改用原生 `<a href="#id">` + scrollIntoView

> 总览、横切类与决策汇总见 [README.md](./README.md)
