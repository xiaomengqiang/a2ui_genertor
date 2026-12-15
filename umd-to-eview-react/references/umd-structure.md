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
├── icons.js            自定义图标组件（内联，CSS-mask SVG `<Icon src>` + IconPlus `<IconPlus name>`）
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
2. 检测产物 `public/style/` 目录是否存在（ict-coder 标准产物含此目录，带 base/light/theme/dark/ant 五层 CSS 源文件）
3. 拷贝 4 层 CSS（ict-coder 已分好类，对齐 ict 的 base/light/theme/dark 四分类）：
   - `base.css` → `src/styles/base.css`（append 到 scaffold 预制的 eview 专用样式后；`@font-face` 路径 `../font/` 改写为 Vite `/font/` 绝对路径、`./public/uploads/` 改写为 `/uploads/`）
   - `light.css` → `src/styles/light.css`（语义层 :root，`--color-*` 变量，整文件 write 覆盖空壳）
   - `theme.css` → `src/styles/theme.css`（角色层 :root，`--primary`/`--surface`/`--font-body-*` 等，整文件 write）
   - `dark.css` → `src/styles/dark.css`（`.dark` 暗色覆盖，整文件 write）
   - `ant.css` 跳过（eview-react 用 `aui3_1.css` 替代，不需 antd 组件换肤层）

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

### 5.1 源项目图标解剖

源项目的图标分两类完全不同的东西：

1. **SVG（lucide 图标文件）**——`<Icon src="./public/uploads/icons/{name}.svg" size="1rem" />`，CSS mask 渲染：`<span>` + `backgroundColor: "currentColor"` + `maskImage: url(dataUri)`，暗色自动跟随（currentColor 继承文字颜色）。SVG 文件由 ict-coder build.mjs 构建时生成在 `public/uploads/icons/`。源 icon.jsx 可能含 base64 `ICON_DATA` 注入（构建期），Vite 下 `typeof ICON_DATA === "undefined"` 即回落到 `src` 路径（`/uploads/icons/x.svg`）。
2. **IconPlus**——`<IconPlus name="ic_public_files" size="1rem" variant="filled" color="#0067D1" />`，name 是完整 `ic_<domain>_<rest>` 标识符（如 `ic_public_files`、`ic_ict_network_settings`）。迁移时转 `@hui/icon-plus` 静态 import。

### 5.2 转换时搬入 CSS-mask 版

本 skill（步骤 3 搬代码时）搬入源项目的 `icon.jsx` 内容到 `src/shared/Icon/Icon.jsx`（`export function Icon`→`export default function Icon`，scaffold 的 `index.jsx` 桶 `export { default } from './Icon.jsx'` 已就位）。这是 **CSS-mask SVG `<Icon src>` 组件**，与源同构原样搬入——不转 icon+（IconPlus `<IconPlus name="ic_...">` 转换是步骤 6a 的工作）。源 `<Icon src="./public/uploads/icons/x.svg">` 的 src 路径重写为 `/uploads/icons/x.svg`（pathRewrite 规则 `{from: './public/uploads/', to: '/uploads/'}`）。SVG 文件由 `extract-umd.cjs` 的 `copyUploadsAssets` 拷到 `public/uploads/icons/`。最终路径 `src/shared/Icon`（默认导出）。

### 5.3 vite.config.js

scaffold 的 `vite.config.js` 只配 `@`→`./src` 别名 + react 插件。CSS-mask SVG 组件渲染走 `maskImage: url(src)`，IconPlus 转 `@hui/icon-plus` 静态 import，均不涉及网络请求。

## 6. antd ConfigProvider 与暗色模式

### 6.1 源项目的暗色方案

源项目同时用两种暗色机制：

1. **CSS 变量 + `.dark` 类**：自定义样式（布局、手写组件）通过 CSS 变量翻转，`.dark` 挂 `<html>`
2. **antd `theme.darkAlgorithm`**：antd 组件（Table/Form/Button 等）通过 `ConfigProvider theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}` 切换

### 6.2 scaffold 的处理（现行形态，步骤 3 子 agent 必读）

scaffold **不含任何 ConfigProvider**（antd 的已删，eview-react 不需要——组件库文案由 `IntlProvider` + `componentsLocales` 提供）。暗色是**双轨类名切换**，scaffold 的 `src/app.jsx` 空壳即此形态：

```jsx
const [isDark, setIsDark] = useState(false);

useEffect(() => {
    document.body.classList.toggle('aui3_1_dark', isDark);     // body 轨：eview 组件库暗色
    document.documentElement.classList.toggle('dark', isDark); // html 轨：自定义 token 四层
}, [isDark]);
```

步骤 3 搬入源项目 AppShell 时：**删除** antd `ConfigProvider`（含 `zhCN` locale + `theme.darkAlgorithm` 嵌套），isDark 改从 `useApp()` 取（`context.jsx` 的 AppProvider，勿用 scaffold 空壳的本地 useState），保留双轨 useEffect。

> main.jsx 只有 react-intl 的 `IntlProvider`（`locale='zh'` + `messages={componentsLocales[locale]}`）+ 六处 CSS import（`aui3_1`/`aui3_1_dark`/`base`/`light`/`theme`/`dark`）——没有 ConfigProvider，业务代码也不要自行添加。antd 组件的暗色在步骤 6b 替换为 eview-react 后由 `aui3_1_dark` CSS 覆盖层接管，不靠 JS 算法。
