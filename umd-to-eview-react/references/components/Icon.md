# Icon（图标）— 两分类迁移方案

ict-coder 产物里的图标是**两类完全不同的东西**，迁移方式各不相同：

| 分类 | 源形态 | 迁移目标 | 名解析 |
|---|---|---|---|
| **SVG（lucide）** | `<Icon src="./public/uploads/icons/{name}.svg" size="1rem" />` | **原样搬入**：CSS-mask `<Icon>` 组件搬到 `src/shared/Icon`，SVG 文件拷到 `public/uploads/icons/`，不转 icon+、不匹配名 | 无需（文件即素材，currentColor 继承文字颜色） |
| **IconPlus** | `<IconPlus name="ic_public_files" size="1rem" variant="filled" color="#0067D1" />` | `import { IconPlusIcPublicFiles } from '@hui/icon-plus'` + `<IconPlusIcPublicFiles iconSize="1rem" type="filled" iconColor={['#0067D1']} />`（无 color 时 `iconColor={['currentcolor']}`） | **直接映射**：`normalizeIconPlusName(name)` 公式，name 本身含 `ic_<domain>_<rest>`，纯字符串归一化即真实导出名 |

> SVG 图标原样搬入；IconPlus 源名经 `normalizeIconPlusName` 公式直算导出名，转 `@hui/icon-plus` 静态 import。

---

## SVG 段（原样搬入）

ict-coder 产物的默认图标是 `<Icon src="./public/uploads/icons/{name}.svg" />`，底层是 **CSS mask** 渲染：

```jsx
// scaffold/src/shared/Icon/Icon.jsx（与源同构，直接覆盖搬入）
export default function Icon({ src, size = "1rem", className = "", style, onClick, title, id }) {
  // SVG → <span> backgroundColor: currentColor + maskImage: url(dataUri)
  // PNG/JPG → <img>
  // Vite 下 ICON_DATA 未定义 → dataUri 回落到 src 路径（/uploads/icons/{name}.svg）
}
```

- **渲染原理**：SVG 经 `maskImage: url(dataUri)` + `backgroundColor: "currentColor"` 染色，**暗色自动跟随**（currentColor 继承业务容器文字颜色，`<html>.dark` / `<body>.aui3_1_dark` 双轨任一翻转即生效），无需 dark 变体、无需主题判断。
- **SVG 文件**：ict-coder build.mjs 已生成在源项目 `public/uploads/icons/`。`extract-umd.cjs` 的 `copyUploadsAssets` 递归拷贝整个 `public/uploads/`（含 `icons/*.svg`）到产物 `public/uploads/`。
- **路径重写**：源 `<Icon src="./public/uploads/icons/x.svg" />` 的 `src` 在产物里重写为 `/uploads/icons/x.svg`（pathRewrite 规则 `{from: './public/uploads/', to: '/uploads/'}` 由 step 3 子 agent 处理）。
- **import 路径**：`@/shared/Icon`（scaffold 预置 `src/shared/Icon/index.jsx` 默认导出）。源项目原 `./public/shared/icon.jsx` / `../../../public/shared/icon.jsx` → `@/shared/Icon`。
- **调用点零改动**：`<Icon src="..." size="1rem" onClick={fn} title="…" />` 原样保留，props 契约不变。

> SVG 图标不走 `match-icons.cjs`（那是 IconPlus 转换脚本）。SVG 站点由搬入 + 路径重写两步即可，`check-icon-plus.cjs` 扫描时排除 `<Icon src=...>` 不报。

---

## IconPlus 段（转静态 import）

源 `<IconPlus name="ic_..." size="1rem" variant="filled" color="#0067D1" />` → `@hui/icon-plus` 具名静态 import + JSX 替换：

```tsx
// 源（ict-coder 产物）
<IconPlus name="ic_public_files" size="1rem" variant="filled" color="#0067D1" onClick={open} title="上传" />
<IconPlus name={isDark ? "ic_public_sun" : "ic_public_moon"} size="1.25rem" onClick={toggleDark} />

// 迁移后
import { IconPlusIcPublicFiles, IconPlusIcPublicSun, IconPlusIcPublicMoon } from '@hui/icon-plus';
<IconPlusIcPublicFiles iconSize="1rem" type="filled" iconColor={['#0067D1']} onClick={open} title="上传" />
{isDark ? <IconPlusIcPublicSun iconSize="1.25rem" onClick={toggleDark} title="切换到亮色" />
        : <IconPlusIcPublicMoon iconSize="1.25rem" onClick={toggleDark} title="切换到暗色" />}
// 无 color → iconColor={['currentcolor']}；onClick 透传 + cursor:pointer；三元子节点位整体包 {}
```

**prop 映射**（`<IconPlus>` 源 prop → `<IconPlusIc*>` 目标 prop）：

| 源 prop | 目标 prop | 说明 |
|---|---|---|
| `name="ic_..."` | 组件名（`normalizeIconPlusName` 直算） | 名即组件，不再作 prop |
| `size` | `iconSize` | rem/px/数字原样透传，不吸附 |
| `color` | `iconColor` | **恒为数组**：有 color 包成 `['#hex']`；无 color 传 `['currentcolor']` 继承文字色。禁写字符串 `"#hex"` / `"currentcolor"` |
| `variant` | `type` | 图标类型，**查表映射（非原样透传）**：ict-coder 源 variant 词汇 `lined`/`filled`/`two-tone`/`circle`/`square`（5 值，见 [umd-structure.md](../umd-structure.md)）≠ icon+ type 词汇 `lined`/`filled`/`lined-twotone`/`filled-twotone`/`round-bg`/`square-bg`（6 值），仅 `lined`/`filled` 同名重合。映射表：`lined`→省略（默认）、`filled`→`filled`、`two-tone`→`lined-twotone`、`circle`→`round-bg`、`square`→`square-bg`。**禁原样透传** `type="circle"`/`type="square"`/`type="two-tone"`（icon+ 无此取值，回落默认态丢 variant）；未登记 variant 回落 `lined`（省略） |
| `onClick`/`title`/`aria-*`/`style`/`className`/`id`/`data-*` | 原样透传 | 见 §props 硬约束 |

