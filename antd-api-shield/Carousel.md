# Carousel — antd API 屏蔽清单

- **antd → eview-react**: Carousel
- **antd 完整 API**: `autoplay`、`autoplaySpeed`、`dots`、`arrows`、`speed`、`infinite`、`afterChange`、`beforeChange`、`initialSlide`、`easing`、`effect('scrollx'|'fade'|'slide')`、`vertical`、`dotPosition`、`pauseOnHover`、`adaptiveHeight`、`waitForAnimate`、`draggable`、`swipeToSlide`、`slickGoTo`(ref)
- **eview-react 可转换**: `children`、`autoplay`、`autoplayInterval`、`transformTime`、`axis('horizontal'|'vertical')`、`indicator`、`hasArrows`、`repeat`、`allowTouch`、`onChange(index)`、`onClick(index)`
- **需屏蔽**:
  - `initialSlide` — eview 无对应（默认第 0 项）
  - `beforeChange` — eview 仅有 onChange（切换后）
  - `effect('fade'|'slide')` — eview 无 effect prop
  - `easing` — eview 无 easing
  - `dotPosition` — eview indicator 为 boolean
  - `adaptiveHeight`/`waitForAnimate`/`pauseOnHover`/`swipeToSlide` — 均无对应
  - `slickGoTo`(ref 命令式跳转) — eview 无 ref 跳转方法
- **默认值反向坑**: `arrows`→`hasArrows` 默认值反转（antd false / eview true），源未写 arrows 时必须补 `hasArrows={false}`
- **可重命名（不屏蔽）**: `autoplaySpeed`→`autoplayInterval`、`speed`→`transformTime`、`dots`→`indicator`、`infinite`→`repeat`、`afterChange`→`onChange`、`vertical`→`axis="vertical"`

> 总览、横切类与决策汇总见 [README.md](./README.md)
