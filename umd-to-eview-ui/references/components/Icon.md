# Icon 图标（单模块方法说明）

> 分类：通用｜本文档是图标转换方法的**集中说明**，各组件 doc 仅点式引用本文，不重复铺陈。

## 一个模块：统一 `<Icon>`（src 内部分流）

ict-coder 新图标产物里图标分两类，**两类本质不同，但合并为单一 `<Icon>` 组件**——按 `src` 内部分流，产物 JSX 里只出现一个组件标签：

| 图标来源 | 源形式 | 特征 | 分流 | 联网 |
|---|---|---|---|---|
| **lucide** | `<Icon src="./public/uploads/icons/x.svg">` | 本地扁平 SVG，`stroke="currentColor"`，**无 variant 维度** | 路径 → CSS-mask | 否（本地文件） |
| **IconPlus** | `<IconPlus name="ic_x" variant="filled" color size/>` | 模板 SVG（`rule-config` 编码 variant 分支 + `__COLOR__` 占位符），**有 variant 维度** | 名 → transform 烘焙管线 | 是（getIconInfo 接口，内网） |

import 唯一：
```jsx
import { Icon, useIcon } from '@/shared/Icon';
```

- **`<Icon>`**：`<Icon src={路径或名} type? color? size? .../>` —— 内部按 `isIconName(src)` 分流：
  - **路径/URL/`.svg`/`.png`**（lucide）：CSS-mask（`backgroundColor: currentColor` + `maskImage: url(src)`），currentColor 继承父元素、暗色自动跟随，**不联网**。
  - **图标名 `ic_...`**（IconPlus）：`fetchSvg`（名→getIconInfo→模板 URL→fetch 模板 SVG）→ `transformSvgSync`（`ICON_TYPE_TO_STYLE` 选 variant 分支 + `__COLOR__` 代入烘焙色）→ 内联 `dangerouslySetInnerHTML`（`renderMode='svg'`，默认）或 base64 img（`renderMode='base64'`）。读 `useApp().isDark`，`color` 未传→派生主题文本色，主题切换重烘焙。
- **`useIcon(src, { type, color, size })`**：string 型 icon prop 位的主题响应式 base64 hook，**src 收路径或名**（lucide 路径经 `fallbackRecolor` 烘色、IconPlus 名经 transform 烘焙）。

> **为什么不能对 IconPlus 名直接 CSS-mask**：getIconInfo 返回的 `icons[0].url` 指向**模板 SVG**（带 `rule-id` + LZW 压缩的 `rule-config`，编码 lined/filled/twotone/bg 全 variant 分支，颜色用 `__COLOR__` 占位符而非 `currentColor`）。直接 mask 该 URL → variant 错（渲染模板默认态）、色不对。必须经 `transform.js` 选 variant 分支 + 烘焙色，故 `<Icon>` 的名分支走烘焙管线而非 CSS-mask。**这正是合并的安全保障**：分流保证 variant 保真，不会重蹈"mask 原始模板 URL 丢 variant"的覆辙。

## 处理逻辑：先分两大类，第二类再两步判定

### 第一类：单独图标调用点（简单）

源 `<Icon>` / `<IconPlus>` **独立出现在 JSX 里**（不是某个 eview-ui 组件的 icon prop）。这类直接是 ReactNode 内联渲染，无 eview-ui 槽位约束，两类都用 `<Icon>`：

| 图标来源 | 源形式 | 转换后 |
|---|---|---|
| **lucide** | `<Icon src="./public/uploads/icons/x.svg" size onClick .../>` | `<Icon src="/uploads/icons/x.svg" size="1rem" .../>`（路径改写 `./public/uploads/`→`/uploads/`；interactiveProps 透传） |
| **IconPlus** | `<IconPlus name="ic_x" variant="filled" color size onClick .../>` | `<Icon src="ic_x" type="filled" color? size? .../>`（`name`→`src`、`variant`→`type` 透传、`color`/`size`/interactiveProps 透传） |

### 第二类：eview-ui 组件的图标属性（复杂，两步判定）

