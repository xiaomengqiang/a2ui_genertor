# UMD 源项目结构特征与提取细节

> ict-coder 产出的 UMD 单 HTML 工程的结构特征，以及 `extract-umd.cjs` 如何处理这些结构。

## 1. 典型结构

ict-coder 产物的 `index.page.html` 是一个 UMD runner，整个应用内联在单个 HTML 文件里：

```
index.page.html (~2000 行)
├── UMD script 标签     react/react-dom/dayjs/antd/babel 的 UMD 构建
├── 内联 CSS token      ~1030 行，~666 个 CSS 变量定义
│   ├── 第 1 层 :root   ~260 个原始色阶（--brand-05~--brand-90、--gray-0~--gray-100 等）
│   ├── 第 2 层 :root   ~200 个语义化 token（--color-text-primary、--color-brand 等）
│   ├── 第 3 层 :root   ~100 个角色化 token（--primary、--surface、--on-surface 等）
│   └── .dark           ~200 个暗色覆盖
├── base 样式           全局重置
├── Babel preset 注册   @babel/preset-react + @babel/preset-env
├── antd-zh-cn.js       antd 中文 locale（内联）
├── context.jsx         React Context（内联）
├── icons.js            自定义图标组件（内联，icon-plus 在线 + Lucide 兜底）
├── data.js             数据/常量（内联）
├── *.jsx               各表单/视图组件（内联）
├── AppShell.jsx        布局壳（内联）
├── app.jsx             根组件 + ConfigProvider（内联）
└── render              ReactDOM.render
```

同时 `src/` 目录下也有独立源文件，代码存在两份：HTML 内联版用于即时预览，`src/` 版用于工程化。

## 2. 内联 token CSS 的三层结构

### 2.1 为什么需要外置

迁移到 Vite 后，`index.page.html` 不能用了（UMD runner），666 个变量定义全部跟着 HTML 一起丢失。`src/` 下的 CSS 文件还在引用 `var(--surface-container-highest)`，但没有地方定义这个变量。

`extract-umd.cjs` 自动把 token 定义从 HTML 内联提取到独立 CSS 文件，与 antd 的样式并存。两套变量名不冲突，布局 CSS 一行不用改。

### 2.2 提取逻辑

`extract-umd.cjs` 用括号计数法拆分顶层 CSS 规则：

1. 从 HTML 提取所有 `<style>` 块内容，拼接成一个大 CSS 字符串
2. 检测产物 `assets/style/` 目录是否存在（ict-coder 标准产物含此目录，带 base/light/theme/dark/ant 五层 CSS 源文件）
3. 拷贝 4 层 CSS（ict-coder 已分好类，对齐 ict 的 base/light/theme/dark 四分类）：
   - `base.css` → `src/styles/base.css`（append 到 scaffold 预制的 eview 专用样式后；`@font-face` 路径 `../font/` 改写为 Vite `/font/` 绝对路径、`./assets/uploads/` 改写为 `/uploads/`）
   - `light.css` → `src/styles/light.css`（语义层 :root，`--color-*` 变量，整文件 write 覆盖空壳）
   - `theme.css` → `src/styles/theme.css`（角色层 :root，`--primary`/`--surface`/`--font-body-*` 等，整文件 write）
   - `dark.css` → `src/styles/dark.css`（`.dark` 暗色覆盖，整文件 write）
   - `ant.css` 跳过（eview-ui 组件样式由包自带，不需 antd 组件换肤层）

### 2.3 变量计数

脚本统计各文件中的 CSS 变量数（`--xxx:` 匹配），输出报告。典型产物：light.css ~180 个变量，theme.css ~88 个变量，dark.css ~180 个变量。

## 3. script 块的提取与文件名推断

### 3.1 何时提取

- 源项目有 `src/` 目录 → `extract-umd.cjs` 列出 `src/` 文件清单，**不提取 script 块**（优先用独立文件）
- 源项目无 `src/` 目录 → 自动提取 script 块到 `_extracted/`
- 显式 `--scripts` → 始终提取 script 块（用于和 `src/` 版交叉校验）

### 3.2 文件名推断优先级