**核心原则（variant→type 在转换期做掉）**：variant→type 映射是**转换期（编译期）查表变换**，产物写**已解析的具体 `type="..."` 值**（`type="round-bg"` 等），**除特殊情况外避免出现映射表数据**——不得在产物里放 `const VARIANT_TO_TYPE = {...}` 查表常量、不得写 `type={VARIANT_TO_TYPE[...]}` 运行时查表式。映射表 `VARIANT_TO_TYPE` 只存在于 `match-icons.cjs` 内部作为转换权威，**不注入产物**。

variant 形态与处理职责：

- **字面量** `variant="filled"` / **花括号字面量** `variant={"circle"}` → `match-icons.cjs --apply` **转换期自动映射**写具体 `type`（花括号字面量先解包再查表；`lined` 省略不挂 `type`）。
- **wrapper 调用方 variant**（`SoftTag({icon,variant})` 内部 `<IconPlus name={icon} variant={variant}/>`，调用方 `<SoftTag icon={x} variant="two-tone"/>`）→ 脚本按**调用方字面量 variant** 合并解析，每个调用方元素产物出具体 `type="..."`（见 §结构形态段 wrapper 两半）。
- **动态 variant**（`variant={t.variant}` / `variant={variant}`（非 wrapper 转发）/ `variant={cond?'a':'b'}` / `variant={someVar}` 等非字面量表达式）→ 脚本**不挂 type、不注入映射表**，记入 `variantDynamicSites` 报告交 LLM **转换期解析**：trace variant 来源到静态源（数据数组字段字面量 / 常量传播 / 三元字面量分支）→ 套 variant→type 映射 → 把**具体 `type="..."`** 写入产物。**禁丢**（丢 = `VARIANT_TYPE_LOST` 硬 FAIL）、**禁原样透传** `type="two-tone"`/`circle`/`square`（`INVALID_TYPE` 硬 FAIL）、**禁懒惰套映射表**（仅真·运行时无静态来源才用查表式，见下）。

**特殊情况参考形态（仅真·运行时 variant 用，非默认）**——当 LLM 确认 variant 确为运行时值、无任何静态来源可追（真·后端下发 / 用户输入，极少），方可在产物引入运行时查表（纯 JS 值转换，非 icon+ 组件别名，不违反"react 路径无运行时别名"）：

```js
const VARIANT_TO_TYPE = { lined: undefined, filled: "filled", "two-tone": "lined-twotone", circle: "round-bg", square: "square-bg" };
<item.Icon iconSize="1.5rem" iconColor={['currentcolor']} type={VARIANT_TO_TYPE[v]} />
```

此形态**仅用于真·运行时特殊情况**；凡能在转换期解析的（字面量/常量/三元字面量分支/数据数组字段字面量）一律解析为具体 `type="..."`，**不引入此表**。`check-icon-plus.cjs` 的 `MAP_TABLE_PRESENT` 软警告会列出产物中映射表出现位置，提示人工复核是否确为运行时特殊情况（不阻断 PASS）。

`match-icons.cjs --apply` 自动处理闭集站点（字面量/常量/扁平三元/链式三元/数据数组/对象地图/wrapper 两半），注入 import + 合并去重 + `.js→.jsx`。residual 跨边界站点交 LLM 手改（见 §residual）。

---

## 名解析段（公式直算）

源 `<IconPlus name>` 的值是图标名（ict-coder 当前产出多为完整 icon+ 标识符 `ic_<domain>_<rest>` 下划线分隔形式，如 `ic_public_files`、`ic_ict_network_settings`；但也可能是关键词形式如 `user`、`setting-network`）。**不论哪种形态，`normalizeIconPlusName` 公式纯字符串归一化即组件名——公式无条件权威，不判形态、不语义比对、不臆造**：

```js
// normalizeIconPlusName（match-icons.cjs 名解析主路径）
function normalizeIconPlusName(name) {
  return "IconPlus" + name.split(/[_\.\s-]/).filter(Boolean)
    .map(s => s[0].toUpperCase() + s.slice(1)).join("");
}
// ic_public_files        → IconPlusIcPublicFiles
// ic_ict_network_settings→ IconPlusIcIctNetworkSettings
// ic_public_sun          → IconPlusIcPublicSun
// user                   → IconPlusUser              （关键词形态同样直算，不语义比对、不臆造近义名）
// setting-network        → IconPlusSettingNetwork
```

- **公式无条件权威**：不论 name 是 `ic_...` 形式还是关键词形式，一律 `normalizeIconPlusName(name)` 直算落组件名。**AI 不得臆造名、不得判断公式产出对不对、不得用任何"兜底名/语义近义名"替代**——公式产出即权威名。ict-coder 当前产 `ic_` 形式只是事实背景，**不是公式适用的前提**。
- 所有叶子字面量 `resolveLeaf(name) = { status: 'confirmed', componentName: normalizeIconPlusName(name) }`，直接落静态 import。
- `match-icons.cjs --apply` 自动处理全部字面量 / 闭集动态形态——**先跑脚本，产物即公式直算名**。
- antd `@ant-design/icons` 用法（源已禁用，恒 `[]`，基本不触发）是唯一非公式类别：antd 图标名不是 icon+ 标识符、无 name 可喂公式，由 `check-imports.cjs` 的 `ICONS_RESIDUAL` 拦，按本节 §residual「antd 残留」收口处理（不与 IconPlus 公式路径混用）。

---

## 结构形态段（扫描目标 `<IconPlus name>`）

