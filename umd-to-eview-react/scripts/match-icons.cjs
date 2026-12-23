#!/usr/bin/env node
/**
 * match-icons.cjs — IconPlus 调点扫描 + 静态 import 改写（直算映射）
 *
 * 源项目图标分两类：
 *   - SVG（lucide）：<Icon src="./public/uploads/icons/{name}.svg" /> —— 原样搬入（CSS-mask 组件 + SVG 文件），
 *     **不走本脚本**（<Icon src> 站点保留不动，由 extract-umd 拷 SVG 文件 + 重写 src 路径）。
 *   - IconPlus：<IconPlus name="ic_public_files" size="1rem" variant="filled" color="#0067D1" /> —— 本脚本负责,
 *     name 是完整 icon+ 标识符（ic_<domain>_<rest> 下划线分隔），经 normalizeIconPlusName 直算为
 *     @hui/icon-plus 的具名导出名（ic_public_files → IconPlusIcPublicFiles），转静态 import。
 *
 * 名解析（纯公式）：
 *   normalizeIconPlusName(name) = "IconPlus" + name.split(/[_\.\s-]/).filter(Boolean)
 *                                   .map(s=>s[0].toUpperCase()+s.slice(1)).join("")
 *   源 name 本身含 ic_ + domain，归一化即真实导出名。所有**可追源的闭集叶子**恒为 confirmed，自动改写。
 *
 * 结构形态（扫描目标 <IconPlus name>）：
 *   - 字面量 name="ic_..."               → 注入 import + 替换 JSX + passthrough props
 *   - 常量传播 name={VAR}（VAR="ic_..."） → 同字面量
 *   - 扁平三元 name={cond ? "ic_a" : "ic_b"}        → 条件渲染 {cond ? <A/> : <B/>}（JSX 子节点位才包 {}）
 *   - 链式/嵌套三元（全叶字面量）                    → 各 leaf 直算 → nested 条件渲染
 *   - 数据数组 icon: "ic_..."（name={t.icon} 绑 const ARR=[...]）  → 数组里每叶 → <IconPlusIc…/> 元素，render → {t.icon}
 *   - 对象地图 icon: "ic_..."（name={cat.icon} 绑 const OBJ={k:{icon:..}}）→ 同数据数组机制
 *   - 图标-prop wrapper（SoftTag/ToggleRow：icon prop + 内部 <IconPlus name={icon}/>）→ 两半同改
 *
 * residual（交 LLM 手工）：
 *   - untraced：name={IDENT.field} 追不到同文件/跨文件静态容器，或 name={prop}/name={state} 跨边界 ——
 *     LLM 按 closed-set 原则追源：闭集→转静态 import；真 OPEN（后端自由取值、无 ic_ 名）→ 按业务语义手选一个
 *     真实 IconPlusIc* 导出名（占位概念已废弃——禁用占位、禁臆造名）。
 *   - @ant-design/icons 残留用法（源已禁用，仅作兜底扫描）：无法由公式推出 ic_ 名，报 residual 交 LLM 手选替换。
 *
 * 残留 <IconPlus name=...> 站点 = 未转换缺陷（check-icon-plus.cjs 硬 FAIL）。
 *
 * iconSize：源 size 原样透传（icon+ 静态 import 支持 rem/px/数字，不转换）。
 * passthrough：源 <IconPlus>/<XxxOutlined> 上未识别的 prop（onClick、onMouse*、id、title、data-*、aria-*、role、
 *   tabIndex、{…spread}/布尔简写等）原样透传到 <IconPlusIc…/>，避免交互/无障碍/自定义属性丢失。
 *   仅 name/size/color/variant/className/style 六个被显式映射的 prop 不走透传。
 *
 * .js→.jsx / .ts→.tsx：--apply 把因改写引入 JSX（替换串含 <IconPlusIc）的 .js/.ts 文件自动转扩展名，
 *   并扫 src/ 修引用了旧路径显式 .js/.ts 扩展名的 import。
 *
 * 做的事：
 *   1. 扫描 <目标工程根>/src/ 下 .js/.jsx/.ts/.tsx，提取 <IconPlus name=...> 调用点（含常量传播/三元/变量/成员分流）
 *      + @ant-design/icons 残留用法（--include-antd-icons 默认开，作兜底）
 *   2. 直算名解析：所有可追源叶子 → IconPlusIc* 导出名（confirmed）
 *   3. 输出控制台报告（confirmed 改写建议 + residual 待 LLM 手工）
 *   4. --apply：改写 confirmed 调用点 + 注入 @hui/icon-plus import + 清理源 IconPlus import + .js→.jsx
 *
 * 用法：
 *   node match-icons.cjs <目标工程根>                  # 扫描 + 报告（不改文件）
 *   node match-icons.cjs <目标工程根> --apply          # 落 confirmed 改写 + 注入 import + 清理源 import
 *   node match-icons.cjs <目标工程根> --no-antd-icons  # 跳过 @ant-design/icons 残留扫描
 */
'use strict';

const fs = require('fs');
const path = require('path');

// ─── 常量 ───────────────────────────────────────────────────────────────────

const EXTS = new Set(['.js', '.jsx', '.ts', '.tsx']);

// ─── 命令行 ─────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = {
    targetRoot: null,
    apply: false,
    includeAntdIcons: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') opts.apply = true;
    else if (a === '--no-antd-icons') opts.includeAntdIcons = false;
    else if (a === '--include-antd-icons') opts.includeAntdIcons = true;
    else if (a === '-h' || a === '--help') {
      printHelp();
      process.exit(0);
    } else if (!a.startsWith('--')) opts.targetRoot = a;
  }
  if (!opts.targetRoot) {
    printHelp();
    process.exit(1);
  }
  return opts;
}

function printHelp() {
  console.error(
    `用法: node match-icons.cjs <目标工程根> [--apply] [--no-antd-icons]
  默认: 扫描 <IconPlus name> 调用点 + 直算名匹配 + 报告（不改文件）
  --apply: 落 confirmed 改写 + 注入 @hui/icon-plus import + 清理源 IconPlus import + .js→.jsx`
  );
}

// ─── 文件遍历 ───────────────────────────────────────────────────────────────

function walk(dir, out) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return out;
  }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (EXTS.has(path.extname(ent.name))) out.push(full);
  }
  return out;
}

function lineOfOffset(text, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

// ─── icon+ 导出名归一化（名解析主路径）──────────────────────────────────────
// 源 name 是 ic_<domain>_<rest> 下划线分隔形式（如 ic_public_files / ic_ict_network_settings）。
// 按分隔符拆段、首字母大写、前缀 IconPlus → IconPlusIcPublicFiles / IconPlusIcIctNetworkSettings。
// 纯公式：源名本身含 ic_ + domain，归一化即 @hui/icon-plus 的真实具名导出名。
function normalizeIconPlusName(rawName) {
  if (!rawName) return '';
  const arr = String(rawName).split(/[_\.\s-]/).filter(Boolean);
  const str = arr.map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1)).join('');
  return `IconPlus${str}`;
}

// antd 源名归一化：剥尾部 Outlined/Filled/TwoTone（仅作 residual 报告用，antd 无法由公式推 ic_ 名）。
function normalizeAntdName(raw) {
  return String(raw).replace(/(Outlined|Filled|TwoTone)$/, '');
}

// 所有可追源 IconPlus 叶子恒为 confirmed：直算导出名。
function resolveLeaf(sourceName) {
  return { status: 'confirmed', componentName: normalizeIconPlusName(sourceName) };
}

// ─── props 抽取与改写 ──────────────────────────────────────────────────────

// 从一段 JSX 标签文本里取某 prop 的字符串字面量值（name="x" / name='x'）
function getStringProp(tag, prop) {
  const re = new RegExp(`\\b${prop}\\s*=\\s*["']([^"']*)["']`);
  const m = tag.match(re);
  return m ? m[1] : null;
}

// 取 prop={...} 的大括号表达式内容（平衡花括号），返回内含值（不含外层花括号）
function getBracedProp(tag, prop) {
  const re = new RegExp(`\\b${prop}\\s*=\\s*\\{`);
  const m = tag.match(re);
  if (!m) return null;
  const start = m.index + m[0].length; // 指向 { 之后第一个字符
  let depth = 1;
  let i = start;
  for (; i < tag.length; i++) {
    const ch = tag.charCodeAt(i);
    if (ch === 123) depth++; // {
    else if (ch === 125) {
      // }
      depth--;
      if (depth === 0) break;
    }
  }
  if (depth !== 0) return null;
  return tag.slice(start, i);
}

// 解析 braced name 表达式，分四类（最大化静态解析，避免无谓落 residual）：
//   - literal:         name={"ic_search"} 字面量（罕见）
//   - ternary-flat:    <cond> ? "ic_a" : "ic_b"  扁平 2 分支字面量三元 → 可自动条件渲染改写
//   - ternary-chained: 链式/嵌套三元（含 ≥2 个 '?' 或带括号），收集所有字面量分支 leaf → 全叶直算自动改写
//   - variable:        纯标识符/成员表达式（name={x} / name={row.icon}）→ 走常量传播/Phase B 追源
function parseNameExpr(body) {
  if (body == null) return null;
  const trimmed = body.trim();
  if (!trimmed) return null;

  // 字面量
  const litM = trimmed.match(/^["']([^"']*)["']$/);
  if (litM) return { kind: 'literal', value: litM[1] };

  if (trimmed.includes('?')) {
    // 扁平 2 分支字面量三元（条件不含 '?'、不带括号）
    const tail = trimmed.match(/^(.+?)\s*\?\s*["']([^"']*)["']\s*:\s*["']([^"']*)["']$/);
    if (tail) {
      const cond = tail[1].trim();
      if (cond && !cond.includes('?') && !/[()]/.test(cond)) {
        return { kind: 'ternary-flat', cond, candidates: [tail[2], tail[3]] };
      }
    }
    // 链式/嵌套：收集所有字面量分支 leaf（全叶直算 → 自动 nested 条件渲染）
    const leaves = [];
    const leafRe = /["']([^"']*)["']/g;
    let lm;
    while ((lm = leafRe.exec(trimmed)) !== null) if (lm[1]) leaves.push(lm[1]);
    if (leaves.length >= 2) return { kind: 'ternary-chained', cond: trimmed, candidates: leaves };
    return { kind: 'variable', expr: trimmed };
  }

  return { kind: 'variable', expr: trimmed };
}

// 文件内常量传播：扫 const/let/var id = "lit"，返回 Map<id, {literal, raw}>。
// 用于把 name={someVar} 解析回字面量（同文件赋值场景），避免误落 residual。
function buildConstMap(text) {
  const map = new Map();
  const decl = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*["']([^"']*)["']/g;
  let m;
  while ((m = decl.exec(text)) !== null) map.set(m[1], { literal: m[2], raw: m[0] });
  return map;
}

