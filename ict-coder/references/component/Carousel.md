# Carousel 走马灯使用规范

用于轮播展示一组图片或内容卡片。

## 使用规则

- 显式声明 `arrows={false}`，不依赖默认值。

## Don't

- 不要设置 `effect`/`easing`。
- 不要设置 `initialSlide`。
- 不要使用 `beforeChange`。
- 不要设置 `dotPosition`。
- 不要设置 `adaptiveHeight`/`waitForAnimate`/`pauseOnHover`/`swipeToSlide`。
- 不要使用 `slickGoTo` 命令式跳转。