> 以下形态的改写由 `match-icons.cjs --apply` 自动处理：结构改写（字面量/常量/扁平三元/链式三元/数据数组/对象地图/wrapper 两半）、`{}` 上下文规则、props 透传、import 注入、`.js→.jsx`。扫描目标为 `<IconPlus name>`，名来源为 `normalizeIconPlusName` 直算。

### 字面量 / 常量传播 / 扁平三元 / 链式三元

- **字面量** `name="ic_public_search"` → 直算 `IconPlusIcPublicSearch`，注入 import + 替换 JSX + passthrough props。
- **常量传播** `const X = "ic_public_search"; <IconPlus name={X}/>` → 命中同文件 `const` 字面量即转。
- **扁平三元** `name={cond ? "ic_public_sun" : "ic_public_moon"}` → 两分支均 confirmed（直算）→ `cond ? <IconPlusIcPublicSun…/> : <IconPlusIcPublicMoon…/>`，子节点位整体包 `{}`（`wrapIfNeeded`）。
- **链式/嵌套三元** `name={a ? "x" : b ? "y" : "z"}` 全叶字面量 → 脚本自动；含不可解析分支 → untraced 交 LLM。

### 动态名：数组循环 `name={t.icon}` / 直接索引 `name={MENU[0].icon}`

> `match-icons.cjs --apply` Phase B 把 `name={IDENT.field}`（循环变量 `t.icon`）或 `name={IDENT[i].field}`（直接索引 `MENU[0].icon`）绑定到同文件/跨文件静态数组字面量，自动改写整组；追不到静态数组源 → 报 `untracedSites` 交 LLM。
>
> **字段名无关**：源字段叫什么（`icon` / `name` / `key` / 任何名）都一样处理——原字段原样保留（`name` 在代码里常另有用途，如作 key/route/SelectCard value），脚本只**新增**一个 `Icon` 字段持有公式组件引用。

**自动改写形态**（保留原字段 + 新增 `Icon: <组件引用>` + props 移到 render 站点）：

```tsx
// 前：t.icon 是循环变量取数组字段
const data = [
  { key: 'device', icon: 'ic_public_server' },
  { key: 'user',   icon: 'ic_public_user' },
];
{data.map((t) => <IconPlus name={t.icon} size={16} />)}
<IconPlus name={data[0].icon} size={16} />        // 直接索引同样处理

// 后：原字段保留，新增 Icon: <公式组件引用>（bare ref，不带 props）；render 改 <IDENT.Icon …/>（props 挂 render 站点）
import { IconPlusIcPublicServer, IconPlusIcPublicUser } from '@hui/icon-plus';
const data = [
  { key: 'device', icon: 'ic_public_server', Icon: IconPlusIcPublicServer },
  { key: 'user',   icon: 'ic_public_user',   Icon: IconPlusIcPublicUser },
];
{data.map((t) => <t.Icon iconSize={16} iconColor={['currentcolor']} />)}
<data[0].Icon iconSize={16} iconColor={['currentcolor']} />   // 直接索引：组件位是 IDENT.Icon 成员表达式
```

落地规则：

- **原字段保留 + 新增 `Icon` 字段**：数组内每个 `FIELD: "ic_..."`（或关键词形态 name）原样保留（不改成元素、不删），追加 `Icon: <公式组件名>`（bare 引用，**不带 props**）。**公式无条件直算 name（任何形态）→ 组件名，AI 不判形态、不臆造、不判断产出对错**；`Icon` 恒是组件引用（不是元素），保证 `name` 仍可作字符串用途、`Icon` 作组件用途，不出现"一半字符串一半元素"的中间态。
- **render 站点整标签替换**：`<IconPlus name={IDENT.field} size=.. color=.. variant=.. …/>` → `<IDENT.Icon iconSize=.. iconColor=.. type=.. …/>`（**props 全挂到 render 站点**，含 passthrough `onClick`/`title`/`key` 等）。组件位是 `IDENT.Icon` 成员表达式（`t.Icon` / `data[0].Icon`），JSX 合法。**不再按 `{}` 上下文判包裹**——整标签替换为 `<IDENT.Icon/>` 元素，本身就是 JSX 节点，无需 `{}`。
- **`size`/`color`/`variant`**：取自 render 站点，映射成 `iconSize`/`iconColor`（恒数组，无 color 传 `['currentcolor']`）/`type`（查表映射 `variant→type`：two-tone→lined-twotone、circle→round-bg、square→square-bg；`lined` 省略），挂在 render 站点 `<IDENT.Icon/>` 上。
- **绑不到静态数组源**（`IDENT` 非循环变量、也非任何已扫文件中的 `const ARR = [...]`；或数组含非字符串字面量字段，集合不封闭；或跨文件同名多名歧义）→ **untraced**：脚本保留残留 `<IconPlus name={IDENT.field}/>`（编译错误即信号），报 `untracedSites` 段交 LLM 追源转静态 import（闭集——名仍走公式直算，禁止语义手选）；若追源确认源码无 name 字符串（极端后端运行时字段情形）→ 报 untraced 交用户，AI 不落名。
- **`.js`→`.jsx`**：render 文件改写为 `<IDENT.Icon/>` 即引入 JSX，`--apply` 自动把该 `.js` 转 `.jsx`（`.ts`→`.tsx`），并修引用方显式 `.js`/`.ts` 扩展名 import。
- **SelectCard 例外**：若该数组是 `SelectCard` 的 `data`（形状 `{ value, text, disable?, tipsText? }`，**无 `icon` 字段**），不要保留独立 `icon` key——把 icon+ 元素并入 `text`，包 `<div style={{ display: "inline-flex", alignItems: "center", gap: "6px", lineHeight: 0 }}>{icon} {text}</div>` 作为新 `text`、删 `icon` 字段；`iconSize` 默认 `"0.875rem"`、`iconColor={['currentcolor']}`。见 [SelectCard.md](SelectCard.md) §选项图标。