// icon+ 静态 import 的 iconSize 支持 rem/px/数字，**原样透传、不转换**。
// 返回拼到 `iconSize=` 之后的片段：字符串字面量 → `"1rem"`；braced 数字 → `{14}`；braced 字符串 → `"1rem"`；braced 表达式 → `{x}`。
function sizeSnippet(props, context) {
  let strVal = null, exprVal = null;
  if (props.sizeStr != null) strVal = props.sizeStr;
  else if (props.sizeExpr != null) exprVal = props.sizeExpr;
  else if (props.fontSize != null) {
    const f = String(props.fontSize).trim();
    if (/^-?\d+(?:\.\d+)?$/.test(f)) return `{${f}}`; // 纯数字 → {14}
    return `"${f}"`; // rem/px → "14px"
  }
  if (strVal != null) return `"${strVal}"`;
  if (exprVal != null) {
    const e = exprVal.trim();
    const qm = e.match(/^["']([^"']*)["']$/); // {"1rem"} → "1rem"
    if (qm) return `"${qm[1]}"`;
    return `{${e}}`; // {14} / {x}
  }
  return context === 'button' ? `{14}` : `{16}`; // 无 size 默认
}

// 源 variant → icon+ 目标 type 映射。
// ict-coder 源 <IconPlus> variant 取值（5 个，见 umd-structure.md）：lined / filled / two-tone / circle / square。
// @hui/icon-plus 的 type 合法取值（6 个）：lined / filled / lined-twotone / filled-twotone / round-bg / square-bg。
// 两套词汇表仅 lined / filled 同名重合；two-tone / circle / square 在 icon+ 里不存在，原样透传会产出非法 type（variant 丢失），
// 故必须查表映射：two-tone→lined-twotone、circle→round-bg、square→square-bg。lined 为默认省略不挂。
const VARIANT_TO_TYPE = {
  'lined': 'lined',
  'filled': 'filled',
  'two-tone': 'lined-twotone',
  'circle': 'round-bg',
  'square': 'square-bg',
};
// 源 variant → icon+ 目标 type；未登记 variant 落 undefined（不挂 type，回落默认 lined）。
function variantToType(variant) {
  if (!variant || variant === 'lined') return null;
  const t = VARIANT_TO_TYPE[variant];
  if (!t) {
    // 源出现未登记 variant：保守回落 lined（不挂 type），避免吐非法 type 值导致 variant 丢失。
    return null;
  }
  return t;
}

// 由源 <IconPlus>/<XxxOutlined> props + 匹配结果 + 语境，生成目标 icon+ 标签
function buildReplacement(match, props, context) {
  const comp = match.componentName;
  const out = [];

  // iconSize：透传源 size（或 style.fontSize）；无则按语境默认（standalone {16} / button {14}）
  out.push(`iconSize=${sizeSnippet(props, context)}`);

  // iconColor：有 hex 用 ['hex']，无默认 ['currentcolor']
  if (props.color) {
    out.push(`iconColor={['${props.color}']}`);
  } else {
    out.push(`iconColor={['currentcolor']}`);
  }

  // type：图标类型 variant→type（转换期查表映射，非原样透传——源 variant 词汇与 icon+ type 词汇不一致，见 variantToType）。
  // 可选 lined(默认省略)/filled/lined-twotone/filled-twotone/round-bg/square-bg。
  // 动态 variant（props.variantExpr）：脚本不挂 type、不注入映射表，交 LLM 转换期解析为具体 type（站点由调用方收入 variantDynamicSites）。
  if (!props.variantExpr) {
    const typeVal = variantToType(props.variant);
    if (typeVal) {
      out.push(`type="${typeVal}"`);
    }
  }

  // className 透传：字符串字面量保引号，表达式保花括号
  if (props.classNameStr != null) out.push(`className="${props.classNameStr}"`);
  else if (props.classNameExpr != null) out.push(`className={${props.classNameExpr}}`);

  // style 透传（已剔除 fontSize）；styleRest 为含内层花括号的对象字面量文本
  if (props.styleRest) {
    out.push(`style={${props.styleRest}}`);
  }

  if (props.passthrough && props.passthrough.length) out.push(...props.passthrough);

  return `<${comp} ${out.join(' ')} />`;
}

// 已识别 prop 名（extractIconProps 显式映射，passthrough 不重复收）
const KNOWN_PROPS = new Set(['name', 'size', 'color', 'variant', 'className', 'style']);

// 扫标签属性区，收非已知 prop 的原文（保留 `prop="str"` / `prop={expr}` / `prop` 布尔简写 / `{...spread}`），
// 用于把源 <IconPlus>/<XxxOutlined> 上的 onClick/id/data-*/aria-*/spread 等未识别 prop 原样透传到 <IconPlusIc…/>。
function collectPassthroughProps(tag) {
  const out = [];
  const headM = tag.match(/^<([A-Za-z_$][\w$.-]*)\s*/);
  if (!headM) return out;
  let i = headM[0].length;
  const n = tag.length;
  // 开标签终点：第一个位于花括号外的 '>'（自闭合 '/>' 的 '>' 或开标签 '>'）。跳过 {...} 内的 '>'（如箭头 =>）。
  let depth = 0;
  let end = -1;
  for (let j = i; j < n; j++) {
    const c = tag[j];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (depth === 0 && c === '>') { end = j; break; }
  }
  if (end === -1) return out;
  while (i < end) {
    while (i < end && /\s/.test(tag[i])) i++;
    if (i >= end) break;
    const ch = tag[i];
    if (ch === '/' || ch === '>') break;
    if (ch === '{') {
      // spread {...rest} 或罕见 {expr} 属性 — 整段原样收（花括号平衡）
      let d = 0;
      const s = i;
      for (; i < end; i++) {
        if (tag[i] === '{') d++;
        else if (tag[i] === '}') { d--; if (d === 0) { i++; break; } }
      }
      out.push(tag.slice(s, i));
      continue;
    }
    const ns = i;
    while (i < end && /[A-Za-z0-9_$-]/.test(tag[i])) i++;
    const name = tag.slice(ns, i);
    if (!name) { i++; continue; }
    while (i < end && /\s/.test(tag[i])) i++;
    if (tag[i] === '=') {
      i++;
      while (i < end && /\s/.test(tag[i])) i++;
      if (tag[i] === '"' || tag[i] === "'") {
        const q = tag[i];
        i++;
        while (i < end && tag[i] !== q) i++;
        i++;
      } else if (tag[i] === '{') {
        let d = 0;
        for (; i < end; i++) {
          if (tag[i] === '{') d++;
          else if (tag[i] === '}') { d--; if (d === 0) { i++; break; } }
        }
      } else {
        while (i < end && /\S/.test(tag[i]) && tag[i] !== '/' && tag[i] !== '>') i++;
      }
      if (!KNOWN_PROPS.has(name)) out.push(tag.slice(ns, i));
    } else if (!KNOWN_PROPS.has(name)) {
      out.push(name);
    }
  }
  return out;
}

// 从 <IconPlus .../> 标签文本抽取 props（按 §3.2 映射表）
function extractIconProps(tag) {
  const props = {};
  // name
  props.name = getStringProp(tag, 'name');
  // size：size="1rem"（字符串字面量 → sizeStr）或 size={14}/size={"1rem"}/size={x}（braced → sizeExpr）
  const sizeExpr = getBracedProp(tag, 'size');
  if (sizeExpr != null) props.sizeExpr = sizeExpr;
  else {
    const sizeStr = getStringProp(tag, 'size');
    if (sizeStr != null) props.sizeStr = sizeStr;
  }
  // color 字符串
  props.color = getStringProp(tag, 'color');
  // variant：字符串字面量 variant="filled" / 花括号字面量 variant={"filled"} 解包成纯值走 variantToType 查表；
  // 花括号非字面量 variant={t.variant}/{variant}/{cond?'a':'b'} 记 variantExpr，交 LLM 转换期解析为具体 type
  //   （脚本不在产物挂 type、不注入映射表——variant→type 是转换期变换，产物写具体值，避免出现映射数据）。
  const variantBraced = getBracedProp(tag, 'variant');
  if (variantBraced != null) {
    const litM = variantBraced.trim().match(/^["']([^"']*)["']$/);
    if (litM) {
      props.variant = litM[1];                 // variant={"filled"} → "filled"，走 variantToType 查表
    } else {
      props.variantExpr = variantBraced.trim(); // 动态表达式 → 交 LLM 转换期解析（见 buildReplacement/buildDataIconElement）
    }
  } else {
    props.variant = getStringProp(tag, 'variant'); // 字符串字面量 variant="filled"（原逻辑）
  }
  // className：区分字符串字面量与 {} 表达式
  const clsBraced = getBracedProp(tag, 'className');
  if (clsBraced != null) props.classNameExpr = clsBraced;
  else {
    const clsStr = getStringProp(tag, 'className');
    if (clsStr != null) props.classNameStr = clsStr;
  }
  // style：抽 fontSize 并剔除
  const styleExpr = getBracedProp(tag, 'style');
  if (styleExpr != null) {
    const fontSizeMatch = styleExpr.match(/fontSize\s*:\s*["'`]?(0*\d+(?:\.\d+)?)\s*(px|rem)?["'`]?\s*,?/);
    if (fontSizeMatch) props.fontSize = fontSizeMatch[1] + (fontSizeMatch[2] || '');
    // 剔除 fontSize 后的剩余 style（保留内层花括号）
    let rest = styleExpr.replace(/fontSize\s*:\s*[^,}]+,?/g, '').trim();
    rest = rest.replace(/,\s*}/g, '}').replace(/,\s*$/, '').trim();
    if (rest && rest !== '{}' && /\S/.test(rest.replace(/[{}]/g, ''))) props.styleRest = rest;
  }
  props.passthrough = collectPassthroughProps(tag);
  return props;
}

// ─── 数据数组图标解析（动态名 name={t.icon} → 同文件静态数组字面量）──────────────

// 平衡括号扫描：text[openIdx] 为 '[' / '{' / '('，返回 { end, inner }（inner 不含外层括号）；不闭合返回 null。
function balancedSlice(text, openIdx) {
  const open = text[openIdx];
  const close = open === '{' ? '}' : open === '[' ? ']' : open === '(' ? ')' : null;
  if (!close) return null;
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return { end: i, inner: text.slice(openIdx + 1, i) };
    }
  }
  return null;
}

// 同文件找循环绑定：IDENT 绑到数组变量名 ARR（.map/.forEach/.flatMap/.filter((IDENT… 或 for(const IDENT of ARR)）。返回 ARR 或 null。
function findLoopBinding(text, ident) {
  const esc = ident.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`([A-Za-z_$][\\w$]*)\\.(?:map|forEach|flatMap|filter)\\s*\\(\\s*\\(?\\s*${esc}\\b`, 'g');
  let m;
  while ((m = re1.exec(text)) !== null) return m[1];
  const re2 = new RegExp(`for\\s*\\(\\s*(?:const|let|var)\\s+${esc}\\s+of\\s+([A-Za-z_$][\\w$]*)`, 'g');
  while ((m = re2.exec(text)) !== null) return m[1];
  return null;
}

