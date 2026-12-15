#!/usr/bin/env node

// 将 scaffold/ 预制骨架（eview-react 单一形态）拷贝到目标工程根，并替换 package.json 的 name 和 index.html 的 title。
// 替代手动 cp -r + 手改两个字段，跨平台可用（不依赖 Unix cp）。
//
// scaffold 形态：@nce/eview-react 依赖 + aui3_1/aui3_1_dark CSS + 18 个 src/shared 包壳组件
// （Select/TextField/... 转发 @nce/eview-react）+ Icon (CSS-mask SVG) + HarmonyOS 字体 + 四层 token CSS 占位。
//
// 用法：
//   node init-scaffold.cjs <目标工程根> [项目名] [标题] [--force] [--upgrade]
//
// 参数：
//   目标工程根  必需。不存在则自动创建；非空时需 --force 确认覆盖
//   项目名      可选。写入 package.json 的 name；缺省用目标目录名
//   标题        可选。写入 index.html 的 <title>；缺省用项目名
//   --force     覆盖非空目标目录
//   --upgrade   升级模式：跳过 src/styles/ 目录拷贝，保留已有 token CSS
//               （用于源项目已是标准 Vite 工程）
//
// 示例：
//   node init-scaffold.cjs ./my-app my-app "我的应用"
//   node init-scaffold.cjs D:/projects/portal --force --upgrade

const fs = require('fs');
const path = require('path');

const scriptDir = path.dirname(__filename);
const scaffoldDir = path.join(scriptDir, '..', 'scaffold');

const targetRoot = process.argv[2];
const force = process.argv.includes('--force');
const upgrade = process.argv.includes('--upgrade');

// 位置参数：跳过 -- 开头的参数取前两个（项目名/标题）
const positional = process.argv.slice(2).filter(a => !a.startsWith('--') && a !== targetRoot);
const projectName = positional[0];
const title = positional[1];

if (!targetRoot || targetRoot === '--force' || targetRoot === '--upgrade') {
  console.error('[init-scaffold] 用法: node init-scaffold.cjs <目标工程根> [项目名] [标题] [--force] [--upgrade]');
  console.error('[init-scaffold] 示例: node init-scaffold.cjs ./my-app my-app "我的应用"');
  process.exit(1);
}

const resolvedTarget = path.resolve(targetRoot);
const resolvedName = projectName || path.basename(resolvedTarget);
const resolvedTitle = title || resolvedName;

if (!fs.existsSync(scaffoldDir)) {
  console.error(`[init-scaffold] scaffold 目录不存在: ${scaffoldDir}`);
  console.error('[init-scaffold] 脚本应位于 <skill目录>/scripts/ 下，scaffold/ 在上级目录');
  process.exit(1);
}

const skipDirs = new Set(['node_modules', '.git', 'dist']);

if (fs.existsSync(resolvedTarget)) {
  // 非空判定只忽略构建产物目录（node_modules/.git/dist）；.env 等隐藏文件是真实内容，
  // 不能因为目录"只有隐藏文件"而被判空直接覆盖
  const entries = fs.readdirSync(resolvedTarget).filter(n => !skipDirs.has(n) && n !== '.DS_Store');
  if (entries.length > 0 && !force) {
    console.error(`[init-scaffold] 目标目录非空: ${resolvedTarget}`);
    console.error(`[init-scaffold] 已有文件: ${entries.slice(0, 5).join(', ')}${entries.length > 5 ? ' ...' : ''}`);
    console.error('[init-scaffold] 如确认覆盖，加 --force 参数');
    process.exit(1);
  }
}

// copyDir()：从 scaffold/ 递归拷贝到目标根。
// --upgrade 时跳过 scaffold/src/styles（保留目标已有 token CSS）。
function copyDir(src, dst, baseDir) {
  if (!fs.existsSync(dst)) fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (skipDirs.has(name)) continue;
    const srcPath = path.join(src, name);
    const dstPath = path.join(dst, name);
    const stat = fs.statSync(srcPath);
    if (stat.isDirectory()) {
      if (upgrade && name === 'styles' && src === path.join(baseDir, 'src')) {
        skippedStyles = true;
        continue;
      }
      copyDir(srcPath, dstPath, baseDir);
    } else {
      fs.copyFileSync(srcPath, dstPath);
      copiedCount++;
    }
  }
}

let copiedCount = 0;
let skippedStyles = false;
copyDir(scaffoldDir, resolvedTarget, scaffoldDir);

const pkgPath = path.join(resolvedTarget, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8').replace(/^\uFEFF/, ''));
  pkg.name = resolvedName;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 4) + '\n', 'utf8');
}

const htmlPath = path.join(resolvedTarget, 'index.html');
if (fs.existsSync(htmlPath)) {
  let html = fs.readFileSync(htmlPath, 'utf8');
  // 替换值必须走函数形式：字符串形式下标题中的 $&/$'/$1 等会被 String.replace 特殊模式解释，写坏 index.html
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${resolvedTitle}</title>`);
  fs.writeFileSync(htmlPath, html, 'utf8');
}

console.log(`[init-scaffold] 拷贝完成: ${copiedCount} 个文件 -> ${resolvedTarget}`);
console.log(`[init-scaffold] package.json name = "${resolvedName}"`);
console.log(`[init-scaffold] index.html title = "${resolvedTitle}"`);
if (skippedStyles) {
  console.log('[init-scaffold] 升级模式：保留已有 src/styles/ 目录（token CSS 未覆盖）');
}
console.log('');
console.log('后续步骤:');
const cdPath = path.relative(process.cwd(), resolvedTarget) || '.';
console.log(`  cd ${cdPath}`);
console.log('  npm install');