### OBJ[runtimeKey].field 静态对象地图（cat.icon）

> 形态：`const cat = STYLE_MAP[runtimeKey];`（同文件/跨文件）→ `<IconPlus name={cat.icon} .../>`，其中 `STYLE_MAP` 是 `const OBJ = { k1: { icon: "lit1", ... }, k2: { icon: "lit2", ... } }` 静态闭合对象。`runtimeKey` 运行时才知值，但**值域是对象 keys 的闭合集**，每个 key 对应的 `icon` 是 `ic_...` 字面量 → 整组可转 icon+。

**判定闭合**：对象每个值的 `icon` 字段都是字符串字面量（无变量/三元/标识符）→ 集合封闭 → 转；任一非字面量 → 集合不封闭 → untraced 交 LLM。

**recipe**（脚本已自动，复用数据数组全部机制：保留原字段 + 新增 `Icon` 引用 + props 移 render 站点）：
1. 对象声明处每个 `icon: "ic_..."` 原样保留，追加 `Icon: <公式组件名>`（bare 引用，不带 props）。
2. render `<IconPlus name={cat.icon} size=.. color=.. variant=../>` → `<cat.Icon iconSize=.. iconColor=.. type=../>`（props 挂 render 站点，整标签替换无需 `{}`）。
3. 该 `.js` 文件因引入 JSX → `.jsx`，修引用方显式 `.js` 扩展名 import。

> **SelectCard 例外**：同 §动态名，把 icon+ 元素并入 `text`、删 `icon` 字段。见 [SelectCard.md](SelectCard.md) §选项图标。

```tsx
// 前
const STYLE_MAP = {
  phone: { icon: "ic_public_smartphone", text: "...", bg: "..." },
  headphones: { icon: "ic_public_headphones", text: "...", bg: "..." },
};
const cat = STYLE_MAP[item.type];
<IconPlus name={cat.icon} size="0.875rem" />

// 后
import { IconPlusIcPublicSmartphone, IconPlusIcPublicHeadphones } from '@hui/icon-plus';
const STYLE_MAP = {
  phone: { icon: "ic_public_smartphone", Icon: IconPlusIcPublicSmartphone, text: "...", bg: "..." },
  headphones: { icon: "ic_public_headphones", Icon: IconPlusIcPublicHeadphones, text: "...", bg: "..." },
};
const cat = STYLE_MAP[item.type];
<cat.Icon iconSize="0.875rem" iconColor={['currentcolor']} />
```

`match-icons.cjs --apply` 自动改写（Phase B 对象地图回退，复用数据数组全部机制）。

### 跨组件边界 props 闭合字面量集（name={x.icon}）

> 形态：`<IconPlus name={x.icon}/>` 中 `x` 来自 **props**（函数参数解构），但 prop 数据源是**闭合字面量集**——useMemo 返回字面量数组 / useState 由字面量数组 seed / 推入函数 `"ic_..."` 调用点字面量。**源集合闭合可追源就转静态 import**。这是脚本盲区（纯正则追不动跨组件数据流），靠本 recipe + `check-icon-plus.cjs` 兜底。

**判定闭合**：追源到数据声明处——
- **useMemo 返回字面量数组**（`useMemo(() => [{ icon: "ic_...", ... }, ...], …)`）→ 字面量集合闭合 → 转；
- **useState 字面量 seed**（`useState(SEED.map(...))`，`SEED` 是 `const SEED = [{ icon: "ic_..." }, ...]`）→ seed 字面量闭合 → 转；
- **推入函数调用点字面量**（如 `appendEntry("ic_...", ...)`：`setEntries((prev) => [{ id, icon, ... }]`，`icon` 是调用方第一参字面量）→ 扫所有调用方第一参字面量，与 seed 并集 → 闭合则转（调用方改传公式组件引用 `appendEntry(IconPlusIc…, ...)`，shorthand `{ icon }` 接收引用，render 处作 `<entry.Icon …/>`）。

**recipe**（LLM 手工追源；`match-icons.cjs` 把这类标 `untracedSites`；统一用 **Icon-ref 方案**——保留原字段 + 新增 `Icon: <组件引用>` + props 移 render 站点，与直接数据数组同构）：数据源处（useMemo 字面量 / seed 数组）保留 `icon:"ic_..."`、追加 `Icon: <公式组件名>`（bare 引用，不带 props）；推入函数调用方改传组件引用。render `<IconPlus name={x.icon} size=.. color=.. variant=../>` → `<x.Icon iconSize=.. iconColor=.. type=../>`（props 挂 render 站点，整标签替换无需 `{}`），import 注入数据源文件 + `.js→.jsx`。

```tsx
// 前（子组件：items prop ← 父组件 useMemo 字面量）
// 父组件:  const items = useMemo(() => [{ icon: "ic_public_shopping_cart", ... }, ...], …);
// 子组件: function ItemList({ items }) { return items.map((x) => <IconPlus name={x.icon} size="1rem"/>); }

// 后（父组件只提供组件引用，子组件控制 render props——职责分离，比父组件烘焙元素更干净）
// 父组件:
import { IconPlusIcPublicShoppingCart, ... } from '@hui/icon-plus';
const items = useMemo(() => [{ icon: "ic_public_shopping_cart", Icon: IconPlusIcPublicShoppingCart, ... }, ...], …);
// 子组件: function ItemList({ items }) { return items.map((x) => <x.Icon iconSize="1rem" iconColor={['currentcolor']} />); }
```

### `<IconPlus name={X}/>` 改写的 `{}` 上下文规则