// 在 text 里找 `(?:export )?(?:const|let|var) ARR = [`，返回 '[' 的索引；找不到返回 -1。
function findArrayDecl(text, arrName) {
  const esc = arrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:export\\s+)?(?:const|let|var)\\s+${esc}\\s*=\\s*(\\[)`, 'g');
  const m = re.exec(text);
  if (!m) return -1;
  return m.index + m[0].length - 1; // 指向 '['
}

// 在数组字面量（arrOpenIdx 指向 '['）里抓所有 `FIELD: "lit"` / `FIELD: 'lit'` 字符串字面量条目（含 offset/length/raw）。
function extractDataIconFields(text, arrOpenIdx, fieldName) {
  const slice = balancedSlice(text, arrOpenIdx);
  if (!slice) return [];
  const base = arrOpenIdx + 1;
  const esc = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${esc}\\s*:\\s*["']([^"']*)["']`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(slice.inner)) !== null) {
    out.push({ value: m[1], offset: base + m.index, length: m[0].length, raw: m[0] });
  }
  return out;
}

// 数组里是否存在非字符串字面量的 FIELD 值（变量/三元/标识符等）→ 集合不封闭，不能安全转 icon+ 元素。
function hasNonLiteralField(text, arrOpenIdx, fieldName) {
  const slice = balancedSlice(text, arrOpenIdx);
  if (!slice) return true; // 解析不出就保守当非封闭
  const esc = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${esc}\\s*:\\s*([^,}\\n]+?)\\s*(?=[,}\\n])`, 'g');
  let m;
  while ((m = re.exec(slice.inner)) !== null) {
    if (!/^["'][^"']*["']$/.test(m[1].trim())) return true;
  }
  return false;
}

// 由 props + 语境 + 组件名，拼 <Comp iconSize=… iconColor=… type=… …/> 元素（复用 sizeSnippet 的尺寸透传）。
// 两处用：①直接数据数组的 render 站点（componentName = "IDENT.Icon"，props 挂在 render 站点）；
// ②wrapper 调用点 icon={…} / wrapper member 数组项（componentName = 真实 IconPlusIc*，element 作 prop 值/数组项）。
function buildDataIconElement(componentName, props, context) {
  const out = [`iconSize=${sizeSnippet(props, context)}`];
  out.push(props.color ? `iconColor={['${props.color}']}` : `iconColor={['currentcolor']}`);
  // 动态 variant（props.variantExpr）：不挂 type、不注入映射表，交 LLM 转换期解析为具体 type（站点由调用方收入 variantDynamicSites）。
  if (!props.variantExpr) {
    const typeVal = variantToType(props.variant);
    if (typeVal) out.push(`type="${typeVal}"`);
  }
  if (props.classNameStr != null) out.push(`className="${props.classNameStr}"`);
  else if (props.classNameExpr != null) out.push(`className={${props.classNameExpr}}`);
  if (props.styleRest) out.push(`style={${props.styleRest}}`);
  if (props.passthrough && props.passthrough.length) out.push(...props.passthrough);
  return `<${componentName} ${out.join(' ')} />`;
}

// （直接数据数组的 render 站点现改为 <IDENT.Icon …/> 整标签替换，由 buildDataIconElement 直接产出，
//  不再需要按上下文判 {} 包裹的成员表达式替换串。）

// 解析默认 import（`import items from 'PATH'`）定位到 textCache 中的实际文件。
function resolveImportFile(localName, renderText, renderFile, textCache, srcDir) {
  const esc = localName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\bimport\\s+${esc}\\b[^\\n]*?from\\s*['"]([^'"]+)['"]`);
  const m = re.exec(renderText);
  if (!m) return null;
  const spec = m[1];
  let base;
  if (spec.startsWith('@/')) {
    base = path.join(srcDir, spec.slice(2));
  } else if (spec.startsWith('./') || spec.startsWith('../')) {
    base = path.resolve(path.dirname(renderFile), spec);
  } else {
    return null; // 裸包名/其它别名，不在 textCache
  }
  const EXTS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];
  for (const ext of EXTS) {
    const candidate = base + ext;
    if (textCache.has(candidate)) return candidate;
    const idxCandidate = path.join(base, 'index' + ext);
    if (textCache.has(idxCandidate)) return idxCandidate;
  }
  return null;
}

function resolveArrayDecl(arrName, renderFile, textCache, srcDir) {
  const renderText = textCache.get(renderFile);
  const idx = findArrayDecl(renderText, arrName);
  if (idx !== -1) return { arrayFile: renderFile, arrOpenIdx: idx };
  const hits = [];
  for (const [f, t] of textCache) {
    if (f === renderFile) continue;
    const i2 = findArrayDecl(t, arrName);
    if (i2 !== -1) hits.push({ file: f, idx: i2 });
  }
  if (hits.length === 1) return { arrayFile: hits[0].file, arrOpenIdx: hits[0].idx };
  // 默认导入回退：import arrName from 'PATH' → 目标文件 export default [...]
  if (hits.length === 0 && srcDir) {
    const defFile = resolveImportFile(arrName, renderText, renderFile, textCache, srcDir);
    if (defFile) {
      const di = findDefaultExportArray(textCache.get(defFile));
      if (di !== -1) return { arrayFile: defFile, arrOpenIdx: di };
    }
  }
  return null;
}

// 找 `export default [...]`（匿名默认导出数组）的 '[' 索引；也覆盖 `export default IDENT;` + `const IDENT = [...]`。
function findDefaultExportArray(text) {
  let m = text.match(/export\s+default\s*\[/);
  if (m) return m.index + m[0].length - 1; // 指向 '['
  m = text.match(/export\s+default\s+([A-Za-z_$][\w$]*)\s*[;\n\r]/);
  if (m) {
    const i = findArrayDecl(text, m[1]);
    if (i !== -1) return i;
  }
  return -1;
}

// ─── 对象地图图标解析（cat = OBJ[runtimeKey]; cat.icon）──────────────────────

// 扫 const|let|var IDENT = OBJ[...] / IDENT = OBJ.member（OBJ 为标识符），返回源对象名 OBJ 或 null。
function findObjectMapBinding(text, ident) {
  const esc = ident.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `\\b(?:const|let|var)\\s+${esc}\\s*=\\s*([A-Za-z_$][\\w$]*)\\s*(?:\\[[^\\]]+\\]+|\\.[A-Za-z_$][\\w$]*)`
  );
  const m = re.exec(text);
  return m ? m[1] : null;
}

// 在 text 里找 `(?:export )?(?:const|let|var) OBJ = {`，返回 '{' 的索引；找不到返回 -1。
function findObjectDecl(text, objName) {
  const esc = objName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:export\\s+)?(?:const|let|var)\\s+${esc}\\s*=\\s*(\\{)`, 'g');
  const m = re.exec(text);
  if (!m) return -1;
  return m.index + m[0].length - 1; // 指向 '{'
}

function resolveObjectDecl(objName, renderFile, textCache, srcDir) {
  const renderText = textCache.get(renderFile);
  const idx = findObjectDecl(renderText, objName);
  if (idx !== -1) return { objFile: renderFile, objOpenIdx: idx };
  const hits = [];
  for (const [f, t] of textCache) {
    if (f === renderFile) continue;
    const i2 = findObjectDecl(t, objName);
    if (i2 !== -1) hits.push({ file: f, idx: i2 });
  }
  if (hits.length === 1) return { objFile: hits[0].file, objOpenIdx: hits[0].idx };
  if (hits.length === 0 && srcDir) {
    const defFile = resolveImportFile(objName, renderText, renderFile, textCache, srcDir);
    if (defFile) {
      const di = findDefaultExportObject(textCache.get(defFile));
      if (di !== -1) return { objFile: defFile, objOpenIdx: di };
    }
  }
  return null;
}

// 找 `export default { ... }`（匿名默认导出对象地图）的 '{' 索引；也覆盖 `export default IDENT;` + `const IDENT = {...}`。
function findDefaultExportObject(text) {
  let m = text.match(/export\s+default\s*\{/);
  if (m) return m.index + m[0].length - 1; // 指向 '{'
  m = text.match(/export\s+default\s+([A-Za-z_$][\w$]*)\s*[;\n\r]/);
  if (m) {
    const i = findObjectDecl(text, m[1]);
    if (i !== -1) return i;
  }
  return -1;
}

// 在对象字面量（objOpenIdx 指向 '{'）内抓所有 `FIELD: "lit"` 字符串字面量条目（含 offset/length/raw）。
function extractObjectIconFields(text, objOpenIdx, fieldName) {
  const slice = balancedSlice(text, objOpenIdx);
  if (!slice) return [];
  const base = objOpenIdx + 1;
  const esc = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${esc}\\s*:\\s*["']([^"']*)["']`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(slice.inner)) !== null) {
    out.push({ value: m[1], offset: base + m.index, length: m[0].length, raw: m[0] });
  }
  return out;
}

