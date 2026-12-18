# Icon 图标（双模块方法说明）

> 分类：通用｜本文档是图标转换方法的**集中说明**，各组件 doc 仅点式引用本文，不重复铺陈。

## 两个模块（按图标来源选）

ict-coder 新图标产物里图标分两类，**两类本质不同、各用专门模块**：

| 图标来源 | 源形式 | 特征 | 模块 | 联网 |
|---|---|---|---|---|
| **lucide** | `<Icon src="./public/uploads/icons/x.svg">` | 本地扁平 SVG，`stroke="currentColor"`，**无 variant 维度** | `@/shared/Icon`（`<Icon>` CSS-mask） | 否（本地文件） |
| **IconPlus** | `<IconPlus name="ic_x" variant="filled" color size/>` | 模板 SVG（`rule-config` 编码 variant 分支 + `__COLOR__` 占位符），**有 variant 维度** | `@/shared/SvgIcon`（`<SvgIcon>` transform 烘焙 / `useIcon` 主题响应式） | 是（getIconInfo 接口，内网） |

import：
```jsx
import { Icon } from '@/shared/Icon';                 // lucide
import { SvgIcon, useIcon } from '@/shared/SvgIcon';  // IconPlus
```

- **`@/shared/Icon`（lucide）**：`<Icon src={路径} size/>` —— CSS-mask（`backgroundColor: currentColor` + `maskImage: url(src)`），currentColor 继承父元素、暗色自动跟随。本地 SVG 文件，不联网。仅收路径/URL/`.svg`/`.png`，**不收图标名**。
- **`@/shared/SvgIcon`（IconPlus）**：`<SvgIcon src={图标名} type={variant} color? size? .../>` —— `transform.js` 经 `ICON_TYPE_TO_STYLE` 选 variant 分支 + `__COLOR__` 占位符代入烘焙色，输出内联 SVG（`renderMode='svg'`，默认）或 base64 img（`renderMode='base64'`）。`useIcon(name, { type, color, size })` 读 `useApp().isDark` 主题响应式重烘焙 base64（string 位用）。

> **为什么 IconPlus 不能用 `<Icon>` CSS-mask**：getIconInfo 返回的 `icons[0].url` 指向**模板 SVG**（带 `rule-id` + LZW 压缩的 `rule-config`，编码 lined/filled/twotone/bg 全 variant 分支，颜色用 `__COLOR__` 占位符而非 `currentColor`）。直接 mask 该 URL → variant 错（渲染模板默认态）、色不对。必须经 `transform.js` 选 variant 分支 + 烘焙色，故 IconPlus 走 `@/shared/SvgIcon`。

## 处理逻辑：先分两大类，第二类再两步判定

### 第一类：单独图标调用点（简单）

源 `<Icon>` / `<IconPlus>` **独立出现在 JSX 里**（不是某个 eview-ui 组件的 icon prop）。这类直接是 ReactNode 内联渲染，无 eview-ui 槽位约束，直接按图标来源选模块：

| 图标来源 | 源形式 | 转换后 |
|---|---|---|
| **lucide** | `<Icon src="./public/uploads/icons/x.svg" size onClick .../>` | `<Icon src="/uploads/icons/x.svg" size="1rem" .../>`（`@/shared/Icon`；路径改写 `./public/uploads/`→`/uploads/`；interactiveProps 透传） |
| **IconPlus** | `<IconPlus name="ic_x" variant="filled" color size onClick .../>` | `<SvgIcon src="ic_x" type="filled" color? size? .../>`（`@/shared/SvgIcon`；`name`→`src`、`variant`→`type` 透传、`color`/`size`/interactiveProps 透传） |

### 第二类：eview-ui 组件的图标属性（复杂，两步判定）

图标作为 **prop** 传给 eview-ui 组件（`<Button leftIcon=.../>`、`<Menu.MenuItem icon=.../>` 等）。eview-ui 各组件的 icon prop 收的值类型不统一，**必须先判该 prop 收路径还是节点，再按图标来源选方案**：

**第 1 步——eview-ui 该 icon prop 收什么？**（查下方「组件分类表」）
- **string 型**（只收图片路径/URL 字符串，组件内部渲染成 `<img src>` 或 `background-image: url()`）
- **ReactNode 型**（收 React 元素/节点）