图标作为 **prop** 传给 eview-ui 组件（`<Button leftIcon=.../>`、`<Menu.MenuItem icon=.../>` 等）。eview-ui 各组件的 icon prop 收的值类型不统一，**必须先判该 prop 收路径还是节点，再按图标来源选方案**：

**第 1 步——eview-ui 该 icon prop 收什么？**（查下方「组件分类表」）
- **string 型**（只收图片路径/URL/base64 字符串，组件内部渲染成 `<img src>` 或 `background-image: url()`）
- **ReactNode 型**（收 React 元素/节点）

**第 2 步——图标来源是 lucide 还是 IconPlus？** 两步交叉得 **2×2 矩阵**（string 位都用 `useIcon`、ReactNode 位都用 `<Icon>`）：

|  | **lucide**（本地 SVG 路径） | **IconPlus**（图标名，模板+variant） |
|---|---|---|
| **string 型 prop**（收路径/base64） | `useIcon("/uploads/icons/x.svg", { size, color? })`（`fallbackRecolor` 烘色 → base64，主题响应式，不再渲染成黑色） | `useIcon("ic_x", { type: "filled", color?, size? })`（transform 烘焙 variant+color → base64；不传 `color` 跟随主题文本色翻转，Button 彩色 status（primary/risk 固定白文本）必须传 `color:'#fff'`（不传则烘 surface 文本色落彩色底=深图标）） |
| **ReactNode 型 prop**（收节点） | `<Icon src="/uploads/icons/x.svg" size="1rem"/>`（CSS-mask，currentColor 继承随主题翻转） | `<Icon src="ic_x" type="filled" color? size?/>`（transform 烘焙 variant+color） |

> **string 型 prop 主题取舍**：`useIcon(src, {color?})` 不传 `color` → 跟随主题文本色翻转（light `#191919`/dark `#DFDFDF`），主题切换瞬时重烘焙无闪烁；Button 彩色 status（primary/risk 固定白文本）**必须**传 `color:'#fff'`（bg 不翻转，light/dark 两套都对；**不传则烘成 surface 文本色 `#191919`/`#DFDFDF` 落在彩色底上=深图标彩色底，错**）。lucide string 位用 `useIcon(path)` 烘色后不再黑（修了 `fallbackRecolor` 跳过 currentColor 的旧问题）；需 ReactNode 语义的图标用 `<Icon>`。

## `<Icon>` API（统一组件，ReactNode 位 / 独立调用点）

```jsx
import { Icon } from '@/shared/Icon';

// lucide 路径（CSS-mask，currentColor 继承）
<Icon src="/uploads/icons/search.svg" size="1rem" onClick={handleSearch} title="搜索" />

// IconPlus 名（烘焙管线，variant+color）
<Icon src="ic_public_files" type="filled" size="1rem" color="#0067D1" onClick={open} title="文件" />
```

| 属性 | 描述 | 类型 | 默认值 |
|---|---|---|---|
| `src` | **路径/URL/`.svg`/`.png`（lucide）或 图标名 `ic_...`（IconPlus）**——组件按此分流（必填） | string | — |
| `type` | 图标 variant（仅 IconPlus 名分支用；源 `<IconPlus variant>` 透传）：`'lined'`/`'filled'`/`'two-tone'`/`'circle'`/`'square'`（+ `'lined-twotone'`/`'filled-twotone'`/`'round-bg'`/`'square-bg'` 同义） | string | `'lined'` |
| `size` | 图标尺寸（字符串 rem 优先；路径分支数字按设计画布 px 兜底转 rem） | string \| number | `1rem` |
| `color` | 烘焙色（仅名分支；不传 → 读 `useApp().isDark` 派生主题文本色，主题切换重烘焙） | string | — |
| `renderMode` | 仅名分支：`'svg'` 内联（默认）/ `'base64'` 输出 img | string | `'svg'` |
| `weight` / `filledStrokeColor` / `rotate` / `spin` / `hoverColor` | 仅名分支：描边宽 / 面性描边色 / 旋转 / 旋转动画 / 悬停色（仅 lined/filled 单色型） | — | — |
| `className` / `style` | 外层 `<span>` 样式 | string / object | — |
| `onClick` | 点击回调（设了后 cursor 变 pointer） | function | — |
| `title` / `id` | 提示文本 / 外层 `<span>` id | string | — |
| `...rest` | **透传 props**（aria-*/role/tabIndex/data-* 等原样到 `<span>`，承接源 `<Icon>`/`<IconPlus>` 的 interactiveProps 搬迁） | — | — |

