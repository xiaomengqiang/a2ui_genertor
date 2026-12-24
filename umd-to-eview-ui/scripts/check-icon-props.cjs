#!/usr/bin/env node
/**
 * check-icon-props.cjs — 图标 prop 裸路径/裸名赋值检查（advisory）
 *
 * 对应 SKILL.md 硬约束 8 与 components/Icon.md「第二类 2×2 矩阵」：
 * eview-ui 组件的 string 型 icon prop（leftIcon/rightIcon/iconUrl/iconLeaf/icon/...）
 * 应收 base64 字符串（由 useIcon(src,{type?,color?,size}) 返回），ReactNode 型 icon prop
 * （Menu.SubMenu.icon/Timeline.dot 等）应收 <Icon> 元素。两类都不应收**裸路径字符串**或**裸 ic_ 名**。
 *
 * 裸路径/裸名的危害（lucide 尤甚）：lucide 平 SVG 用 stroke="currentColor"，string 型 prop
 * 内部渲染成隔离 <img src=path> / background-image:url(path)，currentColor 在隔离文档解析成黑色 →
 * 暗色主题下黑底黑图标不可见、不跟随主题、不可控色（正是 fallbackRecolor 修复要消灭的现象）。
 * 故 string 型 lucide 位必须 useIcon(path) 烘色成 base64；IconPlus 名必须 useIcon(name) 烘焙成 base64。
 *
 * 检查项（均 advisory，须在 result 的 advisoryReviews.iconProps 逐条回应）：
 *   ICON_PROP_BARE_SRC  已知 icon prop 被赋**裸字符串字面量**（="..." 或 ={"..."}），且字符串
 *                       形似图标 src（含 .svg/.png/.jpg/.gif 扩展名、/uploads/、/icons/、ic_ 前缀、
 *                       以 / 或 . 开头的路径）——应改为 useIcon(src,{type?,color?,size})（string 型）
 *                       或 <Icon src=.../>（ReactNode 型）。
 *                       不报 {useIcon(...)} / {<Icon/>} / {变量} / 裸 base64 data: 字符串（这些是合法形态）。
 *
 * 设计说明：
 *   - 只扫 JSX 属性赋值（propName=），不扫对象字面量（propName:）——= 是 JSX 属性语法，对象用 :，
 *     天然区分；options[].icon 等数组字段的对象字面量形态本检查不覆盖（advisory 不阻断，可后续扩）。
 *   - prop 名取 components/Icon.md 组件分类表的 icon prop 全集（string 型 + ReactNode 型）。
 *   - 裸字符串需形似图标 src 才报，降低 icon="非图标文本" 的误报；leftIcon/rightIcon/iconUrl 等
 *     专有名本身足够特化，裸字符串即可疑，但仍按 src 形态过滤以零误报。
 *   - 跳过 src/shared/Icon（图标核心模块内部有路径/URL 字符串，非业务违规对象）。
 *
 * 用法：
 *   node check-icon-props.cjs <目标工程根>          # advisory，退出码 0
 *   node check-icon-props.cjs <目标工程根> --strict # 有 advisory exit 1
 *
 * 退出码：0=通过/仅 advisory，1=--strict 下有 advisory，2=用法错误。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const EXTS = new Set(['.js', '.jsx', '.ts', '.tsx']);

// 已知 icon prop 全集（components/Icon.md 组件分类表）
// string 型：leftIcon/rightIcon/iconUrl/iconLeaf/... + 通用 icon
// ReactNode 型：Menu.SubMenu.icon/MenuItem.icon/PopUpMenu.icon/Timeline.dot —— 裸字符串同样错
const ICON_PROPS = [
  'leftIcon', 'rightIcon',
  'leftHoverIcon', 'leftDisabledIcon', 'rightHoverIcon', 'rightDisabledIcon',
  'iconUrl', 'hoverIconUrl',
  'iconLeaf', 'iconLeafArr', 'iconExpanded', 'iconCollapsed',
  'splitIcon', 'customIcon', 'headerIcon', 'activeIcon', 'iconActive',
  'icon', 'dot',
];

// 形似图标 src 的裸字符串（路径 / IconPlus 名）
function isIconSrcString(s) {
  if (!s) return false;
  return /\.(svg|png|jpe?g|gif)\b/i.test(s)   // 文件扩展名
    || /\/uploads\//i.test(s)                 // lucide 路径常含 /uploads/
    || /\/icons\//i.test(s)                   // /icons/ 目录
    || /^ic_/.test(s)                         // IconPlus 名（ic_<domain>_<rest>）
    || /^[./]/.test(s);                       // 相对 ./ 或绝对 / 路径起点
}

function walk(dir, root, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    if (ent.name === 'dist' || ent.name === 'build') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const rel = path.relative(root, full).replace(/\\/g, '/');
      if (rel === 'src/shared/Icon') continue;   // 图标核心模块，非业务违规对象
      walk(full, root, out);
    } else if (EXTS.has(path.extname(ent.name))) out.push(full);
  }
  return out;
}

// 去注释（块注释清空、行注释剔除），避免注释里的 prop="..." 误报
function stripComments(text) {
  let out = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  out = out.replace(/(^|[^:'"])\/\/[^\n]*/g, (m, p1) => p1);
  return out;
}