**第 2 步——图标来源是 lucide 还是 IconPlus？** 两步交叉得 **2×2 矩阵**：

|  | **lucide**（本地 SVG，currentColor） | **IconPlus**（模板，variant+色烘焙） |
|---|---|---|
| **string 型 prop**（收路径/URL） | 直接传路径字符串 `"/uploads/icons/x.svg"`（本地文件，不联网、不经 hook；`<img>`/background-image 隔离文档不随主题翻转——需翻转改放 ReactNode 位） | `useIcon("ic_x", { type: "filled", color?, size? })`（`@/shared/SvgIcon`；主题响应式 base64：不传 `color` 跟随主题文本色翻转，Button 彩色 status 传 `color` 如 primary→`'#fff'`） |
| **ReactNode 型 prop**（收节点） | `<Icon src="/uploads/icons/x.svg" size="1rem"/>`（`@/shared/Icon`；CSS-mask，currentColor 继承随主题翻转） | `<SvgIcon src="ic_x" type="filled" color? size?/>`（`@/shared/SvgIcon`；transform 烘焙 variant+color） |

> **string 型 prop 主题取舍**：lucide 路径形态无法翻转（隔离文档，currentColor 解析黑色）；IconPlus `useIcon`（不传 color）靠重烘焙可翻转；**需随主题翻转的图标改放 ReactNode 型位**（用 `<Icon>`/`<SvgIcon>`）。

## `<Icon>` API（lucide，ReactNode 位 / 独立调用点）

```jsx
import { Icon } from '@/shared/Icon';
<Icon src="/uploads/icons/search.svg" size="1rem" onClick={handleSearch} title="搜索" />
```

| 属性 | 描述 | 类型 | 默认值 |
|---|---|---|---|
| `src` | 本地 lucide SVG 路径（`/uploads/icons/x.svg`）/ URL / `.png`·`.jpg` 路径（必填；**不收图标名**） | string | — |
| `size` | 图标尺寸（字符串 rem 优先；数字按设计画布 px 兜底转 rem） | string \| number | `1rem` |
| `className` / `style` | 外层 `<span>` 样式 | string / object | — |
| `onClick` | 点击回调（设了后 cursor 变 pointer） | function | — |
| `title` | 提示文本 | string | — |
| `id` | 外层 `<span>` id | string | — |
| `...rest` | **透传 props**（aria-*/role/tabIndex/data-* 等原样到 `<span>`，承接源 `<Icon>` 的 interactiveProps 搬迁） | — | — |

**渲染机制**：`.svg` → CSS-mask（`backgroundColor: currentColor` + `maskImage`，颜色从父元素 currentColor 继承，暗色自动跟随）；`.png`/`.jpg` → `<img>`。路径改写：源 `./public/uploads/icons/x.svg` → `src="/uploads/icons/x.svg"`（`./public/uploads/`→`/uploads/`，由 extract-umd `uploadsAssets.pathRewrite` 记录、步骤 3 子 agent 改写）。

## `<SvgIcon>` API（IconPlus，ReactNode 位 / 独立调用点）

```jsx
import { SvgIcon } from '@/shared/SvgIcon';
<SvgIcon src="ic_public_files" type="filled" size="1rem" color="#0067D1" onClick={open} title="文件" />
```

| 属性 | 描述 | 类型 | 默认值 |
|---|---|---|---|
| `src` | IconPlus 图标名（`ic_...`，经 getIconInfo 解析为模板 URL）/ URL / 路径 / 内联 SVG 字符串（必填） | string | — |
| `type` | 图标 variant（源 `<IconPlus variant>` 透传）：`'lined'`/`'filled'`/`'two-tone'`/`'circle'`/`'square'`（+ `'lined-twotone'`/`'filled-twotone'`/`'round-bg'`/`'square-bg'` 同义） | string | `'lined'` |
| `size` | 图标尺寸 | string \| number | — |
| `color` | 烘焙色（不传 → `renderMode='svg'` 时按 transform 默认 / string 位 `useIcon` 跟随主题） | string | — |
| `renderMode` | `'svg'` 内联（默认，currentColor 继承生效于内联 DOM）/ `'base64'` 输出 img | string | `'svg'` |
| `weight` / `filledStrokeColor` / `rotate` / `spin` / `hoverColor` | 描边宽 / 面性描边色 / 旋转 / 旋转动画 / 悬停色（仅 lined/filled 单色型） | — | — |
| `className` / `style` / `onClick` / `title` / `id` / `...rest` | 同 `<Icon>` | — | — |