> 剥离/替换 `<IconPlus name={X}/>` 包装时（脚本 `--apply` 的三元 / wrapper member render，以及 LLM residual 手改的链式三元、prop 驱动调用方同步更新），**改写结果是一个表达式 `X`（如 `cond ? <A/> : <B/>`、`group.icon`），是否包 `{}` 取决于 `<IconPlus/>` 原所处语法上下文**。包错位置会让 `{}` 被解析为对象字面量/块语句而语法报错。
>
> **直接数据数组 render 不走本规则**：`<IconPlus name={IDENT.field} …/>` 整标签替换为 `<IDENT.Icon …/>`（已是完整 JSX 元素，组件位是成员表达式），无需判 `{}` 包裹。本规则只适用于改写结果是**裸表达式**的场景（三元 / wrapper member `{icon}` / residual 手改）。

| `<IconPlus name={X}/>` 原位置 | 改写后 | 说明 |
|--------------------------|--------|------|
| JSX 子节点 `<div><IconPlus name={X}/></div>`、`<li><IconPlus name={X}/></li>` | `{X}` | 子节点位需 `{}` 嵌入表达式 |
| `name` 本身是条件式（三元/`&&`/标识符）`<div><IconPlus name={cond?"ic_a":"ic_b"}/></div>` | `{cond ? <IconPlusIcA/> : <IconPlusIcB/>}` | 即上一行的 `X` = 条件表达式，`{X}` = **整体包一层 `{}`**（非"每分支各包"）；`<IconPlus>` 在 JSX 子节点位 → 剥离后整体条件式须包 `{}` |
| 三元分支表达式 `cond ? <IconPlus name={X}/> : null` | `X` | 已在表达式位，`{}` 变对象字面量 ❌ |
| 对象属性值 `icon: <IconPlus name={X}/>` | `icon: X` | `{}` 变嵌套对象字面量 ❌ |
| 数组元素 `[<IconPlus name={X}/>]` | `[X]` | 同上 ❌ |
| JSX 属性值容器 `prefix={<IconPlus name={X}/>`} | `prefix={X}` | 外层 `{}` 已是容器，内层再加 `{}` 变对象字面量 ❌ |
| 箭头隐式返回 `(t) => <IconPlus name={X}/>` | `(t) => X` | `{}` 被当块语句 ❌ |
| `return <IconPlus name={X}/>` | `return X` | `{}` 变对象字面量（shorthand）❌ |

**规则**：`<IconPlus name={X}/>` → `{X}` **仅当**原处 JSX 子节点位；**其余表达式位一律裸 `X`（不加 `{}`）**。判定：`<IconPlus/>` 前一个非空白字符是 `>`（开/自闭合/闭合标签，但非 `=>`）或 `}`（前一个 `{expr}` 子节点结束）→ 子节点位 → 包 `{}`；否则（`(` `)` `,` `:` `[` `?` `{` `=>` `return` 等）→ 表达式位 → 裸。

**prop 驱动调用方同步更新**（wrapper member 数据数组 `icon` 已从字符串改成 icon+ 元素后，调用方去 `<IconPlus/>` 壳直接透传——注意：这是 wrapper member 的 element 透传路径，与直接数据数组的 Icon-ref 方案不同）：对象值位 `icon: <IconPlus name={group.icon}/>` → `icon: group.icon`（裸）；JSX 子节点位 `<li><IconPlus name={group.icon}/></li>` → `<li>{group.icon}</li>`（包）。LLM residual 手改的**任意条件式图标站点**（扁平三元 / 链式嵌套三元 / `&&` 条件 / 裸标识符条件 / 跨边界追源条件）一律按本 `{}` 上下文规则：JSX 子节点位**整体包一层 `{}`**，表达式位裸。脚本自动路径（扁平字面量三元 + 全叶 confirmed 链式三元）由 `wrapIfNeeded` 确定性加 `{}`；residual 手改由 LLM 加，**漏加会被 `check-icon-plus.cjs` 的 `TERNARY_WRAP_LOST` 拦**（见 step 7）。

### 图标-prop wrapper 组件（SoftTag / ToggleRow 模式）

> 自定义组件接收 `icon` prop（字符串名），内部 `<IconPlus name={icon}/>` 渲染。调用点的字面量不在 `<IconPlus>` 标签上（`<SoftTag icon="ic_...">`）→ `scanIconComponent` 看不见；内部 `name={icon}` 是解构 prop 参数 → `scanDynamicIcons` 归变量 residual。两半耦合改写**由脚本自动处理**：`match-icons.cjs --apply` Phase C。

**模式识别**（脚本 `scanIconPropWrappers`）：
- `function NAME({ ..., icon, ... }) {...}` / `const NAME = ({ ..., icon, ... }) => {...}`（解构参数含 `icon` 绑定）；
- 函数体内含 `<IconPlus name={icon}/>`（`name` 表达式恰为裸标识符 `icon`）；
- `icon` 仅在该 `<IconPlus name={icon}/>` 内被引用（truthy `icon ?` / render `{icon}` 兼容 ReactNode，放行；`icon.toLowerCase()` / `icon[i]` / `${icon}` 等字符串用法 → 跳过，不入自动）。

**改写规则**（两半同改，否则半改致 `name={<element/>}` 报错）：

| 调用方 `icon=` 形态 | 改写 |
|---|---|
| `icon="ic_..."` / `icon={常量}`（同文件 `const X = "ic_..."` 传播命中） | `icon={<IconPlusIc… iconSize=…/>}`（**尺寸/颜色取自 wrapper 内部 `<IconPlus/>` 的 size/color**）；直算名 |
| `icon={cond ? "ic_a" : "ic_b"}` 扁平两分支字面量 | `icon={cond ? <A…/> : <B…/>}`（直算两分支名） |
| `icon={IDENT.field}` 成员（`item.icon` / `MENU[0].icon`） | 调用点**不改**（透传）；数据数组 `FIELD:"ic_..."` → `FIELD:<IconPlusIc…/>` 元素化（wrapper member 走 **element 透传**路径：`icon` prop 携带 React 元素、wrapper 内部 `{icon}` 渲染；区别于直接数据数组的 Icon-ref 方案，因 icon 跨了组件 prop 边界、小写 prop 名作 JSX 组件不合法，element 透传更干净） |
| `icon={链式/嵌套三元}` / 裸标识符未命中常量 / 追不到容器源 | **安全闸：整组 untraced**（见下） |
| 无 `icon` prop | 不动（`icon` undefined → `{icon}` 渲染空） |

