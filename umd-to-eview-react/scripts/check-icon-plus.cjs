#!/usr/bin/env node
/**
 * check-icon-plus.cjs — IconPlus 转换残留 + 改写回归硬闸（任一违规 exit 1）
 *
 * 源项目图标分两类：
 *   - SVG（lucide）：<Icon src="./public/uploads/icons/{name}.svg" /> —— 原样搬入，**合法件，不报**。
 *   - IconPlus：<IconPlus name="ic_..." /> —— 须转 @hui/icon-plus 静态 import（match-icons.cjs --apply）。
 *
 * 跑完 match-icons.cjs --apply + residual 手工处理后，本闸校验 converted src/：
 *
 * 1. RESIDUAL_ICONPLUS：扫残留 <IconPlus name=.../> 站点（未转静态 import = 硬 FAIL）。
 *    残留站点 = match-icons 未追到源的 untraced / LLM 未手工处理的真 OPEN / 漏改——一律 FAIL。
 *    <Icon src=.../>（SVG lucide）不报（合法搬入件）；src/shared/Icon/ 自身排除。
 *
 * 2. PROP_DROPPED_ON_ICON_REWRITE：对应 Icon.md「⚠️ 硬约束：改写 <IconPlus> 调用点必须保留原 DOM/交互 props」。
 *    闭集自动改写站点（match-icons.cjs --apply）经 collectPassthroughProps + buildReplacement 已原样透传
 *    onClick/title/aria-* /style/className 等 props。故闭集站点不丢 props；本扫描兜底拦的是 **residual 跨边界
 *    手改站点** LLM 漏搬 props（实测回归主因：主题切换 <IconPlus onClick={toggleDark}/> 手改漏 onClick →
 *    toggleDark 成死变量 → 暗色三轨永不翻转）。
 *    数据来源：读 .umd-conversion.json 的 iconPlusCallSites.interactiveProps（由 extract-umd.cjs 扫源
 *    <IconPlus name> 调用点记录）。提取源调用点携带的关键事件 handler 值签名（如 onClick={toggleDark}
 *    的值 "toggleDark"），在产物 src/ 扫所有 <IconPlusIc*> 站点核对该值签名是否保留。源有 handler 值但产物
 *    所有 IconPlusIc 站点都无 → 报 PROP_DROPPED。
 *    覆盖范围：仅核 HANDLER_PROPS（onClick、onMouse*、onKey*、onFocus、onBlur、onTouch*、onPress）的
 *    标识符/成员表达式值签名；非 handler props 与箭头函数 handler 为已知盲区不报，须人工复核。
 *
 * 3. TERNARY_WRAP_LOST：对应 Icon.md「<IconPlus name={X}/> 改写的 {} 上下文规则」。LLM residual 手改的
 *    任意条件式图标站点（扁平三元 / 链式嵌套三元 / && 条件 / 跨边界追源条件）在 JSX 子节点位须整体包一层 {}
 *    （{cond ? <IconPlusIc…/> : <IconPlusIc…/>}，非"每分支各包"）。脚本自动路径由 match-icons.cjs 的
 *    wrapIfNeeded 确定性加 {}；本扫描兜底拦 residual 手改漏加外层 {}。
 *
 * 4. ICONCOLOR_STRING：对应 Icon.md prop 映射「color→iconColor 恒为数组」。icon+ 组件的 iconColor 接收
 *    **颜色数组**（['#0067D1'] / ['currentcolor']），禁写字符串（"#0067D1" / "currentcolor"）。match-icons.cjs
 *    --apply 恒输出数组；本扫描兜底拦 residual 手改 / LLM 按旧文档惯性写成字符串（实测回归：彩色图标
 *    iconColor="#0067D1" 运行时不生效）。报 <IconPlusIc*> 上 iconColor="..." / iconColor='...'（非 {} 数组）。
 *
 * 5. PLACEHOLDER_PRESENT：占位名 IconPlusIcPublicTransverseRectangleTemplate 已从图标方案废弃——产物 src/
 *    任何位置出现该标识符即硬 FAIL（实测回归：LLM 不跑 --apply、手改时把占位当"已知安全"默认套到所有 ic_ 站点）。
 *    占位概念已删，IconPlus 一律走 normalizeIconPlusName 公式直算源 ic_... 名为真实 IconPlusIc* 导出名。
 *
 * 6. INVALID_TYPE：对应 Icon.md prop 映射「variant→type 查表映射（非原样透传）」。icon+ type 合法取值 6 个
 *    （lined/filled/lined-twotone/filled-twotone/round-bg/square-bg）；ict-coder 源 variant 词汇
 *    （two-tone/circle/square）与之不一致，match-icons.cjs 的 variantToType 查表映射。本扫描兜底拦残留
 *    type="circle"/type="square"/type="two-tone"（原样透传旧产物 / LLM 按旧文档惯性手写）及任何非合法值
 *    ——icon+ 收到非法 type 回落默认态、variant 丢失。
 *
 * 7. VARIANT_TYPE_LOST：源 <IconPlus> 带 variant 但产物对应 <IconPlusIc*>/<IDENT.Icon> 缺 type（硬 FAIL）。
 *    读 .umd-conversion.json iconPlusCallSites[*].variant（extract-umd 记录的源 variant 原文）；lined 默认省略跳过。
 *    字面量 name → normalizeIconPlusName 公式配对产物组件名核对 type；动态 name → 按源文件 basename 兜底。
 *    variant→type 是转换期查表映射，产物写具体 type="..."（动态 variant 交 LLM 转换期解析；仅真·运行时无静态来源才用查表式）。
 *
 * 8. MAP_TABLE_PRESENT（advisory 软警告，不 exit 1）：产物出现 const VARIANT_TO_TYPE / type={VARIANT_TO_TYPE[} 映射数据。
 *    核心原则：variant→type 在转换期做掉，产物避免出现映射数据（除真·运行时特殊情况）。列出位置供人工复核。
 *
 * 用法：
 *   node check-icon-plus.cjs <目标工程根>     # 扫描 + 报告；任一硬违规 exit 1（MAP_TABLE_PRESENT 软警告不 exit 1）
 *
 * 说明：
 * - 只递归扫描 <目标工程根>/src/ 下 .js/.jsx/.ts/.tsx；纯静态正则，不执行代码。
 * - 残留 <IconPlus name> 即 FAIL。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const EXTS = new Set(['.js', '.jsx', '.ts', '.tsx']);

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

// 复刻 match-icons.cjs normalizeIconPlusName：源 ic_<domain>_<rest> → IconPlusIc* 具名导出名（公式直算）。
// 用于 VARIANT_TYPE_LOST 按 源 name → 产物组件名 配对核对 type 是否带上。
function normalizeIconPlusName(rawName) {
  if (!rawName) return '';
  const arr = String(rawName).split(/[_\.\s-]/).filter(Boolean);
  const str = arr.map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1)).join('');
  return `IconPlus${str}`;
}

function lineOfOffset(text, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function rel(p) {
  return p.replace(/\\/g, '/');
}

// 判 text[pos]（'>'）是否为 JSX 开标签闭合（如 <div>、<Comp className="x">），而非比较运算符 >。
function isJsxCloseGt(text, pos) {
  let k = pos - 1;
  while (k >= 0 && /\s/.test(text[k])) k--;
  if (k < 0) return false;
  while (k >= 0) {
    const ch = text[k];
    if (ch === '<') return true;
    if (ch === '>' || ch === ';' || ch === '{' || ch === '}' || ch === ')' || ch === ']') return false;
    k--;
  }
  return false;
}

// 扫残留 <IconPlus name=.../> 站点（未转静态 import = 硬 FAIL）。
// <IconPlus\b 匹配 <IconPlus name=...>（源在线组件），不匹配 <IconPlusIc*>（已转静态 import，'s'后是'I'非边界）。
// 返回 [{ offset, tag, file, line, nameExpr }]。
function scanResidualIconPlus(text) {
  const sites = [];
  const re = /<IconPlus\b[\s\S]*?(?:\/>|<\/IconPlus>)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const tag = m[0];
    // name="lit" 字面量
    const lit = tag.match(/\bname\s*=\s*["']([^"']*)["']/);
    let nameExpr = null;
    if (lit) {
      nameExpr = `"${lit[1]}"`;
    } else {
      // name={...} 表达式（平衡花括号）
      const br = tag.match(/\bname\s*=\s*\{/);
      if (br) {
        const start = br.index + br[0].length;
        let depth = 1;
        let i = start;
        for (; i < tag.length; i++) {
          if (tag.charCodeAt(i) === 123) depth++;
          else if (tag.charCodeAt(i) === 125) {
            depth--;
            if (depth === 0) break;
          }
        }
        nameExpr = tag.slice(start, i).trim();
      }
    }
    sites.push({ offset: m.index, tag, nameExpr });
  }
  return sites;
}

function parseArgs(argv) {
  const opts = { targetRoot: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      console.error(`用法: node check-icon-plus.cjs <目标工程根>\n  扫残留 <IconPlus name> 站点 + 图标改写 props 丢失 + 条件式漏包 {} + iconColor 字符串 + 占位名出现 + 非法 type 值；任一违规 exit 1`);
      process.exit(0);
    } else if (!a.startsWith('--')) opts.targetRoot = a;
  }
  if (!opts.targetRoot) {
    console.error(`用法: node check-icon-plus.cjs <目标工程根>`);
    process.exit(1);
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetRoot = path.resolve(opts.targetRoot);
  const srcDir = path.join(targetRoot, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error(`[check-icon-plus] 目标工程无 src/ 目录: ${srcDir}`);
    process.exit(1);
  }

  const files = walk(srcDir, []);

  // ── 1. 残留 <IconPlus name=.../> 站点（未转静态 import = 硬 FAIL）──────────────
  const residual = [];
  let totalResidualSites = 0;
  for (const file of files) {
    if (rel(file).includes('/shared/Icon/')) continue; // 排除 scaffold Icon 组件自身
    const text = fs.readFileSync(file, 'utf8');
    for (const s of scanResidualIconPlus(text)) {
      totalResidualSites++;
      const line = lineOfOffset(text, s.offset);
      residual.push({
        file: rel(file), line, expr: s.nameExpr, tag: s.tag,
        issue: 'RESIDUAL_ICONPLUS',
        detail: `残留 <IconPlus name=${s.nameExpr || '(无)'}> 未转 @hui/icon-plus 静态 import——match-icons 未追到源（untraced）/ LLM 未手工处理（真 OPEN）。修复：追源闭集转静态 import；真 OPEN（无 ic_ 名）按业务语义手选真实 IconPlusIc*（禁占位、禁臆造）。`,
      });
    }
  }

  // ── 2. 改写后 <IconPlusIc*> 交互 props 丢失扫描（PROP_DROPPED_ON_ICON_REWRITE）─────
  const propDropped = [];
  const HANDLER_PROPS = ['onClick', 'onDoubleClick', 'onMouseDown', 'onMouseUp', 'onMouseEnter',
    'onMouseLeave', 'onMouseMove', 'onMouseOver', 'onMouseOut', 'onKeyDown', 'onKeyPress', 'onKeyUp',
    'onFocus', 'onBlur', 'onTouchStart', 'onTouchEnd', 'onTouchMove', 'onPress'];
  // 读交接文档 iconPlusCallSites（带 interactiveProps 的源调用点）
  let iconPlusCallSites = [];
  const convPath = path.join(targetRoot, '.umd-conversion.json');
  if (fs.existsSync(convPath)) {
    try {
      const conv = JSON.parse(fs.readFileSync(convPath, 'utf8'));
      iconPlusCallSites = Array.isArray(conv.iconPlusCallSites) ? conv.iconPlusCallSites : [];
    } catch (e) {
      console.warn(`[check-icon-plus] .umd-conversion.json 解析失败（icon props 核对跳过）：${e.message}`);
    }
  }
  // 提取源调用点里"关键事件 handler 的值签名"（如 onClick={toggleDark} → "toggleDark"）
  const sourceHandlerValues = new Map(); // value → [{ prop, sourceSite }]
  for (const site of iconPlusCallSites) {
    if (!site.interactiveProps) continue;
    for (const p of site.interactiveProps) {
      if (!HANDLER_PROPS.includes(p.name) || !p.hasValue || !p.value) continue;
      if (/^=>|^\(.*\)\s*=>|^function\b/.test(p.value)) continue; // 排除箭头函数/函数表达式
      const val = p.value.trim();
      if (!/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(val)) continue;
      if (val === p.name) continue; // 排除同名透传（onClick={onClick}）
      if (!sourceHandlerValues.has(val)) sourceHandlerValues.set(val, []);
      sourceHandlerValues.get(val).push({ prop: p.name, sourceSite: site });
    }
  }
  if (sourceHandlerValues.size) {
    const IconPlusRe = /<IconPlusIc[A-Za-z0-9]*\b[\s\S]*?(?:\/>|<\/IconPlusIc[A-Za-z0-9]*>)/g;
    const productHandlerValues = new Set();
    for (const file of files) {
      if (rel(file).includes('/shared/Icon/')) continue;
      const text = fs.readFileSync(file, 'utf8');
      IconPlusRe.lastIndex = 0;
      let im;
      while ((im = IconPlusRe.exec(text)) !== null) {
        const tag = im[0];
        for (const hp of HANDLER_PROPS) {
          const re = new RegExp(`\\b${hp}\\s*=\\s*\\{([^}]*)\\}`);
          const hm = tag.match(re);
          if (hm) {
            const v = hm[1].trim();
            if (/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(v)) {
              productHandlerValues.add(v);
            }
          }
        }
      }
    }
    for (const [val, sources] of sourceHandlerValues) {
      if (productHandlerValues.has(val)) continue;
      for (const s of sources) {
        propDropped.push({
          file: s.sourceSite.file, line: s.sourceSite.line, fn: val, sourceName: s.sourceSite.name,
          issue: 'PROP_DROPPED_ON_ICON_REWRITE',
          detail: `源 <IconPlus> 调用点（${s.sourceSite.file}:${s.sourceSite.line}，name=${s.sourceSite.name || '(无)'}）携带 ${s.prop}={${val}}，但产物 src/ 所有 <IconPlusIc*> 站点均无 ${s.prop}={${val}}——疑似 match-icons.cjs --apply / 手工图标替换把原 <IconPlus> 改写成 <IconPlusIc*> 时丢失了 ${s.prop}。check-dark-mode.cjs 静态三轨 PASS 拦不住此运行时入口断裂（${val} 若是暗色切换函数则 isDark 永不翻转）。修复：在产物对应图标站点补回 ${s.prop}={${val}}（+ title/role/tabIndex 等 a11y props），见 Icon.md「⚠️ 硬约束：改写 <IconPlus> 调用点必须保留原 DOM/交互 props」。`,
        });
      }
    }
  }

  // ── 3. 条件式图标站点漏包外层 {} 扫描（TERNARY_WRAP_LOST）──────────────────────
  const ternaryWrapLost = [];
  const IconPlusReWrap = /<IconPlusIc[A-Za-z0-9]*\b[\s\S]*?(?:\/>|<\/IconPlusIc[A-Za-z0-9]*>)/g;
  const wrapFlaggedStarts = new Set();
  for (const file of files) {
    const relFile = rel(file);
    if (relFile.includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    IconPlusReWrap.lastIndex = 0;
    let im;
    while ((im = IconPlusReWrap.exec(text)) !== null) {
      const iconStart = im.index;
      // phase 1：从 iconStart 向后走，找最外层（最左）深度 0 的条件算子 ? / && / ||
      let depth = 0;
      let i = iconStart - 1;
      let outermostOp = -1;
      const phaseBound = Math.max(0, iconStart - 800);
      while (i >= phaseBound) {
        const ch = text[i];
        if (ch === ')' || ch === ']' || ch === '}') depth++;
        else if (ch === '(' || ch === '[' || ch === '{') {
          if (depth === 0) break;
          depth--;
        } else if (depth === 0) {
          if (ch === '?') outermostOp = i;
          else if (ch === '&' && i >= 1 && text[i - 1] === '&') outermostOp = i - 1;
          else if (ch === '|' && i >= 1 && text[i - 1] === '|') outermostOp = i - 1;
          else if (ch === ';') break;
          else if (ch === '>' && i >= 1 && text[i - 1] === '=') break; // 箭头 =>
        }
        i--;
      }
      if (outermostOp < 0) continue;
      // phase 2：从 outermostOp 向左回溯到条件式左边界（depth 重置 0）
      let d2 = 0;
      let j = outermostOp - 1;
      let boundary = null;
      const condBound = Math.max(0, outermostOp - 200);
      while (j >= condBound) {
        const ch = text[j];
        if (ch === ')' || ch === ']' || ch === '}') d2++;
        else if (ch === '(' || ch === '[' || ch === '{') {
          if (d2 === 0) { boundary = { ch, pos: j }; break; }
          d2--;
        } else if (d2 === 0) {
          if (ch === '>' && isJsxCloseGt(text, j)) { boundary = { ch: '>', pos: j }; break; }
          if (ch === ';' || ch === ',') { boundary = { ch, pos: j }; break; }
          if (ch === '=' && text[j - 1] !== '=' && text[j - 1] !== '!' && text[j - 1] !== '<' && text[j - 1] !== '>' && text[j + 1] !== '=') {
            boundary = { ch, pos: j }; break;
          }
        }
        j--;
      }
      if (!boundary || boundary.ch !== '>') continue;
      const startKey = relFile + ':' + boundary.pos;
      if (wrapFlaggedStarts.has(startKey)) continue;
      wrapFlaggedStarts.add(startKey);
      const segEnd = Math.min(text.length, iconStart + im[0].length);
      let seg = text.slice(boundary.pos + 1, segEnd).replace(/\s+/g, ' ').trim();
      if (seg.length > 80) seg = seg.slice(0, 77) + '...';
      ternaryWrapLost.push({
        file: relFile, line: lineOfOffset(text, boundary.pos + 1), expr: seg,
        issue: 'TERNARY_WRAP_LOST',
        detail: `条件式图标表达式在 JSX 子节点位漏包外层 {}——前一个非空白字符是 '>'（JSX 开标签闭合），剥离 <IconPlusIc/> 后整体条件表达式须包 {}（见 Icon.md「<IconPlus name={X}/> 改写的 {} 上下文规则」）。修复：整体用 {} 包裹，如 {cond ? <IconPlusIc…/> : <IconPlusIc…/>}（整体包一层，非每分支各包）。`,
      });
    }
  }

  // ── 4. iconColor 写成字符串（非数组）扫描（ICONCOLOR_STRING）─────────────────────
  // icon+ 组件 iconColor 接收颜色数组（['#hex'] / ['currentcolor']）；iconColor="..." / iconColor='...' 为字符串，硬 FAIL。
  // 仅扫 <IconPlusIc*> 标签上的 iconColor（iconColor 是 icon+ 专属 prop，不出现在别的组件上）。
  const iconColorString = [];
  const IconPlusReColor = /<IconPlusIc[A-Za-z0-9]*\b[\s\S]*?(?:\/>|<\/IconPlusIc[A-Za-z0-9]*>)/g;
  const strColorRe = /\biconColor\s*=\s*(["'])([^"']*)\1/;
  for (const file of files) {
    const relFile = rel(file);
    if (relFile.includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    IconPlusReColor.lastIndex = 0;
    let im;
    while ((im = IconPlusReColor.exec(text)) !== null) {
      const tag = im[0];
      const sm = tag.match(strColorRe);
      if (sm) {
        const tagStart = im.index;
        // 定位 iconColor= 在全文的偏移以算行号
        const colorOffsetInTag = tag.indexOf('iconColor');
        const line = lineOfOffset(text, tagStart + (colorOffsetInTag >= 0 ? colorOffsetInTag : 0));
        iconColorString.push({
          file: relFile, line, value: sm[2],
          issue: 'ICONCOLOR_STRING',
          detail: `<IconPlusIc*> 上 iconColor="${sm[2]}" 是字符串——icon+ 组件 iconColor 接收**颜色数组**，字符串运行时不生效。修复：改成数组形式——彩色 iconColor={['${sm[2]}']}；无色继承文字 iconColor={['currentcolor']}（小写，非 "currentColor"）。见 Icon.md prop 映射「color→iconColor 恒为数组」。`,
        });
      }
    }
  }

  // ── 5. 占位名出现（PLACEHOLDER_PRESENT）──────────────────────────────────────────
  // 占位名 IconPlusIcPublicTransverseRectangleTemplate 已从图标方案废弃——IconPlus 一律走 normalizeIconPlusName
  // 公式直算源 ic_... 名为真实 IconPlusIc* 导出名（match-icons.cjs --apply 自动落）。产物 src/ 任何位置出现该
  // 占位标识符即硬 FAIL（实测回归：LLM 不跑 --apply、手改时把占位当"已知安全"默认套到所有 ic_ 站点）。
  const PLACEHOLDER = 'IconPlusIcPublicTransverseRectangleTemplate';
  const placeholderPresent = [];
  for (const file of files) {
    if (rel(file).includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    const re = /\bIconPlusIcPublicTransverseRectangleTemplate\b/g;
    let pm;
    while ((pm = re.exec(text)) !== null) {
      placeholderPresent.push({
        file: rel(file), line: lineOfOffset(text, pm.index),
        issue: 'PLACEHOLDER_PRESENT',
        detail: `产物出现已废弃的占位名 ${PLACEHOLDER}——IconPlus 占位概念已删，凡 <IconPlus name> 站点必走 normalizeIconPlusName 公式直算源 ic_... 名为真实 IconPlusIc* 导出名。修复：跑 node scripts/match-icons.cjs <工程根> --apply（幂等，已转站点跳过）；或手工把占位改成公式直算的真实 IconPlusIc* 导出名。`,
      });
    }
  }

  // ── 6. 非法 type 值扫描（INVALID_TYPE）──────────────────────────────────────────
  // icon+ 组件 type 合法取值（6 个）：lined / filled / lined-twotone / filled-twotone / round-bg / square-bg。
  // ict-coder 源 <IconPlus> variant 词汇（lined/filled/two-tone/circle/square）与 icon+ type 词汇不一致，
  // match-icons.cjs 的 variantToType 查表映射（two-tone→lined-twotone、circle→round-bg、square→square-bg）。
  // 本扫描兜底拦残留 type="circle" / type="square" / type="two-tone"（原样透传旧产物 / LLM 按旧文档惯性手写）
  // 及任何非合法值——icon+ 收到非法 type 会回落默认态，variant 丢失（同"mask 原始模板 URL 丢 variant"类失败）。
  const VALID_TYPES = new Set(['lined', 'filled', 'lined-twotone', 'filled-twotone', 'round-bg', 'square-bg']);
  const invalidType = [];
  const IconPlusReType = /<IconPlusIc[A-Za-z0-9]*\b[\s\S]*?(?:\/>|<\/IconPlusIc[A-Za-z0-9]*>)/g;
  const typeStrRe = /\btype\s*=\s*(["'])([^"']*)\1/;
  for (const file of files) {
    const relFile = rel(file);
    if (relFile.includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    IconPlusReType.lastIndex = 0;
    let im;
    while ((im = IconPlusReType.exec(text)) !== null) {
      const tag = im[0];
      const tm = tag.match(typeStrRe);
      if (tm && !VALID_TYPES.has(tm[2])) {
        const tagStart = im.index;
        const typeOffsetInTag = tag.indexOf('type');
        const line = lineOfOffset(text, tagStart + (typeOffsetInTag >= 0 ? typeOffsetInTag : 0));
        invalidType.push({
          file: relFile, line, value: tm[2],
          issue: 'INVALID_TYPE',
          detail: `<IconPlusIc*> 上 type="${tm[2]}" 不是 icon+ 合法取值（合法：lined/filled/lined-twotone/filled-twotone/round-bg/square-bg）。源 <IconPlus> variant 词汇（two-tone/circle/square）与 icon+ type 词汇不一致，须查表映射：two-tone→lined-twotone、circle→round-bg、square→square-bg。修复：改成对应合法 type 值（lined 为默认可省略不挂 type）。见 Icon.md prop 映射「variant→type 查表映射」。`,
        });
      }
    }
  }

  // ── 7. VARIANT_TYPE_LOST：源 <IconPlus> 带 variant 但产物对应 <IconPlusIc*>/<IDENT.Icon> 缺 type（硬 FAIL）────
  // variant→type 是转换期查表映射（match-icons.cjs variantToType），产物应写具体 type="..."（lined 省略）。
  // 本扫描读 .umd-conversion.json iconPlusCallSites[*].variant（extract-umd 记录的源 variant 原文），
  // 对带 variant 的源站点核对产物是否带上 type。静态 variant→产物须有 type；动态 variant→交 LLM 解析后亦须有 type。
  // lined 为默认省略——源 variant==="lined" 时产物无 type 合法，跳过。
  const variantTypeLost = [];
  // 先扫一遍产物：compName → 是否有带 type 的站点；文件 basename → 是否有带 type 的图标站点（兜底动态 name）
  const prodCompHasType = new Map(); // compName → boolean
  const prodFileBaseHasIconType = new Set(); // basename 集合：该文件有任意 <IconPlusIc*>/<*.Icon> 带 type
  const IconPlusTagReVtl = /<IconPlusIc[A-Za-z0-9]*\b[\s\S]*?(?:\/>|<\/IconPlusIc[A-Za-z0-9]*>)/g;
  const MemberIconTagRe = /<[A-Za-z_$][\w$]*\.Icon\b[\s\S]*?\/>/g;
  const anyTypeRe = /\btype\s*=\s*(?:["']|\{)/;
  for (const file of files) {
    if (rel(file).includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    const base = path.basename(file);
    IconPlusTagReVtl.lastIndex = 0;
    let im;
    while ((im = IconPlusTagReVtl.exec(text)) !== null) {
      const tag = im[0];
      const cn = tag.match(/^<(IconPlusIc[A-Za-z0-9]*)/);
      if (cn) {
        if (!prodCompHasType.has(cn[1])) prodCompHasType.set(cn[1], false);
        if (anyTypeRe.test(tag)) { prodCompHasType.set(cn[1], true); prodFileBaseHasIconType.add(base); }
      }
    }
    MemberIconTagRe.lastIndex = 0;
    let mm;
    while ((mm = MemberIconTagRe.exec(text)) !== null) {
      if (anyTypeRe.test(mm[0])) prodFileBaseHasIconType.add(base);
    }
  }
  for (const site of iconPlusCallSites) {
    if (!site.variant) continue;
    // lined 为默认省略，产物无 type 合法，跳过（含字面量 "lined"）
    if (site.variant === 'lined') continue;
    if (site.type === 'literal' && site.name) {
      const comp = normalizeIconPlusName(site.name);
      if (prodCompHasType.get(comp) !== true) {
        variantTypeLost.push({
          file: site.file, line: site.line, name: comp, variant: site.variant,
          issue: 'VARIANT_TYPE_LOST',
          detail: `源 <IconPlus> 调用点（${site.file}:${site.line}，name=${site.name}）带 variant=${site.variant}，但产物所有 <${comp}> 站点均无 type——variant→type 转换期映射缺失，variant 丢失。修复：转换期按 variant→type 查表映射写具体 type（two-tone→lined-twotone、circle→round-bg、square→square-bg、filled→filled；lined 默认省略）；动态 variant 须 trace 来源解析为具体 type，仅真·运行时无静态来源才用查表式 type={VARIANT_TO_TYPE[...]}。见 Icon.md prop 映射「variant→type 查表映射」。`,
        });
      }
    } else {
      // 动态 name（name={t.icon} 等）：按源文件 basename 兜底——产物同 basename 文件无任何带 type 的图标站点则报
      const base = path.basename(site.file);
      if (!prodFileBaseHasIconType.has(base)) {
        variantTypeLost.push({
          file: site.file, line: site.line, name: site.name || '(动态)', variant: site.variant,
          issue: 'VARIANT_TYPE_LOST',
          detail: `源 <IconPlus> 调用点（${site.file}:${site.line}，name=${site.name || '(动态)'}）带 variant=${site.variant}（动态 name），但产物同文件无任何带 type 的 <IconPlusIc*>/<IDENT.Icon> 站点——动态 variant 须转换期 trace 来源解析为具体 type（数据数组字段/常量/三元字面量分支），写入 <IDENT.Icon type="..."/>；仅真·运行时无静态来源才用查表式。见 Icon.md「variant→type 查表映射 / 动态 variant 转换期解析」。`,
        });
      }
    }
  }

  // ── 8. MAP_TABLE_PRESENT（advisory 软警告）：产物出现映射表数据（const VARIANT_TO_TYPE / type={VARIANT_TO_TYPE[）─
  // 核心原则：variant→type 在转换期做掉，产物写具体 type 值，除特殊情况（真·运行时 variant）外避免出现映射数据。
  // 本扫描列出映射表出现位置供人工复核（不 exit 1——特殊情况合法），提示确认是否确为运行时无静态来源。
  const mapTablePresent = [];
  const mapConstRe = /\bconst\s+VARIANT_TO_TYPE\s*=/g;
  const mapUsageRe = /\btype\s*=\s*\{\s*VARIANT_TO_TYPE\s*\[/g;
  for (const file of files) {
    if (rel(file).includes('/shared/Icon/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    const base = path.basename(file);
    let mc;
    mapConstRe.lastIndex = 0;
    while ((mc = mapConstRe.exec(text)) !== null) {
      const line = lineOfOffset(text, mc.index);
      mapTablePresent.push({ file: rel(file), line, base, kind: 'const', issue: 'MAP_TABLE_PRESENT',
        detail: `产物出现 const VARIANT_TO_TYPE = {...} 映射表。核心原则：variant→type 应在转换期解析为具体 type="..."，产物避免出现映射数据。请复核：确认该站点 variant 确为运行时值、无静态来源可追（真·后端下发/用户输入）；若可静态解析（字面量/常量/三元分支/数据数组字段）应改为具体 type="..." 并删除映射表。见 Icon.md「特殊情况参考形态（仅真·运行时用）」。` });
    }
    mapUsageRe.lastIndex = 0;
    while ((mc = mapUsageRe.exec(text)) !== null) {
      const line = lineOfOffset(text, mc.index);
      mapTablePresent.push({ file: rel(file), line, base, kind: 'usage', issue: 'MAP_TABLE_PRESENT',
        detail: `产物出现 type={VARIANT_TO_TYPE[...]} 运行时查表式。核心原则：variant→type 应在转换期解析为具体 type="..."。请复核该站点 variant 是否确为运行时无静态来源；若可静态解析应改为具体 type="..."。见 Icon.md「特殊情况参考形态（仅真·运行时用）」。` });
    }
  }

  // 报告
  console.log('[check-icon-plus] IconPlus 转换残留 + 改写回归校验报告');
  console.log(`  扫描范围: src/（${files.length} 个文件；<Icon src> SVG 站点合法不报、已排除 src/shared/Icon/）`);
  console.log(`  RESIDUAL_ICONPLUS: ${residual.length} 处；PROP_DROPPED_ON_ICON_REWRITE: ${propDropped.length} 处；TERNARY_WRAP_LOST: ${ternaryWrapLost.length} 处；ICONCOLOR_STRING: ${iconColorString.length} 处；PLACEHOLDER_PRESENT: ${placeholderPresent.length} 处；INVALID_TYPE: ${invalidType.length} 处；VARIANT_TYPE_LOST: ${variantTypeLost.length} 处；MAP_TABLE_PRESENT(软): ${mapTablePresent.length} 处`);
  if (residual.length) {
    console.log('');
    for (const r of residual) {
      console.log(`  ✗ ${r.file}:${r.line}  name=${r.expr || '(无)'}  [${r.issue}]`);
      console.log(`      ${r.detail}`);
    }
  }
  if (propDropped.length) {
    console.log('');
    for (const p of propDropped) {
      console.log(`  ✗ ${p.file}:${p.line}  fn=${p.fn}  [${p.issue}]`);
      console.log(`      ${p.detail}`);
    }
  }
  if (ternaryWrapLost.length) {
    console.log('');
    for (const t of ternaryWrapLost) {
      console.log(`  ✗ ${t.file}:${t.line}  [${t.issue}]  ${t.expr}`);
      console.log(`      ${t.detail}`);
    }
  }
  if (iconColorString.length) {
    console.log('');
    for (const c of iconColorString) {
      console.log(`  ✗ ${c.file}:${c.line}  iconColor="${c.value}"  [${c.issue}]`);
      console.log(`      ${c.detail}`);
    }
  }
  if (placeholderPresent.length) {
    console.log('');
    for (const p of placeholderPresent) {
      console.log(`  ✗ ${p.file}:${p.line}  [${p.issue}]`);
      console.log(`      ${p.detail}`);
    }
  }
  if (invalidType.length) {
    console.log('');
    for (const t of invalidType) {
      console.log(`  ✗ ${t.file}:${t.line}  type="${t.value}"  [${t.issue}]`);
      console.log(`      ${t.detail}`);
    }
  }
  if (variantTypeLost.length) {
    console.log('');
    for (const v of variantTypeLost) {
      console.log(`  ✗ ${v.file}:${v.line}  name=${v.name}  variant=${v.variant}  [${v.issue}]`);
      console.log(`      ${v.detail}`);
    }
  }
  if (mapTablePresent.length) {
    console.log('');
    console.log(`  ⚠ MAP_TABLE_PRESENT（软警告，不致 exit 1；核心原则：产物除真·运行时特殊情况外避免出现映射数据）:`);
    for (const m of mapTablePresent) {
      console.log(`  ⚠ ${m.file}:${m.line}  [${m.issue}] (${m.kind})`);
      console.log(`      ${m.detail}`);
    }
  }
  if (residual.length || propDropped.length || ternaryWrapLost.length || iconColorString.length || placeholderPresent.length || invalidType.length || variantTypeLost.length) {
    console.log('');
    console.log('修复：');
    console.log('  RESIDUAL_ICONPLUS：追源闭集转静态 import；真 OPEN（无 ic_ 名）按业务语义手选真实 IconPlusIc*（禁占位、禁臆造）。');
    console.log('  PROP_DROPPED_ON_ICON_REWRITE：给报出的暗色切换图标补回 onClick={fn}（+ title/role/tabIndex 等 a11y props），见 Icon.md「⚠️ 硬约束：改写 <IconPlus> 调用点必须保留原 DOM/交互 props」。');
    console.log('  TERNARY_WRAP_LOST：条件式图标在 JSX 子节点位漏包外层 {}——整体用 {} 包裹，如 {cond ? <IconPlusIc…/> : <IconPlusIc…/>}，见 Icon.md「<IconPlus name={X}/> 改写的 {} 上下文规则」。');
    console.log('  ICONCOLOR_STRING：iconColor 改成数组形式——彩色 iconColor={[\'#hex\']}；无色继承文字 iconColor={[\'currentcolor\']}（小写），见 Icon.md prop 映射「color→iconColor 恒为数组」。');
    console.log('  PLACEHOLDER_PRESENT：占位名 IconPlusIcPublicTransverseRectangleTemplate 已废弃——跑 node scripts/match-icons.cjs <工程根> --apply，或手工把占位改成公式直算的真实 IconPlusIc* 导出名。');
    console.log('  INVALID_TYPE：type 值不在 icon+ 合法集（lined/filled/lined-twotone/filled-twotone/round-bg/square-bg）——按 variant→type 映射改：two-tone→lined-twotone、circle→round-bg、square→square-bg（lined 默认可省略），见 Icon.md prop 映射「variant→type 查表映射」。');
    console.log('  VARIANT_TYPE_LOST：源 <IconPlus> 带 variant 但产物对应 <IconPlusIc*>/<IDENT.Icon> 缺 type——转换期按 variant→type 查表映射写具体 type（动态 variant 须 trace 来源解析为具体 type，仅真·运行时无静态来源才用查表式 type={VARIANT_TO_TYPE[...]}），见 Icon.md prop 映射「variant→type 查表映射 / 动态 variant 转换期解析」。');
    process.exit(1);
  } else {
    const soft = mapTablePresent.length;
    if (soft) {
      console.log(`  硬检查 PASS；另有 ${soft} 处 MAP_TABLE_PRESENT 软警告（见上，复核是否确为真·运行时特殊情况）`);
    } else {
      console.log('  无残留 <IconPlus name> 站点、无图标改写 props 丢失、无条件式漏包 {}、无 iconColor 字符串、无占位名出现、无非法 type 值、无 variant→type 丢失、无映射表数据——PASS');
    }
  }
}

main();