**渲染机制**：`fetchSvg(src)` → name 经 `getIconInfo` 解析为模板 URL → fetch 模板 SVG → `transformSvgSync(svg, {type, color, size, weight})` 经 `ICON_TYPE_TO_STYLE`（type→后端 style 名：lined→border、filled→filled、two-tone→two_colors1、circle→round_bottom2、square→square_bottom2）选 variant 分支 + `__COLOR__` 占位符代入烘焙色 → 内联 `dangerouslySetInnerHTML`（`renderMode='svg'`）或 base64 img（`renderMode='base64'`）。`nameUrlCache`/`svgCache` 缓存。

## `useIcon(name, options)` API（string 型图标位专用，主题响应式）

string 型图标位只收图片路径/URL 字符串（eview-ui 渲染成 `<img src>` 或 `background-image: url()`）。lucide 直接传路径；IconPlus 用 `useIcon` 把图标名+variant+color 预烘焙成 base64 data URL 字符串：

```jsx
import { useIcon } from '@/shared/SvgIcon';

// IconPlus string 位（Button.leftIcon 收图片路径字符串）
function FilesButton() {
  const leftIcon = useIcon('ic_public_files', { type: 'filled', size: 16 });
  return <Button text="文件" leftIcon={leftIcon} />;
}

// Button 彩色 status（primary）——传 color，light/dark 两套主题都对
function PrimaryButton() {
  const leftIcon = useIcon('ic_public_files', { color: '#fff', size: 16 });
  return <Button text="文件" status="primary" leftIcon={leftIcon} />;
}

// lucide string 位——直接传路径，不需 hook
<Card icon="/uploads/icons/star.svg" />
```

| 参数 | 描述 | 类型 | 默认 |
|---|---|---|---|
| `name` | IconPlus 图标名（`ic_...`） | string | — |
| `options.type` | variant（透传源 `variant`） | string | `'lined'` |
| `options.color` | 烘焙色；不传 → 跟随主题文本色（light `#191919`/dark `#DFDFDF`） | string | — |
| `options.size` | 尺寸（设计画布 px） | number | `16` |
| **返回** | base64 data URL 字符串（未就绪 `''`；缓存命中同步返回） | string | — |

**机制**：`getIconBase64(name, {type, color, size})` → fetchSvg + transformSvgSync 烘焙 → base64。缓存按 `${name}|${color}|${size}|${type}`；命中时 `return cache.get(key) || url`，主题切换那一刻即拿到新色 base64，无空帧。原始 SVG XML 走 `svgCache`，重烘焙不重新请求网络。**不传 `color` 时**：读 `useApp().isDark`（`@/context.jsx`，步骤 3 已保留 AppProvider）派生主题文本色，主题切换瞬时换色。**Button 彩色 status（primary/risk）传 `color`**（primary→`'#fff'`，primary bg 不翻转，light/dark 两套都对）；其余/default 不传 color 跟随主题。

## variant 透传

源 `<IconPlus variant>` → `<SvgIcon type>` / `useIcon` 的 `type`，**直接透传**（`core/transform.js` 的 `ICON_TYPE_TO_STYLE` 已加源词汇别名，无需映射步骤）：

| 源 `variant` | 后端 style | 说明 |
|---|---|---|
| `lined`（默认） | `border` | 线性，可省 `type` |
| `filled` | `filled` | 面性 |
| `two-tone` | `two_colors1` | 双色（别名 = `lined-twotone`） |
| `circle` | `round_bottom2` | 圆底（别名 = `round-bg`） |
| `square` | `square_bottom2` | 方底（别名 = `square-bg`） |

## 组件分类表（权威文档映射，已与 skill 实有 doc 核对）

### 一类：string 型 icon prop（收图片路径 / URL 字符串）

lucide → 直接传路径 `/uploads/icons/x.svg`；IconPlus → `useIcon(name, {type, color?, size})` 返回 base64 字符串。