**wrapper 内部** `<IconPlus name={icon} size="0.75rem"/>` → `{icon}` / 裸 `icon`，按上文 `<IconPlus name={X}/>` 的 `{}` 上下文规则判：JSX 子节点位（`<span><IconPlus name={icon}/></span>`）→ `{icon}`；三元分支位（`{icon ? <IconPlus name={icon}/> : null}`）→ 裸 `icon`（结果 `{icon ? icon : null}`，LLM 可精简为 `{icon}`）。`icon` prop 契约由「字符串名」变「ReactNode」。

**安全闸**：若某 wrapper 存在任一**不可静态解析**的 `icon={expr}` 调用方（链式/嵌套三元、未命中常量的裸标识符、成员表达式追不到容器源），**整组跳过自动改写**——wrapper 内部 `<IconPlus name={icon}/>` 保留（编译错误即信号），调用方维持原样，报告 `propWrapperResidual`/`untracedSites` 交 LLM。wrapper 内部与调用方强耦合（内部转透传后，传字符串的调用方会渲染成文本、传元素的调用方又要求内部透传，二者必须同态，任一不可解析即整组 untraced）。LLM residual：`expr` 追源到闭合集→按本节结构形态法改写两半转静态 import（**名仍走公式直算，禁止语义手选**）；若追源确认源码无 name 字符串（极端后端运行时字段情形）→ 报 untraced 交用户，AI 不落名（见 §residual）。

---

## residual 段（untraced 追源）

`match-icons.cjs` 的 `untracedSites` / `propWrapperResidual` 是脚本盲区（跨组件数据流、链式嵌套三元、追不到容器源），交 LLM 在会话内逐条复核：

- **闭合集**（useMemo 字面量 / seed 数组 / 推入函数调用点字面量 / 跨文件静态数组 / 跨文件对象地图）→ 按 §结构形态法两半同改转静态 import——**名仍走 `normalizeIconPlusName` 公式直算（不论 ic_ 形式还是关键词形式），禁止语义手选**。
- **源码无 name 字符串的极端情形**（`name={row.iconField}` 类后端运行时字段，迁移时源码里拿不到任何 name 字面量）→ **报 untraced 交用户，AI 不落名**（不公式、不语义手选、不占位）。迁移产物里该站点保留原样 + 醒目 TODO，由用户确认后端实际 icon 名集合后再补静态 import。
- **antd 残留**（`@ant-design/icons`，源恒 `[]`、基本不触发）→ antd 图标名不是 icon+ 标识符、无 name 可喂公式，是唯一非公式类别：按业务场景对照 `@hui/icon-plus` 真实导出名替换（收口到本条，不与 IconPlus 公式路径混用、不外溢为通用兜底）。

> **核心边界**：只要源码里有 name 字符串（任何形态），一律 `normalizeIconPlusName` 公式直算，**禁止语义手选/近义名替换/臆造**。"语义手选"只存在于上面 antd 残留这一种非公式类别（且基本不触发），绝不用于 IconPlus 站点。残留 `<IconPlus name=...>` 站点（未转静态 import）由 `check-icon-plus.cjs` 的 `RESIDUAL_ICONPLUS` 检查硬 FAIL 拦截。每处 residual 必须有追源结论（源在哪、字面量集合、是否闭合、为何无 name），不得空泛写「跨组件边界」了事。

---

## 1. 功能定位

icon+（`@hui/icon-plus`）是组件库首推的图标方案，按需引入、2000+ 图标，可换风格 / 颜色 / 尺寸；可点击图标操作（编辑/删除/刷新等）直接给 icon+ 挂 `onClick`+原生 `title`，不再用 `IconButton`（已弃用）。

| 想要的效果 | 用什么 | 不要用 |
|-----------|--------|--------|
| 装饰性图标 / 状态图标 | icon+ 组件 | antd `@ant-design/icons` |
| 可点击的图标操作（编辑 / 删除 / 刷新） | `<IconPlusIc* onClick={fn} title="…" />` 直接挂 icon+ | 用已弃用的 `IconButton` 包一层 / antd 纯图标 Button 退化成原生 `<button>+<Icon>` |
| 文字 + 图标按钮 | `Button leftIcon={<IconPlusIcXxx />}`（[Button.md](Button.md)） | 给纯 icon+ 加文字（文字按钮用 `Button leftIcon`） |
| lucide 线性图标（源 `<Icon src>`） | 搬入 CSS-mask `<Icon src>`（`@/shared/Icon`） | 转 icon+（SVG 图标原样搬入，不转） |

## 2. 事件与交互逻辑

### icon+ 图标（首选）

```tsx
import { IconPlusIcPublicSearch, IconPlusIcPublicTrash, IconPlusIcPublicEdit } from '@hui/icon-plus';
<IconPlusIcPublicSearch />
<IconPlusIcPublicTrash type="filled" iconColor={['currentcolor']} iconSize="1.25rem" />   // 继承业务容器文字颜色
```

### SVG 图标（搬入件）

```jsx
import Icon from '@/shared/Icon';
<Icon src="/uploads/icons/search.svg" size="1rem" />           // currentColor 暗色自动跟随
<Icon src="/uploads/icons/trash.svg" size="0.875rem" onClick={remove} title="删除" />   // 可点击同 icon+ 挂 onClick + title
```

### 可点击图标：icon+ 直接挂 onClick + title（IconButton 已弃用）

