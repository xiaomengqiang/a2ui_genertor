---
name: umd-to-eview-react
description: >-
  把 ict-coder 产出的 UMD 单 HTML 工程转换为 Vite 工程并完成 antd → eview-react 组件替换。
---

# UMD → eview-react Vite 全流程 Skill

## 前置条件

1. **源项目**：为 ict-coder 产出的 UMD 单 HTML 工程。结构特征：`index.page.html`（含 UMD script 标签 + 内联 CSS + Babel-standalone + 内联 jsx 模块）+ `src/` 双份代码 + antd 5 + 内联 token CSS + Lucide 图标 + icon-plus 在线。
2. **运行时**：Node.js ≥ 16（Vite 5 要求）。

## 迁移工作流（7 步，步骤 6 拆 6a/6b 两次派发）

| 步骤 | 做什么 | 产出 | 执行方式 |
|------|--------|------|---------|
| **1. 搭骨架** | 跑 `init-scaffold.cjs` 拷贝 eview-react Vite 空壳（package.json/vite.config.js/index.html/main.jsx/styles/字体/Icon（CSS-mask SVG 组件）/18 个 `src/shared/` 包壳组件——**单一形态**，`@nce/eview-react` 依赖 + `aui3_1` body 类 + IntlProvider + HarmonyOS 字体） | 可运行的 eview-react Vite 空壳工程 | 主 agent 跑脚本 |
| **2. 提取 UMD 内容** | 跑 `extract-umd.cjs`：拷贝 `public/style/` 4 层 CSS（`base.css` append + 路径改写；`light/theme/dark` write 覆盖；`ant.css` 跳过）；检查 `src/` 文件清单（无 `src/` 时 `--scripts` 提取 script 块）；扫描 antd 组件导入（组件→文件映射 + 图标列表；含 `<Checkbox.Group>`/`<Radio.Group>` JSX 成员访问用法独立 key，供步骤 5 完整 pattern 匹配）；扫描 `<IconPlus name>` 调用点（字面量/动态/无 name）+ 交互 props 快照；扫描 `<IpInput>` 调用点 + 手写共享件；扫描 `<Chart>` 调用点 + 内置共享件；拷贝 `public/uploads/` 图片资源（含 `icons/*.svg`）到 `public/uploads/`；扫描 i18n 用法判定 scenario A/B/C + 业务包/antd-locale 文件路径；生成 `.umd-conversion.json` 状态文件（`sourceCssTokens`/`sourceCssColors`/`inputPropCallSites` 快照一并写入） | 四层 CSS + antd 清单 + icon-plus 调用点 + uploads 资源（含 SVG） + i18n scenario + 状态文件 | 主 agent 跑脚本 |
| **3. 搬代码 + 修路径 + 暗色转换 + i18n 接线** | 把源项目 `src/` 独立文件搬进 `src/`；修正 `./src/...` → `./...` 相对导入；`app.jsx` 搬入时删除 antd `ConfigProvider` + `theme.darkAlgorithm`，换成 eview **双轨** 类名切换 useEffect（html `.dark` + body `aui3_1_dark`）；按 `i18nScenario` 做 i18n 静态接线（删 antd locale 文件；scenario B 合并业务包到 `main.jsx`；scenario C 留步骤 6b） | 代码就位，import 正确，暗色已转，i18n A/B 接线完成 | 派发 general 子 agent |
| **4. import 验证** | 跑 `check-relative-imports.cjs` 静态检查；结果写入 `.conversion-result.json`，FAIL 循环修复（≤5 轮）；通过后更新 `.umd-conversion.json` 的 `verification` 字段 | `verification.relativeImports=PASS` | 子 agent（步骤 3 续做） |
| **5. 生成迁移计划** | 跑 `build-migration-plan.cjs`：读 `.umd-conversion.json` 的 `antdComponents` + 本 skill `references/component-mapping.md`，按完整 pattern 精确匹配（先 `Checkbox.Group` 再回退 `Checkbox`）自动给每组件分类（A/B）+ eview-react 替换名 + importPath（含 @/shared/ 包壳检测 + `SHELL_COMPONENTS` 硬编码兜底）+ shellComponent 标志 + 完整 keyDiffs（映射表原文）+ ref 指引 + 涉及文件，写入 `migrationPlan` 字段；同时写入 `globalRef`（静态拼写异常 + 回调签名速查表）；`ipInputCallSites`/`chartCallSites` 非空时自动注入 IPInput/Chart 迁移行（含 `sharedFilesToRemove` 与 `a2ui: true`/`theme` 补全提醒）。**始终执行**——不依赖步骤 4 PASS，`antdComponents` 在步骤 2 已就绪 | migrationPlan + globalRef 就绪 | 主 agent 跑脚本 |
| **6a. 图标转换** | 主 agent 提取精简计划文件后派发（无图标站点时跳过不派发）；子 agent 跑 `match-icons.cjs --apply`（auto-转闭合形态：字面量/常量/扁平三元/链式三元/数组/对象地图/wrapper——**IconPlus 组件名一律 `normalizeIconPlusName` 公式直算，无条件权威、不判 name 形态、不做语义比对、不臆造**）、residual 逐条 LLM 判定（untraced 跨边界追源闭集两半同改转静态 import / @ant-design/icons 残留收口处理）、收尾跑 `check-icon-plus.cjs` + `check-jsx-extension.cjs --fix` 自净 | 图标全部转静态 import（残留 `<IconPlus name>` 为 0） | 派发 general 子 agent |
| **6b. 逐组件替换** | 派发（6a 完成后）；子 agent 按 `migrationPlan` 逐组件替换（A 类改 props/导入，B 类手写，Select 多形态分流）；Chart 迁移到 `@nce/eview-react/Chart`（option 必含 `a2ui: true` + `theme`）；scenario C 的 i18n 决策（keep i18next vs 迁 react-intl）由子 agent 按 i18n-migration.md §3 规则自决 | 组件代码全部替换，antd 残留 import 为 0 | 派发 general 子 agent |
| **7. 终验证（机器兜底门禁）** | 必跑 22 个 check 脚本——**纯静态检查，不跑 npm install**；结果写入 `.migration-result.json`，FAIL 循环修复（≤5 轮，按失败项归因续接 6a/6b 子 agent） | PASS + advisory 逐条回应 | 主 agent（跑脚本判定） |

> 步骤 5-7 的详细展开（含组件模式转换详解、图标转换 recipe、验证脚本判定细则）见 [references/migration-workflow.md](references/migration-workflow.md)——该文档内部沿用合并前的阶段编号（「步骤 0 评估」→步骤 5 产出、「步骤 1 i18n」→步骤 3/6b/7、「步骤 2 替换」→步骤 6a（图标，§3.0）+ 步骤 6b（组件，§3.1-§3.5）、「步骤 3 验证」→步骤 7），文首有编号对照表。
> 派发子 agent（步骤 3/4、步骤 6a/6b）时，把任务描述模板原文复制进 dispatch prompt，并在末尾附加通用约束：
> - 子 agent 不能再派子 agent
> - 读写文件一律用 read/write/edit 工具，禁用 PowerShell 读写文件（Windows GBK 编码会把中文变乱码）
> - 任务无法完成（超时/上下文不足）时，在最终回复写明已完成部分与剩余工作，供主 agent 续派接手 agent

## scaffold 预制骨架（eview-react，单一形态）

骨架由本 skill 的 `scaffold/` 目录维护，步骤 1 一键拷贝，内含：

