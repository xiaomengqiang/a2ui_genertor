# Icon 图标使用规范

用于表达操作、导航、状态、类别或重点对象。

## 两个图标组件

| 组件 | 来源 | 使用时机 |
|---|---|---|
| **`Icon`** | 本地 SVG 文件（`public/uploads/icons/`） | **默认使用** |
| **`IconPlus`** | icon+ 在线（华为图标库） | 仅当用户明确要求使用 icon+ / 华为图标库 / 内网图标 |

```jsx
import { Icon } from "./public/shared/icon.jsx";
import { IconPlus } from "./public/shared/icon-plus.jsx"; // 仅 icon+ 场景
```

## Icon（默认，本地 SVG）

```jsx
<Icon src="./public/uploads/icons/chevron-down.svg" size="1rem" />
<Icon src="./public/uploads/icons/search.svg" size="0.875rem" title="搜索" onClick={handleSearch} />
<Icon src="./public/uploads/icons/logo.png" size="2rem" /> {/* png/jpg 用 img 渲染 */}
```

- `src` 路径中的文件名必须使用 **Lucide 图标名**（如 `chevron-down`）——写代码时这些 SVG 文件还不存在，构建时由 build.mjs 从 Lucide 图标库自动生成到 `public/uploads/icons/`；名字不是 Lucide 名则不生成，图标空白。
- **SVG 文件用 CSS mask 渲染**：颜色从父元素 `currentColor` 继承，暗色模式自动跟随
- **PNG/JPG 文件用 img 渲染**：不支持颜色继承

### Lucide 名称规则

1. **只用真实存在的 Lucide 名** — kebab-case（`chevron-down`、`shopping-cart`），不发明、不猜拼
2. **不用已更名的旧名** — 如 `bar-chart-3` → `chart-column`、`more-horizontal` → `ellipsis`
3. build.mjs 构建时校验名字并生成 SVG 文件到 `public/uploads/icons/`；非 Lucide 名触发 WARN

## IconPlus（icon+ 在线）

仅当用户提示词明确要求 icon+ / 华为图标库 / 内网图标时使用：

```jsx
<IconPlus name="setting-network" size="1rem" />
<IconPlus name="user" size="1rem" variant="filled" color="#0067D1" />
```

- `name` 传 icon+ 关键词，运行时在线 fetch SVG
- `variant`：`lined` / `filled` / `two-tone` / `circle` / `square`
- `color`：仅支持 6 位 hex（如 `#0067D1`），不支持 rgba / rgb / 8 位 hex
- 不传 `color` 时自动从父元素继承颜色，暗色模式自动跟随

## 图标尺寸（共用）

`size` 使用 **rem 字符串**（随视口等比缩放）。**必须使用下列推荐尺寸**，不要使用 13、22 等非推荐值。尺寸 px 与 rem 对照：

| 尺寸 px | 尺寸 rem |
|-----------|-----------|
| 12 | `size="0.75rem"` |
| 14 | `size="0.875rem"` |
| 16 | `size="1rem"` |
| 20 | `size="1.25rem"` |
| 24 | `size="1.5rem"` |
| 32 | `size="2rem"` |
| 36 | `size="2.25rem"` |
| 40 | `size="2.5rem"` |
| 48 | `size="3rem"` |
| 60 | `size="3.75rem"` |

## 与 antd 组件搭配

antd 的 `icon` 类 prop 接收任意 ReactNode，直接传 `<Icon />`：

```jsx
<Button icon={<Icon src="./public/uploads/icons/search.svg" size="0.875rem" />}>查询</Button>
<Input prefix={<Icon src="./public/uploads/icons/user.svg" size="0.875rem" />} placeholder="账号" />
<Menu items={[{ key: "home", icon: <Icon src="./public/uploads/icons/house.svg" size="0.875rem" />, label: "首页" }]} />
```

注意 `size` 显式传值（antd 文字默认 14px 即 `0.875rem`）。

## Props — Icon

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `src` | string | — | 图标文件路径（`.svg` 用 CSS mask / 其他用 img） |
| `size` | string (rem) | `"1rem"` | 图标尺寸 rem 字符串 |
| `className` | string | `""` | CSS 类 |
| `style` | object | — | 内联样式 |
| `id` | string | — | 元素 id |
| `onClick` | function | — | 点击回调；设置后自动带 `cursor: pointer` |
| `title` | string | — | 悬停提示文案（可点击图标必须配） |

## Props — IconPlus

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `name` | string | — | icon+ 关键词 |
| `size` | string (rem) | `"1rem"` | 图标尺寸 rem 字符串 |
| `color` | string | 继承父元素 | 仅支持 6 位 hex |
| `variant` | string | `"lined"` | `lined` / `filled` / `two-tone` / `circle` / `square` |
| `className` | string | `""` | CSS 类 |
| `style` | object | — | 内联样式 |
| `id` | string | — | 元素 id |
| `onClick` | function | — | 点击回调；设置后自动带 `cursor: pointer` |
| `title` | string | — | 悬停提示文案 |