1. 首行注释 `// xxx.jsx` 或 `/* xxx.js */` → 用注释中的文件名
2. `export default function Name` → `Name.jsx`
3. `export function Name` → `Name.jsx`
4. `const Name =` 且首字母大写 → `Name.jsx`（组件）
5. `const name =` 小写 → `name.js`（非组件）
6. `function name` → `name.jsx`
7. 以上都不匹配 → `block-001.jsx`（序号）

### 3.3 注意

文件名为推断，可能不准。子 agent 搬代码时需人工核对 `_extracted/` 中的文件名，整理到 `src/` 正确目录结构。

## 4. src/ 双份代码的一致性问题

### 4.1 问题

源项目有 `index.page.html` 内联版和 `src/` 独立版两份代码。两份之间靠人工同步，可能不一致。

### 4.2 处理策略

- **优先用 `src/` 独立文件**：`extract-umd.cjs` 列出 `src/` 文件清单后，子 agent 直接搬 `src/` 文件
- **token CSS 始终从 HTML 提取**：因为 `src/` 下的 CSS 文件引用 `var(--xxx)` 但变量定义在 HTML 内联的 `<style>` 里，`src/` 没有变量定义
- **交叉校验**：如果怀疑不一致，用 `--scripts` 提取 HTML 内联版，和 `src/` 版 diff 比对

## 5. 图标组件的处理

### 5.1 源项目 icon 组件结构（背景，不搬入）

源项目的 icon 组件（ict-coder 新产物用 `public/shared/icon.jsx` + `public/shared/icon-plus.jsx`，旧产物 `assets/shared/icon.jsx`）分两个件：

1. **lucide（`icon.jsx`）**：本地 SVG 文件（`public/uploads/icons/{name}.svg`），CSS-mask 渲染（`backgroundColor: currentColor` + `maskImage`），`stroke="currentColor"`，不联网
2. **icon-plus（`icon-plus.jsx`）**：`<IconPlus name="ic_<domain>_<rest>" variant>` ——运行时 `fetch(getIconInfo?keyword=xxx)` 查名得 **模板** SVG URL（带 `rule-id` + LZW 压缩 `rule-config`，编码 lined/filled/two-tone/bg 全 variant 分支，颜色 `__COLOR__` 占位符而非 currentColor）→ `fetch(getIcon?url=...&color=&size=&style=&fileType=svg)` 取 SVG → `dangerouslySetInnerHTML` 注入。`variant` prop 默认 `"lined"`，取值 `lined`/`filled`/`two-tone`/`circle`/`square`；服务端按 style 渲染对应 variant 分支
3. **缓存**：`iconInfoMap`、`svgCache`

> 注意 getIconInfo 返回的是**模板 SVG**（含 variant 分支 + `__COLOR__` 占位符），不是扁平 currentColor SVG——直接 CSS-mask 该 URL 会丢 variant 与色，故 IconPlus 必须经 `transform.js` 烘焙（见 5.2）。

### 5.2 转换时用 @/shared/Icon（单模块统一 `<Icon>` + `useIcon`）

本 skill **不搬入**源 `public/shared/icon.jsx`/`icon-plus.jsx`——两类图标合并为单一模块 `@/shared/Icon`（`src/shared/Icon/`：`Icon.jsx` 统一 `<Icon>` 组件按 `src` 内部分流 + `useIcon` 通用主题响应式 base64 hook + `core/` 含 fetch/transform/color/size/lzw）。`<Icon>` 内部按 `isIconName(src)` 分流：

- **路径/URL/`.svg`/`.png`**（lucide）：CSS-mask（`backgroundColor: currentColor` + `maskImage: url(src)`），currentColor 继承父元素、暗色自动跟随，不联网。
- **图标名 `ic_...`**（IconPlus）：transform 烘焙管线（`fetchSvg` 名→getIconInfo→模板 URL→fetch 模板 SVG → `transformSvgSync` 经 `ICON_TYPE_TO_STYLE` 选 variant 分支 + `__COLOR__` 代入烘焙色 → 内联 `dangerouslySetInnerHTML` 或 base64 img；读 `useApp().isDark` 派生主题文本色）。