**分流机制**：`isIconName(src)`（core/fetch.js）判定——`ic_...` 名 → 烘焙管线；路径/URL → CSS-mask/img。
- **路径分支**（lucide）：`.svg` → CSS-mask（`backgroundColor: currentColor` + `maskImage`，颜色从父元素 currentColor 继承，暗色自动跟随）；`.png`/`.jpg` → `<img>`。路径改写：源 `./public/uploads/icons/x.svg` → `src="/uploads/icons/x.svg"`（`./public/uploads/`→`/uploads/`，由 extract-umd 记录、步骤 3 改写）。
- **名分支**（IconPlus）：`fetchSvg(src)` → name 经 `getIconInfo` 解析为模板 URL → fetch 模板 SVG → `transformSvgSync(svg, {type, color, size, weight})` 经 `ICON_TYPE_TO_STYLE`（type→后端 style：lined→border、filled→filled、two-tone→two_colors1、circle→round_bottom2、square→square_bottom2）选 variant 分支 + `__COLOR__` 代入烘焙色 → 内联 `dangerouslySetInnerHTML`（`renderMode='svg'`）或 base64 img（`renderMode='base64'`）。`nameUrlCache`/`svgCache` 缓存。

## `useIcon(src, options)` API（string 型图标位专用，主题响应式，src 收路径或名）

string 型图标位只收图片路径/URL/base64 字符串（eview-ui 渲染成 `<img src>` 或 `background-image: url()`）。两类都走 `useIcon` 预烘焙成 base64 data URL 字符串：

```jsx
import { useIcon } from '@/shared/Icon';

// IconPlus string 位（Button.leftIcon 收图片路径/base64 字符串）
function FilesButton() {
  const leftIcon = useIcon('ic_public_files', { type: 'filled', size: 16 });
  return <Button text="文件" leftIcon={leftIcon} />;
}

// Button 彩色 status（primary/risk 固定白文本）——必须传 color:'#fff'（不传烘 surface 文本色落彩色底=深图标）
function PrimaryButton() {
  const leftIcon = useIcon('ic_public_files', { color: '#fff', size: 16 });
  return <Button text="文件" status="primary" leftIcon={leftIcon} />;
}

// lucide string 位——也用 useIcon（fallbackRecolor 烘色，主题响应式，不再黑）
function StarCard() {
  const icon = useIcon('/uploads/icons/star.svg', { size: 14 });
  return <Card icon={icon} />;
}
```

| 参数 | 描述 | 类型 | 默认 |
|---|---|---|---|
| `src` | **图标名 `ic_...`（IconPlus）或 路径 `/uploads/icons/x.svg`（lucide）** | string | — |
| `options.type` | variant（仅 IconPlus 名；透传源 `variant`） | string | `'lined'` |
| `options.color` | 烘焙色；不传 → 跟随主题文本色（light `#191919`/dark `#DFDFDF`） | string | — |
| `options.size` | 尺寸（设计画布 px） | number | `16` |
| **返回** | base64 data URL 字符串（未就绪 `''`；缓存命中同步返回） | string | — |

**机制**：`getIconBase64(src, {type, color, size})` → fetchSvg（名→getIconInfo→模板 / 路径→直接 fetch 平 SVG）→ `transformSvgSync` 烘焙 → base64。缓存按 `${src}|${color}|${size}|${type}`；命中时 `return cache.get(key) || url`，主题切换那一刻即拿到新色 base64，无空帧。原始 SVG XML 走 `svgCache`，重烘焙不重新请求网络。**不传 `color` 时**：读 `useApp().isDark`（`@/context.jsx`，步骤 3 已保留 AppProvider）派生主题文本色，主题切换瞬时换色。**lucide 路径**经 `fallbackRecolor`（已修：不再跳过 `currentColor`，把 `stroke="currentColor"` 替换为解析色）烘色，故 string 位隔离 `<img>` 不再渲染成黑色。