// 对象里是否存在非字符串字面量的 FIELD 值（变量/三元/标识符等）→ 集合不封闭，不能安全转 icon+ 元素。
function hasNonLiteralObjectField(text, objOpenIdx, fieldName) {
  const slice = balancedSlice(text, objOpenIdx);
  if (!slice) return true;
  const esc = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${esc}\\s*:\\s*([^,}\\n]+?)\\s*(?=[,}\\n])`, 'g');
  let m;
  while ((m = re.exec(slice.inner)) !== null) {
    if (!/^["'][^"']*["']$/.test(m[1].trim())) return true;
  }
  return false;
}

// ─── 调用点扫描 ─────────────────────────────────────────────────────────────

// 捕获 <IconPlus .../> 标签（含多行、嵌在 prop 内）。返回 [{ offset, tag, name }]
// 仅收字面量 name="ic_..." 站点；name 是表达式或缺失的由 scanDynamicIcons 处理。
function scanIconComponent(text) {
  const sites = [];
  const re = /<IconPlus\b[\s\S]*?(?:\/>|<\/IconPlus>)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const tag = m[0];
    const name = getStringProp(tag, 'name');
    if (!name) continue; // name 是表达式或缺失，由 scanDynamicIcons 处理
    sites.push({ offset: m.index, tag, name });
  }
  return sites;
}

// 捕获 <IconPlus name={...} .../> 动态 name 调用点（与 scanIconComponent 互补：后者只收字面量 name）。
function scanDynamicIcons(text, constMap) {
  const ternaryFlat = [];
  const ternaryChained = [];
  const variables = [];
  const literals = [];
  const members = []; // 成员表达式 name={IDENT.FIELD}：交 Phase B 解析同文件/跨文件静态数组/对象地图
  const re = /<IconPlus\b[\s\S]*?(?:\/>|<\/IconPlus>)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const tag = m[0];
    if (getStringProp(tag, 'name') != null) continue; // 字面量 name 站点由 scanIconComponent 处理
    const body = getBracedProp(tag, 'name');
    const parsed = parseNameExpr(body);
    if (!parsed) continue;
    const site = { offset: m.index, tag };
    if (parsed.kind === 'literal') literals.push({ ...site, value: parsed.value });
    else if (parsed.kind === 'ternary-flat')
      ternaryFlat.push({ ...site, cond: parsed.cond, candidates: parsed.candidates });
    else if (parsed.kind === 'ternary-chained')
      ternaryChained.push({ ...site, cond: parsed.cond, candidates: parsed.candidates });
    else {
      // variable：常量传播 / 成员表达式 / 标识符分流
      const idMatch = parsed.expr.match(/^([A-Za-z_$][\w$]*)$/);
      const memMatch = !idMatch && parsed.expr.match(/^([A-Za-z_$][\w$]*)(?:\[[^\]]+\])*\.([A-Za-z_$][\w$]*)$/);
      if (idMatch && constMap && constMap.has(idMatch[1])) {
        literals.push({ ...site, value: constMap.get(idMatch[1]).literal, resolvedVar: idMatch[1] });
      } else if (memMatch) {
        members.push({ ...site, root: memMatch[1], fieldName: memMatch[2], expr: parsed.expr });
      } else {
        variables.push({ ...site, expr: parsed.expr, isMember: false });
      }
    }
  }
  return { ternaryFlat, ternaryChained, variables, literals, members };
}

// 捕获 @ant-design/icons import 名 + 各 <XxxOutlined|Filled|TwoTone .../> 用法（源已禁用，仅作残留兜底扫描）
function scanAntdIcons(text) {
  const result = { imports: [], usages: [] };
  const impRe = /import\s*\{([^}]*)\}\s*from\s*['"]@ant-design\/icons['"]/g;
  let im;
  while ((im = impRe.exec(text)) !== null) {
    const names = im[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (let n of names) {
      const asM = n.match(/(\w+)\s+as\s+(\w+)/);
      if (asM) result.imports.push({ imported: asM[1], local: asM[2], offset: im.index });
      else result.imports.push({ imported: n, local: n, offset: im.index });
    }
  }
  for (const imp of result.imports) {
    const re = new RegExp(`<${imp.local.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[\\s\\S]*?(?:\\/>|<\\/${imp.local}>)`, 'g');
    let um;
    while ((um = re.exec(text)) !== null) {
      result.usages.push({ offset: um.index, tag: um[0], name: imp.imported, local: imp.local });
    }
  }
  return result;
}

// 判断 <IconPlus> 是否嵌在 Button/IconButton 的 icon/leftIcon/rightIcon/iconName prop 内（决定默认尺寸语境）
function detectContext(text, offset) {
  const before = text.slice(Math.max(0, offset - 80), offset);
  if (/\b(leftIcon|rightIcon|iconName|icon)\s*=\s*\{?\s*$/.test(before)) return 'button';
  return 'standalone';
}

// 判定改写结果（一个表达式 EXPR，如 `cond ? <A/> : <B/>`、`t.icon`）是否需要包 {}：
// **仅 JSX 子节点位置才包 {}**；其余表达式位置一律裸 EXPR，否则 {} 落到非子节点位会被解析为对象字面量/块语句报错。
function wrapIfNeeded(expr, text, offset) {
  let i = offset - 1;
  while (i >= 0 && /\s/.test(text[i])) i--;
  if (i < 0) return expr;
  const ch = text[i];
  if (ch === '>' && i >= 1 && text[i - 1] !== '=') return `{${expr}}`; // 开标签 '>'（排除 '=>'）
  if (ch === '}') return `{${expr}}`; // 前一个 {expr} 子节点结束 → 仍在 JSX 子节点位
  return expr; // 表达式位（括号/对象值/数组元素/prop 容器/箭头体/return 等）→ 裸
}

// ─── 图标-prop wrapper 组件（SoftTag/ToggleRow 模式）──────────────────────────
// 自定义组件接收 icon="字面量"/icon={expr} prop，内部 <IconPlus name={icon}/> 渲染。
// Phase C 耦合改写两半：调用点 icon= → icon={<IconPlusIc…/>}，wrapper 内部 <IconPlus name={icon}/> → {icon}/裸透传。

// 解构参数块里 icon 是否为独立绑定（排除 iconColor/iconSize 等同名前缀）
function isIconBinding(paramsBlock) {
  return /(?:^|[{,])\s*icon\s*(?:[,=}]|$)/m.test(paramsBlock);
}

// 在 [start,end) 区间内找 <IconPlus name={icon}/>（name 表达式恰为裸标识符 icon）。返回 {offset, tag} 或 null。
function findInternalIconSite(text, start, end) {
  const re = /<IconPlus\b[\s\S]*?(?:\/>|<\/IconPlus>)/g;
  re.lastIndex = start;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index >= end) break;
    const tag = m[0];
    const body = getBracedProp(tag, 'name');
    if (body != null && body.trim() === 'icon') return { offset: m.index, tag };
  }
  return null;
}

// 安全检查：body 内（剔除内部 <IconPlus name={icon}/> 标签后）icon 是否被当字符串用（方法/索引/模板插值）。
function safeIconUse(text, start, end, internalTag) {
  const body = text.slice(start, end).replace(internalTag, '');
  if (/\bicon\b\s*[.[]/.test(body)) return false; // icon.xxx / icon[i] 字符串操作
  if (/\$\{icon\}/.test(body)) return false; // 模板插值
  return true;
}

// 发现文件内所有图标-prop wrapper 组件定义。返回 [{ wrapperName, renderOffset, renderTag }]。
function scanIconPropWrappers(text) {
  const out = [];
  const forms = [
    /(?:\bexport\s+(?:default\s+)?)?function\s+([A-Z]\w*)\s*\(\s*(\{[^}]*\})\s*\)\s*\{/g,
    /(?:\bexport\s+(?:default\s+)?)?(?:const|let|var)\s+([A-Z]\w*)\s*=\s*\(\s*(\{[^}]*\})\s*\)\s*=>\s*\{/g,
  ];
  for (const re of forms) {
    let m;
    while ((m = re.exec(text)) !== null) {
      const name = m[1];
      const params = m[2];
      if (!isIconBinding(params)) continue;
      const bodyOpen = m.index + m[0].length - 1; // 指向 body '{'
      const span = balancedSlice(text, bodyOpen);
      if (!span) continue;
      const bodyStart = bodyOpen + 1;
      const bodyEnd = bodyStart + span.inner.length;
      const site = findInternalIconSite(text, bodyStart, bodyEnd);
      if (!site) continue;
      if (!safeIconUse(text, bodyStart, bodyEnd, site.tag)) continue;
      out.push({ wrapperName: name, renderOffset: site.offset, renderTag: site.tag });
    }
  }
  return out;
}

// 取标签内某 prop 的完整 span（含 prop 名与值），返回 { kind, raw, offsetRel, value?/expr? } 或 null。
function getPropSpan(tag, prop) {
  const litRe = new RegExp(`\\b${prop}\\s*=\\s*["']([^"']*)["']`);
  let m = tag.match(litRe);
  if (m) return { kind: 'literal', raw: m[0], offsetRel: m.index, value: m[1] };
  const brRe = new RegExp(`\\b${prop}\\s*=\\s*\\{`);
  m = tag.match(brRe);
  if (!m) return null;
  const start = m.index + m[0].length; // 指向 '{' 之后
  let depth = 1;
  let i = start;
  for (; i < tag.length; i++) {
    const ch = tag[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) break;
    }
  }
  if (depth !== 0) return null;
  const raw = tag.slice(m.index, i + 1);
  const expr = tag.slice(start, i).trim();
  return { kind: 'braced', raw, offsetRel: m.index, expr };
}

// ─── 报告 ───────────────────────────────────────────────────────────────────

function rel(p) {
  return p.replace(/\\/g, '/');
}

function reportConsole(scan, byName) {
  const names = Object.keys(byName);
  // 所有可追源 IconPlus 叶子恒 confirmed（直算映射）
  const confirmed = names;

  console.log('[match-icons] IconPlus 转换报告（直算映射）');
  console.log(`  扫描范围: src/（${scan.files} 个文件，${scan.totalSites} 个 <IconPlus name> 调用点）`);
  console.log(`  唯一图标名: ${names.length} 个（全部 confirmed：源 ic_... 名直算 → @hui/icon-plus 导出名）`);
  console.log('');
  console.log(`✓ confirmed（--apply 自动改写）: ${confirmed.length} 个`);
  for (const n of confirmed) {
    const e = byName[n];
    const { componentName } = e.match;
    const locs = e.sites.map((s) => `${path.basename(s.file)}:${s.line}`).join(', ');
    console.log(`    ${n} → ${componentName}  (${e.sites.length} 处: ${locs})`);
  }

  // confirmed 调用点改写建议
  if (confirmed.length) {
    console.log('');
    console.log('confirmed 调用点改写建议:');
    for (const n of confirmed) {
      const e = byName[n];
      for (const s of e.sites) {
        console.log(`  ${rel(s.file)}:${s.line}`);
        console.log(`    - ${s.original.trim()}`);
        console.log(`    + import { ${e.match.componentName} } from '@hui/icon-plus';`);
        console.log(`    + ${s.replacement}`);
      }
    }
  }

  // 扁平三元 name → 条件渲染改写（全叶直算 confirmed，自动）
  if (scan.ternarySites && scan.ternarySites.length) {
    console.log('');
    console.log(`扁平三元 name → 条件渲染改写（全叶直算，自动）: ${scan.ternarySites.length} 处`);
    for (const t of scan.ternarySites) {
      const [a, b] = t.candidates;
      const importNames = [...new Set([a.match.componentName, b.match.componentName])].join(', ');
      console.log(`  ${rel(t.file)}:${t.line}  cond: ${t.cond}`);
      console.log(`    - ${t.original.trim()}`);
      console.log(`    + ${a.sourceName} → ${a.match.componentName}`);
      console.log(`    + ${b.sourceName} → ${b.match.componentName}`);
      console.log(`    + import { ${importNames} } from '@hui/icon-plus';`);
      console.log(`    + ${t.replacement}`);
    }
  }

  // 链式/嵌套三元 → 全 leaf 直算自动改写
  if (scan.chainedTernarySites && scan.chainedTernarySites.length) {
    console.log('');
    console.log(`链式/嵌套三元 name（全 leaf 直算 → 自动 nested 条件渲染）: ${scan.chainedTernarySites.length} 处`);
    for (const t of scan.chainedTernarySites) {
      const importNames = [...new Set(t.leafCandidates.map((c) => c.match.componentName))].join(', ');
      console.log(`  ${rel(t.file)}:${t.line}  cond: ${t.cond}`);
      console.log(`    - ${t.original.trim()}`);
      console.log(`    + import { ${importNames} } from '@hui/icon-plus';`);
      console.log(`    + ${t.replacement}`);
      for (const c of t.leafCandidates) {
        console.log(`    + leaf ${c.sourceName} → ${c.match.componentName}`);
      }
    }
  }

  // 数据数组图标
  if (scan.dataIconSites && scan.dataIconSites.length) {
    console.log('');
    console.log(`数据数组/对象地图图标（FIELD:"ic_..." 保留 + 新增 Icon: <组件引用>，render <IconPlus name={IDENT.field}/> → <IDENT.Icon …/>；wrapper member 走 element 透传）: ${scan.dataIconSites.length} 处`);
    for (const d of scan.dataIconSites) {
      const sameFile = d.arrayFile === d.renderFile;
      console.log(`  ${rel(d.renderFile)}:${d.renderLine}  ${d.renderExpr} ← 容器 ${d.arrayName}（${sameFile ? '同文件' : rel(d.arrayFile)}）${d.mode === 'iconRef' ? '' : ' [element 透传]'}`);
      console.log(`    - render ${d.renderOriginal.trim()}  → ${d.renderReplacement}`);
      for (const e of d.entries) {
        if (d.mode === 'iconRef') {
          console.log(`    + 保留 ${d.fieldName}: "${e.value}"  新增 Icon: ${e.componentName}`);
        } else {
          console.log(`    + ${d.fieldName}: "${e.value}" → ${e.element}`);
        }
      }
    }
  }

  // 图标-prop wrapper
  if (scan.propWrapperSites && scan.propWrapperSites.length) {
    console.log('');
    console.log(`图标-prop wrapper 组件（调用点 icon= → icon={<IconPlusIc…/>}，内部 <IconPlus name={icon}/> → {icon}）: ${scan.propWrapperSites.length} 个`);
    for (const pw of scan.propWrapperSites) {
      console.log(`  ${rel(pw.wrapperFile)}:${pw.wrapperLine}  wrapper ${pw.wrapperName}  内部 → ${pw.internalReplacement}`);
      for (const ce of pw.callerEdits) {
        console.log(`    ${rel(ce.file)}  - ${ce.raw.trim()}  + ${ce.repl.trim()}`);
      }
    }
  }

  // residual：untraced（追不到源 / 跨边界 / 真 OPEN）+ 安全闸 wrapper + antd 残留
  const untraced = scan.untracedSites || [];
  const wrapperResidual = scan.propWrapperResidual || [];
  const antdSites = scan.antdSites || [];
  const totalResidual = untraced.length + wrapperResidual.length + antdSites.length;
  if (totalResidual) {
    console.log('');
    console.log(`? residual（交 LLM 手工；残留 <IconPlus name> = check-icon-plus 硬 FAIL）: ${totalResidual} 处`);
    if (untraced.length) {
      console.log(`  追不到源（untraced，交 LLM 按 closed-set 原则追源：闭集→转静态 import / 真 OPEN（无 ic_ 名）→按业务语义手选真实 IconPlusIc*，禁占位）: ${untraced.length} 处`);
      for (const r of untraced) {
        console.log(`    ${rel(r.file)}:${r.line}  name={${r.expr}}  [${r.reason}]`);
        console.log(`      - ${r.original.trim()}`);
      }
    }
    if (wrapperResidual.length) {
      console.log(`  图标-prop wrapper 安全闸（存在不可静态解析的 icon={expr} 调用方，整组交 LLM）: ${wrapperResidual.length} 个`);
      for (const pw of wrapperResidual) {
        console.log(`    ${rel(pw.wrapperFile)}:${pw.wrapperLine}  wrapper ${pw.wrapperName}  [${pw.reason}]`);
        for (const c of pw.callers) {
          console.log(`      ${rel(c.file)}:${c.line}  icon={${c.expr}}  (${c.kind})`);
        }
      }
    }
    if (antdSites.length) {
      console.log(`  @ant-design/icons 残留用法（源已禁用，无法由公式推 ic_ 名，交 LLM 手选真实 IconPlusIc* 替换）: ${antdSites.length} 处`);
      for (const a of antdSites) {
        console.log(`    ${rel(a.file)}:${a.line}  <${a.local}>  (imported ${a.name})`);
      }
    }
  }

  // 动态 variant 站点（源 variant={expr} 非字面量）：脚本已转图标 name 但未挂 type，交 LLM 转换期解析为具体 type
  const variantDynamic = scan.variantDynamicSites || [];
  if (variantDynamic.length) {
    console.log('');
    console.log(`? 动态 variant（variant={expr}，交 LLM 转换期解析为具体 type="..."；禁丢、禁原样透传 two-tone/circle/square、禁懒惰套映射表——仅真·运行时无静态来源才用查表式）: ${variantDynamic.length} 处`);
    for (const v of variantDynamic) {
      console.log(`    ${rel(v.file)}:${v.line}  variant={${v.variantExpr}}  [${v.siteType}]${v.name ? '  name=' + v.name : ''}`);
      console.log(`      - ${v.tag.trim()}`);
    }
  }
}

function writeJson(scan, byName, outPath) {
  const names = Object.keys(byName);
  const icons = names.map((n) => {
    const e = byName[n];
    return {
      sourceName: n,
      componentName: e.match.componentName,
      callSites: e.sites.map((s) => ({
        file: rel(s.file),
        line: s.line,
        original: s.original.trim(),
        replacement: s.replacement,
      })),
    };
  });
  const imports = {};
  for (const n of names) {
    for (const s of byName[n].sites) {
      const f = rel(s.file);
      (imports[f] = imports[f] || new Set()).add(byName[n].match.componentName);
    }
  }
  const ternarySites = (scan.ternarySites || []).map((t) => {
    const [a, b] = t.candidates;
    const f = rel(t.file);
    (imports[f] = imports[f] || new Set()).add(a.match.componentName).add(b.match.componentName);
    return {
      file: rel(t.file), line: t.line, cond: t.cond, original: t.original.trim(), replacement: t.replacement,
      candidates: [
        { sourceName: a.sourceName, componentName: a.match.componentName },
        { sourceName: b.sourceName, componentName: b.match.componentName },
      ],
    };
  });
  const chainedTernarySites = (scan.chainedTernarySites || []).map((t) => {
    const f = rel(t.file);
    t.leafCandidates.forEach((c) => (imports[f] = imports[f] || new Set()).add(c.match.componentName));
    return {
      file: rel(t.file), line: t.line, cond: t.cond, original: t.original.trim(), replacement: t.replacement,
      leafCandidates: t.leafCandidates.map((c) => ({ sourceName: c.sourceName, componentName: c.match.componentName })),
    };
  });
  const dataIconSites = (scan.dataIconSites || []).map((d) => {
    const sameFile = d.arrayFile === d.renderFile;
    const f = rel(d.arrayFile);
    d.entries.forEach((e) => (imports[f] = imports[f] || new Set()).add(e.componentName));
    return {
      renderFile: rel(d.renderFile), renderLine: d.renderLine,
      arrayFile: rel(d.arrayFile), sameArrayAndRenderFile: sameFile,
      arrayName: d.arrayName, fieldName: d.fieldName, renderExpr: d.renderExpr, mode: d.mode || 'element',
      renderOriginal: d.renderOriginal.trim(), renderReplacement: d.renderReplacement,
      entries: d.entries.map((e) => ({ value: e.value, componentName: e.componentName, element: e.element })),
    };
  });
  const propWrapperSites = (scan.propWrapperSites || []).map((pw) => ({
    wrapperName: pw.wrapperName, wrapperFile: rel(pw.wrapperFile), wrapperLine: pw.wrapperLine,
    internalReplacement: pw.internalReplacement, internalOriginal: pw.internalTag.trim(),
    imports: pw.imports,
    callerEdits: pw.callerEdits.map((ce) => ({ file: rel(ce.file), raw: ce.raw.trim(), repl: ce.repl.trim() })),
  }));
  const propWrapperResidual = (scan.propWrapperResidual || []).map((pw) => ({
    wrapperName: pw.wrapperName, wrapperFile: rel(pw.wrapperFile), wrapperLine: pw.wrapperLine, reason: pw.reason,
    callers: pw.callers.map((c) => ({ file: rel(c.file), line: c.line, expr: c.expr, kind: c.kind })),
  }));
  const untracedSites = (scan.untracedSites || []).map((r) => ({
    file: rel(r.file), line: r.line, expr: r.expr, reason: r.reason, original: r.original.trim(),
  }));
  const antdSites = (scan.antdSites || []).map((a) => ({
    file: rel(a.file), line: a.line, local: a.local, imported: a.name, tag: a.tag.trim(),
  }));
  const variantDynamicSites = (scan.variantDynamicSites || []).map((v) => ({
    file: rel(v.file), line: v.line, variantExpr: v.variantExpr, name: v.name, siteType: v.siteType, tag: v.tag.trim(),
  }));
  for (const pw of scan.propWrapperSites || []) {
    for (const ce of pw.callerEdits) {
      const f = rel(ce.file);
      for (const imp of ce.imports || []) (imports[f] = imports[f] || new Set()).add(imp);
    }
  }
  const out = {
    summary: {
      totalUniqueNames: names.length,
      ternaryCount: ternarySites.length,
      chainedTernaryCount: chainedTernarySites.length,
      dataIconSiteCount: dataIconSites.length,
      propWrapperSiteCount: propWrapperSites.length,
      untracedCount: untracedSites.length,
      propWrapperResidualCount: propWrapperResidual.length,
      antdResidualCount: antdSites.length,
      variantDynamicCount: variantDynamicSites.length,
      needsLlmReview: untracedSites.length + propWrapperResidual.length + antdSites.length + variantDynamicSites.length,
    },
    icons,
    ternarySites,
    chainedTernarySites,
    dataIconSites,
    propWrapperSites,
    propWrapperResidual,
    untracedSites,
    antdSites,
    variantDynamicSites,
    imports: Object.fromEntries(Object.entries(imports).map(([k, v]) => [k, [...v].sort()])),
  };
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
}

// ─── --apply 改写 ───────────────────────────────────────────────────────────

// 源 IconPlus import 清理正则（文件已无 <IconPlus name> 残留时移除源 IconPlus 组件 import）。
// 覆盖 ict-coder 产物 shared/icon-plus(.jsx?) 的具名 import { IconPlus }。
const sourceIconPlusImportRe = /^\s*import\s*\{\s*IconPlus\s*\}\s*from\s*['"][^'"]*?(?:public\/shared|assets\/shared|shared)\/icon-plus\.jsx?['"];?\s*\r?\n?/gm;

function applyRewrites(scan, byName, srcDir) {
  // 按文件聚合改写计划：edits（标签替换）+ 所需 @hui/icon-plus 组件名
  const byFile = new Map();
  const plan = (file) => {
    if (!byFile.has(file)) byFile.set(file, { edits: [], imports: new Set() });
    return byFile.get(file);
  };

  // 字面量 name 调用点：全部 confirmed（直算），自动改写
  for (const n of Object.keys(byName)) {
    const m = byName[n].match;
    for (const s of byName[n].sites) {
      const comp = m.componentName;
      const p = plan(s.file);
      p.imports.add(comp);
      // 幂等：若调用点已被替换（tag 含目标组件名），跳过
      if (new RegExp(`<${comp}\\b`).test(s.tag)) continue;
      p.edits.push({ tag: s.tag, offset: s.offset, repl: s.replacement });
    }
  }
  // 扁平三元 name 调用点：全叶直算 confirmed，自动改写
  for (const t of scan.ternarySites || []) {
    const p = plan(t.file);
    t.candidates.forEach((c) => p.imports.add(c.match.componentName));
    if (/<IconPlusIc\b/.test(t.tag)) continue; // 幂等
    p.edits.push({ tag: t.tag, offset: t.offset, repl: t.replacement });
  }
  // 链式/嵌套三元 name 调用点：全 leaf 直算 confirmed，自动改写
  for (const t of scan.chainedTernarySites || []) {
    const p = plan(t.file);
    t.leafCandidates.forEach((c) => p.imports.add(c.match.componentName));
    if (/<IconPlusIc\b/.test(t.tag)) continue; // 幂等
    p.edits.push({ tag: t.tag, offset: t.offset, repl: t.replacement });
  }
  // 数据数组图标站点：
  //  · mode='iconRef'（直接数据数组）：保留原字段 FIELD:"ic_..."，追加 Icon: <组件引用>（arrayFile）；render <IconPlus name={IDENT.field}/> → <IDENT.Icon …/>（renderFile）
  //  · mode='element'（wrapper member）：FIELD:"ic_..." → FIELD:<Comp …/> 元素（arrayFile）；render <IconPlus name={icon}/> → {icon}（wrapper 内部）
  for (const d of scan.dataIconSites || []) {
    const ap = plan(d.arrayFile);
    for (const e of d.entries) {
      ap.imports.add(e.componentName);
      if (d.mode === 'iconRef') {
        // 幂等：raw 后已跟 , Icon: → 跳过（原字段保留，只追加 Icon 字段）
        ap.edits.push({ tag: e.raw, offset: e.offset, repl: e.element, idempotentTailRe: /^\s*,\s*Icon\s*:/ });
      } else {
        // 幂等：raw 已被改写（不再含字符串字面量形态）→ 跳过
        if (!new RegExp(`${d.fieldName}\\s*:\\s*["']`).test(e.raw)) continue;
        ap.edits.push({ tag: e.raw, offset: e.offset, repl: e.element });
      }
    }
    const rp = plan(d.renderFile);
    if (!/<IconPlus\b/.test(d.renderTag)) continue; // 幂等：render tag 已不含 <IconPlus
    rp.edits.push({ tag: d.renderTag, offset: d.renderOffset, repl: d.renderReplacement });
  }

  // 图标-prop wrapper：调用点 icon= → icon={<IconPlusIc…/>}（caller 文件）+ wrapper 内部 <IconPlus name={icon}/> → {icon}/裸（wrapper 文件）
  for (const pw of scan.propWrapperSites || []) {
    for (const ce of pw.callerEdits) {
      const p = plan(ce.file);
      for (const imp of ce.imports || []) p.imports.add(imp);
      p.edits.push({ tag: ce.raw, offset: ce.offset, repl: ce.repl });
    }
    const wp = plan(pw.wrapperFile);
    if (/<IconPlus\b/.test(pw.internalTag)) {
      wp.edits.push({ tag: pw.internalTag, offset: pw.internalOffset, repl: pw.internalReplacement });
    }
  }

  // residual 文件（untraced / 安全闸 wrapper）纳入 byFile 以触写（清理源 IconPlus import）
  for (const r of scan.untracedSites || []) plan(r.file);
  for (const pw of scan.propWrapperResidual || []) plan(pw.wrapperFile);

  let touched = 0;
  for (const [file, { edits, imports }] of byFile) {
    let text = fs.readFileSync(file, 'utf8');
    const resolved = [];
    const seenFrom = new Set();
    for (const e of edits) {
      let idx = text.indexOf(e.tag, e.offset);
      if (idx === -1) idx = text.indexOf(e.tag);
      if (idx === -1) continue;
      if (seenFrom.has(idx)) continue;
      // 幂等尾检查（直接数据数组 entry：raw 保留，只追加 Icon 字段；raw 后已跟 , Icon: → 跳过，避免重复追加）
      if (e.idempotentTailRe) {
        const tail = text.slice(idx + e.tag.length, idx + e.tag.length + 30);
        if (e.idempotentTailRe.test(tail)) continue;
      }
      seenFrom.add(idx);
      resolved.push({ from: idx, to: idx + e.tag.length, repl: e.repl });
    }
    let changed = false;
    if (resolved.length) {
      resolved.sort((a, b) => b.from - a.from);
      for (const e of resolved) {
        text = text.slice(0, e.from) + e.repl + text.slice(e.to);
      }
      changed = true;
    }
    // 注入 @hui/icon-plus import（幂等：已有则合并去重）
    if (imports.size) {
      text = ensureImport(text, [...imports].sort());
      changed = true;
    }
    // 源 IconPlus import 清理：文件已无 <IconPlus name=...> 残留 → 移除源 IconPlus 组件 import；
    // 仍有残留（untraced / 真 OPEN）→ 保留（残留站点 = check-icon-plus 硬 FAIL，交 LLM 手工）
    if (!/<IconPlus\b[\s\S]*?name\s*=/.test(text)) {
      const before = text;
      text = text.replace(sourceIconPlusImportRe, '');
      if (text !== before) changed = true;
    }
    if (changed) {
      fs.writeFileSync(file, text, 'utf8');
      touched++;
    }
  }

  // .js→.jsx / .ts→.tsx 转换 pass
  const renamed = renameJsxFiles(byFile);
  if (renamed.size) {
    fixExplicitExtensionImports(renamed, srcDir);
    console.log(`[match-icons] --apply: ${renamed.size} 个 .js/.ts 文件转 .jsx/.tsx（引入 JSX）并修引用方显式扩展名 import。`);
  }
  console.log(`[match-icons] --apply: 改写 ${touched} 个文件。`);
}