```tsx
// ✅ 可点击图标：onClick + 原生 title（hover 提示）直接挂 icon+
<IconPlusIcPublicEdit onClick={() => openEdit(row)} title="编辑" iconSize={14} iconColor={['currentcolor']} />
<IconPlusIcPublicTrash onClick={() => askDelete(row)} title="删除" iconSize={14} iconColor={['currentcolor']} />

// 禁用/处理中态：icon+ 无 disabled prop → 条件渲染，或 style 降透明 + 禁指针
{!deleting.has(row.id) && (
  <IconPlusIcPublicTrash onClick={() => askDelete(row)} title="删除" iconSize={14} />
)}
// 或：
<IconPlusIcPublicTrash onClick={deleting.has(row.id) ? undefined : () => askDelete(row)} title="删除" iconSize={14}
  style={{ cursor: deleting.has(row.id) ? 'not-allowed' : 'pointer', opacity: deleting.has(row.id) ? 0.5 : 1, pointerEvents: deleting.has(row.id) ? 'none' : 'auto' }} />
```

> - **hover 提示**用原生 HTML `title` 属性（源 `<IconPlus>` 的 `title` prop 原样搬；源无 title 则省略，不强加）。需**富文本气泡**（自定义内容/方向）才用 `TipBox` 包裹 icon+，见 [TipBox.md](TipBox.md)。
> - **cursor**：icon+ 默认非 pointer，可点击图标建议 `style={{ cursor: 'pointer' }}`（或业务 className）。
> - **a11y（可选）**：icon+ 非 `<button>` 元素、默认不可键盘聚焦/Enter 触发；无障碍敏感位加 `role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}}}`。常规表格操作列可省。

#### ⚠️ 硬约束：改写 `<IconPlus>` 调用点必须保留原 DOM/交互 props（onClick/onMouse*/title/aria-* 等）

**闭集自动改写站点**（`--apply`）经 `collectPassthroughProps` 已原样透传 `<IconPlus>` 上的非 icon props（`onClick`/`title`/`aria-*`/`style`/`className`/`id`/`data-*` 等；仅 `name/size/color/variant` 被显式映射），**不会丢**。须 LLM 显式搬 props 的场景只有两类：① **residual 跨边界手改站点**（脚本未转、LLM 手转 icon+）；② **剥 antd 纯图标 Button / IconButton 外壳**（`onClick`/`title` 在父 `<Button>` 上，`--apply` 只改内层 `<IconPlus>`、不碰 Button）。这两类手改必须把原调用点所有非 icon props 原样搬到新 `<IconPlusIc*>`，否则事件丢失、交互断链。

高频受害场景（实测回归）：

- **主题切换图标**：`<IconPlus name={isDark?"ic_public_sun":"ic_public_moon"} onClick={toggleDark} title={isDark?"切换到亮色":"切换到暗色"}/>` → `{isDark ? <IconPlusIcPublicSun onClick={toggleDark} title="切换到亮色"/> : <IconPlusIcPublicMoon onClick={toggleDark} title="切换到暗色"/>}`。漏 `onClick` → `toggleDark` 成死变量 → `isDark` 永不翻转 → 暗色三轨永不触发，"切了没反应"。静态 `check-dark-mode.cjs`（纯三轨正则）PASS 拦不住——三轨代码本身正确，断点在运行时点击入口（由 `check-icon-plus.cjs` PROP_DROPPED 兜底拦）。**外层 `{}` 必需**——`<IconPlus>` 原处 JSX 子节点位，剥离后整体条件式须包 `{}`（见 §`{}` 上下文规则）；`{isDark ? … : …}` 是"整体包一层"，非两分支各包。脚本自动路径（扁平字面量三元）由 `wrapIfNeeded` 确定性加 `{}`、稳定不出错；residual 手改条件式站点须 LLM 自觉加，漏加由 `check-icon-plus.cjs` 的 `TERNARY_WRAP_LOST` 兜底拦。
- **表格操作列图标**：漏 `onClick` → 删除按钮变哑图标。
- **导航/工具栏图标**：漏 `onClick` → 跳转/展开入口失效。

改写清单（手改站点逐项搬到新 icon+，缺一即回归）：

| 原 prop | 处理 |
|---|---|
| `onClick`/`onDoubleClick`/`onMouse*`/`onKey*`/`onFocus`/`onBlur` | **必须**原样搬 |
| `title`（hover 提示） | 源有则搬，源无不强加 |
| `aria-*`/`role`/`tabIndex`（a11y） | **必须**原样搬 |
| `style`/`className`/`id`/`data-*` | **必须**原样搬 |
| `name`/`size`/`type`（原 IconPlus 专属） | name→icon+ 名、size→iconSize、variant→type（**查表映射非原样透传**：two-tone→lined-twotone、circle→round-bg、square→square-bg；`lined` 默认省略；闭集站点由脚本处理；手改站点 LLM 处理） |

```tsx
// ❌ 回归：漏 onClick，toggleDark 成死变量，暗色切换失效（静态 check 拦不住）
{isDark ? <IconPlusIcPublicSun iconSize="1.25rem" className="theme-toggle" />
        : <IconPlusIcPublicMoon iconSize="1.25rem" className="theme-toggle" />}

// ✅ 正确：onClick + title 原样搬（两分支都搬）
{isDark ? <IconPlusIcPublicSun iconSize="1.25rem" className="theme-toggle" title="切换到亮色" onClick={toggleDark} />
        : <IconPlusIcPublicMoon iconSize="1.25rem" className="theme-toggle" title="切换到暗色" onClick={toggleDark} />}
```

> **收尾复核**：阶段3 收尾对每处 **residual 手改 / Button 外壳剥离** 站点逐一回读改写后的 `<IconPlusIc*>` 确认 props 已搬（闭集自动改写站点经 passthrough 已保留，无需复核）；发现误删立即补回，记进 `.migration-result.json` 的 `confirmedSiteRepairs`。机器兜底 `check-icon-plus.cjs` 的 `PROP_DROPPED_ON_ICON_REWRITE` **仅核 HANDLER_PROPS 标识符值**（onClick/onMouse*/onKey* 等），`title`/`aria-*`/`role`/`tabIndex` 与箭头函数 handler 是已知盲区，须人工复核。

