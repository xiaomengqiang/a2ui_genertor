#!/usr/bin/env node
// build.mjs — ICT React 页面的零依赖 "mini bundler"。
//
// What it does:
//   1. 加载 app.jsx(页面入口),递归跟随相对 import(.js/.jsx 模块、.css 文件)
//   2. 外部库 import 映射为全局:
//        react / react-dom  → React / ReactDOM
//        antd               → antd (antd.min.js UMD)
//        dayjs              → dayjs (dayjs.min.js UMD)
//        @ant-design/icons  → FAIL(本 skill 一律使用 Lucide Icon 组件)
//   3. 剥离 import/export 语句(固定模式),模块包进 IIFE 共享一个 __export 池
//   4. 提取使用到的 Lucide 图标(扫描 src="...icons/xxx.svg" / icon: "x" 等模式),
//      在 lucide-icon-nodes.json(1777 icons)中校验,非 Lucide 名 → WARN,
//      为每个用到的图标生成实体 SVG 文件到 public/uploads/icons/
//   5. 内联全部产物 — base/light/theme/dark/ant 五层 CSS 进 <style>
//      (font url() 重写为 HTML 根相对路径),
//      React/ReactDOM/dayjs/antd/Babel 保持本地 public/library 引用
//   6. CSS lint: 组件 CSS 禁止 :root/.dark 块、禁止未知 token、hex 硬编码 → WARN
//   7. 产出可直接双击打开(file://)的 index.page.html
//
// Usage:  node build.mjs --dir "<scaffold path>"

import { readFile, writeFile } from "node:fs/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import { extname, resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// --- parse --dir argument (the scaffold path to build) ---
const args = process.argv.slice(2);
const dirIdx = args.findIndex((a) => a === "--dir" || a === "-d");
if (dirIdx === -1 || !args[dirIdx + 1]) {
  console.error('FAIL  Missing --dir <scaffold path>. Usage: node build.mjs --dir "<path>"');
  process.exit(1);
}
const ROOT = resolve(args[dirIdx + 1]);

const ENTRY = resolve(ROOT, "app.jsx");
const OUT = resolve(ROOT, "index.page.html");
const STYLE_DIR = resolve(ROOT, "public/style");
// 五层样式加载序: base(基础色阶) → light(:root 语义) → theme(终极语义别名) → dark(.dark 覆盖)
// → ant(antd 组件换肤层,.dark 规则随暗色生效)
const STYLE_FILES = ["base.css", "light.css", "theme.css", "dark.css", "ant.css"].map((f) => resolve(STYLE_DIR, f));
const LUCIDE_JSON = resolve(dirname(fileURLToPath(import.meta.url)), "lucide-icon-nodes.json");