// 判定本次改写是否在 file 引入 JSX：edits 中有替换串含 <IconPlusIc。
function editIntroducesJsx(edits) {
  return edits.some((e) => e.repl.includes('<IconPlusIc'));
}

// 把因改写引入 JSX 的 .js→.jsx / .ts→.tsx 重命名，写回新路径删旧；返回 Map<oldAbs,newAbs>。
function renameJsxFiles(byFile) {
  const renamed = new Map();
  for (const [file, { edits }] of byFile) {
    if (!editIntroducesJsx(edits)) continue;
    const ext = path.extname(file);
    let newExt = null;
    if (ext === '.js') newExt = '.jsx';
    else if (ext === '.ts') newExt = '.tsx';
    if (!newExt) continue;
    const newPath = file.slice(0, file.length - ext.length) + newExt;
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(newPath, text, 'utf8');
    if (file !== newPath && fs.existsSync(file)) fs.unlinkSync(file);
    renamed.set(file, newPath);
  }
  return renamed;
}

// 扫 src/ 所有文件，把引用了 renamed 旧路径且带显式 .js/.ts 扩展名的 import 说明符改为新扩展名。
function fixExplicitExtensionImports(renamed, srcDir) {
  if (!renamed.size) return;
  const oldPaths = new Set(renamed.keys());
  const allFiles = walk(srcDir, []);
  let fixed = 0;
  for (const f of allFiles) {
    if (!fs.existsSync(f)) continue;
    let text = fs.readFileSync(f, 'utf8');
    let changed = false;
    const rewrite = (spec) => {
      if (!/\.js$/.test(spec) && !/\.ts$/.test(spec)) return spec;
      const resolved = path.resolve(path.dirname(f), spec);
      if (oldPaths.has(resolved)) {
        const newExt = path.extname(renamed.get(resolved));
        return spec.replace(/\.(js|ts)$/, newExt);
      }
      return spec;
    };
    text = text.replace(/(\bfrom\s*['"])([^'"]+)(['"])/g, (m, pre, spec, post) => {
      const ns = rewrite(spec);
      if (ns !== spec) { changed = true; return `${pre}${ns}${post}`; }
      return m;
    });
    text = text.replace(/(\bimport\s*\(\s*['"])([^'"]+)(['"]\s*\))/g, (m, pre, spec, post) => {
      const ns = rewrite(spec);
      if (ns !== spec) { changed = true; return `${pre}${ns}${post}`; }
      return m;
    });
    if (changed) {
      fs.writeFileSync(f, text, 'utf8');
      fixed++;
    }
  }
  if (fixed) console.log(`[match-icons] --apply: 修正 ${fixed} 个引用文件的显式扩展名 import。`);
}