- **package.json**：`@nce/eview-react latest` + `@hui/icon-plus` + `react/react-dom/react-intl/dayjs/lodash` + `@cloudsop/horizon` 等；`.npmrc` 配 `@nce` scope 源
- **index.html**：body 常驻 `aui3_1` 类（eview 组件库亮色基线）
- **main.jsx**：`IntlProvider`（`locale='zh'` + `componentsLocales`，直接包 `<App/>`）+ 六处 CSS import（`aui3_1` / `aui3_1_dark` / `base` / `light` / `theme` / `dark`）——**不要删**
- **src/app.jsx**：暗色双轨 useEffect 空壳（步骤 3 被源项目业务树替换，useEffect 迁移到新 AppShell）
- **vite.config.js**：`@`→`./src` 别名 + react 插件
- **src/shared/**（18 个包壳/手写件）：Select/TextField/InputSelect/MultipleSelect/SearchInput/TextArea/DatePicker/Spinner/TreeSelector/TimePicker/Tag/Crumbs/IPInput/Accordion/Table/DragInput（多数透明转发 `@nce/eview-react/<X>`；`TextField` 包壳扩展了 `prefix` prop；**`Tag` 非透明转发——是完整 antd 色板适配层，`color`/`closable`/`onClose` 保留 antd 写法由包壳内部映射 token，见映射表 Tag 行**）+ Cascader/Timeline（纯手写 antd 兼容件，API 基本同 antd）+ Icon（CSS-mask SVG 组件，`<span>` + `backgroundColor: currentColor` + `maskImage: url(src)`，暗色自动跟随；源 `<Icon src="./public/uploads/icons/x.svg">` 搬入件落位桶）
- **src/styles/**：四层 CSS 占位（base.css 预制 ev_ 专用样式，步骤 2 覆盖/追加）
- **public/font/**：HarmonyOS Sans SC 四字重

用法：`node <skill目录>/scripts/init-scaffold.cjs <目标工程根> [项目名] [标题] [--force] [--upgrade]`（项目名/标题由调用方提供或取源目录名；同名也分别传第 2、3 参数，不要省略）

## extract-umd.cjs：自动提取内联内容

步骤 2 的核心脚本，机械化完成最耗 token 的 token CSS 提取工作。

```bash
node <skill目录>/scripts/extract-umd.cjs <源UMD文件路径> <目标工程根> [--scripts]
```

> `<目标工程根>` 必传（脚本强制校验，缺省会污染源目录）。**可重复运行**：base.css append 带标记行去重，light/theme/dark 为覆盖写，`.umd-conversion.json` 整文件重写。脚本有静态可判的扫描盲区（`import * as X from 'antd'`、`require('antd')` 解构、`const { Group } = Checkbox` 解构别名）——命中时会在 `notes` 字段写提示，主 agent 须按提示人工 grep 复核并补全 `antdComponents`。

### 状态文件 `.umd-conversion.json`

全流程的中间状态与断点记录（步骤 2 生成、步骤 4/5 更新）。**以下结构与 `extract-umd.cjs` 实际输出逐字段一致，禁止按记忆臆造字段形态**（如把 `inputPropCallSites` 当成按文件 key 的对象——实际是扁平数组）：

```json
{
  "skill": "代码优化(eview-react)",
  "version": "1.0",
  "sourceFile": "index.page.html",
  "projectName": "xxx",
  "antdComponents": { "Button": ["src/views/AppShell.jsx"], "Select": ["src/views/DeviceForm.jsx"], "Checkbox.Group": ["src/views/RoleForm.jsx"], "Radio.Group": ["src/views/Filter.jsx"] },
  "antdIcons": ["SearchOutlined", "SunOutlined"],
  "iconPlusCallSites": [{ "file": "src/views/AppShell.jsx", "line": 42, "name": "ic_public_search", "type": "literal" }, { "file": "src/views/AppShell.jsx", "line": 57, "name": "ic_public_sun", "type": "literal", "interactiveProps": [{ "name": "onClick", "value": "toggleDark", "hasValue": true }] }],
  "inputPropCallSites": [{ "file": "src/views/DeviceForm.jsx", "line": 15, "component": "Input", "family": "TextField", "hasStyle": false, "styleSource": null, "hasClassName": true, "classNameValue": "device-select" }],
  "ipInputCallSites": { "sharedFiles": ["public/shared/ip-input.jsx"], "imports": [], "callSites": [{ "file": "src/views/DeviceForm.jsx", "line": 15, "component": "IpInput", "props": "type=\"ipv4\"" }] },
  "chartCallSites": { "sharedFiles": ["public/shared/chart.jsx"], "imports": [{ "file": "src/views/Dashboard.jsx", "importName": "Chart", "source": "./public/shared/chart.jsx" }], "callSites": [{ "file": "src/views/Dashboard.jsx", "line": 30, "name": "BarChart", "type": "literal" }] },
  "uploadsAssets": { "copied": ["logo.png"], "copiedCount": 1, "pathRewrite": { "from": "./public/uploads/", "to": "/uploads/" } },
  "styles": { "source": "public/style", "files": [{ "from": "public/style/base.css", "to": "src/styles/base.css" }, { "from": "public/style/light.css", "to": "src/styles/light.css" }], "cssFiles": ["src/styles/base.css", "src/styles/light.css"] },
  "srcFiles": ["src/context.jsx", "src/data.js"],
  "sourceCssTokens": { "base.css": { "--xxx": "value" } },
  "sourceCssColors": { "views/AppShell.css": [{ "line": 12, "value": "#fff" }, { "line": 18, "value": "#0067d1" }] },
  "darkMode": { "method": "css-vars + aui3_1_dark class", "darkClass": ".dark on <html> + aui3_1_dark on <body>" },
  "i18nScenario": { "scenario": "A", "reactIntl": { "used": false, "files": [] }, "i18next": { "used": false, "files": [] }, "antdLocaleImports": [], "antdLocaleFiles": [], "businessLocaleFiles": [], "hasDayjs": false, "wired": true },
  "verification": null,
  "migrationPlan": null,
  "notes": "扫描盲区提示（如有）"
}
```

形态要点：`inputPropCallSites` 是**扁平数组**（元素含 file/line/component/family/hasStyle/styleSource/hasClassName/classNameValue）；`styles.files` 是 **`{from,to}` 对象数组**；`sourceCssColors` 的 key 是**去掉 `src/` 前缀**的文件路径（如 `views/AppShell.css`，与 `check-css.cjs` 的 normFile 归一一致）；`iconPlusCallSites` 仅带交互 props 的站点有 `interactiveProps` 字段；初始文件**无** `globalRef`/`migrationPlan` 键（步骤 5 `build-migration-plan.cjs` 首次写入）。`notes` 含脚本扫描盲区提示（命名空间导入/require 解构/文件名改名），主 agent 须逐条人工复核。

字段消费时机：`antdComponents`/`ipInputCallSites`/`chartCallSites` → 步骤 5 脚本输入；`migrationPlan`/`globalRef` → 步骤 5 写入、步骤 6b 子 agent 消费；`iconPlusCallSites` → 步骤 6a 图标步骤预定位；`i18nScenario` → 步骤 3 接线 + 步骤 6b scenario C 决策；`sourceCssTokens`/`sourceCssColors`/`inputPropCallSites` → 步骤 7 的 check-token-drift / check-css / check-props-preserved 对照快照；`verification` → 步骤 4 更新为 `{ "relativeImports": "PASS" }`。

## 步骤 3：搬代码 + 修路径（派发 general 子 agent）

步骤 3 是上下文消耗最高的步骤之一（要读源项目所有 jsx 文件、搬入、修路径）。

**任务描述模板：**

```
把源项目代码搬入目标 eview-react Vite 工程并修正路径 + i18n 静态接线：

源项目路径：<源UMD文件所在目录>
目标工程根：<目标工程根>

操作：
1. 把源项目 src/ 下的独立文件（或 _extracted/ 下的提取文件）搬入 <目标工程根>/src/
   - 保持目录结构（src/views/、src/components/ 等）
   - **保留 src/context.jsx**（ict-coder 产物的 Layer 1 全局状态，含 `AppProvider` + `useApp` hook + isDark/dark toggle）：整文件搬入 <目标工程根>/src/context.jsx，**不改 AppProvider/useApp 的导出契约**——业务组件与步骤 6b 的 Chart theme 派生都依赖 `useApp().isDark`。若 context.jsx 里有 antd ConfigProvider 嵌套则删掉（Provider 体系已由 scaffold main.jsx 预设：IntlProvider + eview 双 CSS import，业务代码不再另设 Provider）；AppProvider 内部的 isDark state + toggleDark 保留
   - 搬入源项目 icon.jsx 内容到 src/shared/Icon/Icon.jsx（`export function Icon`→`export default function Icon`，scaffold 的 index.jsx 桶 `export { default } from './Icon.jsx'` 已就位）；业务代码 `import { Icon } from ".../public/shared/icon.jsx"` → `import Icon from "@/shared/Icon"`（默认导入，`@` 别名已由 vite.config.js 预配）。**这是 CSS-mask SVG `<Icon src>` 组件，原样搬入不转 icon+**（IconPlus `<IconPlus name="ic_...">` 转换是步骤 6a 的工作）；源 `<Icon src="./public/uploads/icons/x.svg">` 的 src 路径重写为 `/uploads/icons/x.svg`（pathRewrite 规则 `{from: './public/uploads/', to: '/uploads/'}`，由 .umd-conversion.json 的 uploadsAssets.pathRewrite 提供）
   - 源项目 assets/shared/（或 public/shared/）下的共享件（.umd-conversion.json 的 chartCallSites.sharedFiles / ipInputCallSites.sharedFiles 列出者，连同伴随 css）按原相对路径拷入 <目标工程根> 对应目录，业务代码 import 路径不动——chart.jsx 与 ip-input.jsx 均由步骤 6b 删除并替换（Chart → @nce/eview-react/Chart、IPInput → @/shared/IPInput）
   - app.jsx 用源项目的版本替换 scaffold 的空壳 app.jsx，同时转换暗色模式：
      a. 删除 antd ConfigProvider（含 locale + theme.darkAlgorithm），**不要在业务代码再加任何 Provider**——scaffold main.jsx 已配好 IntlProvider（react-intl）+ eview 双 CSS import；scaffold **没有也不需要** eview-react ConfigProvider
      b. **isDark 从 useApp() 取**（`const { isDark, toggleDark } = useApp()`，来自 context.jsx 的 AppProvider）——**不要用 scaffold 空壳的本地 `useState`**；保留源项目的暗色切换 UI（toggleDark 调用点）
      c. 加暗色切换 useEffect（**双轨**——源项目单轨只切 `<html>.dark`，产物双轨）：
         useEffect(() => {
             document.body.classList.toggle('aui3_1_dark', isDark);     // body 轨：eview 组件库暗色
             document.documentElement.classList.toggle('dark', isDark); // html 轨：自定义 token 四层
         }, [isDark]);
2. 修正所有相对导入路径：
   - ./src/context.jsx → ./context.jsx
   - ./src/views/X.jsx → ./views/X.jsx
   - ./src/data.js → ./data.js
3. i18n 静态接线（读 .umd-conversion.json 的 i18nScenario 字段）：
   - 删除源项目里的 antd locale 导入（i18nScenario.antdLocaleImports 列出）和自写 antd locale 文件（i18nScenario.antdLocaleFiles，如 antd-zh-cn.js）
   - scenario A（硬编码中文）: main.jsx 不改（scaffold 的 IntlProvider + componentsLocales 已就绪）
   - scenario B（源用 react-intl）:
      a. 搬 i18nScenario.businessLocaleFiles 列出的业务语言包到 <目标工程根>/src/ 下，保持原路径
      b. 改 main.jsx: 合并 componentsLocales + 业务包成 mergedMessages，IntlProvider messages={mergedMessages[locale]}；若源项目有动态语言切换（lang state in context）用 Root 包裹结构（见 references/i18n-migration.md §4.1），否则简单合并即可
      c. 业务代码里的 <FormattedMessage>/useIntl() 不用改（react-intl 同一套库）
   - scenario C（源用 i18next）: 本步骤不合并业务包到 main.jsx，留给步骤 6b 做 keep i18next vs 迁 react-intl 决策；但仍要删 antd locale 导入/文件
   - 若 i18nScenario.hasDayjs 且项目用到 dayjs 中文星期/月份: 按 references/i18n-migration.md §5 在 main.jsx 单独 import 'dayjs/locale/zh-cn' + dayjs.locale() 同步（运行时是否真需要步骤 7 验证）

读 <skill目录>/references/umd-structure.md 了解 UMD 源项目结构。
读 <skill目录>/references/i18n-migration.md §4/§5 了解 scenario B 的 main.jsx 合并结构与 dayjs locale 注册。
本任务描述已自包含：除上面 2 个 reference 文件外，**不要读** skill 目录的其他文件（SKILL.md、migration-workflow.md、components/* 均与本步骤无关）。

输出：改了哪些文件 + 每个文件做了什么 + i18n scenario + 遗留问题
```

## 步骤 4：验证（步骤 3 子 agent 续做）

**测试结果文件**（主 agent 判定依据）：`<目标工程根>/.conversion-result.json`。

**任务描述模板：**

```
对 <目标工程根> 执行 UMD 转换验证：
1. 跑 node <skill目录>/scripts/check-relative-imports.cjs <目标工程根>，报告 unresolved imports

完成后必须：
1. 把结果写入 <目标工程根>/.conversion-result.json（覆盖写），JSON 结构：
   {
     "status": "PASS" 或 "FAIL",
     "round": {round},
     "failures": ["失败点 1", ...],
     "checks": {
       "relative-imports": "PASS/FAIL"
     },
     "notes": "可选说明"
   }
2. 在最终回复返回 PASS/FAIL。

本任务只需跑脚本 + 修 unresolved imports（规则：`./src/X` → `./X`）+ 写结果文件，**不要读** skill 目录的 SKILL.md / references/*（主 agent 阶段材料，与验证无关）。

本轮轮号：{round}
```

**循环上限**：默认 5 轮。第 5 轮仍 FAIL 必须停止，向用户报告失败项 + 建议人工介入。

## 步骤 5：生成迁移计划（脚本自动化）

```bash
node <skill目录>/scripts/build-migration-plan.cjs <目标工程根>
```

脚本读本 skill `references/component-mapping.md`（映射总表），对每个 antd 组件生成迁移行：**A**（有对应：eview 替换名 + importPath + 完整 keyDiffs + `components/<Name>.md` ref）/ **B**（无对应：手写模板 ref）；`Checkbox.Group`/`Radio.Group` 按完整 pattern 精确匹配（避免被当普通 Checkbox/Radio）；Select 类前置**多形态分流决策表**（importPath 仅默认形态，LLM 按调用点 mode/showSearch 分流 InputSelect/MultipleSelect）；`iconPlusCallSites`/`chartCallSites`/`ipInputCallSites` 非空时注入 IconPlus 转换行、Chart 迁移行与 IPInput 迁移行（含 `sharedFilesToRemove` 标注待删源共享件）；同时写入 `globalRef`（拼写异常 + 回调签名速查表）。

### `migrationPlan` 结构（enriched）

```json
"migrationPlan": [
  { "antd": "Button", "category": "A", "eview": "Button", "importPath": "@nce/eview-react/Button", "shellComponent": false, "keyDiffs": "type→status（default/primary/risk/text）；无 loading/htmlType/danger...", "ref": "components/Button.md", "files": ["src/views/AppShell.jsx"] },
  { "antd": "Select", "category": "A", "eview": "Select", "importPath": "@/shared/Select", "shellComponent": true, "keyDiffs": "options 字段 label→text；placeholder→defaultLabel；onChange(value,oldValue,text,oldText,event) 五参...", "ref": "components/Select.md", "files": ["src/views/DeviceForm.jsx"] },
  { "antd": "Modal", "category": "A", "eview": "Dialog", "importPath": "@nce/eview-react/Dialog", "shellComponent": false, "keyDiffs": "open→isOpen；footer→buttons=[{text,status,onClick}]；onClose 不自动关闭...", "ref": "components/Dialog.md", "files": ["src/views/DeviceForm.jsx"] },
  { "antd": "Layout", "category": "B", "eview": "手写", "importPath": null, "shellComponent": false, "keyDiffs": "无对应，CSS 布局", "ref": "handwrite-templates.md §4", "files": ["src/views/AppShell.jsx"] }
],
"globalRef": {
  "spellingAnomalies": [{ "eview": "seprator", "correct": "separator", "component": "Crumbs" }, ...],
  "callbackSignatures": [{ "component": "TextField", "signature": "onChange(value, oldValue, event)", "note": "首参是值不是 event" }, ...]
}
```

## 步骤 6a：图标转换（派发 general 子 agent）

原「逐组件替换」拆成 **6a 图标 / 6b 组件** 两次派发：图标转换的知识核心是 Icon.md（两分类：SVG 原样搬入 + IconPlus 转 `@hui/icon-plus` 静态 import；结构形态改写、`{}` 上下文规则、props 保留硬约束、residual 判定），与组件替换的迁移计划 + 逐组件 API 文档分开隔离上下文。

**图标先行**的原因：`<IconPlus name>` 站点源自 ict-coder 的图标方案（与 antd 组件无关），先行转静态 import 后 6b 的手写重构（Menu→Accordion、Layout 骨架等）在已转换的 `<IconPlusIc*>` 静态 import 元素周围进行，静态 import 元素可自然嵌入任意重构结构；反过来组件先行会让 6a 的 residual 追源（跨文件静态数组绑定）面对手写重构后的新结构、更易断链。`check-icon-plus.cjs` 幂等设计本就两处跑（6a 收尾 + 步骤 7 兜底），6b 期间引入的图标回归由步骤 7 拦。

**派发前主 agent 提取精简计划**（在目标工程根执行；**6a/6b 共用同一份**，避免子 agent 读 `.umd-conversion.json` 全量——含 sourceCssTokens 等无关快照）：

```bash
node -e "const j=require('./.umd-conversion.json');require('fs').writeFileSync('.migration-plan.json',JSON.stringify({migrationPlan:j.migrationPlan,globalRef:j.globalRef,antdComponents:j.antdComponents,iconPlusCallSites:j.iconPlusCallSites,chartCallSites:j.chartCallSites,ipInputCallSites:j.ipInputCallSites,i18nScenario:j.i18nScenario},null,2))"
```

产物 `.migration-plan.json` 含七字段：`migrationPlan`（每组件分类 A/B + importPath + shellComponent + 完整 keyDiffs + ref + 涉及文件）、`globalRef`（拼写/回调速查表）、`antdComponents`（组件→文件映射，B 类判「上游已改写为 div」用）、`iconPlusCallSites`（`<IconPlus name>` 调用点预扫——**6a 只消费此字段**）、`chartCallSites`/`ipInputCallSites`（调用点 + 共享件路径）、`i18nScenario`。

**触发判定（主 agent 派发前自查）**：`iconPlusCallSites` 非空或 `grep -rl "<IconPlus\b" src/` 非空才派发 6a；两者皆空则跳过 6a 直接进 6b。

**任务描述模板：**

```
把目标 eview-react Vite 工程里的 <IconPlus name="..."> 用法转换为 @hui/icon-plus 静态 import（name 不论 ic_... 形式还是关键词形式，一律 normalizeIconPlusName 公式直算）：

目标工程根：<目标工程根>
skill 目录：<skill目录>

前置：读 <目标工程根>/.migration-plan.json 的 iconPlusCallSites 字段（步骤 2 预扫的调用点清单：文件 + 行号 + name 值 + 类型）。

操作：
1. **先跑** node <skill目录>/scripts/match-icons.cjs <目标工程根> --apply（auto-转闭合形态：字面量/常量/扁平三元/链式三元/数组/对象地图/wrapper；--apply 是转换步骤不是可选，scan-only 不作为转换手段）。脚本幂等，已转站点跳过。
   **【压倒性首则】IconPlus 组件名一律由 normalizeIconPlusName 公式直算，无条件权威**：不论源 name 是 `ic_...` 形式还是关键词形式（`user`/`setting-network`/任何形态），一律 `normalizeIconPlusName(name)` 直算落组件名——**不判 name 形态、不做语义比对、不臆造名、不判断公式产出对不对、不用任何"兜底名/语义近义名"替代**。公式产出即权威名，AI 无权二次校验或改写。链式/嵌套三元含不可解析分支与未追源标识符 → residual。
2. residual 逐条按 <skill目录>/references/components/Icon.md §residual 处理（**闭合集追源两半同改转静态 import——名仍走 normalizeIconPlusName 公式直算，禁止语义手选** / @ant-design/icons 残留按 Icon.md antd 段收口处理）；残留 <IconPlus name> 站点即未转换缺陷。**residual 里凡能拿到 name 字符串的站点（任何形态）一律公式直算，禁止语义手选**；遇源码无 name 字符串的极端情形（后端运行时字段）→ 报 untraced 交用户，AI 不落名。
3. 收尾两跑：
   - node <skill目录>/scripts/check-icon-plus.cjs <目标工程根>（拦残留 <IconPlus name> / PROP_DROPPED_ON_ICON_REWRITE 丢 handler props / TERNARY_WRAP_LOST / ICONCOLOR_STRING 字符串颜色 / PLACEHOLDER_PRESENT 占位名出现 / INVALID_TYPE 非法 type 值 / VARIANT_TYPE_LOST 源带 variant 但产物缺 type / MAP_TABLE_PRESENT 软警告——产物出现 VARIANT_TO_TYPE 映射表）
   - residual 手改后必跑 node <skill目录>/scripts/check-jsx-extension.cjs <目标工程根> --fix 自净（residual 手改注入 .js/.ts 的 JSX，match-icons 的 renameJsxFiles 覆盖不到）
4. 禁动范围：只处理 <IconPlus name> 站点、@ant-design/icons 导入、按 Icon.md 剥「纯图标 Button/IconButton 外壳」（props 原样搬到新 <IconPlusIc*>）、CSS-mask <Icon src> SVG 站点原样保留不动——除此之外不改任何 antd 组件导入与 JSX 标签（组件替换是后续 6b 步骤的工作）

读 <skill目录>/references/migration-workflow.md 的 §3.0 整节 + <skill目录>/references/components/Icon.md（两分类 / 名解析公式 / 结构形态 / 「{}」上下文规则 / props 保留硬约束 / §residual——本任务的核心文档，务必先读）。
本任务描述已自包含：除上面 2 个文件与目标工程外，**不要读** skill 目录的其他文件（SKILL.md、scaffold/、scripts/ 均为主 agent 材料）。

输出：转换站点统计（auto 转换 / residual 手改 / 残留检查）+ residual 处理明细 + check-icon-plus 结果
```

步骤 7 的图标类失败（`icon-plus` / TERNARY_WRAP_LOST / 图标相关 PROP_DROPPED）续接本子 agent 修复（复用图标上下文）。

## 步骤 6b：逐组件替换（派发 general 子 agent）

步骤 6b 是组件知识消耗最高的步骤（迁移计划 + 逐组件完整 API 文档），派发子 agent 隔离上下文。前置：6a 已完成（或主 agent 判定无图标站点跳过）。

**任务描述模板：**

```
把目标 eview-react Vite 工程里的 antd 组件替换为 @nce/eview-react 组件：

目标工程根：<目标工程根>
skill 目录：<skill目录>

前置：读 <目标工程根>/.migration-plan.json（migrationPlan + globalRef + antdComponents + chartCallSites + ipInputCallSites + i18nScenario 六字段；iconPlusCallSites 属图标步骤、与本任务无关）。
图标已由前一子 agent（6a）完成转换：<IconPlusIc*> 站点与 CSS-mask <Icon src> SVG 站点一律不要动；若发现漏网的 <IconPlus name> 站点，按 <skill目录>/references/components/Icon.md「名解析段」补处理并在输出中写明。

操作：
1. 按 migrationPlan 逐组件替换（替换顺序：叶子组件 → 容器组件 → 布局骨架；每次只读当前需要的 reference）：
   - **A 类（有对应）**：导入按 importPath 改（shellComponent=true 的从 `@/shared/<X>` 导入；**RadioGroup 必须从 `@nce/eview-react/RadioGroup` 默认导入，禁止 `import { RadioGroup } from '@nce/eview-react/Radio'`**）；按 keyDiffs 逐项改 props/回调/数据格式（拼写异常/回调签名查 globalRef）；按 ref 读 <skill目录>/references/components/<Name>.md 查完整 API（keyDiffs 是差异摘要，非完整 API；API 表查不到的 props 一律不写——宁缺勿编）
   - **Select 多形态分流**：importPath=@/shared/Select 仅默认形态，按调用点 props 分流——showSearch 形态转 InputSelect onlySelect、mode="multiple"/"tags" 转 MultipleSelect（keyDiffs 前置分流决策表有完整规则）
   - **B 类（无对应）**：读 <skill目录>/references/handwrite-templates.md 取模板手写补位；样式用源项目 CSS 变量；加 // TODO(eview-react) 注释。**先查 antdComponents/migrationPlan[].files**：不在清单中的 Layout/Space/Card/Skeleton 等（上游已改写为 div + CSS 变量）保留已有结构、不套 handwrite 模板
   - **IPInput / Chart 迁移行**（migrationPlan 已注入）：删除源共享件（sharedFilesToRemove 列出者）；IPInput → `@/shared/IPInput`（type 值 "ipv4"→"v4"、"ipv6"→"v6"；组件名 IpInput→IPInput）；Chart → `import Chart from '@nce/eview-react/Chart'` + 每个 `<Chart option>` 显式补 `a2ui: true` 与 `theme: isDark ? 'hdesign-dark' : 'hdesign-light'`（`isDark` 来自 `useApp()`——context.jsx 的 AppProvider，步骤 3 已保留；**禁止静态字符串、禁止残留 `setSimpleOption(`**）；推荐 `const chartBase = { a2ui: true, theme: isDark ? 'hdesign-dark' : 'hdesign-light' }` 聚合后展开进各 option；`onChartRendered(chart)` 的 `chart` 即 echarts 实例，直接 `.on()/.setOption()`，禁止回调内再调 `getEchartsInstance()`
2. i18nScenario.scenario 为 C（源用 i18next）时：读 <skill目录>/references/i18n-migration.md §3 场景 C，按决策规则选定 keep i18next 或迁 react-intl 并执行（迁 react-intl 时 IntlProvider 必须在 main.jsx 最外层直接包 <App/>，locale 用 "zh" 不是 "zh-CN"）
3. 每替换完一个组件立即 grep -rn "from 'antd'" src/ 检查残留数递减；全部完成后 `from 'antd'` / `from 'antd/...'` 残留须为 0（`from '@ant-design/icons'` 由 6a 已清零，发现残留按 Icon.md 补处理）

读 <skill目录>/references/migration-workflow.md 的「步骤 2」的 §3.1-§3.5（A 类 / B 类 / 模式转换 / 替换顺序 / i18n key 对齐——注意该文档内部编号沿用合并前的阶段编号，「步骤 2」即 6a+6b 合称；§3.0 图标已由 6a 完成，无需读）。A 类按 ref 读 <skill目录>/references/components/<Name>.md；B 类读 <skill目录>/references/handwrite-templates.md。
本任务描述已自包含：除上面列出的文件与目标工程外，**不要读** skill 目录的其他文件（SKILL.md、scaffold/、scripts/ 均为主 agent 材料——硬约束已物化进计划文件与 migration-workflow.md）。

输出：替换组件清单（组件→文件→A/B）+ 手写件清单 + // TODO(eview-react) 列表 + scenario C 决策与执行结果 + 漏网图标站点处理（如有）+ antd 残留 import 数（须为 0）
```

步骤 7 的组件类失败（`imports` / `select-form` / `select-options` / `datepicker-format` / `dark-mode` / `provider` / `accordion` / `crumbs` / `dropdown` / `divmessage` / `rangepicker` / `group-jsx` 等）续接本子 agent 修复（复用组件替换上下文）。

## 步骤 7：终验证（机器兜底门禁）

**测试结果文件**（主 agent 判定依据）：`<目标工程根>/.migration-result.json`（结构 + 判定细则见 [references/migration-workflow.md](references/migration-workflow.md) §4.24）。

**必跑脚本**（`node <skill目录>/scripts/check-X.cjs <目标工程根>`，按序）：

1. `check-i18n-keys.cjs`（advisory；高危调用仅 `--strict` 才 FAIL，默认打印不阻断）
2. `check-imports.cjs`（**硬 FAIL**——残留 antd 导入 / RadioGroup 套错包 / 包壳组件错路径）
3. `check-chart-options.cjs`（硬 FAIL + advisory——残留 `setSimpleOption(` + `<Chart option>` 缺 `a2ui`/`theme`）
4. `check-table-defaults.cjs`（advisory 须逐条回应 + ⑥ columnsAllWidth 硬 FAIL）
5. `check-provider.cjs`（**硬 FAIL**——IntlProvider 位置 + locale 值）
6. `check-css.cjs`（advisory 须逐条回应——色值漂移对照 sourceCssColors 快照）
7. `check-token-drift.cjs`（token 值漂移硬 FAIL + advisory 须回应）
8. `check-props-preserved.cjs`（advisory 须逐条回应——包壳组件 style/className 保留，对照 inputPropCallSites 快照）
9. `check-steps-defaults.cjs`（advisory 须逐条回应）
10. `check-dark-mode.cjs`（**硬 FAIL**——黑白主题双轨完整性）
11. `check-messagedialog-defaults.cjs`（advisory 须逐条回应）
12. `check-accordion.cjs`（硬 FAIL + advisory 须逐条回应）
13. `check-crumbs.cjs`（**硬 FAIL**）
14. `check-dropdown.cjs`（硬 FAIL + advisory 须逐条回应）
15. `check-select-options.cjs`（**硬 FAIL**——Select 系选项 prop 名串组件 + label→text 残留）
16. `check-rangepicker.cjs`（**硬 FAIL**——RangePicker JSX 残留）
17. `check-group-jsx.cjs`（**硬 FAIL**——`<Checkbox.Group>`/`<Radio.Group>` 残留）
18. `check-divmessage.cjs`（**硬 FAIL**——type 非 `{default/success/error/warn}` 枚举 + 命令式 `message.xxx()` 残留）
19. `check-select-form.cjs`（**硬 FAIL**——Select 系形态错配）
20. `check-icon-plus.cjs`（**硬 FAIL**——残留 `<IconPlus name>` 未转 / 丢 handler props / TERNARY_WRAP_LOST / ICONCOLOR_STRING 字符串颜色 / PLACEHOLDER_PRESENT 占位名出现 / INVALID_TYPE 非法 type 值 / VARIANT_TYPE_LOST 源带 variant 但产物缺 type；**另含 MAP_TABLE_PRESENT 软警告**——产物出现 `VARIANT_TO_TYPE` 映射表，复核是否确为真·运行时特殊情况，不阻断 PASS）
21. `check-jsx-extension.cjs`（**硬 FAIL**——`.js`/`.ts` 承载 JSX；命中可 `--fix` 自动改名 + 修引用后重跑）
22. `check-datepicker-format.cjs`（硬 FAIL + advisory——FORMAT_INVALID / RANGE_TYPE_INVALID / ANTD_PROP_RESIDUE）

**跳过**：`check-relative-imports.cjs`（步骤 4 已跑，读 `verification.relativeImports=PASS`）。

**advisory 回应规则**：advisory 项发现的问题不阻断 PASS，但必须在 `.migration-result.json` 的对应字段（`tableDefaultReviews`/`cssReviews`/`tokenDriftReviews`/`propsPreservedReviews`/`stepsReviews`/`messageDialogReviews`/`accordionReviews`/`dropdownReviews`/`datePickerFormatReviews`/`confirmedSiteRepairs`）逐条写明「已修复 / 有意保留（理由）」；空回应视同未检查（FAIL）。

**循环上限**：默认 5 轮。每轮 FAIL → 修复（**按失败项归因续接**：`icon-plus`/TERNARY_WRAP_LOST/图标相关 PROP_DROPPED → 续接 6a 子 agent；其余组件类失败 → 续接 6b 子 agent；`jsx-extension` 先由主 agent 跑 `--fix` 兜底，修不掉再按注入内容归因）→ 主 agent 重跑全量脚本 → round+1。第 5 轮仍 FAIL 停止，向用户报告失败项 + 建议人工介入。PASS 后向用户报告：替换组件清单 / 手写件清单 / 图标转换与 residual 结论 / advisory 决策汇总 + 说明「本门禁为纯静态检查，npm install / dev server 运行时验证不在范围内，由用户环境自理」。

## 组件映射

> 完整映射（有对应 / 组合替代 / 无对应需手写）含 API 差异、属性拼写异常、回调签名差异见 [component-mapping.md](references/component-mapping.md)；无对应组件的手写模板见 [handwrite-templates.md](references/handwrite-templates.md)；单组件完整 API 见 [components/INDEX.md](references/components/INDEX.md) 索引；机器版映射在 `.migration-plan.json` 的 `migrationPlan`（步骤 5 生成）。

## eview-react 硬约束（迁移全程必须遵守）

1. **导入路径**：`import Button from '@nce/eview-react/Button'`，不是 `import { Button } from 'antd'`。**例外——包壳组件**：被包壳组件（清单：`Tag`、`Select`、`TextField`、`InputSelect`、`MultipleSelect`、`SearchInput`、`TextArea`、`DatePicker`、`Spinner`、`Cascader`、`TreeSelector`、`IPInput`、`TimePicker`、`Crumbs`、`Accordion`、`Timeline`、`Table`、`DragInput`）从 `@/shared/<X>` 导入（scaffold 预置；多数透明转发 `@nce/eview-react/<X>`、API 不变，`TextField` 包壳扩展了 `prefix` prop（`.prefix-wrapper` 绝对定位，用法同 `suffix`），`Cascader`/`Timeline` 为 scaffold 手写组件、API 基本同 antd 调用点几乎零改动；props 规则仍按本 skill 映射表/组件文档迁移）；清单本约束维护，新增包壳同步更新。**特别注意——`RadioGroup` 包与 `Radio` 包分离**：`RadioGroup` 必须从 `@nce/eview-react/RadioGroup` **默认导入**（`import RadioGroup from '@nce/eview-react/RadioGroup'`），`@nce/eview-react/Radio` 只导出 `Radio` 组件本身、**不导出** `RadioGroup`，禁止写 `import { RadioGroup } from '@nce/eview-react/Radio'`。**机器验证**：步骤 7 `check-imports.cjs` 自动扫残留 `from 'antd'`/RadioGroup 套错包/包壳组件错路径（自动跳过 `src/shared/` 实现文件），exit≠0 即 FAIL——见 [§4.3](references/migration-workflow.md)。**包壳组件须保留源 style/className**：替换组件时 antd 原组件身上的 `style`/`className` 必须带上到包壳组件，`check-props-preserved.cjs` 对照 `.umd-conversion.json` 的 `inputPropCallSites` 快照按文件+家族+出现顺序配对，检查 style/className 丢失，advisory 须在 result 的 `propsPreservedReviews` 逐条回应——见 [§4.9](references/migration-workflow.md)。

2. **样式**：scaffold `main.jsx` 已写好六处 CSS import（`aui3_1` / `aui3_1_dark` / `base` / `light` / `theme` / `dark`——前两个来自 `@nce/eview-react/styles/`，后四个是 `src/styles/` 四层 token CSS），不要删

3. **Provider**：scaffold `main.jsx` 已配好 `IntlProvider`（`messages={componentsLocales[locale]}`）；i18n 静态接线（scenario A/B 合并业务包）已由本 skill 步骤 3 前置完成（`i18nScenario.wired=true`），scenario C 决策在步骤 6b。**IntlProvider 必须在 `main.jsx` 最外层直接包 `<App/>`**（不是在 `app.jsx`/AppShell 里），否则弹层（Dialog 等 portal）取不到业务文案报 `MISSING_TRANSLATION`；**locale 用 `"zh"` 不是 `"zh-CN"`**。**机器验证**：步骤 7 `check-provider.cjs` 自动扫 IntlProvider 是否在 main.jsx 顶层（被搬到 app.jsx/context.jsx → FAIL）+ `locale="zh-CN"` → FAIL。见 [§4.6](references/migration-workflow.md)。

4. **回调签名**：第一个参数通常是值不是 event（TextField `onChange(value, ...)`、Select `onChange(value, oldValue, text, oldText, event)`）

5. **validator**：返回 `{ result: true, message }`，`result: true` = 通过

6. **API 表里查不到的 props 一律不写**

7. **CSS 色值不漂移**：原项目 CSS 有时写死色值是**允许的**（忠实保留即可），但迁移**不能擅自改色值**；类名用业务前缀 `app-` 不用 `ev_`。**机器验证**：步骤 7 `check-css.cjs` 对照 `.umd-conversion.json` 的 `sourceCssColors` 快照（本 skill 步骤 2 扫源业务 CSS 写死色值生成）按文件+出现顺序配对，检查色值漂移（COLOR_DRIFT 擅自改值/COLOR_ADDED 新增/COLOR_DROPPED 删除）+ `.ev_xxx` 类名，advisory 须在 result 的 `cssReviews` 逐条回应。自动排除 `src/styles/`（token 定义层）+ `src/shared/`（包壳层用 ev_ 类名覆盖组件库样式是正确的）。见 [§4.7](references/migration-workflow.md)。**色值 token 不漂移**：`check-token-drift.cjs` 对照 `sourceCssTokens` 快照（本 skill 步骤 2 扫描源 `public/style/` 四层 CSS 生成）检查 token 定义值漂移（硬 FAIL）+ 业务 CSS 引用未定义 token（advisory，自动排除 JSX 内联 style 注入的动态 token）。见 [§4.8](references/migration-workflow.md)。

8. **Toggle `data` 必须用布尔值**：`data={[false, true]}`（不要用字符串 `['false','true']`，`'false'` 是 truthy 会导致开关无法关闭）

9. **相对导入解析**：路径已由本 skill 步骤 3-4 修正并验证通过（`.umd-conversion.json` 的 `verification.relativeImports=PASS`），步骤 7 **跳过** `check-relative-imports.cjs`。步骤 6a/6b 改写时新增的 import 不要写 `./src/...`（同级用 `./`、上层用 `../`）。

10. **DivMessage 通知浮层避免与表单输入组件同渲染树**：`DivMessage` 通过 `setNotice` 渲染在父组件中时，每次通知会触发父组件重渲染，导致 eview-react 输入组件（TextField、Select 等）丢失焦点。**应在用户输入回调（`setField`/`onChange`）中关闭浮层**，或将通知浮层抽离为独立组件（`createPortal` 到 `document.body` + 独立 `useState`）。

11. **所有图表 option 必含 `a2ui: true` 与 `theme`**：源项目 Chart 封装（`public/shared/chart.jsx`）在 `setSimpleOption` 前统一注入这两项，改 `@nce/eview-react/Chart` 包导入后**不会自动补**——漏写则图表 a2ui 视觉规范失效、暗色切换后主题不跟随。`theme` 从全局暗色状态派生（`isDark ? "hdesign-dark" : "hdesign-light"`）。见 [components/Chart.md](references/components/Chart.md)。**机器验证**：步骤 7 `check-chart-options.cjs` 自动扫残留 `setSimpleOption(` + 每个 `<Chart option>` 是否含 `a2ui`/`theme`（支持内联/变量/`...chartBase` 展开），exit≠0 即 FAIL——见 [§4.4](references/migration-workflow.md)。

12. **Wizards/Steps 原生支持 `size` prop**：eview-react Steps 原生支持 `size: 'mini' | 'small' | 'middle' | 'large'`（默认 `middle`，比通用三档多一个 `mini`），直接传 `size` 即可。**导入 `@nce/eview-react/Steps`（非包壳）**。antd Steps 的 dot（圆点）形态迁移时统一用 `size="mini"`（eview-react Steps 无 `type="dot"` prop）。用法见 [components/Steps.md](references/components/Steps.md) §6。

13. **黑白主题双轨切换**：源项目是单轨驱动（只切 `<html>` 的 `.dark`），产物需要双轨驱动——① 切 `<html>` 的 `.dark`（自定义 token 四层跟随）+ ② 切 `<body>` 的 `aui3_1_dark`（eview 组件库暗色覆盖层跟随）+ ③ 入口 import `aui3_1_dark.css`（class 切了才有样式）。三者配套，少任一轨黑白主题切换即坏（组件库不跟随 / 自定义 token 不跟随 / class 切了没样式）。**机器验证**：步骤 7 `check-dark-mode.cjs` 检测暗色需求（CSS 有 `.dark` 选择器 或 JS 有 `isDark`/`toggleDark`）后验证三轨完整性，缺任一轨 exit≠0 即 FAIL——见 [§4.11](references/migration-workflow.md)。

14. **JSX 内容只能放 `.jsx`/`.tsx`**：Vite/esbuild 默认不对 `.js`/`.ts` 启用 JSX loader——`.js`/`.ts` 文件含 JSX 语法时项目启动报错。任何步骤（IconPlus 改写（6a）/ 步骤 6b 组件替换 / LLM 手改）向 `.js`/`.ts` 注入 JSX，必须同步把文件改扩展名为 `.jsx`/`.tsx` 并修引用方显式扩展名 import。`match-icons.cjs` 的 `renameJsxFiles` 只覆盖 icon 步骤自己的改写、且只扫 `src/`；本约束由项目级 `check-jsx-extension.cjs` 兜底（来源无关，扫工程根含 `src/` 外 mock）。**机器验证**：步骤 7 `check-jsx-extension.cjs` AST 扫所有 `.js`/`.ts`，含 `JSXElement`/`JSXFragment` 节点即硬 FAIL；命中跑 `--fix` 自动 `.js→.jsx`/`.ts→.tsx` + 修引用后重跑——见 [§4.18](references/migration-workflow.md)。

## 转换阶段硬约束（步骤 3/4 期间）

1. **步骤 3/4 不换组件库**：搬代码阶段业务代码（app.jsx、views/*、components/*）保持 antd 5 组件导入不动——**组件替换统一在步骤 6b 做、图标转换在步骤 6a 做**（阶段分离，可分别验证；步骤 4 的 check 脚本与步骤 7 的检查目标不同）。main.jsx 的 react-intl `IntlProvider` / `componentsLocales` 属 scaffold 预设，不在此约束范围
2. **Provider 体系由 scaffold 定型，不在业务代码另设**：main.jsx 已预设 react-intl `IntlProvider`（`locale='zh'` + `componentsLocales`）+ eview 双 CSS import；scaffold **没有也不需要** eview-react ConfigProvider，业务代码不要自行添加。步骤 3 删除 app.jsx 的 antd `ConfigProvider`（含 `zhCN` locale + `theme.darkAlgorithm`），不在业务代码另加 Provider；业务语言包合并到 `IntlProvider` messages 在步骤 3 一并完成（scenario A/B）
3. **保留源项目暗色方案（CSS 类切换）**：`.dark` 挂 `<html>`（token 变量翻转）+ `aui3_1_dark` 挂 `<body>`（eview 暗色 CSS），步骤 3 删除 antd `ConfigProvider theme.darkAlgorithm`；antd 组件暗色留待步骤 6b 替换为 eview-react 后由暗色 CSS 覆盖
4. **CSS 四层分类对齐 ict-coder**：`base.css`（基础色阶+@font-face+reset+scrollbar）、`light.css`（语义层 :root `--color-*`）、`theme.css`（角色层 :root `--primary`/`--surface`/`--font-body-*`）、`dark.css`（`.dark` 暗色覆盖）四文件对齐 ict 的 base/light/theme/dark 分类；`ant.css` 不搬（eview 用 `aui3_1.css` 替代）
5. **相对导入不能有 `./src/...`**：`src/app.jsx` 导入同级用 `./context.jsx`，导入视图用 `./views/X.jsx`；`src/views/X.jsx` 导入上层数据用 `../data.js`
6. **图标组件保留源项目 CSS-mask 版**：搬入源项目的 `icon.jsx` 内容到 `src/shared/Icon/Icon.jsx`（`export function Icon`→`export default function Icon`，scaffold 的 `index.jsx` 桶已就位）——这是 CSS-mask SVG `<Icon src>` 组件（`<span>` + `backgroundColor: currentColor` + `maskImage`），原样搬入不转 icon+（IconPlus `<IconPlus name="ic_...">` 转换是步骤 6a 的工作）。源 `<Icon src="./public/uploads/icons/x.svg">` 的 src 路径重写为 `/uploads/icons/x.svg`
7. **不在业务代码引入额外 eview-react 依赖**：scaffold package.json 已预设 `@nce/eview-react` / `react-intl` / `@cloudsop/horizon` 等（骨架自带，不算转换时引入）；scaffold 预置的 `src/shared/` 包壳组件（Select/TextField 等）属 baseline，同上不算转换时引入——新增包壳须同步上面硬约束 #1 的「包壳组件清单」。业务代码保持 antd 组件导入，不替换为 `@nce/eview-react` 组件、不另装额外依赖（组件替换是步骤 6b 的工作）

## 命名异常速查

> eview-react 部分 API 命名与"正确英文"或 antd 习惯不同（`seprator`/`taggledChildren`/`disable`（**仅 SelectCard/FileUpload/PopUpMenu**）/`status`/`defaultLabel`/`toggled` 等；**Toggle/Button/Checkbox/Radio 等多数组件仍用 `disabled` 正确拼写，不要改成 `disable`**）。完整速查表（7 条拼写异常 + 14 条回调签名差异）有两个权威来源，内容一致：① [references/component-mapping.md](references/component-mapping.md) 文末「附表一/附表二」；② 步骤 5 `build-migration-plan.cjs` 写入 `.umd-conversion.json` 的 `globalRef`（并随主 agent 提取进 `.migration-plan.json`，6b 子 agent 直接消费，**机器版以此为准**）。组件级差异详见 component-mapping.md 各行「关键 API 差异」列。

## 页面模式迁移

| antd 页面模式 | eview-react 迁移要点 |
|--------------|---------------------|
| **筛选列表页** | `Input.Search`→`SearchInput`+防抖；`Select` 换 `options` 格式；`Table` 换 `dataset`；分页用 Table 自带 `enablePagination`；**注意给 Table 设 `maxHeight` 或 `height` 让分页栏固定在表格底部**（否则父容器 padding 导致分页栏位置偏移） |
| **列表 CRUD** | `Modal`→`Dialog`；`Modal.confirm()`→`MessageDialog type="confirm"`（**每个 MessageDialog 必须显式写 `iconLocation="title"`**，见 migration-workflow.md §4.12） |
| **多步向导** | `Steps current={i}`→`Steps currentStep={data[i].value}` |
| **表单提交页** | 输入组件逐个替换（源项目用 div+输入组件拼合，无 Form 包装）；提交逻辑不变 |
| **侧边详情/编辑** | `Drawer`→`Drawer`（`open`→`visible`）；底部按钮自写；`Descriptions`→手写 KeyValueList |
| **布局骨架** | `Layout`/`Avatar` 全部手写；`Menu`→垂直 `Accordion` / 横向手写（`mode="horizontal"` 见 [handwrite-templates.md](references/handwrite-templates.md) §9）；`Breadcrumb`→`Crumbs`；`Input.Search`→`SearchInput` |
| **分段选项卡** | `Segmented`→`SelectCard`（导出名是 SelectCard 不是 Segmented）；`options`→`data=[{text,value}]`；`defaultValue`→初始 `value` state；`block`→无对应（宽度走 `style`/`itemStyle`）；`disabled`→`disable`；`onChange` 首参即为选中值 |

## 核心问题（迁移失败模式补充）

- **Table 列字段错位**：Table 唯一映射包壳 `@/shared/Table`（`dataSource`→`dataset`；render 函数行数据取第 4 参 `row.rawData` 不是第 2 参）
- **Table `columns[].fixed` 误加 `freezeCol`（冻结列视觉回归）**：eview 的 `freezeCol` **无条件冻结**（sticky+阴影），antd 的 `fixed` 仅在表格横向滚动时才有视觉效果——源列写了 `fixed` ≠ 源页面视觉冻结。迁移**默认不写** `freezeCol`/`freezeColPosition`；仅当源列有 `fixed` **且**源表 `scroll.x`/列宽合计明显超出容器宽（迁移后真的会横向滚动）时才加列 `freezeCol: true` + 表 `freezeColPosition`；见 [component-mapping.md](references/component-mapping.md) Table 行
- **Table 分页栏位置偏移**：eview-react Table 分页栏在表格内部底部，`calc(100% - 3rem)` 在无固定高度容器中失效；详见 [Table.md](references/components/Table.md) § 分页栏位置偏移
- **TextArea 暗色模式字数统计区域背景色不一致**：必须在 `src/shared/TextArea/TextArea.css` 加覆盖 `.aui3_1_dark .ev_textArea_area_container_num { background-color: transparent; }`；详见 [TextArea.md](references/components/TextArea.md) §4
- **DropDown 弹出面板定位缺陷**：antd `placement="topLeft"` 迁移时不能照搬 `position="left"`；修复见 [DropDown.md](references/components/DropDown.md) §8
- **`<IconPlus name>` 漏转 → 残留未转换站点**：触发条件看 `<IconPlus name` 站点（`grep -rl "<IconPlus\b" src/`）；残留 `<IconPlus name>` 站点 = 未转换缺陷，由 `check-icon-plus.cjs` 的 RESIDUAL_ICONPLUS 硬 FAIL 拦截；见 [Icon.md](references/components/Icon.md) 名解析段 + [migration-workflow.md](references/migration-workflow.md) §3.0
- **图标改写丢事件 handler**：主题切换图标漏 `onClick={toggleDark}` → `isDark` 永不翻转（`check-dark-mode.cjs` 静态 PASS 拦不住的盲区）；`check-icon-plus.cjs` 的 PROP_DROPPED_ON_ICON_REWRITE 拦手改丢的 handler；见 [Icon.md](references/components/Icon.md) 硬约束段
- **Table render i18n key 不对齐**：`t(cellValue, cellValue)` 取不到带前缀的 key，需 `t("deviceType." + value, value)`；脚本 `check-i18n-keys.cjs` 自动排查；见 [migration-workflow.md](references/migration-workflow.md) §3.5
- **DivMessage 通知浮层导致输入框失焦**：详见 [DivMessage.md](references/components/DivMessage.md) § 通知浮层与输入组件焦点竞争
- **onChartRendered 回调内二次调 getEchartsInstance()**：回调参数已是 echarts 实例，禁止再调；详见 [Chart.md](references/components/Chart.md) §4/§8

## 评测用例

组件替换阶段的评测断言（props 迁移/布局/向导/CRUD/CSS token/命名异常/回调签名/图标迁移）见 [evals/evals.json](evals/evals.json)——供 skill 评测 harness 使用，迁移执行流程本身不读取。