## 3. 联动说明

- 操作列可点击图标 → 编辑打开 Dialog / Drawer，删除打开 MessageDialog（[MessageDialog.md](MessageDialog.md)）；处理中用条件渲染或 `pointerEvents:'none'` 降级
- 权限 → 条件渲染该图标（隐藏时相邻 `Divider type="vertical"` 一起隐藏）

## 4. 反面示例

```tsx
// ❌ antd 图标库
import { EditOutlined } from '@ant-design/icons';

// ❌ 用已弃用的 IconButton 包一层——可点击图标直接给 icon+ 挂 onClick + title 即可
<IconButton iconName={<IconPlusIcPublicTrash />} tipText="删除" onClick={() => askDelete(row)} />

// ✅ 目标态：icon+ 直接挂 onClick + 原生 title（含 antd 纯图标 Button 剥外壳后）
<IconPlusIcPublicTrash onClick={remove} title="删除" iconSize={14} />

// ❌ 剥离 <IconPlus name={X}/> 包装时在非子节点位包 {}，{X} 被解析为对象字面量/块语句而语法报错
//   三元分支位：cond ? {openKey===item.key ? <A/> : <B/>} : null      → 内层 {} 变对象字面量
//   对象值位：  icon: {group.icon}                                   → {} 变嵌套对象字面量
//   正确：按上下文剥 {} —— 子节点位才包 {X}，表达式位（三元分支/对象值/数组元素/prop 容器/箭头体/return）裸 X
cond ? (openKey === item.key ? <IconPlusIcPublicChevronUp /> : <IconPlusIcPublicChevronDown />) : null
icon: group.icon
```

```jsx
// ❌ 图标-prop wrapper 半改：调用点 icon="ic_..." 改了，wrapper 内部 <IconPlus name={icon}/> 没改
//    → <SoftTag icon={<IconPlusIcPublicXxx/>}> 配内部 <IconPlus name={icon}/> → name={<element/>} 非法
<SoftTag tone="brand" icon={<IconPlusIcPublicXxx iconSize="0.75rem" />}>已开启</SoftTag>
//   wrapper 内部仍是 {icon ? <IconPlus name={icon} size="0.75rem"/> : null}  // name 收到元素，报错

//   正确：两半同改——调用点 icon= → icon={<IconPlusIc…/>}（尺寸取自 wrapper 内部 size），内部 <IconPlus name={icon}/> → {icon}/裸透传
<SoftTag tone="brand" icon={<IconPlusIcPublicXxx iconSize="0.75rem" />}>已开启</SoftTag>
//   内部：{icon ? icon : null}   // icon 已是 ReactNode，透传渲染
```

```jsx
// ❌ 跨边界半改：消费端转了、数据源没转 → 渲染文本
//   源（父组件）：const statsCards = useMemo(() => [{ key:"orders", icon: "ic_public_shopping_cart", ... }, ...], …);
//                 <OverviewCards cards={statsCards} />
//   消费（子组件）：cards.map((c) => <span><IconPlus name={c.icon} size="1rem"/></span>)
//   半改产物：消费端 <IconPlus name={c.icon}/> → <c.Icon …/>，但源没加 Icon 字段
//             → c.Icon 是 undefined，页面上渲染报错 / 空
//   正确：两半同改——源 icon: "ic_public_shopping_cart" 原样保留 + 新增 Icon: IconPlusIcPublicShoppingCart（bare 引用）
//                              + import { IconPlusIcPublicShoppingCart } from '@hui/icon-plus' 注入源文件（.js→.jsx 若引入 JSX）
//         消费 <IconPlus name={c.icon} size="1rem"/> → <c.Icon iconSize="1rem" iconColor={['currentcolor']}/>（props 挂消费端 render 站点）
//   match-icons.cjs 追不到 useMemo / 跨 props 源（标 untraced）→ 按 §跨组件边界 recipe 手工追源两半同改；
//   check-icon-plus.cjs 拦残留 <IconPlus name> 站点 + props 丢失 + iconColor 字符串（非数组）+ 占位名出现（已废弃）。
```

## 5. API 速查

> icon+ 用法来自 Icon 页 README 与 demo。`IconButton` 已弃用，可点击图标直接用 icon+ + `onClick` + 原生 `title`（见 §2）；其 API 不再列入。

| API | 类型 / 默认值 | 说明 |
|-----|--------------|------|
| icon+ 组件 `type` / `iconColor` / `iconSize` | `'lined'`(默认,省略) / `'filled'` / `'lined-twotone'` / `'filled-twotone'` / `'round-bg'` / `'square-bg'` / `string[]` / 数字 / rem / px 字符串 | 图标类型（线性/面性/线性双色/面性双色/圆底托/方底托，`lined` 默认不挂）；**源 `<IconPlus variant>` 查表映射到 `type`（非原样透传）**：`lined`→省略、`filled`→`filled`、`two-tone`→`lined-twotone`、`circle`→`round-bg`、`square`→`square-bg` / 颜色数组 / 尺寸（原样透传；无 color 时 `iconColor={['currentcolor']}` 继承文字色） |
| icon+ 组件 `onClick` | `(event) => void` | 可点击图标直接挂（弃用 IconButton 后的目标态）；配 `title`（原生 hover） |
| icon+ 组件 `title` / `style` / `className` | 原生 HTML 属性 | `title` 承载 hover 提示 |
| CSS-mask `<Icon src>` `size` / `onClick` / `title` | rem/px/数字 / `(e)=>void` / string | SVG 搬入件，currentColor 暗色跟随；props 同源 `<Icon>` 契约 |