// 确保文件含 `import { ... } from '@hui/icon-plus'`；已有则合并去重，无则插到首个 import 之后
function ensureImport(text, names) {
  const re = /import\s*\{([^}]*)\}\s*from\s*['"]@hui\/icon-plus['"];?/g;
  const existing = new Set();
  let firstPos = -1;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (firstPos === -1) firstPos = m.index;
    m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => existing.add(n));
  }
  for (const n of names) existing.add(n);
  const merged = `import { ${[...existing].sort().join(', ')} } from '@hui/icon-plus';`;

  if (firstPos !== -1) {
    const stripped = text.replace(
      /^\s*import\s*\{[^}]*\}\s*from\s*['"]@hui\/icon-plus['"];?\s*\r?\n?/gm,
      ''
    );
    const head = stripped.match(/^\s*import[^\n]*\r?\n/m);
    if (head) {
      const at = head.index + head[0].length;
      return stripped.slice(0, at) + merged + '\n' + stripped.slice(at);
    }
    return merged + '\n' + stripped;
  }

  const head = text.match(/^\s*import[^\n]*\r?\n/m);
  if (head) {
    const at = head.index + head[0].length;
    return text.slice(0, at) + merged + '\n' + text.slice(at);
  }
  return merged + '\n' + text;
}