## variant 透传

源 `<IconPlus variant>` → `<Icon type>` / `useIcon` 的 `type`，**直接透传**（`core/transform.js` 的 `ICON_TYPE_TO_STYLE` 已加源词汇别名，无需映射步骤）：

| 源 `variant` | 后端 style | 说明 |
|---|---|---|
| `lined`（默认） | `border` | 线性，可省 `type` |
| `filled` | `filled` | 面性 |
| `two-tone` | `two_colors1` | 双色（别名 = `lined-twotone`） |
| `circle` | `round_bottom2` | 圆底（别名 = `round-bg`） |
| `square` | `square_bottom2` | 方底（别名 = `square-bg`） |

## 组件分类表（权威文档映射，已与 skill 实有 doc 核对）

### 一类：string 型 icon prop（收图片路径 / URL / base64 字符串）

两类都用 `useIcon(src, {type?, color?, size})` 返回 base64 字符串（lucide 传路径、IconPlus 传名）。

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

### 二类：ReactNode 型 icon prop → `<Icon>`（两类都用）

| 组件 | 属性 | 说明 |
|---|---|---|
| Menu.SubMenu | `icon?: React.ReactElement` | 直接作为子节点渲染 |
| Menu.MenuItem | `icon` | **注意**：类型声明为 string，但实现是 `{icon}` 直接作为子节点渲染；传字符串会显示为文本，**实际应传 React 元素**（`<Icon>`） |
| PopUpMenu | `icon`（ReactNode）+ `iconUrl`（string 路径，已废弃） | `renderIcon` 先判 `React.isValidElement(icon)`，否则用 `iconUrl` 渲染 `<img>`——优先传 `<Icon>` |
| Timeline（`@/shared/Timeline` 手写） | `dot` / `icon`（ReactNode） | antd 兼容——`dot`/`icon` 直接作为节点图标渲染，传 `<Icon>`（非 url 字符串） |

### 特例：SelectPro

SelectPro options 无 `icon` 字段，用 `options[].node`（ReactNode）自定义整项展示。antd Select 选项带图标时，把图标+文本作为 node 整体渲染（图标位是 ReactNode → 两类都用 `<Icon>`）：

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

### 第一类·独立调用点 → `<Icon>`（两类统一）

```jsx
// lucide（路径 → CSS-mask）
<Icon src="/uploads/icons/search.svg" size="1rem" onClick={handleSearch} title="搜索" />

// IconPlus（名 → 烘焙管线）
<Icon src="ic_public_files" type="filled" size="1rem" color="#0067D1" onClick={openFiles} title="文件" />
```

### 第二类·string 型（Button.leftIcon）——两类都用 `useIcon`

```jsx
// lucide default 按钮（路径 → useIcon 烘色，跟随主题文本色）
function UploadButton() {
  const leftIcon = useIcon('/uploads/icons/upload.svg', { size: 16 });
  return <Button text="上传" leftIcon={leftIcon} />;
}
// lucide + Button primary（固定白文本，必须传 color:'#fff'）
function PrimaryUploadButton() {
  const leftIcon = useIcon('/uploads/icons/upload.svg', { size: 16, color: '#fff' });
  return <Button text="上传" status="primary" leftIcon={leftIcon} />;
}
// IconPlus default（跟随主题）
function FilesButton() {
  const leftIcon = useIcon('ic_public_files', { type: 'filled', size: 16 });
  return <Button text="文件" leftIcon={leftIcon} />;
}
// IconPlus + Button primary（必须传 color:'#fff'）
function PrimaryFilesButton() {
  const leftIcon = useIcon('ic_public_files', { color: '#fff', size: 16 });
  return <Button text="文件" status="primary" leftIcon={leftIcon} />;
}
```

### 第二类·ReactNode 型（Menu.SubMenu.icon）——两类都用 `<Icon>`