// Matches: import [Def,] [Def2] [{ named, names }] from "source";
const IMPORT_RE = /^[ \t]*import\s+(?:(\w+)\s*,\s*)?(?:(\w+)\s+)?(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["'];?[ \t]*$/gm;
// Matches: import "source";  (side-effect, used for CSS)
const SIDE_EFFECT_RE = /^[ \t]*import\s*["']([^"']+)["'];?[ \t]*$/gm;

// Icon usage patterns scanned across all module sources:
// 1. <Icon src="...icons/xxx.svg" /> — 静态 src 路径，提取文件名作为图标名
// 2. icon: "grid" / icon = "x" — 数据字段（AI 会用模板字符串动态引用）
const ICON_SCAN_PATTERNS = [
  /<Icon\b[^>]*?\bsrc=["'][^"']*\/icons\/([a-z0-9-]+)\.svg["']/gs,  // <Icon src="./public/uploads/icons/xxx.svg"
  /\bicon[a-z]*\s*[:=]\s*["']([a-z0-9-]+)["']/g,  // icon: "grid" data fields / icon="x" attrs
];
// Dynamic src expressions — extract every string literal inside: <Icon src={`./public/uploads/icons/${item.icon}.svg`}>
// 以及 <Icon src={cond ? "...icons/a.svg" : "...icons/b.svg"}>
const NAME_EXPR_RE = /<Icon\b[^>]*?\bsrc=\{([^}]*)\}/gs;
const STRING_LIT_RE = /["']([a-z0-9-]+)["']/g;

function splitNames(named) {
  return (named || "").split(",").map((s) => s.trim()).filter(Boolean);
}
function camelToKebab(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

const modules = [];   // in topological order (dependencies first)
const moduleByPath = new Map(); // resolved path -> module record
const loaded = new Set();
const cssFiles = [];  // in dependency order
let entryDefault = null;
const iconRefs = new Map(); // kebab-name -> Set of "file (usage)" for error reporting

function recordIconRef(rawName, label) {
  const kebab = camelToKebab(rawName);
  if (!iconRefs.has(kebab)) iconRefs.set(kebab, new Set());
  iconRefs.get(kebab).add(`${label} ("${rawName}")`);
}

function scanIconUsage(code, label) {
  for (const re of ICON_SCAN_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code)) !== null) recordIconRef(m[1], label);
  }
  NAME_EXPR_RE.lastIndex = 0;
  let em;
  while ((em = NAME_EXPR_RE.exec(code)) !== null) {
    STRING_LIT_RE.lastIndex = 0;
    let lm;
    while ((lm = STRING_LIT_RE.exec(em[1])) !== null) recordIconRef(lm[1], label);
  }
}

async function loadModule(filePath) {
  filePath = resolve(filePath);
  if (loaded.has(filePath)) return;
  loaded.add(filePath);

  const raw = (await readFile(filePath, "utf8")).replace(/^\uFEFF/, ""); // 容错 UTF-8 BOM
  const label = filePath.slice(ROOT.length + 1).replace(/\\/g, "/");
  const deps = [];
  const reactNames = new Set();
  const antdNames = new Set();
  const intlNames = new Set();
  const bundleNames = [];
  const namedImports = []; // { name, source } — for import validation
  const defImports = []; // { local, dep } — default import 的本地名与依赖路径
  let code = raw;

  code = code.replace(IMPORT_RE, (_match, def1, def2, named, source) => {
    const def = def1 || def2;
    if (source === "react") {
      splitNames(named).forEach((n) => reactNames.add(n));
      return "";
    }
    if (source === "react-dom" || source === "react-dom/client") {
      return "";
    }
    if (source === "antd") {
      splitNames(named).forEach((n) => antdNames.add(n));
      if (def) antdNames.add(def); // import antd from "antd" — 极少用,兼容
      return "";
    }
    if (source === "react-intl") {
      splitNames(named).forEach((n) => intlNames.add(n));
      return "";
    }
    if (source === "dayjs") {
      // import dayjs from "dayjs" → 全局 dayjs 直接可用
      return "";
    }
    if (source === "@ant-design/icons") {
      throw new Error(`${label}: 本 skill 不使用 @ant-design/icons — 页面图标一律使用 <Icon src="./public/uploads/icons/xxx.svg" />(import { Icon } from "./public/shared/icon.jsx")`);
    }
    deps.push(resolve(dirname(filePath), source));
    if (def) defImports.push({ local: def, dep: resolve(dirname(filePath), source) });
    splitNames(named).forEach((n) => bundleNames.push(n));
    namedImports.push(...splitNames(named).map((n) => ({ name: n, source: resolve(dirname(filePath), source) })));
    return "";
  });

  code = code.replace(SIDE_EFFECT_RE, (_match, source) => {
    const dep = resolve(dirname(filePath), source);
    deps.push(dep);
    if (extname(dep) === ".css" && !cssFiles.includes(dep)) cssFiles.push(dep);
    return "";
  });

  // --- re-export: export { a, b as c } from "source" — record deps, extract export names (alias supported) ---
  // At runtime, each re-exported name needs a local variable declaration in this module's IIFE
  // so that Object.assign(__export, { ... }) can reference it. We inject `const name = __export.originalName;`
  const reExportNames = []; // { local, exported }
  const reExportInjections = []; // runtime variable declarations
  code = code.replace(/^[ \t]*export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?[ \t]*$/gm, (_match, named, source) => {
    const dep = resolve(dirname(filePath), source);
    deps.push(dep);
    for (const item of named.split(",").map((s) => s.trim()).filter(Boolean)) {
      const aliasMatch = item.match(/^(\w+)\s+as\s+(\w+)$/);
      if (aliasMatch) {
        reExportNames.push({ local: aliasMatch[1], exported: aliasMatch[2] });
        reExportInjections.push(`const ${aliasMatch[2]} = __export.${aliasMatch[1]};`);
      } else {
        reExportNames.push({ local: item, exported: item });
        reExportInjections.push(`const ${item} = __export.${item};`);
      }
    }
    return "";
  });

  // --- re-export: export * from "source" — record dep (names merged after deps are loaded) ---
  // No runtime injection needed for star: the names are already in __export by the source module.
  // We just register them in this module's exported list so downstream imports can find them.
  const starExportDeps = [];
  code = code.replace(/^[ \t]*export\s*\*\s*from\s*["']([^"']+)["'];?[ \t]*$/gm, (_match, source) => {
    const dep = resolve(dirname(filePath), source);
    deps.push(dep);
    starExportDeps.push(dep);
    return "";
  });

  // Load dependencies first so the concatenation order is valid.
  for (const dep of deps) {
    if (extname(dep) === ".css") continue;
    await loadModule(dep);
  }

  // resolve default imports against the loaded dependency modules
  for (const di of defImports) {
    const depMod = moduleByPath.get(di.dep);
    if (!depMod) throw new Error(`${label}: dependency not found: ${di.dep}`);
    if (!depMod.defaultPoolKey) throw new Error(`${label}: dependency has no default export: ${depMod.label}`);
    di.key = depMod.defaultPoolKey;
  }

  const exported = [];
  let defaultPoolKey = null;
  const defaultFn = code.match(/^[ \t]*export\s+default\s+function\s+(\w+)/m);
  if (defaultFn) {
    code = code.replace(/^[ \t]*export\s+default\s+function\s+\w+/m, (m) => m.replace(/^[ \t]*export\s+default\s+/, ""));
    exported.push(defaultFn[1]);
    defaultPoolKey = defaultFn[1];
    if (filePath === ENTRY) entryDefault = defaultFn[1];
  } else {
    // export default <identifier>; — 以标识符原名入导出池(如 const zhCN = {...}; export default zhCN;)
    const defaultIdent = code.match(/^[ \t]*export\s+default\s+([A-Za-z_$][\w$]*)\s*;?[ \t]*$/m);
    if (defaultIdent) {
      code = code.replace(/^[ \t]*export\s+default\s+[A-Za-z_$][\w$]*\s*;?[ \t]*$/m, "");
      exported.push(defaultIdent[1]);
      defaultPoolKey = defaultIdent[1];
    } else if (/^[ \t]*export\s+default\b/m.test(code)) {
      throw new Error(`${filePath}: "export default" must be a named function declaration or a plain identifier (export default function Name / export default constName)`);
    }
  }
  code = code.replace(/^[ \t]*export\s+function\s+(\w+)/gm, (_m, name) => {
    exported.push(name);
    return `function ${name}`;
  });
  code = code.replace(/^[ \t]*export\s+const\s+(\w+)/gm, (_m, name) => {
    exported.push(name);
    return `const ${name}`;
  });
  code = code.replace(/^[ \t]*export\s+let\s+(\w+)/gm, (_m, name) => {
    exported.push(name);
    return `let ${name}`;
  });

  // --- re-export names: merge after all local exports are collected (local wins on conflict) ---
  for (const re of reExportNames) {
    if (!exported.includes(re.exported)) exported.push(re.exported);
  }
  // --- export * from: merge target module's exports (local + named re-exports win on conflict) ---
  // Star-merged names are NOT injected as variables (they're already in __export by the source module's IIFE).
  // They go into starExported for import validation only — NOT into exported (which drives Object.assign).
  const starExported = [];
  for (const starDep of starExportDeps) {
    const target = moduleByPath.get(starDep);
    if (target) {
      const candidates = [...target.exported, ...(target.starExported || [])];
      for (const name of candidates) {
        if (!exported.includes(name) && !starExported.includes(name)) starExported.push(name);
      }
    }
  }
  // --- inject runtime variable declarations for named re-exports (so Object.assign can reference them) ---
  if (reExportInjections.length) {
    code = reExportInjections.join("\n") + "\n" + code;
  }

  scanIconUsage(raw, label);

  const mod = {
    label,
    reactNames: [...reactNames],
    antdNames: [...antdNames],
    intlNames: [...intlNames],
    bundleNames: [...new Set(bundleNames)],
    namedImports,
    defImports,
    code: code.trim(),
    exported,
    starExported,
    defaultPoolKey,
    prelude: "",
  };
  modules.push(mod);
  moduleByPath.set(filePath, mod);
}

function wrapModule(mod) {
  const lines = [`/* ===== ${mod.label} ===== */`, "(function () {"];
  if (mod.prelude) lines.push(mod.prelude);
  if (mod.reactNames.length) lines.push(`  const { ${mod.reactNames.join(", ")} } = React;`);
  if (mod.antdNames.length) lines.push(`  const { ${mod.antdNames.join(", ")} } = antd;`);
  if (mod.intlNames.length) lines.push(`  const { ${mod.intlNames.join(", ")} } = ReactIntl;`);
  if (mod.bundleNames.length) lines.push(`  const { ${mod.bundleNames.join(", ")} } = __export;`);
  for (const di of mod.defImports) {
    lines.push(`  const ${di.local} = __export.${di.key};`);
  }
  lines.push(mod.code);
  if (mod.exported.length) lines.push(`  Object.assign(__export, { ${mod.exported.join(", ")} });`);
  lines.push("})();");
  return lines.join("\n");
}

await loadModule(ENTRY);

if (!entryDefault) {
  throw new Error("app.jsx must have: export default function App()");
}

// --- Import validation: every named import must exist in the target module's exports ---
const importErrors = [];
for (const mod of modules) {
  for (const nit of mod.namedImports) {
    const target = moduleByPath.get(nit.source);
    if (!target) continue; // css or unresolved — already handled elsewhere
    if (!target.exported.includes(nit.name) && !(target.starExported || []).includes(nit.name)) {
      importErrors.push(`  ${mod.label}: imports \`${nit.name}\` from ${target.label}, but that module does not export it (exports: ${target.exported.join(", ") || "none"})`);
    }
  }
}
if (importErrors.length) {
  console.error(`FAIL  Named import not found in target module's exports:`);
  for (const e of importErrors) console.error(e);
  process.exit(1);
}

// --- Banned antd components (布局/装饰类 — 须用 H5 + CSS 或组件组合实现) ---
const ANTD_BANNED = ["Layout", "Grid", "Row", "Col", "Flex", "Space", "Card", "Skeleton", "Masonry", "Popconfirm", "Watermark", "Typography", "List", "Listy", "QRCode", "Tour", "Statistic", "FloatButton", "Mentions", "Descriptions", "Affix", "Avatar", "Transfer", "Result", "Upload", "Alert", "AutoComplete", "Splitter", "Image", "Calendar", "Form", "Collapse", "Progress", "ColorPicker", "Anchor"];
const bannedHits = [];
for (const mod of modules) {
  for (const n of mod.antdNames) {
    if (ANTD_BANNED.includes(n)) bannedHits.push(`${mod.label}: import { ${n} } from "antd"`);
  }
  const tagRe = new RegExp(`<(?:${ANTD_BANNED.join("|")})[\\s/>.]|antd\\.(?:${ANTD_BANNED.join("|")})\\b`, "g");
  let bm;
  while ((bm = tagRe.exec(mod.code)) !== null) {
    const name = bm[0].replace(/[<\s/>.]|\bantd\./g, "").replace(/^antd\./, "");
    bannedHits.push(`${mod.label}: ${bm[0].startsWith("<") ? `<${name}…` : `antd.${name}`}`);
  }
}
if (bannedHits.length) {
  console.error("FAIL  禁用的 antd 组件(布局/装饰类) — 用纯 H5 或已有组件组合实现:");
  for (const h of [...new Set(bannedHits)]) console.error(`  ${h}`);
  process.exit(1);
}

// --- Banned antd props（全局词唯一、低误伤；高频词走 SCOPED_BANNED。来源：antd-api-shield 屏蔽清单） ---
const PROPS_BANNED = [
  "addonAfter", "addonBefore", "prefix", "optionType",
  "closeIcon", "bordered", "htmlType", "showCount", "autoSize",
  "orientationMargin", "tabBarExtraContent", "addIcon", "removeIcon",
  "onTabScroll", "renderTabBar", "moreIcon", "popupClassName", "itemRender", "hideOnSinglePage",
  "tagRender", "optionRender", "treeCheckStrictly", "showCheckedStrategy", "labelInValue",
  "characterRender", "tooltips", "imageStyle", "initialSlide", "beforeChange", "slickGoTo",
  "overlayStyle", "overlayClassName", "getPopupContainer", "destroyPopupOnHide",
  "mouseEnterDelay", "mouseLeaveDelay", "wrapperClassName", "forceRender", "modalRender",
  "afterOpenChange", "getContainer", "stringMode", "decimalSeparator", "onChangeComplete",
  "treeDataSimpleMode", "filterTreeNode", "showLine", "fullscreenIndicator",
  // ↓ 依据 spec（人工刷新版）Don't 追加；autoFocus/ghost/keyboard/plain 等高频词走 SCOPED_BANNED
  "footerStyle", "afterClose", "dropdownProps", "dotPosition",
  "adaptiveHeight", "waitForAnimate", "pauseOnHover", "swipeToSlide",
  "disabledDate", "disabledTime", "hideDisabledOptions", "hourStep", "minuteStep", "secondStep", "showNow",
  "inputReadOnly", "defaultPickerValue", "pickerValue", "cellRender", "dateRender", "nextIcon", "prevIcon",
  "visibilityToggle", "iconRender", "onAfterChange", "buttonStyle", "dropdownRender",
  "defaultActiveFirstOption", "tokenSeparators",
  "trackStyle", "handleStyle", "railStyle", "dotStyle", "draggableTrack",
  "onEdit", "showLessItems", "showTitle",
  "overlayInnerStyle", "destroyTooltipOnHide", "autoAdjustOverflow", "builtinPlacements",
  "colSpan", "rowSpan", "getCheckboxProps", "rowExpandable", "filterMode", "filterMultiple",
  "defaultExpandAll", "defaultExpandedKeys", "defaultCheckedKeys", "defaultSelectedKeys", "autoExpandParent", "defaultExpandParent",
  "showIcon", "switcherIcon", "loadedKeys", "disableCheckbox", "inlineIndent",
];
const propBannedHits = [];
for (const mod of modules) {
  for (const p of PROPS_BANNED) {
    const propRe = new RegExp(`\\b${p}\\b`);
    if (propRe.test(mod.code)) propBannedHits.push(`${mod.label}: prop「${p}」`);
  }
}
// --- Banned code patterns（子组件/形态/命令式 API — 来源 antd-api-shield 屏蔽清单） ---
const CODE_BANNED = [
  { re: /\bRadio\.Button\b/, msg: "Radio.Button 按钮形态" },
  { re: /\bTag\.CheckableTag\b/, msg: "Tag.CheckableTag（改 Tag + onClick + color 切换选中态）" },
  { re: /\btype\s*=\s*["'](?:editable-card|line-card)["']/, msg: "Tabs type editable-card/line-card（仅 line/card）" },
  { re: /\btype\s*=\s*["'](?:dashed|link)["']/, msg: "Button type dashed/link（链接式操作用 <a> + var(--interactive-link)）" },
  { re: /\btype\s*=\s*["'](?:inline|navigation)["']/, msg: "Steps type inline/navigation（仅默认形态）" },
  { re: /\bmode\s*=\s*["']horizontal["']/, msg: "Menu mode=horizontal（横向导航用原生 HTML + CSS 手写）" },
  { re: /\bmode\s*=\s*["']tags["']/, msg: "Select mode=tags（新建能力迁移丢失）" },
  { re: /\btrigger\s*=\s*(?:["']contextMenu["']|\{\s*\[\s*["']contextMenu["'])/, msg: "右键触发场景（Dropdown/Popover/Tooltip，含数组形态）" },
  { re: /\bdanger\s*:\s*true\b/, msg: "菜单项数据 danger: true（Dropdown/Menu items）" },
  { re: /\bmenu\s*:\s*[\[{]/, msg: "items 数据内嵌 menu（Breadcrumb 下拉）" },
  { re: /\bstyles\s*=\s*\{\{/, msg: "antd styles 分区样式 prop（组件换肤统一走 public/style/ant.css）" },
  { re: /\bModal\.(?:confirm|info|success|warning|error|useModal|destroyAll)\b/, msg: "Modal 命令式 API（改用 <MessageDialog> + state 驱动）" },
  { re: /\bmessage\.(?:open|loading|info|success|error|warning|warn|useMessage|destroy|config)\s*\(/, msg: "message 命令式 API（改用声明式 state 驱动）" },
  { re: /\bnotification\.(?:open|success|info|warning|error|useNotification|destroy|config)\s*\(/, msg: "notification 命令式 API（改用声明式 state 驱动）" },
  { re: /\bvariant\s*=\s*["'](?:dashed|link)["']/, msg: "variant dashed/link（链接式操作用 <a> + var(--interactive-link)）" },
  { re: /\bclosable\s*=\s*\{\s*false\s*\}/, msg: "closable={false}（关闭 X 一律用默认行为）" },
  { re: /<Breadcrumb\.Item\b/, msg: "<Breadcrumb.Item> 子元素形态（用 items 数据驱动）" },
  { re: /\bInput\.Search\b/, msg: "Input.Search 不存在（用 Input + suffix 放大镜 + allowClear + onPressEnter）" },
  { re: /\bTimePicker\.RangePicker\b/, msg: "TimePicker.RangePicker 禁用（时间范围用 DatePicker.RangePicker + showTime）" },
  { re: /<Step\b/, msg: "<Step> 子元素 JSX 形态（步骤数据一律 items 数组提供）" },
  { re: /\btype\s*:\s*["'](?:group|divider)["']/, msg: "Menu items 内嵌 type: group/divider 分组项（拍平为一级菜单）" },
  { re: /\bokType\s*=\s*["'](?:link|dashed|ghost|text)["']/, msg: "Modal okType link/dashed/ghost/text（主按钮保持默认 primary）" },
  { re: /\bcharacter\s*=\s*\{\s*\(/, msg: "Rate 函数式 character（不支持自定义图标渲染）" },
  { re: /\bplaceholder\s*=\s*\{\[/, msg: "placeholder 数组形态（RangePicker 不设数组起止 placeholder）" },
  { re: /\barrow\s*=\s*\{\{[^}]*\bpointAtCenter\b/, msg: "arrow={{ pointAtCenter }}（箭头用默认行为）" },
  { re: /\bclassNames\s*=\s*\{\{/, msg: "antd classNames 分区样式 prop（样式统一走 public/style/ant.css）" },
  { re: /\bcheckStrictly\s*:\s*true\b/, msg: "rowSelection.checkStrictly（父子选中关联固定，不拆分）" },
  { re: /\bpagination\s*=\s*\{\{(?!(?:[^{}]|\{[^{}]*\})*\bshowTotal\b)/, msg: "pagination 缺 showTotal（必须显示总记录数）" },
  { re: /\bpagination\s*=\s*\{\{(?!(?:[^{}]|\{[^{}]*\})*\bshowSizeChanger\s*:\s*true\b)/, msg: "pagination 缺 showSizeChanger: true" },
  { re: /\bpagination\s*=\s*\{\{(?!(?:[^{}]|\{[^{}]*\})*\bshowQuickJumper\b)/, msg: "pagination 缺 showQuickJumper（含 goButton）" },
  { re: /<Carousel\b[^<]*?\barrows\s*=\s*\{\s*true\s*\}/, msg: "<Carousel arrows={true}>（必须显式 arrows={false}）" },
  { re: /\bPRESENTED_IMAGE/, msg: "Empty.PRESENTED_IMAGE_*（统一用 ./public/uploads/empty.svg）" },
];
for (const mod of modules) {
  for (const { re, msg } of CODE_BANNED) {
    if (re.test(mod.code)) propBannedHits.push(`${mod.label}: ${msg}`);
  }
}
// --- Component-scoped banned props（高频词限定组件，避免全局误伤） ---
const SCOPED_BANNED = [
  { re: /<Tabs\b[^<]*?\bmore(?=\s*=[^=]|[\s/>])/gs, msg: "<Tabs more>（无对应实现）" },
  { re: /<Breadcrumb\b[^<]*?\bmenu\s*=/gs, msg: "<Breadcrumb menu>（面包屑禁下拉）" },
  { re: /<InputNumber\b[^<]*?\bsuffix\s*=/gs, msg: "<InputNumber suffix>（Input 搜索框 suffix 不受影响）" },
  { re: /<InputNumber\b[^<]*?\b(?:controls|formatter|parser|size)\s*=/gs, msg: "<InputNumber controls/formatter/parser/size>" },
  { re: /<Select\b[^<]*?\bfieldNames\s*=/gs, msg: "<Select fieldNames>" },
  { re: /<Tree\b[^<]*?\bfieldNames\s*=/gs, msg: "<Tree fieldNames>（字段固定 id/text）" },
  { re: /<TreeSelect\b[^<]*?\bfieldNames\s*=/gs, msg: "<TreeSelect fieldNames>" },
  { re: /<(?:Cascader|TreeSelect)\b[^<]*?\b(?:virtual|listHeight)\s*=/gs, msg: "<Cascader/TreeSelect virtual/listHeight>" },
  { re: /<Slider\b[^<]*?\b(?:marks|tooltip|vertical|reverse|step)\s*=/gs, msg: "<Slider marks/tooltip/vertical/reverse/step>" },
  { re: /<Switch\b[^<]*?\bonClick\s*=/gs, msg: "<Switch onClick>（用 onChange）" },
  { re: /<Table\b[^<]*?\b(?:summary|rowClassName)\s*=/gs, msg: "<Table summary/rowClassName>" },
  { re: /<Table\b[^<]*?\bsticky(?=\s*=[^=]|[\s/>])/gs, msg: "<Table sticky>" },
  { re: /<Drawer\b[^<]*?\bfooter\s*=/gs, msg: "<Drawer footer>（footer 区块自写）" },
  { re: /<Empty\b[^<]*?\bimage\s*=/gs, msg: "<Empty image>（统一 ./public/uploads/empty.svg）" },
  { re: /<(?:Spin|Steps)\b[^<]*?\b(?:percent|initial)\s*=/gs, msg: "<Spin/Steps percent/initial>" },
  { re: /<Carousel\b[^<]*?\b(?:effect|easing)\s*=/gs, msg: "<Carousel effect/easing>" },
  // ↓ 依据 spec（人工刷新版）Don't 追加
  { re: /<Badge\b[^<]*?\b(?:status|color|size|title)\s*=/gs, msg: "<Badge status/color/size/title>（Badge 只用默认形态，其他用原生 HTML + CSS）" },
  { re: /<(?:Radio|Pagination|Drawer)\b[^<]*?\bsize\s*=/gs, msg: "<Radio/Pagination/Drawer size>（不设尺寸；Drawer 用数字 width/height）" },
  { re: /<(?:Switch|Segmented|Tabs)\b[^<]*?\bsize\s*=\s*["'](?:small|large)["']/gs, msg: "<Switch/Segmented/Tabs size=small|large>（只用默认档）" },
  { re: /<(?:Button|Select|Drawer)\b[^<]*?\bloading(?=\s*=[^=]|[\s/>])/gs, msg: "<Button/Select/Drawer loading>（加载反馈用业务 state 驱动）" },
  { re: /<Drawer\b[^<]*?\bextra\s*=/gs, msg: "<Drawer extra>（右上角操作区自写）" },
  { re: /<Button\b[^<]*?\b(?:href|target)\s*=/gs, msg: "<Button href/target>（链接式操作用 <a> + var(--interactive-link)）" },
  { re: /<(?:Checkbox|RadioGroup|Radio)\b[^<]*?\bname\s*=/gs, msg: "<Checkbox/Radio name>（label 关联用 id + htmlFor）" },
  { re: /<Input\b[^<]*?\bshowSearch(?=\s*=[^=]|[\s/>])/gs, msg: "<Input showSearch>（showSearch 属于 Select）" },
  { re: /<Input\.TextArea\b[^<]*?\b(?:size|onResize)\s*=/gs, msg: "<Input.TextArea size/onResize>（TextArea 不设尺寸）" },
  { re: /<(?:DatePicker|TimePicker)\b[^<]*?\b(?:allowClear|open|onOpenChange|order|placement|mode|variant|presets|onSelect|suffixIcon|separator|ranges)(?=\s*=[^=]|[\s/>])/gs, msg: "<DatePicker/TimePicker 禁设项>（allowClear/open/order/placement/mode/variant/presets/onSelect/suffixIcon/separator/ranges；allowClear 仅 Input 搜索框可用）" },
  { re: /<(?:Input|Select|Divider)\b[^<]*?\bvariant\s*=/gs, msg: "<Input/Select/Divider variant>（不设 variant）" },
  { re: /<Dropdown\b[^<]*?\b(?:open|onOpenChange|arrow|autoFocus)(?=\s*=[^=]|[\s/>])/gs, msg: "<Dropdown open/onOpenChange/arrow/autoFocus>（展开与箭头用默认行为）" },
  { re: /<Dropdown\b[^<]*?\bplacement\s*=\s*["'](?:topCenter|bottomCenter|left|right)["']/gs, msg: "<Dropdown placement 四枚举禁用>（选不会溢出的角位）" },
  { re: /<(?:Popover|Tooltip)\b[^<]*?\b(?:open|onOpenChange|zIndex|fresh)(?=\s*=[^=]|[\s/>])/gs, msg: "<Popover/Tooltip open/zIndex/fresh>（展开状态由内部管理）" },
  { re: /<Tooltip\b[^<]*?\bcolor\s*=/gs, msg: "<Tooltip color>（提示底色用默认）" },
  { re: /<Spin\b[^<]*?\bdelay\s*=/gs, msg: "<Spin delay>（不支持延迟显示）" },
  { re: /<Segmented\b[^<]*?\b(?:vertical|block)(?=\s*=[^=]|[\s/>])/gs, msg: "<Segmented vertical/block>（竖向/块状用原生 HTML + CSS）" },
  { re: /<Pagination\b[^<]*?\b(?:align|simple)\s*=/gs, msg: "<Pagination align/simple>（不设对齐与简易形态）" },
  { re: /<Slider\b[^<]*?\bincluded\s*=/gs, msg: "<Slider included>（不设分段包含逻辑）" },
  { re: /<TreeSelect\b[^<]*?\b(?:maxTagCount|maxTagPlaceholder|treeNodeFilterProp|suffixIcon|notFoundContent)\s*=/gs, msg: "<TreeSelect maxTagCount 系列禁设>" },
  { re: /<(?:Tree|Table|Menu)\b[^<]*?\bexpandIcon\s*=/gs, msg: "<Tree/Table/Menu expandIcon>（展开图标不定制）" },
  { re: /<Tabs\b[^<]*?\b(?:centered|tabBarGutter|animated|indicator|ghost|keyboard)(?=\s*=[^=]|[\s/>])/gs, msg: "<Tabs centered/tabBarGutter/animated/indicator/ghost/keyboard>" },
  { re: /<Tag\b[^<]*?\b(?:closable|className\s*=\s*\{)/gs, msg: "<Tag closable / className 插值>（可关闭标签用原生 HTML + CSS；颜色一律 color prop）" },
  { re: /<Table\b[^<]*?\b(?:title|footer)\s*=/gs, msg: "<Table title/footer>（表格头尾工具区自写）" },
  { re: /<(?:Pagination|Table)\b[^<]*?\bresponsive(?=\s*=[^=]|[\s/>])/gs, msg: "<Pagination/Table responsive>" },
  { re: /<(?:Checkbox|Rate|Switch|Slider|Drawer|Dropdown|InputNumber)\b[^<]*?\bautoFocus(?=\s*=[^=]|[\s/>])/gs, msg: "<autoFocus>（不自动聚焦）" },
  { re: /<(?:Button|Tabs)\b[^<]*?\bghost(?=\s*=[^=]|[\s/>])/gs, msg: "<Button/Tabs ghost>（幽灵形态禁用）" },
  { re: /<(?:Drawer|Tabs|Slider|InputNumber)\b[^<]*?\bkeyboard(?=\s*=[^=]|[\s/>])/gs, msg: "<keyboard>（键盘行为用默认）" },
  { re: /<Divider\b[^<]*?\bplain(?=\s*=[^=]|[\s/>])/gs, msg: "<Divider plain>（不设纯文字形态）" },
];
for (const mod of modules) {
  for (const { re, msg } of SCOPED_BANNED) {
    if (re.test(mod.code)) propBannedHits.push(`${mod.label}: ${msg}`);
  }
}
// --- Required explicit props（eview 默认值反向坑：依赖默认值 → 迁移后静默 bug） ---
const REQUIRED_PROPS = [
  { tag: "Carousel", prop: "arrows", why: "必须显式 arrows={false}，不依赖默认值" },
  { tag: "Steps", prop: "labelPlacement", why: "必须显式 labelPlacement=\"horizontal\"" },
  { tag: "Modal", prop: "centered", why: "必须设置 centered 使弹窗垂直居中" },
  { tag: "Spin", prop: "size", why: "必须按场景显式传 size（small/default/large 三档）" },
  { tag: "Table", prop: "sortDirections", why: "必须显式 sortDirections={[\u0022ascend\u0022, \u0022descend\u0022, \u0022ascend\u0022]}" },
  { tag: "Table", prop: "showSorterTooltip", why: "必须显式 showSorterTooltip={false}" },
  { tag: "Pagination", prop: "showTotal", why: "必须设置 showTotal 显示总记录数" },
  { tag: "InputNumber", prop: "mode", why: "必须 mode=\u0022spinner\u0022 形态" },
  // 待转换侧确认后启用（写入的是 antd 不存在的 prop，靠 umd-to-eview 消费）：
  // { tag: "Tabs", prop: "draggable", why: "eview Tab draggable 默认 true" },
  // { tag: "Tree", prop: "enableMultiSelect", why: "eview Tree 默认 true，单选树迁移后行为反转" },
];
for (const mod of modules) {
  for (const { tag, prop, why } of REQUIRED_PROPS) {
    const missRe = new RegExp(`<${tag}\\b(?![^<]*?\\b${prop}\\b)`);
    if (missRe.test(mod.code)) propBannedHits.push(`${mod.label}: <${tag}> 必须显式声明 ${prop} — ${why}`);
  }
}
if (propBannedHits.length) {
  console.error("FAIL  禁用的 antd 属性/用法 — 需要该功能时用原生 HTML + CSS 自行实现（详见对应组件 spec 的 Don't）:");
  for (const h of [...new Set(propBannedHits)]) console.error(`  ${h}`);
  process.exit(1);
}

// --- Icon size format check: must be rem string, not number ---
const iconSizeWarnings = [];
for (const mod of modules) {
  const sizeNumRe = /<Icon\b[^<]*?\bsize=\{(\d+(?:\.\d+)?)\}/gs;
  let ism;
  while ((ism = sizeNumRe.exec(mod.code)) !== null) {
    const px = parseFloat(ism[1]);
    const rem = `${parseFloat((px / 16).toFixed(4))}rem`;
    iconSizeWarnings.push(`  ${mod.label}: size={${px}} → use size="${rem}"`);
  }
}
if (iconSizeWarnings.length) {
  console.log("WARN  Icon size should be rem string, not number:");
  console.log(iconSizeWarnings.join("\n"));
}

// --- Icon color format check: 6-digit hex only (icon-plus matches by hex) ---
const iconColorWarnings = [];
for (const mod of modules) {
  const colorRe = /<Icon\b[^<]*?\bcolor=("(?<v>[^"]*)"|\{'(?<s>[^']*)'\})/gs;
  let icm;
  while ((icm = colorRe.exec(mod.code)) !== null) {
    const val = icm.groups.v ?? icm.groups.s;
    if (!/^#[0-9a-fA-F]{6}$/.test(val)) {
      iconColorWarnings.push(`  ${mod.label}: color="${val}" → use 6-digit hex like "#0067D1"`);
    }
  }
}
if (iconColorWarnings.length) {
  console.log("WARN  Icon color must be 6-digit hex (rgba/rgb/8-digit hex silently mismatch in icon-plus):");
  console.log(iconColorWarnings.join("\n"));
}

// --- Lucide icon validation & SVG file generation ---
// 为每个用到的 Lucide 图标名生成实体 SVG 文件到 {dir}/public/uploads/icons/
// 同时构建 data URI 映射表（注入 icon.jsx，解决 file:// 下 CSS mask-image 被 CORS 阻止的问题）
const lucideRaw = JSON.parse(await readFile(LUCIDE_JSON, "utf8"));
const nonLucideNames = [];
const generatedIcons = [];
const iconDataEntries = []; // "name" → "data:image/svg+xml;base64,..." (for CSS mask)
const iconsDir = resolve(ROOT, "public", "uploads", "icons");
mkdirSync(iconsDir, { recursive: true });
for (const [kebab, usages] of [...iconRefs.entries()].sort()) {
  const nodes = lucideRaw[kebab];
  if (!nodes) {
    nonLucideNames.push(`  ${kebab}  <- used in ${[...usages].join(", ")}`);
    continue;
  }
  // 生成 SVG 文件（stroke=currentColor，颜色由 CSS mask 的 background-color 提供）
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${nodes
    .map(([tag, attrs]) => {
      const attrStr = Object.entries(attrs || {})
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      return `<${tag}${attrStr ? " " + attrStr : ""}/>`;
    })
    .join("")}</svg>`;
  writeFileSync(join(iconsDir, `${kebab}.svg`), svgContent, "utf8");
  generatedIcons.push(kebab);
  // 构建 data URI（base64 编码，嵌入 CSS mask 的 url() 中，绕过 file:// CORS 限制）
  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svgContent).toString("base64")}`;
  iconDataEntries.push(`${JSON.stringify(kebab)}: ${JSON.stringify(dataUri)}`);
}
if (nonLucideNames.length) {
  console.log("WARN  Icon names not found in Lucide:");
  console.log(nonLucideNames.join("\n"));
  console.log("Keep them only if the user explicitly requested these names; otherwise pick valid names from https://lucide.dev/icons");
}
// 注入 data URI 映射表到 icon.jsx 的 prelude
const iconDataPrelude = iconDataEntries.length
  ? `  var ICON_DATA = {\n    ${iconDataEntries.join(",\n    ")},\n  };`
  : "  var ICON_DATA = {};";
const iconMod = modules.find((m) => m.label === "public/shared/icon.jsx");
if (iconMod) iconMod.prelude = iconDataPrelude;

// --- CSS collection: token vars (base/light/dark) + component css ---
function rewriteCssUrls(css) {
  // 样式文件位于 public/style/,字体位于 public/font/ — 内联后 url 相对于
  // 脚手架根部的 HTML 解析。剥掉 "../" 但保留引号。
  return css.replace(/url\((\s*)(["']?)\.\.\/(font|library|icons)\//g, "url($1$2public/$3/");
}

const cssParts = [];
for (const f of STYLE_FILES) cssParts.push(rewriteCssUrls((await readFile(f, "utf8")).replace(/^\uFEFF/, "")));
for (const css of cssFiles) cssParts.push((await readFile(css, "utf8")).replace(/^\uFEFF/, ""));

// --- CSS lint: validate component css against the defined token set ---
function extractDefinedVars(css) {
  const names = new Set();
  const re = /(--[a-zA-Z0-9-]+)\s*:/g;
  let m;
  while ((m = re.exec(css)) !== null) names.add(m[1]);
  return names;
}

const definedVars = new Set();
for (const f of STYLE_FILES) extractDefinedVars(await readFile(f, "utf8")).forEach((n) => definedVars.add(n));
for (const css of cssFiles) extractDefinedVars(await readFile(css, "utf8")).forEach((n) => definedVars.add(n));

const cssLintErrors = [];
const cssLintWarnings = [];
for (const css of cssFiles) {
  const label = css.slice(ROOT.length + 1).replace(/\\/g, "/");
  const content = await readFile(css, "utf8");
  content.split("\n").forEach((line, idx) => {
    const at = `${label}:${idx + 1}`;
    const bare = line.replace(/\/\*.*?\*\//g, "");
    if (/^\s*(:root|\.dark)\s*\{/.test(bare)) {
      cssLintErrors.push(`${at}: component CSS must NOT define :root or .dark blocks`);
    }
    let vm;
    const varRe = /var\((--[a-zA-Z0-9-]+)/g;
    while ((vm = varRe.exec(bare)) !== null) {
      if (!definedVars.has(vm[1])) cssLintErrors.push(`${at}: unknown token var(${vm[1]})`);
    }
    if (/#[0-9a-fA-F]{3,8}\b/.test(bare)) {
      cssLintWarnings.push(`${at}: hardcoded hex color — prefer theme-layer tokens (intentional values are fine)`);
    }
  });
}
if (cssLintErrors.length) {
  console.error("FAIL  CSS lint errors:");
  for (const e of cssLintErrors) console.error(`  ${e}`);
  console.error("Fix :root/.dark blocks or unknown tokens — see references/design_system.md.");
  process.exit(1);
}
if (cssLintWarnings.length) {
  console.log("WARN  hardcoded hex colors (fine if intentional, prefer tokens otherwise):");
  for (const w of cssLintWarnings) console.log(`  ${w}`);
}

const jsBody = modules.map(wrapModule).join("\n\n");
const script = [
  "var __export = {};",
  jsBody,
  "/* ===== render ===== */",
  'const root = ReactDOM.createRoot(document.getElementById("root"));',
  `root.render(React.createElement(__export.${entryDefault}));`,
].join("\n");

if (script.includes("</script>")) {
  throw new Error("Module code contains </script>, cannot inline into HTML");
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ICT页面</title>
<!-- 1. Core Libraries (local UMD) -->
<script src="./public/library/react.production.min.js"></script>
<script src="./public/library/react-dom.production.min.js"></script>
<script src="./public/library/dayjs.min.js"></script>
<!-- 2. UI Components (local UMD, antd 内置图标随包携带) -->
<script src="./public/library/antd.min.js"></script>
<!-- 3. Charts (local UMD, echarts → hui-charts 全局 HUICharts) -->
<script src="./public/library/echarts.min.js"></script>
<script src="./public/library/hui-charts.umd.js"></script>
<!-- 4. react-intl (offline, exposes ReactIntl) -->
<script src="./public/library/react-intl.umd.js"></script>
<!-- 5. Babel Transpiler (local) -->
<script src="./public/library/babel.min.js"></script>
<!-- 6. 五层 CSS(base → light → theme → dark → ant 组件换肤层)内联 -->
<style>
${cssParts.join("\n\n")}
</style>
<!-- 7. Base styles -->
<style>
body, html { margin: 0; padding: 0; height: 100%; font-family: var(--font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif); }
#root { height: 100%; }
</style>
</head>
<body>
<div id="root">Loading...</div>
<script>
// 注册 classic JSX 运行时 preset(新版 babel-standalone 默认 automatic,
// 产出的 import "react/jsx-runtime" 无法在经典脚本中执行)
Babel.registerPreset("react-classic", {
  presets: [[Babel.availablePresets["react"], { runtime: "classic" }]],
});
</script>
<script type="text/babel" data-presets="react-classic">
${script}
</script>
</body>
</html>
`;

await writeFile(OUT, html, "utf8");
console.log(`OK  ${OUT}`);
console.log(`    modules (${modules.length}): ${modules.map((m) => m.label).join(", ")}`);
console.log(`    css     (${cssFiles.length + STYLE_FILES.length}): style/(base,light,theme,dark,ant) + ${cssFiles.map((c) => c.slice(ROOT.length + 1).replace(/\\/g, "/")).join(", ")}`);
console.log(`    icons   (${generatedIcons.length}): ${generatedIcons.join(", ") || "none"} → public/uploads/icons/`);
console.log(`    entry   : __export.${entryDefault}`);