// ─── 主流程 ──────────────────────────────────────────────────────────────────

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetRoot = path.resolve(opts.targetRoot);
  const srcDir = path.join(targetRoot, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error(`[match-icons] 目标工程无 src/ 目录: ${srcDir}`);
    process.exit(1);
  }

  const files = walk(srcDir, []);
  const scan = {
    files: files.length,
    totalSites: 0,
    ternarySites: [],
    chainedTernarySites: [],
    variableSites: [],
    dataIconSites: [],
    untracedSites: [], // 追不到源（跨边界 props/useMemo/推入函数）→ 交 LLM 按 closed-set 判：闭集→转 / 真 OPEN（无 ic_ 名）→按业务语义手选真实 IconPlusIc*，禁占位
    propWrapperSites: [], // 图标-prop wrapper（自动改写）：调用点 icon= → icon={<IconPlusIc…/>} + 内部 → {icon}
    propWrapperResidual: [], // 安全闸 wrapper（任一调用方不可静态解析）→ 整组交 LLM
    antdSites: [], // @ant-design/icons 残留用法（源已禁用，作兜底）
    variantDynamicSites: [], // 源 variant={expr} 动态（非字面量）→ 脚本不挂 type，交 LLM 转换期解析为具体 type（禁丢、禁原样透传源词汇、禁懒惰套映射表）
  };
  // byName: sourceName -> { match, sites: [{file,line,original,replacement,offset,tag}] }
  const byName = {};

  // 文件文本缓存（Phase B 跨文件数组/对象解析需要）
  const textCache = new Map();
  const memberSites = []; // 待 Phase B 解析的 name={IDENT.FIELD} 站点

  function addSite(name, file, line, original, replacement, offset, tag) {
    if (!byName[name]) {
      byName[name] = { match: resolveLeaf(name), sites: [] };
    }
    byName[name].sites.push({ name, file, line, original, replacement, offset, tag });
    scan.totalSites++;
  }

  // 源 variant={expr}（非字面量）动态站点：脚本不挂 type，记录交 LLM 转换期解析为具体 type（产物避免出现映射表）。
  // 同一 offset 去重（多次调用 extractIconProps 只记一次）。
  const _vDynSeen = new Set();
  function noteVariantDynamic(file, line, offset, tag, props, name, siteType) {
    if (!props || !props.variantExpr) return;
    const key = `${file}:${offset}`;
    if (_vDynSeen.has(key)) return;
    _vDynSeen.add(key);
    scan.variantDynamicSites.push({
      file, line, offset, tag, variantExpr: props.variantExpr,
      name: name || null, siteType: siteType || 'literal',
    });
  }

  // 处理一处扁平三元 name 调用点：两候选各自直算 + buildReplacement，组装条件渲染替换串。
  function addTernarySite(t, file, text) {
    const line = lineOfOffset(text, t.offset);
    const props = extractIconProps(t.tag);
    const context = detectContext(text, t.offset);
    const candidates = t.candidates.map((srcName) => {
      const match = byName[srcName] ? byName[srcName].match : resolveLeaf(srcName);
      return { sourceName: srcName, match, replacement: buildReplacement(match, props, context) };
    });
    const [a, b] = candidates;
    const inner = `${t.cond} ? ${a.replacement} : ${b.replacement}`;
    const replacement = wrapIfNeeded(inner, text, t.offset);
    scan.ternarySites.push({
      file, line, offset: t.offset, tag: t.tag, original: t.tag, cond: t.cond,
      candidates, replacement,
    });
    scan.totalSites++;
    noteVariantDynamic(file, line, t.offset, t.tag, props, null, 'ternary');
  }

  // 链式/嵌套三元：各字面量分支 leaf 直算 → 自动拼 nested 条件渲染
  function addChainedTernarySite(t, file, text) {
    const line = lineOfOffset(text, t.offset);
    const props = extractIconProps(t.tag);
    const context = detectContext(text, t.offset);
    const leafCandidates = t.candidates.map((srcName) => {
      const match = byName[srcName] ? byName[srcName].match : resolveLeaf(srcName);
      return { sourceName: srcName, match, replacement: buildReplacement(match, props, context) };
    });
    // 构 nested 条件渲染：t.cond 里每个字面量 leaf 按出现序换成对应 icon+ 元素
    let leafIdx = 0;
    const inner = t.cond.replace(/["']([^"']*)["']/g, () => {
      const lc = leafCandidates[leafIdx++];
      return lc.replacement;
    });
    const replacement = wrapIfNeeded(inner, text, t.offset);
    scan.chainedTernarySites.push({
      file, line, offset: t.offset, tag: t.tag, original: t.tag, cond: t.cond,
      leafCandidates, replacement,
    });
    scan.totalSites++;
    noteVariantDynamic(file, line, t.offset, t.tag, props, null, 'ternary-chained');
  }

  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    textCache.set(file, text);

    // a. 源 <IconPlus name="ic_..."/> 调用点（字面量 name）
    const iconSites = scanIconComponent(text);
    for (const s of iconSites) {
      const match = byName[s.name] ? byName[s.name].match : resolveLeaf(s.name);
      const props = extractIconProps(s.tag);
      const context = detectContext(text, s.offset);
      const replacement = buildReplacement(match, props, context);
      const line = lineOfOffset(text, s.offset);
      addSite(s.name, file, line, s.tag, replacement, s.offset, s.tag);
      noteVariantDynamic(file, line, s.offset, s.tag, props, s.name, 'literal');
    }

    // b. @ant-design/icons 残留用法（源已禁用，作兜底扫描 → residual 交 LLM 手选替换）
    if (opts.includeAntdIcons) {
      const antd = scanAntdIcons(text);
      for (const u of antd.usages) {
        const line = lineOfOffset(text, u.offset);
        scan.antdSites.push({ file, line, offset: u.offset, tag: u.tag, local: u.local, name: u.name });
      }
    }

    // c. <IconPlus name={...}/> 动态 name（常量传播 + 三元 + 变量分流）
    const constMap = buildConstMap(text);
    const dyn = scanDynamicIcons(text, constMap);
    // 常量传播命中的变量 / name={"ic_..."} → 当字面量走 addSite
    for (const l of dyn.literals) {
      const match = byName[l.value] ? byName[l.value].match : resolveLeaf(l.value);
      const props = extractIconProps(l.tag);
      const context = detectContext(text, l.offset);
      const replacement = buildReplacement(match, props, context);
      const line = lineOfOffset(text, l.offset);
      addSite(l.value, file, line, l.tag, replacement, l.offset, l.tag);
      noteVariantDynamic(file, line, l.offset, l.tag, props, l.value, 'literal');
    }
    for (const t of dyn.ternaryFlat) addTernarySite(t, file, text);
    for (const t of dyn.ternaryChained) addChainedTernarySite(t, file, text);
    for (const v of dyn.variables) {
      scan.variableSites.push({
        file, line: lineOfOffset(text, v.offset), offset: v.offset, tag: v.tag, original: v.tag,
        expr: v.expr, isMember: v.isMember,
      });
      scan.totalSites++;
    }
    // 成员表达式 name={IDENT.field} → 暂存，Phase B 跨文件解析
    for (const mb of dyn.members) {
      memberSites.push({
        file, line: lineOfOffset(text, mb.offset), offset: mb.offset, tag: mb.tag, original: mb.tag,
        root: mb.root, fieldName: mb.fieldName, expr: mb.expr,
      });
      scan.totalSites++;
    }
  }

  // Phase B：解析成员表达式站点 → dataIconSite（同文件/跨文件静态数组/对象地图）或 untracedSite
  for (const site of memberSites) {
    const renderText = textCache.get(site.file);
    let arrName = findLoopBinding(renderText, site.root);
    let directArray = false;
    if (!arrName) {
      arrName = site.root; // 直接索引模式：root 即数组名
      directArray = true;
    }
    const decl = resolveArrayDecl(arrName, site.file, textCache, srcDir);
    let objName = null;
    let objDecl = null;
    let directObject = false;
    if (!decl) {
      objName = findObjectMapBinding(renderText, site.root);
      if (!objName) {
        objName = site.root;
        directObject = true;
      }
      objDecl = resolveObjectDecl(objName, site.file, textCache, srcDir);
    }
    if (!decl && !objDecl) {
      // 追不到源（跨边界 props/useMemo/非静态容器）→ untraced：交 LLM 按 closed-set 判
      scan.untracedSites.push({
        file: site.file, line: site.line, offset: site.offset, tag: site.tag, original: site.tag,
        expr: site.expr, reason: 'no-traceable-source',
      });
      continue;
    }
    let containerFile, containerOpenIdx, containerName, directContainer;
    let fnHasNonLiteral, fnExtract, nonLiteralReason;
    if (decl) {
      containerFile = decl.arrayFile;
      containerOpenIdx = decl.arrOpenIdx;
      containerName = arrName;
      directContainer = directArray;
      fnHasNonLiteral = hasNonLiteralField;
      fnExtract = extractDataIconFields;
      nonLiteralReason = 'non-literal-field-in-array';
    } else {
      containerFile = objDecl.objFile;
      containerOpenIdx = objDecl.objOpenIdx;
      containerName = objName;
      directContainer = directObject;
      fnHasNonLiteral = hasNonLiteralObjectField;
      fnExtract = extractObjectIconFields;
      nonLiteralReason = 'non-literal-field-in-object';
    }
    const containerText = textCache.get(containerFile);
    if (fnHasNonLiteral(containerText, containerOpenIdx, site.fieldName)) {
      scan.untracedSites.push({
        file: site.file, line: site.line, offset: site.offset, tag: site.tag, original: site.tag,
        expr: site.expr, reason: nonLiteralReason,
      });
      continue;
    }
    const entries = fnExtract(containerText, containerOpenIdx, site.fieldName);
    if (!entries.length) {
      scan.untracedSites.push({
        file: site.file, line: site.line, offset: site.offset, tag: site.tag, original: site.tag,
        expr: site.expr, reason: 'no-string-literal-entries',
      });
      continue;
    }
    // 逐字面量直算 → IconPlusIc* 组件引用。原字段（icon/name/任何名）原样保留（name 在代码里还有用途），
    // 新增 Icon: <组件引用>（bare ref，不带 props）；props（size/color/variant/passthrough）移到 render 站点。
    const props = extractIconProps(site.tag);
    const context = detectContext(renderText, site.offset);
    const resolved = entries.map((e) => {
      const m = byName[e.value] ? byName[e.value].match : resolveLeaf(e.value);
      const componentName = m.componentName;
      const element = `${e.raw}, Icon: ${componentName}`;
      return { value: e.value, offset: e.offset, raw: e.raw, componentName, element };
    });
    // render <IconPlus name={IDENT.field} size=.. color=.. variant=.. …/> → <IDENT.Icon iconSize=.. iconColor=.. type=.. …/>（props 挂到 render 站点）
    const renderRepl = buildDataIconElement(`${site.root}.Icon`, props, context);
    scan.dataIconSites.push({
      renderFile: site.file, renderLine: site.line, renderOffset: site.offset, renderTag: site.tag,
      renderOriginal: site.tag, renderReplacement: renderRepl, renderExpr: site.expr,
      arrayFile: containerFile, arrayName: containerName, fieldName: site.fieldName, root: site.root,
      directArray: directContainer, mode: 'iconRef', entries: resolved,
    });
    noteVariantDynamic(site.file, site.line, site.offset, site.tag, props, null, 'data-array-render');
  }

  // Phase C：图标-prop wrapper 组件（SoftTag/ToggleRow）。两半耦合改写：
  // 调用点 icon= → icon={<IconPlusIc…/>}；内部 <IconPlus name={icon}/> → {icon}/裸透传。
  // 调用方 icon={expr} 按 <IconPlus name={expr}/> 同套解析；任一不可静态解析 → 安全闸整组交 LLM。
  {
    const nameDefs = new Map(); // wrapperName -> [{ file, renderOffset, renderTag }]
    const wrapperInternalSites = new Set(); // "file:offset" — 从 variableSites 剔除（Phase C 接管）
    for (const file of files) {
      const t = textCache.get(file);
      for (const w of scanIconPropWrappers(t)) {
        if (!nameDefs.has(w.wrapperName)) nameDefs.set(w.wrapperName, []);
        nameDefs.get(w.wrapperName).push({ file, renderOffset: w.renderOffset, renderTag: w.renderTag });
        wrapperInternalSites.add(`${file}:${w.renderOffset}`);
      }
    }
    scan.variableSites = (scan.variableSites || []).filter((v) => !wrapperInternalSites.has(`${v.file}:${v.offset}`));

    for (const [wrapperName, defs] of nameDefs) {
      if (defs.length !== 1) {
        // 同名多定义歧义 → 全退 residual
        for (const d of defs) {
          scan.propWrapperResidual.push({
            wrapperName, wrapperFile: d.file,
            wrapperLine: lineOfOffset(textCache.get(d.file), d.renderOffset),
            reason: 'ambiguous-wrapper-name', callers: [],
          });
        }
        continue;
      }
      const { file: wrapperFile, renderOffset, renderTag } = defs[0];
      const wrapperText = textCache.get(wrapperFile);
      const wrapperLine = lineOfOffset(wrapperText, renderOffset);
      const wrapperProps = extractIconProps(renderTag);
      const wrapperContext = detectContext(wrapperText, renderOffset);
      const internalReplacement = wrapIfNeeded('icon', wrapperText, renderOffset);
      const escName = wrapperName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const callers = [];
      let skipped = false;
      let skipReason = '';
      for (const cf of files) {
        const ct = textCache.get(cf);
        const re = new RegExp(`<${escName}\\b[\\s\\S]*?(?:\\/>|>)`, 'g');
        let cm;
        while ((cm = re.exec(ct)) !== null) {
          const tagStart = cm.index;
          const tag = cm[0];
          const span = getPropSpan(tag, 'icon');
          if (!span) continue;
          const propOffset = tagStart + span.offsetRel;
          const callerLine = lineOfOffset(ct, tagStart);
          const c = { file: cf, line: callerLine, tagStart, tag, propOffset, raw: span.raw };
          if (span.kind === 'literal') {
            c.kind = 'literal';
            c.value = span.value;
            callers.push(c);
            continue;
          }
          // braced
          const parsed = parseNameExpr(span.expr);
          if (!parsed) {
            c.kind = 'unresolvable'; c.expr = span.expr; callers.push(c);
            skipped = true; skipReason = skipReason || 'unresolvable-icon-expr'; continue;
          }
          if (parsed.kind === 'literal') {
            c.kind = 'literal'; c.value = parsed.value; callers.push(c);
          } else if (parsed.kind === 'ternary-flat') {
            c.kind = 'ternary'; c.cond = parsed.cond; c.candidates = parsed.candidates; callers.push(c);
          } else if (parsed.kind === 'ternary-chained') {
            c.kind = 'unresolvable'; c.expr = span.expr; callers.push(c);
            skipped = true; skipReason = skipReason || 'chained-ternary-icon';
          } else {
            const expr = parsed.expr;
            const idMatch = expr.match(/^([A-Za-z_$][\w$]*)$/);
            const memMatch = !idMatch && expr.match(/^([A-Za-z_$][\w$]*)(?:\[[^\]]+\])*\.([A-Za-z_$][\w$]*)$/);
            if (idMatch) {
              const cmap = buildConstMap(ct);
              if (cmap.has(idMatch[1])) {
                c.kind = 'literal'; c.value = cmap.get(idMatch[1]).literal; c.resolvedVar = idMatch[1]; callers.push(c);
              } else {
                c.kind = 'unresolvable'; c.expr = expr; callers.push(c);
                skipped = true; skipReason = skipReason || 'unresolved-ident-icon';
              }
            } else if (memMatch) {
              const ident = memMatch[1];
              const fieldName = memMatch[2];
              let arrName = findLoopBinding(ct, ident);
              let directArray = false;
              if (!arrName) { arrName = ident; directArray = true; }
              let decl = resolveArrayDecl(arrName, cf, textCache, srcDir);
              let containerKind = 'array';
              let containerName = arrName;
              let directContainer = directArray;
              if (!decl) {
                let objName = findObjectMapBinding(ct, ident);
                let directObject = false;
                if (!objName) { objName = ident; directObject = true; }
                const objDecl = resolveObjectDecl(objName, cf, textCache, srcDir);
                if (!objDecl) {
                  c.kind = 'unresolvable'; c.expr = expr; callers.push(c);
                  skipped = true; skipReason = skipReason || 'no-traceable-source'; continue;
                }
                decl = { containerFile: objDecl.objFile, containerOpenIdx: objDecl.objOpenIdx };
                containerKind = 'object';
                containerName = objName;
                directContainer = directObject;
              } else {
                decl = { containerFile: decl.arrayFile, containerOpenIdx: decl.arrOpenIdx };
              }
              const containerText = textCache.get(decl.containerFile);
              const fnHasNonLiteral = containerKind === 'array' ? hasNonLiteralField : hasNonLiteralObjectField;
              const fnExtract = containerKind === 'array' ? extractDataIconFields : extractObjectIconFields;
              if (fnHasNonLiteral(containerText, decl.containerOpenIdx, fieldName)) {
                c.kind = 'unresolvable'; c.expr = expr; callers.push(c);
                skipped = true; skipReason = skipReason || (containerKind === 'array' ? 'non-literal-field' : 'non-literal-field-in-object'); continue;
              }
              const entries0 = fnExtract(containerText, decl.containerOpenIdx, fieldName);
              if (!entries0.length) {
                c.kind = 'unresolvable'; c.expr = expr; callers.push(c);
                skipped = true; skipReason = skipReason || 'no-string-literal-entries'; continue;
              }
              c.kind = 'member'; c.ident = ident; c.fieldName = fieldName; c.containerName = containerName; c.directContainer = directContainer; c.decl = decl; c.containerKind = containerKind; callers.push(c);
            } else {
              c.kind = 'unresolvable'; c.expr = expr; callers.push(c);
              skipped = true; skipReason = skipReason || 'unparsable-icon-expr';
            }
          }
        }
      }

      if (skipped) {
        // 安全闸：整组交 LLM
        scan.propWrapperResidual.push({
          wrapperName, wrapperFile, wrapperLine, reason: skipReason,
          callers: callers.map((c) => ({ file: c.file, line: c.line, expr: c.expr || c.value, kind: c.kind })),
        });
        continue;
      }

      // 非跳过：生成 callerEdits（字面量/常量/扁平三元）+ member→dataIconSites + wrapper 内部 edit
      const callerEdits = [];
      const importSet = new Set();
      let hasConvertCaller = false;
      for (const c of callers) {
        // variant 取调用方（caller）优先：wrapper 内部 render 常为 <IconPlus name={icon} variant={variant}/>（转发 wrapper prop，
        // braced 解不出 → 丢 type）。caller <SoftTag icon={x} variant="two-tone"> 的字面量 variant 才是真实值，覆盖进 merged：
        //   caller 字面量 variant → merged.variant（buildDataIconElement 转 type），清 variantExpr；
        //   caller 动态 variant → merged.variantExpr（交 LLM），清 variant；
        //   caller 无 variant → 沿用 wrapper 内部 render 的 variant/variantExpr。
        // size/color/className/passthrough 不从 caller 合并——它们属内部 render 的图标样式 / 调用方 onClick 等留在 <SoftTag> 上（callerEdit 只换 icon= prop）。
        const callerProps = extractIconProps(c.tag);
        const merged = Object.assign({}, wrapperProps);
        if (callerProps.variant != null) { merged.variant = callerProps.variant; merged.variantExpr = undefined; }
        else if (callerProps.variantExpr != null) { merged.variantExpr = callerProps.variantExpr; merged.variant = undefined; }
        if (c.kind === 'literal') {
          const mres = byName[c.value] ? byName[c.value].match : resolveLeaf(c.value);
          const comp = mres.componentName;
          const el = buildDataIconElement(comp, merged, wrapperContext);
          callerEdits.push({ file: c.file, offset: c.propOffset, raw: c.raw, repl: `icon={${el}}`, imports: [comp] });
          importSet.add(comp);
          hasConvertCaller = true;
          noteVariantDynamic(c.file, c.line, c.tagStart, c.tag, merged, c.value, 'wrapper-caller');
        } else if (c.kind === 'ternary') {
          const [aSrc, bSrc] = c.candidates;
          const am = byName[aSrc] ? byName[aSrc].match : resolveLeaf(aSrc);
          const bm = byName[bSrc] ? byName[bSrc].match : resolveLeaf(bSrc);
          const aEl = buildDataIconElement(am.componentName, merged, wrapperContext);
          const bEl = buildDataIconElement(bm.componentName, merged, wrapperContext);
          callerEdits.push({ file: c.file, offset: c.propOffset, raw: c.raw, repl: `icon={${c.cond} ? ${aEl} : ${bEl}}`, imports: [am.componentName, bm.componentName] });
          importSet.add(am.componentName); importSet.add(bm.componentName);
          hasConvertCaller = true;
          noteVariantDynamic(c.file, c.line, c.tagStart, c.tag, merged, null, 'wrapper-caller');
        } else if (c.kind === 'member') {
          const containerText = textCache.get(c.decl.containerFile);
          const fnExtract = c.containerKind === 'array' ? extractDataIconFields : extractObjectIconFields;
          const entries = fnExtract(containerText, c.decl.containerOpenIdx, c.fieldName).map((e) => {
            const mres = byName[e.value] ? byName[e.value].match : resolveLeaf(e.value);
            const element = `${c.fieldName}: ${buildDataIconElement(mres.componentName, merged, wrapperContext)}`;
            return { value: e.value, offset: e.offset, raw: e.raw, componentName: mres.componentName, element };
          });
          scan.dataIconSites.push({
            renderFile: wrapperFile, renderLine: wrapperLine, renderOffset, renderTag, renderOriginal: renderTag,
            renderReplacement: internalReplacement, renderExpr: 'icon',
            arrayFile: c.decl.containerFile, arrayName: c.containerName, fieldName: c.fieldName, root: c.ident, directArray: c.directContainer,
            mode: 'element', entries,
          });
          hasConvertCaller = true;
          noteVariantDynamic(c.file, c.line, c.tagStart, c.tag, merged, null, 'wrapper-caller-member');
        }
      }
      if (!hasConvertCaller) continue;
      scan.propWrapperSites.push({
        wrapperName, wrapperFile, wrapperLine,
        internalOffset: renderOffset, internalTag: renderTag, internalReplacement,
        callerEdits, imports: [...importSet].sort(),
      });
    }
  }

  // variableSites（标识符/未解析）并入 untraced 报告（跨边界，交 LLM 追源）
  for (const v of scan.variableSites || []) {
    scan.untracedSites.push({
      file: v.file, line: v.line, offset: v.offset, tag: v.tag, original: v.original,
      expr: v.expr, reason: v.isMember ? 'dynamic-member' : 'dynamic-variable',
    });
  }
  scan.variableSites = [];

  // 报告
  reportConsole(scan, byName);

  if (opts.apply) {
    applyRewrites(scan, byName, srcDir);
    const residualCount = (scan.untracedSites || []).length + (scan.propWrapperResidual || []).length + (scan.antdSites || []).length;
    const variantDynCount = (scan.variantDynamicSites || []).length;
    if (residualCount || variantDynCount) {
      console.log(`\n[match-icons] --apply 完成；residual ${residualCount} 处交 LLM 手工（残留 <IconPlus name> = check-icon-plus 硬 FAIL）${variantDynCount ? `；动态 variant ${variantDynCount} 处交 LLM 转换期解析为具体 type（VARIANT_TYPE_LOST 兜底）` : ''}。`);
    } else {
      console.log('\n[match-icons] --apply 完成；residual 0 处（全部 <IconPlus name> 已转静态 import）。');
    }
  }
}

main();