```jsx
<Menu>
  <Menu.SubMenu icon={<Icon src="/uploads/icons/search.svg" size="0.875rem" />} title="查询">
    ...
  </Menu.SubMenu>
  <Menu.MenuItem icon={<Icon src="ic_public_files" type="filled" size="0.875rem" />} title="文件">
    ...
  </Menu.MenuItem>
</Menu>
```

## 硬约束

1. **单模块**：两类图标统一用 `@/shared/Icon` 的 `<Icon>`（src 分流：路径→CSS-mask / 名→烘焙管线）+ `useIcon`（string 位）。产物 JSX 只出现一个组件标签 `<Icon>`；**不出现 `<SvgIcon>`**（已并入）。`import { Icon, useIcon } from '@/shared/Icon'`。
2. **第二类两步判定**：eview-ui 组件 icon prop 先判 string/ReactNode（查组件分类表），再按 lucide/IconPlus 选方案（2×2 矩阵：string→`useIcon`、ReactNode→`<Icon>`）。不要张冠李戴（string 位塞 ReactNode、ReactNode 位塞字符串均不渲染）。
3. **string 型 icon prop 只收字符串**：两类都用 `useIcon(src,{type?,color?,size?})` 返回 base64 字符串（lucide 传路径、IconPlus 传名）；**不要塞 ReactNode**。
4. **ReactNode 型 icon prop 只收 React 元素**：两类都用 `<Icon src=... type?/>`；**不要塞字符串**。
5. **variant 透传**：源 `<IconPlus variant>` → `<Icon type>` / `useIcon type`（`ICON_TYPE_TO_STYLE` 别名 two-tone/circle/square 直接收）；默认 `lined` 可省。
6. **interactiveProps 必须原样透传**：源 `<Icon>`/`<IconPlus>` 的 onClick/title/aria-*/role/tabIndex/style/className/id/data-* 逐个搬到 `<Icon>`（`iconCallSites[].interactiveProps` / `iconPlusCallSites[].interactiveProps` 是搬迁依据；具体标签文本读源文件取）。
7. **string 位主题取舍**：`useIcon(src,{color?})` 不传 color 跟随主题文本色翻转（Button 彩色 status（primary/risk 固定白文本）必须传 `color:'#fff'`，不传则烘 surface 文本色落彩色底=深图标）；lucide 路径经 `fallbackRecolor` 烘色不再黑。
8. **禁用**：`eview-ui/Icon`（名体系不同）、`eview-ui/SvgIcon`、`eview-ui/svg-icons/*`（废弃）、`eview-ui/IconButton`（废弃）、源 `public/shared/icon.jsx`/`icon-plus.jsx` import（不搬入，改 `@/shared/Icon`）、`@/shared/SvgIcon`（已并入 `@/shared/Icon`，不再独立存在，导入即 FAIL）、`@hui/icon-plus`（不引入）、`<IconPlus>` 组件（不要）、`useIconUrl`（已删）。check-imports.cjs 校验（SHIM_PATH_RESIDUE + EVUI_ICON_FORBIDDEN）。
9. **IconPlus getIconInfo 接口只能在内网访问**：`<Icon src=name>` / `useIcon(name)` 运行时经 getIconInfo 接口取模板 URL，外网环境 IconPlus 图标不渲染——属预期行为，不判 FAIL；lucide 是本地 SVG 文件，内外网都能渲染。校验只看模块是否正确转换（import 路径 + 用法），不校验图标是否实际渲染。

> **命名冲突警告**：eview-ui 自有的 `Icon` / `SvgIcon` / `IconButton` 是废弃/不同源内置件，与 `@/shared/Icon` 的 `Icon` **同名不同源**。务必区分：
> - `import { Icon, useIcon } from '@/shared/Icon'` —— ✅ scaffold 自带，**核心，允许**。
> - `import Icon from 'eview-ui/Icon'` / `from 'eview-ui/SvgIcon'` / `from 'eview-ui/svg-icons/...'` / `from 'eview-ui/IconButton'` —— ❌ 废弃/不同源，**禁用**。