源 `<Icon src>`（lucide）/ `<IconPlus name variant>`（IconPlus）调用点由步骤 7 转（两类统一 `<Icon>`）：
- **第一类·单独图标调用点**（独立 JSX，直接 ReactNode）：两类都用 `<Icon>`——lucide→`<Icon src="/uploads/icons/x.svg" size="1rem" .../>`（路径改写 `./public/uploads/`→`/uploads/`）；IconPlus→`<Icon src="ic_x" type="filled" color? size? .../>`（`name`→`src`、`variant`→`type` 透传）。
- **第二类·组件 icon prop 两步判定 2×2 矩阵**（string 位都用 `useIcon`、ReactNode 位都用 `<Icon>`）：string+lucide=`useIcon("/uploads/icons/x.svg", {size, color?})`（`fallbackRecolor` 烘色，主题响应式，不再黑）、string+IconPlus=`useIcon("ic_x", {type:"filled", color?, size?})`（不传 color 跟随主题、Button 彩色 status（primary/risk 固定白文本）必须传 color:`'#fff'`（不传则烘 surface 文本色落彩色底=深图标））、ReactNode+lucide=`<Icon src="/uploads/icons/x.svg" size="1rem"/>`、ReactNode+IconPlus=`<Icon src="ic_x" type="filled"/>`。

`useIcon(src, {type, color, size})` 是通用 hook——src 收路径或名（lucide 路径经 `fallbackRecolor` 烘色、IconPlus 名经 transform 烘焙），返回主题响应式 base64 字符串（string 位专用）。interactiveProps 原样透传（`iconCallSites[].interactiveProps` / `iconPlusCallSites[].interactiveProps`）。禁止改用 eview-ui 的 `Icon`/`SvgIcon`/`svg-icons`/`IconButton`（均废弃/禁用）、源 `public/shared/icon(plus)` import（不搬入）、`@hui/icon-plus`、`<IconPlus>`、`useIconUrl`（已删）、`@/shared/SvgIcon`（已并入 `@/shared/Icon`，不再独立存在，导入即 FAIL）。详见硬约束 8 与 [components/Icon.md](components/Icon.md)。

### 5.3 vite.config.js 的 icon-plus proxy（仅 IconPlus 名解析）

`@/shared/Icon` 的 IconPlus 名解析（`getIconInfo` 接口 + 模板 SVG fetch）接口 origin `https://octo.hdesign.huawei.com`。Vite dev 下直接 fetch 绝对 URL 会跨域，scaffold 的 `vite.config.js` 预配 proxy：`^/(assetRepository|designAssets)` → `https://octo.hdesign.huawei.com`（changeOrigin）。`<Icon src=name>` / `useIcon(name)` 把接口 URL 与解析出的模板 SVG URL 剥成相对路径（`/assetRepository/...`）走 proxy 同源，避免跨域。lucide 是本地 SVG 文件，不联网、不需 proxy。

## 6. antd ConfigProvider 与暗色模式

### 6.1 源项目的暗色方案

源项目同时用两种暗色机制：

1. **CSS 变量 + `.dark` 类**：自定义样式（布局、手写组件）通过 CSS 变量翻转，`.dark` 挂 `<html>`
2. **antd `theme.darkAlgorithm`**：antd 组件（Table/Form/Button 等）通过 `ConfigProvider theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}` 切换

### 6.2 scaffold 的处理

scaffold 预制了黑白主题切换（`src/theme/useTheme.jsx` + main.jsx 接线）：

- `ThemeProvider`（scaffold 出厂为自持 isDark 演示态，便于空壳工程直接跑 dev 演示切换）
- 内置 `ConfigProvider`：`locale="zh" version="aui3-1" theme={…}`——**实测 theme 单独驱动 eview-ui 组件暗色**（组件库内部切换，无需手写 body `data-theme` / `eviewui_aui3_1_*` 类切换、无需 listenTheme）
- html `.dark` useEffect——自定义 token 四层跟随
- main.jsx：`IntlProvider > ThemeProvider > App`；index.html body 首帧预置亮态类防闪

步骤 3 搬入源项目代码时（接线）：

- 删除 app.jsx 的 antd `ConfigProvider`（含 `theme.darkAlgorithm`）——**不要再写任何 ConfigProvider**，eview-ui 的已由 ThemeProvider 预制
- 源项目 AppProvider 上提到 main.jsx（包在 ThemeProvider 外层），ThemeProvider 改为消费 `useApp().isDark`（详见 SKILL.md 步骤 3 模板 c）
- 源项目自写的暗色 useEffect（html/body 切换逻辑）全删，统一由 ThemeProvider 管理；业务侧仍用 `useApp().toggleDark` 切换