| 组件 | 图标属性 | 渲染 |
|---|---|---|
| Accordion | `icon` / `activeIcon` / `headerIcon` | `<img src>` |
| Button | `leftIcon` / `rightIcon`；`leftIconProps.{leftHoverIcon,leftDisabledIcon}`、`rightIconProps.*` | `<img src>` |
| ButtonMenu | `iconUrl` | 透传给 Button 的 left/rightIcon |
| Card | `icon` | `background-image: url()` |
| Crumbs | `icon`（item）/ `splitIcon` | `background-image: url()` |
| DivMessage | `icon` | 背景图 URL |
| FormMessage | `icon` | 背景图 URL |
| PageMessage | `icon` | 背景图 URL |
| IconButton（废弃，仅标注新方式） | `iconUrl` / `hoverIconUrl` | `background-image: url()` |
| IconButtonGroup | `iconUrl` | 透传给 IconButton |
| Loader | `iconUrl` | loading/refresh 图片路径 |
| InputSelect | `icon`（options item） | URL |
| Popup | `options[].icon` / `options[].iconActive` | URL |
| Checkbox | `icon` | URL |
| Radio | `icon` | URL |
| RadioGroup | `icon` | URL |
| Tab | `icon`（TabItem） | `background-image: url()` |
| Tree | `iconLeaf` / `iconLeafArr` / `iconExpanded` / `iconCollapsed` | 节点图标 URL |
| TreeTable | `iconLeaf` / `iconExpanded` / `iconCollapsed` | 节点图标 URL |
| Wizards | `customIcon` | URL |

### 二类：ReactNode 型 icon prop → `<Icon>`（lucide）/ `<SvgIcon>`（IconPlus）

| 组件 | 属性 | 说明 |
|---|---|---|
| Menu.SubMenu | `icon?: React.ReactElement` | 直接作为子节点渲染 |
| Menu.MenuItem | `icon` | **注意**：类型声明为 string，但实现是 `{icon}` 直接作为子节点渲染；传字符串会显示为文本，**实际应传 React 元素**（`<Icon>`/`<SvgIcon>`） |
| PopUpMenu | `icon`（ReactNode）+ `iconUrl`（string 路径，已废弃） | `renderIcon` 先判 `React.isValidElement(icon)`，否则用 `iconUrl` 渲染 `<img>`——优先传 `<Icon>`/`<SvgIcon>` |
| Timeline（`@/shared/Timeline` 手写） | `dot` / `icon`（ReactNode） | antd 兼容——`dot`/`icon` 直接作为节点图标渲染，传 `<Icon>`/`<SvgIcon>`（非 url 字符串） |

### 特例：SelectPro

SelectPro options 无 `icon` 字段，用 `options[].node`（ReactNode）自定义整项展示。antd Select 选项带图标时，把图标+文本作为 node 整体渲染（图标位是 ReactNode → lucide 用 `<Icon>`、IconPlus 用 `<SvgIcon>`）：

```jsx
const options = [
  {
    text: 'Create', value: 1,
    node: (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <Icon src="/uploads/icons/create.svg" size="0.875rem" /> <span>Create</span>
      </div>
    ),
  },
];
```

> 权威表里的 "Select options[].icon"（string URL）指旧 Select（本 skill 不用，antd Select→SelectPro）。

### 不存在 / 跳过

- `Message.md`、`RadioPro.md`：skill 无此 doc，跳过。
- `Dialog`（旧，`customIcons[].iconUrl`，已弃用无 doc）→ DialogPro 无 icon prop（用 `customHeader` ReactNode），跳过。
- `Dropdown`：权威标"DropDown废弃"，但 skill Dropdown.md 是 antd 高度同构、非废弃、无 icon prop → 不动。

## 用法示例

### 第一类·lucide 独立调用点 → `<Icon src=path>`

```jsx
<Icon src="/uploads/icons/search.svg" size="1rem" onClick={handleSearch} title="搜索" />
```

### 第一类·IconPlus 独立调用点 → `<SvgIcon src=name type=variant>`

```jsx
<SvgIcon src="ic_public_files" type="filled" size="1rem" color="#0067D1" onClick={openFiles} title="文件" />
```

### 第二类·string 型（Button.leftIcon）——lucide 路径 / IconPlus `useIcon`

```jsx
// lucide
<Button text="上传" leftIcon="/uploads/icons/upload.svg" />
// IconPlus（跟随主题）
function FilesButton() {
  const leftIcon = useIcon('ic_public_files', { type: 'filled', size: 16 });
  return <Button text="文件" leftIcon={leftIcon} />;
}
// IconPlus + Button primary（传 color）
function PrimaryFilesButton() {
  const leftIcon = useIcon('ic_public_files', { color: '#fff', size: 16 });
  return <Button text="文件" status="primary" leftIcon={leftIcon} />;
}
```

