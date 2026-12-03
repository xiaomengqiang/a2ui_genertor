#!/usr/bin/env node
/**
 * check-rating-icon.cjs — antd Rate→eview-ui Rating 默认 iconName 检查（硬 FAIL）
 *
 * 对应 components/Rating.md「antd 迁移注意事项」：antd `Rate` 默认渲染 star 字符，
 * eview-ui `Rating` 的 `iconName` 默认为空、不传则不渲染图标。故迁移时源未显式传
 * `character` 的 <Rate> 一律补 `iconName="star"`，源已传 `character` 按其值映射。
 * 漏补 → 评分组件不渲染任何图标（静默失败，最高频遗漏）。
 *
 * 检查项（硬 FAIL，exit 1）：
 *   RATING_ICON_MISSING   <Rating> 元素未传 iconName prop（应为 iconName="star" 或
 *                          源 character 的映射值）——antd Rate 默认 star，eview-ui
 *                          Rating 不传 iconName 不渲染图标。
 *
 * 用 @babel/parser AST 扫描 <Rating> 开标签，逐个查 iconName 属性是否存在。
 * 纯正则会漏多行 prop / 注释穿插 / spread 等书写习惯，AST 天然覆盖。
 * 带 JSXSpreadAttribute（{...props}）的 <Rating> 跳过——iconName 可能由 spread
 * 透传，静态不可判定，记 skipped 不判 FAIL（避免误报）。
 *
 * 用法：
 *   node check-rating-icon.cjs <目标工程根>
 *
 * 退出码：0=通过（无 <Rating> 或全部已传 iconName），1=硬 FAIL，2=用法错误/无解析器。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const H = require('./lib/ast-helpers.cjs');

const EXTS = new Set(['.js', '.jsx', '.ts', '.tsx']);
const NAME = 'Rating';

function walkFiles(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else if (EXTS.has(path.extname(ent.name))) out.push(full);
  }
  return out;
}

// 开标签是否含 JSXSpreadAttribute（{...props}）——静态不可判定 propName，跳过
function hasSpreadAttribute(el) {
  for (const a of el.attributes || []) {
    if (a.type === 'JSXSpreadAttribute') return true;
  }
  return false;
}

function main() {
  const args = process.argv.slice(2);
  const rootIdx = args.findIndex((a) => !a.startsWith('--'));
  const root = rootIdx >= 0 ? path.resolve(args[rootIdx]) : process.cwd();
  const srcDir = path.join(root, 'src');
  if (!fs.existsSync(srcDir)) {
    console.error(`[check-rating-icon] 找不到 ${srcDir}，用法: node check-rating-icon.cjs <目标工程根>`);
    process.exit(2);
  }

  const parser = H.loadParser(root);
  if (!parser) {
    console.error('[check-rating-icon] 未找到 @babel/parser。目标工程跑 npm install 后重试'
      + '（@vitejs/plugin-react 已含其为传递依赖）。');
    process.exit(2);
  }

  const files = walkFiles(srcDir, []);
  const fails = [];
  const parseWarnings = [];
  let skippedSpread = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    // 粗筛：文件无 <Rating 开标签则跳过（省解析）
    if (!new RegExp(`<${NAME}\\b`).test(raw)) continue;

    const rel = path.relative(root, file);
    const parsed = H.parse(parser, raw);
    if (parsed.error) {
      parseWarnings.push(`${rel}: ${parsed.error.message}`);
      continue;
    }
    const ast = parsed.ast;

    const elements = H.findJsxElements(ast, [NAME]);
    for (const { el } of elements) {
      // 带 spread 的 <Rating {...props}> 跳过——iconName 可能由 props 透传，静态不可判定
      if (hasSpreadAttribute(el)) { skippedSpread++; continue; }

      const iconNameExpr = H.getAttrExpr(el, 'iconName');
      if (!iconNameExpr) {
        // 开标签行号（用于定位）
        const line = (el.loc && el.loc.start && el.loc.start.line)
          || (el.name && el.name.loc && el.name.loc.start && el.name.loc.start.line)
          || 0;
        fails.push({
          file: rel, line, code: 'RATING_ICON_MISSING',
          detail: `<Rating> 未传 iconName prop——antd Rate 默认渲染 star 字符，eview-ui Rating 的 iconName 默认为空、不传则不渲染图标。应补 iconName="star"（源 <Rate> 已传 character 按其值映射）。见 components/Rating.md「antd 迁移注意事项」`,
        });
      }
    }
  }

  // ---- 报告 ----
  const hitFiles = files.filter((f) => new RegExp(`<${NAME}\\b`).test(fs.readFileSync(f, 'utf8'))).length;
  console.log('[check-rating-icon] antd Rate→eview-ui Rating 默认 iconName 检查报告');
  console.log(`  扫描范围: ${srcDir}（${files.length} 个文件，含 <Rating> 的 ${hitFiles} 个）`);

  if (parseWarnings.length) {
    console.log(`\n【解析告警 — 跳过 ${parseWarnings.length} 个文件，请人工复核】`);
    for (const w of parseWarnings) console.log(`  - ${w}`);
  }

  if (skippedSpread > 0) {
    console.log(`\n  跳过 ${skippedSpread} 个带 {...props} spread 的 <Rating>（iconName 可能由 props 透传，静态不可判定，请人工确认）。`);
  }

  if (fails.length === 0) {
    console.log('\n结论: PASS — 无 <Rating>，或所有 <Rating> 均已传 iconName。');
    process.exit(0);
  }

  console.log(`\n【硬 FAIL】${fails.length} 处：`);
  for (const v of fails) console.log(`  - ${v.file}:${v.line}  [${v.code}] ${v.detail}`);
  console.log('\n  修复指引见 components/Rating.md「antd 迁移注意事项」（默认补 iconName="star"）。');
  process.exit(1);
}

main();
