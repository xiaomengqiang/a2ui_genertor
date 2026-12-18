#!/usr/bin/env node

// build-migration-plan.cjs
// Automated Step 5（本 skill 步骤 5：生成迁移计划）:
// Reads .umd-conversion.json (antdComponents) + references/component-mapping.md（本 skill 自带）,
// generates enriched migrationPlan (full keyDiffs + importPath + shellComponent + ref),
// plus globalRef (static spelling anomalies + callback signatures).
// Writes back to .umd-conversion.json — 步骤 6 的替换子 agent 读它
// and can skip reading component-mapping.md + component docs for A-class components.
//
// Usage:
//   node build-migration-plan.cjs <target-project-root>

const fs = require('fs');
const path = require('path');

const targetRoot = process.argv[2];

if (!targetRoot) {
  console.error('[build-migration-plan] 用法: node build-migration-plan.cjs <target-project-root>');
  process.exit(1);
}

const handoffPath = path.join(targetRoot, '.umd-conversion.json');
if (!fs.existsSync(handoffPath)) {
  console.error(`[build-migration-plan] 找不到 .umd-conversion.json: ${handoffPath}`);
  process.exit(1);
}

// 映射表在本 skill 的 references/ 下（合并前曾跨 skill 查找，现固定为同目录）
const mappingPath = path.join(__dirname, '..', 'references', 'component-mapping.md');
if (!fs.existsSync(mappingPath)) {
  console.error(`[build-migration-plan] 找不到 component-mapping.md: ${mappingPath}`);
  process.exit(1);
}
const mappingText = fs.readFileSync(mappingPath, 'utf8');
const handoff = JSON.parse(fs.readFileSync(handoffPath, 'utf8'));

// scaffold 包壳组件硬编码清单（兜底：部分包壳在 mapping table keyDiffs 里没有 @/shared/ 字样，
// 需硬编码检测。其余包壳都能从 keyDiffs 的 @/shared/<X> 自动检测）
const SHELL_COMPONENTS = [
  'Select', 'TextField', 'InputSelect', 'MultipleSelect', 'SearchInput', 'TextArea',
  'Tag', 'DatePicker', 'Spinner', 'Cascader', 'TreeSelector', 'IPInput', 'TimePicker',
  'Crumbs', 'Accordion', 'Timeline', 'Table', 'DragInput',
];

// ========== 1. Parse component-mapping.md into lookup table ==========