### 第二类·ReactNode 型（Menu.SubMenu.icon）——lucide `<Icon>` / IconPlus `<SvgIcon>`

```jsx
<Menu>
  <Menu.SubMenu icon={<Icon src="/uploads/icons/search.svg" size="0.875rem" />} title="查询">
    ...
  </Menu.SubMenu>
</Menu>
```

## 硬约束

1. **双模块**：lucide 用 `@/shared/Icon`（`<Icon>` CSS-mask / 路径字符串）；IconPlus 用 `@/shared/SvgIcon`（`<SvgIcon>` / `useIcon`）。不强行统一——两类本质不同（lucide 扁平 currentColor 无 variant；IconPlus 模板需烘焙 variant+color）。
2. **第二类两步判定**：eview-ui 组件 icon prop 先判 string/ReactNode（查组件分类表），再按 lucide/IconPlus 选方案（2×2 矩阵）。不要张冠李戴（string 位塞 ReactNode、ReactNode 位塞字符串均不渲染）。
3. **string 型 icon prop 只收字符串**：lucide 直接传路径、IconPlus 用 `useIcon(name,{type,color?,size?})` 返回 base64 字符串；**不要塞 ReactNode**。
4. **ReactNode 型 icon prop 只收 React 元素**：lucide 用 `<Icon src=path>`、IconPlus 用 `<SvgIcon src=name type=variant>`；**不要塞字符串**。
5. **variant 透传**：源 `<IconPlus variant>` → `<SvgIcon type>` / `useIcon type`（`ICON_TYPE_TO_STYLE` 别名 two-tone/circle/square 直接收）；默认 `lined` 可省。
6. **interactiveProps 必须原样透传**：源 `<Icon>`/`<IconPlus>` 的 onClick/title/aria-*/role/tabIndex/style/className/id/data-* 逐个搬到 `<Icon>`/`<SvgIcon>`（`iconCallSites[].interactiveProps` / `iconPlusCallSites[].interactiveProps` 是搬迁依据；具体标签文本读源文件取）。
7. **string 位主题取舍**：lucide 路径不随主题翻转（`<img>`/background-image 隔离文档、currentColor 解析黑色）；IconPlus `useIcon` 不传 color 跟随主题文本色翻转（Button 彩色 status 传 color）；**需随主题翻转的图标放 ReactNode 型位**（`<Icon>`/`<SvgIcon>`）。
8. **禁用**：`eview-ui/Icon`（名体系不同）、`eview-ui/SvgIcon`、`eview-ui/svg-icons/*`（废弃）、`eview-ui/IconButton`（废弃）、源 `public/shared/icon.jsx`/`icon-plus.jsx` import（不搬入，改 `@/shared/Icon`/`@/shared/SvgIcon`）、`@hui/icon-plus`（不引入）、`<IconPlus>` 组件（不要）、`useIconUrl`（已删）。check-imports.cjs 校验（SHIM_PATH_RESIDUE + EVUI_ICON_FORBIDDEN）。
9. **IconPlus getIconInfo 接口只能在内网访问**：`<SvgIcon src=name>` / `useIcon(name)` 运行时经 getIconInfo 接口取模板 URL，外网环境 IconPlus 图标不渲染——属预期行为，不判 FAIL；lucide 是本地 SVG 文件，内外网都能渲染。校验只看模块是否正确转换（import 路径 + 用法），不校验图标是否实际渲染。

> **命名冲突警告**：eview-ui 自有的 `Icon` / `SvgIcon` / `IconButton` 是废弃/不同源内置件，与 `@/shared/Icon` 的 `Icon`、`@/shared/SvgIcon` 的 `SvgIcon` **同名不同源**。务必区分：
> - `import { Icon } from '@/shared/Icon'` / `import { SvgIcon, useIcon } from '@/shared/SvgIcon'` —— ✅ scaffold 自带，**核心，允许**。
> - `import Icon from 'eview-ui/Icon'` / `from 'eview-ui/SvgIcon'` / `from 'eview-ui/svg-icons/...'` / `from 'eview-ui/IconButton'` —— ❌ 废弃/不同源，**禁用**。