// 为单个 prop 构建属性赋值正则：propName = "..." | '...' | { "..." } | { '...' }
// 只匹配裸字符串字面量；{useIcon(...)} / {<Icon/>} / {变量} / {<...>} 均不匹配（合法形态不报）
function buildPropRe(propName) {
  // \b 防止 icon 匹配到 iconUrl/iconLeaf 等（icon 后接非词字符才算是独立 icon）
  const name = propName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    '\\b' + name + '\\s*=\\s*(?:'
    + '"([^"]*)"'               // 1: ="..."
    + "|'([^']*)'"              // 2: ='...'
    + '|\\{\\s*"([^"]*)"\\s*\\}' // 3: ={"..."}
    + "|\\{\\s*'([^']*)'\\s*\\}" // 4: ={'...'}
    + ')',
    'g'
  );
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const rootIdx = args.findIndex((a) => !a.startsWith('--'));
  const root = rootIdx >= 0 ? path.resolve(args[rootIdx]) : process.cwd();
  const srcDir = path.join(root, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error(`[check-icon-props] 找不到 ${srcDir}，用法: node check-icon-props.cjs <目标工程根>`);
    process.exit(2);
  }

  const files = walk(srcDir, root, []);
  const advisories = [];

  // 预编译每个 prop 的正则
  const propRes = ICON_PROPS.map((p) => ({ prop: p, re: buildPropRe(p) }));

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    // 快筛：文件无任何 icon prop 名 + = 时跳过（减少正则全量执行）
    if (!ICON_PROPS.some((p) => new RegExp('\\b' + p + '\\s*=').test(raw))) continue;
    const text = stripComments(raw);
    const rel = path.relative(root, file);

    for (const { prop, re } of propRes) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        // 4 个捕获组对应 4 种形态，取非 undefined 者
        const val = m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4];
        if (!isIconSrcString(val)) continue;
        const line = lineOf(text, m.index);
        const isPath = /\.(svg|png|jpe?g|gif)\b/i.test(val) || /\/uploads\//i.test(val) || /\/icons\//i.test(val) || /^[./]/.test(val);
        const shown = val.length > 60 ? val.slice(0, 60) + '…' : val;
        advisories.push({
          file: rel, line, code: 'ICON_PROP_BARE_SRC',
          detail: `${prop}="${shown}" —— 裸${isPath ? '路径' : 'IconPlus 名'}赋给 icon prop：string 型应 useIcon("${shown}", {type?, color?, size})（烘色/烘焙成 base64，暗色跟随主题、不再黑）；ReactNode 型应 <Icon src="${shown}"/>（裸值在隔离 <img> 里 currentColor 解析成黑色，暗色不可见、不跟随主题、不可控色）`,
        });
      }
    }
  }

  // ---- 报告 ----
  console.log('[check-icon-props] 图标 prop 裸路径/裸名赋值检查报告');
  console.log(`  扫描范围: ${srcDir}（${files.length} 个文件，已跳过 node_modules/dist/build/.开头 + src/shared/Icon）`);

  if (advisories.length === 0) {
    console.log('\n结论: PASS — icon prop 无裸路径/裸名赋值。');
    process.exit(0);
  }

  console.log(`\n【advisory — 须逐条回应（result 的 advisoryReviews.iconProps）】${advisories.length} 处：`);
  for (const v of advisories) {
    console.log(`  - ${v.file}:${v.line}  [${v.code}] ${v.detail}`);
  }
  console.log('\n  修复指引：string 型 icon prop 改 useIcon(src,{type?,color?,size})（lucide 传路径、IconPlus 传 ic_ 名）；');
  console.log('  ReactNode 型 icon prop 改 <Icon src=... type?/>。详见 components/Icon.md「第二类 2×2 矩阵」+ SKILL.md 硬约束 8。');

  if (strict) process.exit(1);
  process.exit(0);
}

main();