function parseMappingTable(text) {
  const lookup = {};
  let currentSection = '';

  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (trimmed.startsWith('## ')) {
      // 「## 附表一/附表二」（文末拼写异常/回调签名速查表）不是组件映射表，
      // 标记为 __appendix__，其表格行不进 lookup（防止 onChange/onChange 等垃圾行污染组件索引）
      currentSection = /^## 附表/.test(trimmed) ? '__appendix__' : trimmed.replace(/^##\s+/, '');
      continue;
    }

    if (currentSection === '__appendix__') continue;
    if (!trimmed.startsWith('|')) continue;
    if (/^[\s|_-]+$/.test(trimmed)) continue;

    const cells = trimmed.split('|').slice(1, -1).map(c => c.trim());
    if (cells.length < 3) continue;

    const antdRaw = cells[0].replace(/`/g, '').trim();
    const eviewRaw = cells[1].replace(/`/g, '').trim();
    const keyDiffs = cells[2].replace(/`/g, '').trim();

    if (!antdRaw || antdRaw === 'antd' || /^[-]+$/.test(antdRaw)) continue;
    if (antdRaw.startsWith('@ant-design')) continue;

    const baseNameMatch = antdRaw.match(/^([A-Za-z][\w]*)/);
    if (!baseNameMatch) continue;
    const baseName = baseNameMatch[1];

    const eviewName = extractEviewName(eviewRaw);
    const category = determineCategory(baseName, eviewName, eviewRaw);
    const importPath = determineImportPath(category, eviewName, keyDiffs);
    const ref = determineRef(category, eviewName, keyDiffs);
    const shellComponent = isShellComponent(eviewName, keyDiffs);

    const entry = {
      antdPattern: antdRaw,
      baseName,
      eviewRaw,
      eviewName,
      category,
      importPath,
      shellComponent,
      keyDiffs,
      ref,
      section: currentSection,
    };

    if (!lookup[baseName]) lookup[baseName] = [];
    lookup[baseName].push(entry);
    // 额外用完整 antdPattern（如 Checkbox.Group / Radio.Group）建索引：
    // extract-umd.cjs 扫描 <Checkbox.Group> JSX 用法记入 antdComponents 的完整 key，
    // 主循环先按完整 pattern 精确匹配，命中 Checkbox.Group 行（eview=CheckboxGroup）而非
    // 回退到 baseName=Checkbox 命中 Checkbox 行（避免 .Group 用法被当普通 Checkbox）
    if (antdRaw.includes('.')) {
      if (!lookup[antdRaw]) lookup[antdRaw] = [];
      lookup[antdRaw].push(entry);
    }
  }

  return lookup;
}

function extractEviewName(eviewRaw) {
  // If starts with a component name (capitalized word), use it
  // (handles "Cascader（@/shared/Cascader 手写）" where 手写 is a description, not B-class)
  const startMatch = eviewRaw.match(/^([A-Z][A-Za-z0-9]+)/);
  if (startMatch) return startMatch[1];
  // If contains 手写 and doesn't start with a component, it's B class
  if (eviewRaw.includes('手写')) return '手写';
  // Try to find any component name elsewhere
  const m = eviewRaw.match(/\b([A-Z][A-Za-z0-9]+)\b/);
  return m ? m[1] : null;
}

function determineCategory(baseName, eviewName, eviewRaw) {
  if (eviewName === '手写' || !eviewName) return 'B';
  return 'A';
}

function isShellComponent(eviewName, keyDiffs) {
  if (!eviewName) return false;
  if (/@\/shared\//.test(keyDiffs)) return true;
  if (SHELL_COMPONENTS.includes(eviewName)) return true;
  return false;
}

function determineImportPath(category, eviewName, keyDiffs) {
  const shellMatch = keyDiffs.match(/@\/shared\/(\w+)/);
  if (shellMatch) return `@/shared/${shellMatch[1]}`;
  if (SHELL_COMPONENTS.includes(eviewName)) return `@/shared/${eviewName}`;
  if (category === 'B') return null;
  if (eviewName && category !== 'B') return `@nce/eview-react/${eviewName}`;
  return null;
}

// eviewName → ref 文件覆盖：部分组件无独立 .md，文档收在另一组件页下
// CheckboxGroup 收在 Checkbox.md、RadioGroup 收在 Radio.md（独立 .md 留待后续）
const REF_OVERRIDE = {
  CheckboxGroup: 'components/Checkbox.md',
  RadioGroup: 'components/Radio.md',
};

// 多形态组件分流决策表：importPath 仅给默认形态，LLM 步骤 2 须按调用点 props 分流。
// Select 是最易错的——eview Select 不支持搜索（无 showSearch/searchable），showSearch 形态须转
// InputSelect onlySelect、multiple 形态须转 MultipleSelect。若一律按 importPath(@/shared/Select)
// 转 Select，会把 showSearch/multiple 形态的 placeholder 误转 defaultLabel、丢 onlySelect/searchable。
const SELECT_DISPATCH = {
  Select: '⚠️【Select 多形态分流——按调用点 mode/showSearch 判定，importPath=@/shared/Select 仅默认形态①】'
    + '① 无 mode/showSearch → Select(@/shared/Select)+placeholder→defaultLabel+onChange(value,oldValue,text,oldText,event)五参；'
    + '② showSearch(无mode) → InputSelect onlySelect=true(@/shared/InputSelect)+placeholder保留+onChange(value,oldValue)两参+删showSearch/filterOption；'
    + '③ mode="multiple" → MultipleSelect(@/shared/MultipleSelect)+placeholder保留+value数组+onChange(value[],changeValue[],event)三参+showSearch→searchable+maxTagCount→displayItems+allowClear→enableCloseIcon；'
    + '④ mode="tags" → MultipleSelect(同③，新建标签能力丢失需业务自理)；'
    + '⑤ AutoComplete → InputSelect 不传onlySelect(@/shared/InputSelect)+placeholder保留+onInputEnter。'
    + 'placeholder去向：Select→defaultLabel；InputSelect/MultipleSelect→placeholder(保留)',
};

function determineRef(category, eviewName, keyDiffs) {
  if (category === 'A') return REF_OVERRIDE[eviewName] || `components/${eviewName}.md`;
  if (category === 'B') {
    const sectionMatch = keyDiffs.match(/§(\d+)/);
    if (sectionMatch) return `handwrite-templates.md §${sectionMatch[1]}`;
    return 'handwrite-templates.md';
  }
  return null;
}

const lookup = parseMappingTable(mappingText);

// ========== 2. Build migrationPlan from antdComponents ==========

const antdComponents = handoff.antdComponents || {};
const migrationPlan = [];
const unmatched = [];

// 步骤 3 已删除的 Provider 体系组件（硬约束 #2：antd ConfigProvider 在 app.jsx 删除，
// eview-react ConfigProvider 由 scaffold main.jsx 预设），不纳入迁移清单
const SKIP_COMPONENTS = new Set(['ConfigProvider']);

for (const [antdName, files] of Object.entries(antdComponents)) {
  if (SKIP_COMPONENTS.has(antdName)) continue;
  // 先按完整 pattern 精确匹配（Checkbox.Group / Radio.Group），再回退 baseName（Checkbox / Radio）
  let rows = lookup[antdName] || [];
  if (rows.length === 0) {
    const base = antdName.match(/^([A-Za-z][\w]*)/);
    if (base) rows = lookup[base[1]] || [];
  }

  if (rows.length === 0) {
    unmatched.push(antdName);
    migrationPlan.push({
      antd: antdName,
      category: 'unknown',
      eview: null,
      importPath: null,
      shellComponent: false,
      keyDiffs: '未在 component-mapping.md 中找到映射，需人工评估',
      ref: null,
      files,
    });
    continue;
  }

  const primaryRow =
    // 选择优先级（防行序脆弱 + 防成员形态行污染基础行）：
    // ① antdPattern 与 antdName 完全一致的行（如 'Radio' → Radio 行，不被 Radio.Button/Radio.Group 行污染）
    // ② 无 '.' 成员形态的普通行（基础行）
    // ③ 首个 A 类行 → ④ 首行
    rows.find(r => r.antdPattern === antdName && r.eviewName && r.eviewName !== '手写') ||
    rows.find(r => !r.antdPattern.includes('.') && r.eviewName && r.eviewName !== '手写') ||
    rows.find(r => r.eviewName && r.eviewName !== '手写') ||
    rows[0];

  const allKeyDiffs = rows
    .map((r, i) => rows.length > 1 ? `[${r.antdPattern}] ${r.keyDiffs}` : r.keyDiffs)
    .join(' | ');

  // 多形态组件（如 Select）：前置分流决策表。importPath 仅默认形态，LLM 须按调用点 props 分流
  const dispatchPrefix = SELECT_DISPATCH[antdName] ? SELECT_DISPATCH[antdName] + ' | ' : '';

  const importPaths = [...new Set(rows.map(r => r.importPath).filter(Boolean))];
  const shellFlags = [...new Set(rows.map(r => r.shellComponent).filter(Boolean))];

  migrationPlan.push({
    antd: antdName,
    category: primaryRow.category,
    eview: primaryRow.eviewName,
    // importPath 以 primaryRow 为准（不取 rows[0]），防映射表行序变化导致取错包
    importPath: primaryRow.importPath || importPaths[0] || null,
    shellComponent: shellFlags.length > 0,
    keyDiffs: dispatchPrefix + allKeyDiffs,
    ref: primaryRow.ref,
    files,
  });
}

// ========== 2b. 注入 IPInput 迁移行（ict-coder 手写共享件，非 antd 导入，步骤 2 扫不到） ==========
// 触发条件：.umd-conversion.json 的 ipInputCallSites.callSites 非空（extract-umd.cjs §4.7 扫到 <IpInput> 调用点）
// antd 无 IPInput 组件，ict-coder 在 public/shared/ 或 src/components/ip-input/ 手写了一份；
// extract-umd.cjs 只扫 from 'antd' 导入，该手写件零 antd 依赖（public/shared/ 版本）或仅内部用 antd Input（src/components/ 版本），
// antdComponents 不含 IPInput 键 → 上面 §2 循环不会为它生成行 → 此处补注入，让下游步骤 0/2 能看到。

const ipInputInfo = handoff.ipInputCallSites;
if (ipInputInfo && ipInputInfo.callSites && ipInputInfo.callSites.length) {
  const ipFiles = [...new Set(ipInputInfo.callSites.map(c => c.file))];
  const ipSharedFiles = ipInputInfo.sharedFiles || [];
  migrationPlan.push({
    antd: 'IpInput',
    category: 'A',
    eview: 'IPInput',
    importPath: '@/shared/IPInput',
    shellComponent: true,
    keyDiffs: 'ict-coder 手写 IPInput 共享件（非 antd 组件）。迁移到 @/shared/IPInput（scaffold 包壳，转发 @nce/eview-react/IPInput）。关键差异：① 删除手写共享件（' + ipSharedFiles.join(', ') + '），import 路径改为 import IPInput from "@/shared/IPInput"；② type 值：源 "ipv4"→"v4"、"ipv6"→"v6"、"mac"→"mac"（不变）；③ size（large/middle/small）eview 无对应 API，删或用 className 控制尺寸；④ status="error" → 用 validator 返回 { result:false, message } + hintType="tip"；⑤ onChange/onBlur 首参均为完整字符串（与源一致，回调签名不变）；⑥ value 传完整字符串（如 "192.168.1.1"），不要拆成数组；⑦ 组件名 IpInput→IPInput（默认导入名随意，建议大写以匹配文档）',
    ref: 'components/IPInput.md',
    files: ipFiles,
    sharedFilesToRemove: ipSharedFiles,
  });
  console.log(`[build-migration-plan] 注入 IPInput 迁移行（ict-coder 手写件 → @/shared/IPInput）: ${ipFiles.length} 个调用文件`);
}

// ========== 2c. 注入 Chart 迁移行（ict-coder 内置图表共享件，非 antd 导入，步骤 2 扫不到） ==========
// 触发条件：.umd-conversion.json 的 chartCallSites.callSites 非空（extract-umd.cjs §4.9 扫到 <Chart> 调用点）
// antd 无 Chart 组件，ict-coder 在 public/shared/chart.jsx 内置了图表封装（HUICharts wrapper）；
// extract-umd.cjs 只扫 from 'antd' 导入，该共享件非 antd 组件，
// antdComponents 不含 Chart 键 → 上面 §2 循环不会为它生成行 → 此处补注入，让下游步骤 0/2 能看到。

const chartInfo = handoff.chartCallSites;
if (chartInfo && chartInfo.callSites && chartInfo.callSites.length) {
  const chartFiles = [...new Set(chartInfo.callSites.map(c => c.file))];
  const chartSharedFiles = chartInfo.sharedFiles || [];
  migrationPlan.push({
    antd: 'Chart',
    category: 'A',
    eview: 'Chart',
    importPath: '@nce/eview-react/Chart',
    shellComponent: false,
    keyDiffs: 'ict-coder 内置 Chart 共享件（非 antd 组件，从 public/shared/chart.jsx 导入）。迁移到 @nce/eview-react/Chart：改 import 路径 + option 补 a2ui: true + theme。源套壳自动 watch <html>.dark + 在 setSimpleOption 前注入 { theme, a2ui: true, ...option } + 暗色切换自动 re-render；改包导入后自动行为整体丢失，必须手动补。⚠️ theme 必须响应式引用 useApp().isDark（isDark 来自 src/context.jsx 的 AppProvider，本 skill 步骤 3 已保留）：写法 const { isDark } = useApp() + theme: isDark ? "hdesign-dark" : "hdesign-light"，option 的 theme 引用 isDark 变量（禁止静态字符串，否则暗色切换图表不跟随）。推荐 const chartBase = { a2ui: true, theme: isDark ? "hdesign-dark" : "hdesign-light" } 聚合后展开进各 option（chartBase 引用 isDark 即响应式，暗色切换时组件 re-render → option 重建 → 图表跟随）',
    ref: 'components/Chart.md',
    files: chartFiles,
    sharedFilesToRemove: chartSharedFiles,
  });
  console.log(`[build-migration-plan] 注入 Chart 迁移行（ict-coder 内置件 → @nce/eview-react/Chart）: ${chartFiles.length} 个调用文件`);
}

// ========== 2d. 注入 IconPlus 迁移行（<IconPlus name> → @hui/icon-plus 静态 import） ==========
// 触发条件：.umd-conversion.json 的 iconPlusCallSites 非空（extract-umd.cjs §4.6 扫到 <IconPlus name> 调用点）
// 源 <IconPlus name="ic_..."> 迁移时转 @hui/icon-plus 静态 import：
// name 经 normalizeIconPlusName 直算为导出名（ic_public_files → IconPlusIcPublicFiles）。
// <Icon src=...>（SVG lucide）不在本行——原样搬入（CSS-mask 组件 + SVG 文件，不转 icon+）。

const iconPlusInfo = handoff.iconPlusCallSites;
if (Array.isArray(iconPlusInfo) && iconPlusInfo.length) {
  const iconPlusFiles = [...new Set(iconPlusInfo.map(c => c.file))];
  migrationPlan.push({
    antd: 'IconPlus',
    category: 'A',
    eview: 'IconPlusIc*',
    importPath: '@hui/icon-plus',
    shellComponent: false,
    keyDiffs: '<IconPlus name="ic_<domain>_<rest>"> → @hui/icon-plus 静态 import。名解析纯公式：normalizeIconPlusName(name) = "IconPlus" + name.split(/[_\\.\\s-]/).map(首字母大写).join("")，如 ic_public_files → IconPlusIcPublicFiles、ic_ict_network_settings → IconPlusIcIctNetworkSettings。prop 映射：size→iconSize（原样透传 rem/px/数字）、color→iconColor（恒为数组：有 hex 用 [\'#hex\']，无传 [\'currentcolor\']，禁写字符串）、variant→type（**查表映射非原样透传**：源 variant 词汇 lined/filled/two-tone/circle/square 与 icon+ type 词汇 lined/filled/lined-twotone/filled-twotone/round-bg/square-bg 不一致，仅 lined/filled 同名；映射 two-tone→lined-twotone、circle→round-bg、square→square-bg；lined 默认省略不挂；禁原样写 type="circle"/type="square"/type="two-tone"，icon+ 无此取值会回落默认态丢 variant）。可点击图标直接挂 onClick+title（IconButton 弃用）。⚠️ 硬约束：改写时必须保留原 DOM/交互 props（onClick/onMouse*/title/aria-*/role/tabIndex/style/className/id/data-*），match-icons.cjs --apply 自动透传，residual 手改须复核（check-icon-plus.cjs 拦 PROP_DROPPED / ICONCOLOR_STRING / INVALID_TYPE）。残留 <IconPlus name> = 未转换缺陷（check-icon-plus.cjs 硬 FAIL）。<Icon src=...>（SVG lucide）原样搬入不转。运行 node scripts/match-icons.cjs <工程根> --apply 自动改写',
    ref: 'components/Icon.md',
    files: iconPlusFiles,
  });
  console.log(`[build-migration-plan] 注入 IconPlus 迁移行（源 <IconPlus> → @hui/icon-plus 静态 import）: ${iconPlusFiles.length} 个调用文件`);
}

// ========== 3. Global reference (static, inlined to save downstream reads) ==========

const globalRef = {
  spellingAnomalies: [
    { eview: 'seprator', correct: 'separator', component: 'Crumbs' },
    { eview: 'taggledChildren', correct: 'toggledChildren', component: 'Toggle' },
    { eview: 'disable', correct: 'disabled', component: 'SelectCard/FileUpload/PopUpMenu', note: '仅这三组件用 disable；Toggle/Button/Checkbox/Radio 等仍用 disabled，勿误改' },
    { eview: 'status', antd: 'type', component: 'Button' },
    { eview: 'defaultLabel', antd: 'placeholder', component: 'Select', note: '仅 @/shared/Select 转 placeholder→defaultLabel；@/shared/InputSelect 与 @/shared/MultipleSelect 保留 placeholder，勿转 defaultLabel（见 InputSelect.md §反面示例）' },
    { eview: 'toggled', antd: 'checked', component: 'Toggle' },
    { eview: 'iconSize', antd: 'size', component: 'icon-plus' },
  ],
  callbackSignatures: [
    { component: 'TextField', signature: 'onChange(value, oldValue, event)', note: '首参是值不是 event' },
    { component: 'Select', signature: 'onChange(value, oldValue, text, oldText, event)', note: '五参' },
    { component: 'TextArea', signature: 'onChange(targetValue, value, event)' },
    { component: 'MultipleSelect', signature: 'onChange(value[], changeValue[], event)' },
    { component: 'SearchInput', signature: 'onSearch(value)', note: '值变化也触发，需防抖' },
    { component: 'Button', signature: 'onClick(event, additionalData)', note: '第二参是业务数据' },
    { component: 'Tab', signature: 'onClick(index, title, event)', note: '不是 onChange' },
    { component: 'Toggle', signature: 'onToggle(value)' },
    { component: 'Spinner', signature: 'onChange(value)', note: '只在有效值触发' },
    { component: 'Checkbox', signature: 'onChange(value, checked, event, additionalData)' },
    { component: 'Radio', signature: 'onChange(value, event)', note: '参数顺序有冲突，用兼容写法' },
    { component: 'DragInput', signature: 'onChange(value[])', note: 'value 永远是数组' },
    { component: 'TreeSelector', signature: 'onChange(value: string|string[], checkedKeys?)', note: '首参是 id' },
    { component: 'DatePicker', signature: 'onChange(dateString, date?, target?, dstDate?)', note: '首参是字符串非 dayjs 对象——与 antd (date, dateString) 顺序相反，须换序；range 模式 target 为 from/to；value 类型 dayjs→native Date 须 .toDate()' },
  ],
};

// ========== 4. Write back ==========

handoff.migrationPlan = migrationPlan;
handoff.globalRef = globalRef;

fs.writeFileSync(handoffPath, JSON.stringify(handoff, null, 2) + '\n', 'utf8');

// ========== Report ==========

const catCounts = {};
for (const e of migrationPlan) {
  catCounts[e.category] = (catCounts[e.category] || 0) + 1;
}

console.log('');
console.log('=== build-migration-plan 报告 ===');
console.log(`  组件总数: ${migrationPlan.length}`);
console.log(`  分类: A(有对应)=${catCounts.A || 0}, B(无对应)=${catCounts.B || 0}, unknown=${catCounts.unknown || 0}`);
const shellCount = migrationPlan.filter(e => e.shellComponent).length;
if (shellCount) console.log(`  包壳组件: ${shellCount} 个`);
if (unmatched.length) {
  console.log(`  未匹配: ${unmatched.join(', ')}`);
}
console.log(`  globalRef: ${globalRef.spellingAnomalies.length} 条拼写异常, ${globalRef.callbackSignatures.length} 条回调签名`);
console.log(`  交接文件: ${handoffPath}`);
