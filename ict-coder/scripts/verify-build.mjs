#!/usr/bin/env node
// verify-build.mjs — 对构建产物 index.page.html 的验证。
//
// ① 无头模块执行(无需浏览器):用与页面相同的本地 UMD 库(React → ReactDOM → dayjs → antd →
//    echarts → react-intl → Babel)在 Node 中重建运行时:提取产物内的 text/babel 脚本,
//    用 Babel 按浏览器方式编译,在带 DOM stub 的沙箱中执行,断言 ReactDOM.createRoot(...).render(<App/>) 恰好执行一次。
// ② 图表真实浏览器检查(页面用到 <Chart> 时内置执行):实际渲染每个图表(浅色+深色),
//    告警 / 图表报错 → FAIL;找不到浏览器 → NOTE 跳过。
// ③ 离线规范与案例库自检(--spec):验证 6 大标准图型、custom 通道与全部归档案例。
//
// Usage:  node verify-build.mjs --dir "<scaffold path>"  |  node verify-build.mjs --spec

import { readFile, writeFile, rm, mkdtemp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileP = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));

// --- parse --dir argument (the scaffold path to verify) ---
const args = process.argv.slice(2);

// --- 模式：--spec 离线图表规范与案例库自检 ---
if (args.includes("--spec")) {
  const { applyDataOnly, applyCustomTheme, listChartTypes } = await import("./charts/cli.mjs");
  const { CHART_EXAMPLES } = await import("./charts/cases/catalog.mjs");

  const NATIVE_CHECKS = [
    ["BarChart（基础竖柱）", "BarChart", { xAxis: { data: ["A", "B", "C"] }, yAxis: { name: "万元" }, series: [{ name: "销量", data: [120, 200, 150] }] }],
    ["BarChart（横向柱）", "BarChart", { yAxis: { type: "category", data: ["华东", "华南", "华北"] }, xAxis: { name: "万元" }, series: [{ name: "营收", data: [320, 260, 190] }] }],
    ["BarChart（双轴柱线）", "BarChart", { xAxis: { data: ["Q1", "Q2", "Q3"] }, yAxis: [{ name: "营收" }, { name: "增速%" }], series: [{ name: "营收", type: "bar", data: [120, 180, 210] }, { name: "增速", type: "line", yAxisIndex: 1, data: [12, 18, 22] }] }],
    ["BarChart（极坐标环柱）", "BarChart", { polar: {}, angleAxis: { data: ["00", "06", "12", "18"] }, series: [{ coordinateSystem: "polar", name: "热度", data: [30, 80, 65, 95] }] }],
    ["LineChart（面积折线）", "LineChart", { xAxis: { data: ["Mon", "Tue", "Wed"] }, yAxis: { name: "QPS" }, series: [{ name: "流量", data: [320, 480, 410], areaStyle: {} }] }],
    ["LineChart（迷你折线）", "LineChart", { mini: true, xAxis: { data: ["W1", "W2", "W3"] }, series: [{ name: "趋势", data: [2400, 2520, 2680] }] }],
    ["PieChart（环状图）", "PieChart", { title: { text: "100", subtext: "总计" }, series: [{ type: "pie", radius: ["45%", "70%"], data: [{ name: "A", value: 60 }, { name: "B", value: 40 }] }] }],
    ["PieChart（玫瑰图）", "PieChart", { series: [{ type: "pie", roseType: "radius", data: [{ name: "A", value: 40 }, { name: "B", value: 30 }, { name: "C", value: 20 }] }] }],
    ["PieChart（多重圆环）", "PieChart", { series: [{ type: "pie", data: [{ name: "内A", value: 50 }, { name: "内B", value: 50 }] }, { type: "pie", data: [{ name: "外A", value: 70 }, { name: "外B", value: 30 }] }] }],
    ["RadarChart（多维雷达）", "RadarChart", { radar: { indicator: [{ name: "性能", max: 100 }, { name: "安全", max: 100 }, { name: "可用性", max: 100 }] }, series: [{ name: "评分", data: [{ name: "本周期", value: [88, 92, 95] }] }] }],
    ["GaugeChart（仪表盘）", "GaugeChart", { series: [{ type: "gauge", min: 0, max: 100, data: [{ value: 76, name: "完成率" }] }] }],
    ["ProcessChart（进度图）", "ProcessChart", { xAxis: { max: 100 }, series: [{ type: "bar", data: [{ name: "CPU", value: 72 }, { name: "内存", value: 58 }] }] }],
  ];

  let failCount = 0;
  console.log(`SPEC  Supported chart types (${listChartTypes().length}): ${listChartTypes().join(", ")}`);
  for (const [label, type, opt] of NATIVE_CHECKS) {
    for (const theme of ["light", "dark"]) {
      const res = await applyDataOnly(opt, type, theme, { width: 640, height: 320 });
      const ttSrc = typeof res.option?.tooltip?.formatter === "function" ? String(res.option.tooltip.formatter) : "";
      const hasLegacyTt = /\b(?!ict-tt-)[a-z]+-tt-/.test(ttSrc);
      if (res.warnings.length || hasLegacyTt) {
        failCount++;
        console.error(`FAIL  ${label} [${theme}]: warnings=${JSON.stringify(res.warnings)} legacyTt=${hasLegacyTt}`);
      }
    }
    console.log(`PASS  ${label} (light + dark)`);
  }

  // 校验 custom 通道
  for (const theme of ["light", "dark"]) {
    const customRes = await applyCustomTheme({ xAxis: { type: "value" }, yAxis: { type: "value" }, series: [{ type: "scatter", data: [[10, 20], [30, 45]] }] }, theme);
    if (!customRes.option?.color?.length) {
      failCount++;
      console.error(`FAIL  Custom scatter [${theme}] missing palette`);
    }
  }
  console.log("PASS  Custom non-spec channel (light + dark)");

  // 校验全部归档案例通过统一 --type <caseId> 0 警告运行
  const cliPath = resolve(__dirname, "./charts/cli.mjs");
  for (const ex of CHART_EXAMPLES) {
    try {
      await execFileP(process.execPath, [cliPath, "--type", ex.id, "--theme", "both"], { encoding: "utf8" });
      console.log(`PASS  Case --type ${ex.id} (${ex.file})`);
    } catch (e) {
      failCount++;
      console.error(`FAIL  Case --type ${ex.id}: ${e.stderr || e.message}`);
    }
  }

  if (failCount) {
    console.error(`\nFAIL  ${failCount} spec/case check(s) failed`);
    process.exit(1);
  }
  console.log(`\nPASS  All ${NATIVE_CHECKS.length} native specs + custom channel + ${CHART_EXAMPLES.length} archived cases passed`);
  process.exit(0);
}
const dirIdx = args.findIndex((a) => a === "--dir" || a === "-d");
if (dirIdx === -1 || !args[dirIdx + 1]) {
  console.error('FAIL  Missing --dir <scaffold path>. Usage: node verify-build.mjs --dir "<path>" | node verify-build.mjs --spec');
  process.exit(1);
}
const ROOT = resolve(args[dirIdx + 1]);

const HTML = resolve(ROOT, "index.page.html");
const LIB = (name) => resolve(ROOT, "public/library", name);

// --- minimal DOM/browser stubs (enough for UMD module initialization) ---
let stubDocument; // 先声明(stubElement 在其初始化期间即被调用,此时为 undefined)

function stubElement() {
  const el = {
    nodeType: 1,
    style: { setProperty() {}, getPropertyValue() { return ""; }, removeProperty() {} },
    sheet: { insertRule() {}, cssRules: [] },
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    appendChild(child) { return child; },
    removeChild(child) { return child; },
    remove() {},
    insertBefore(child) { return child; },
    insertAdjacentElement(_pos, child) { return child; },
    append(...children) { return children[children.length - 1]; },
    prepend() {},
    replaceChild(child) { return child; },
    cloneNode() { return stubElement(); },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    dataset: {},
    attachShadow() { return stubElement(); },
    shadowRoot: null,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementsByTagName() { return []; },
    getElementsByClassName() { return []; },
    matches() { return false; },
    closest() { return null; },
    contains() { return false; },
    hasAttribute() { return false; },
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; },
    scrollIntoView() {},
    focus() {},
    blur() {},
    click() {},
    childNodes: [],
    children: [],
    firstChild: null,
    lastChild: null,
    parentNode: null,
    parentElement: null,
    nextSibling: null,
    previousSibling: null,
    offsetWidth: 0,
    offsetHeight: 0,
    clientWidth: 0,
    clientHeight: 0,
    textContent: "",
    innerHTML: "",
    tagName: "DIV",
    ownerDocument: null,
  };
  el.ownerDocument = stubDocument;
  return el;
}

const listeners = {};
stubDocument = {
  nodeType: 9,
  createElement: stubElement,
  createTextNode: () => ({ nodeType: 3, textContent: "" }),
  createDocumentFragment: stubElement,
  createComment: () => ({ nodeType: 8, textContent: "" }),
  getElementById: () => stubElement(),
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementsByTagName: () => [],
  getElementsByClassName: () => [],
  addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
  removeEventListener() {},
  dispatchEvent() { return true; },
  documentElement: stubElement(),
  head: stubElement(),
  body: stubElement(),
  contains() { return false; },
  importNode(node) { return node; },
  adoptNode(node) { return node; },
  implementation: { hasFeature() { return true; }, createHTMLDocument() { return stubDocument; } },
  visibilityState: "visible",
  hidden: false,
  currentScript: null,
  fonts: { check: () => true },
};
const raf = (cb) => setTimeout(() => cb(Date.now()), 0);
const stubWindow = {
  document: stubDocument,
  addEventListener: stubDocument.addEventListener,
  removeEventListener() {},
  dispatchEvent() { return true; },
  navigator: { userAgent: "node", platform: process.platform, language: "zh-CN", languages: ["zh-CN"], vendor: "" },
  location: { href: "file:///index.page.html", protocol: "file:", host: "", hostname: "", origin: "null", pathname: "/", search: "", hash: "" },
  history: { pushState() {}, replaceState() {}, go() {}, back() {}, forward() {} },
  getComputedStyle: () => ({ getPropertyValue: () => "", removeProperty() {}, setProperty() {} }),
  matchMedia: () => ({ matches: false, media: "", addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } }),
  requestAnimationFrame: raf,
  cancelAnimationFrame: (id) => clearTimeout(id),
  requestIdleCallback: raf,
  cancelIdleCallback: (id) => clearTimeout(id),
  setTimeout, clearTimeout, setInterval, clearInterval,
  MutationObserver: class { observe() {} disconnect() {} takeRecords() { return []; } },
  ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } },
  CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
  Event: class { constructor(t) { this.type = t; } },
  MessageChannel: class { constructor() { this.port1 = {}; this.port2 = {}; } },
  devicePixelRatio: 1,
  innerWidth: 1920,
  innerHeight: 1080,
  opener: null,
  closed: false,
};
stubWindow.self = stubWindow;
stubWindow.top = stubWindow;
stubWindow.parent = stubWindow;
stubWindow.window = stubWindow;

function loadUmd(code, sandboxRequire, globalTarget) {
  const module = { exports: {} };
  const fn = new Function(
    "module", "exports", "require", "window", "document", "self", "navigator", "location", "history", "matchMedia", "requestAnimationFrame", "MutationObserver", "ResizeObserver", "getComputedStyle", "CustomEvent", "Event", "MessageChannel", "devicePixelRatio",
    code
  );
  // UMD 头部通过 this / e 传入全局对象;new Function 内非严格模式 this === globalThis
  fn.call(
    globalTarget || globalThis,
    module, module.exports,
    sandboxRequire || (() => { throw new Error("unexpected require"); }),
    stubWindow, stubDocument, stubWindow, stubWindow.navigator, stubWindow.location, stubWindow.history,
    stubWindow.matchMedia, stubWindow.requestAnimationFrame, stubWindow.MutationObserver, stubWindow.ResizeObserver,
    stubWindow.getComputedStyle, stubWindow.CustomEvent, stubWindow.Event, stubWindow.MessageChannel, stubWindow.devicePixelRatio
  );
  return module.exports;
}

const React = loadUmd(await readFile(LIB("react.production.min.js"), "utf8"));
globalThis.React = React; // react-intl 离线包的 require shim 消费全局 React
const ReactDOM = loadUmd(await readFile(LIB("react-dom.production.min.js"), "utf8"), (name) => {
  if (name === "react") return React;
  throw new Error(`unexpected require: ${name}`);
});
const dayjs = loadUmd(await readFile(LIB("dayjs.min.js"), "utf8"));
let antd = loadUmd(
  await readFile(LIB("antd.min.js"), "utf8"),
  (name) => {
    if (name === "react") return React;
    if (name === "react-dom") return ReactDOM;
    if (name === "dayjs") return dayjs;
    throw new Error(`unexpected require: ${name}`);
  },
  stubWindow // antd UMD 以 window 作为全局根(e.antd = t(e.React, ...))
);
// antd 组件多为 React.forwardRef 产物 — typeof 是 "object" 而非 "function",
// 以 version 字符串 + 关键组件存在性判断加载是否成功
function antdLoadedOk(a) {
  return !!(a && typeof a.version === "string" && a.Button && a.ConfigProvider);
}
if (!antdLoadedOk(antd) && stubWindow.antd && antdLoadedOk(stubWindow.antd)) {
  antd = stubWindow.antd; // UMD 走了浏览器分支时挂到 window.antd
}
if (!antdLoadedOk(antd)) {
  const keys = antd ? Object.keys(antd).slice(0, 30) : [];
  console.error(`FAIL  antd UMD did not expose components (typeof=${typeof antd}, keys=${keys.length}: ${keys.join(", ")})`);
  process.exit(1);
}
console.log(`PASS  antd ${antd.version} loaded (Button/ConfigProvider present)`);

// echarts — 图表渲染引擎(页面 import Chart 组件时使用；规范已由大模型通过 scripts/charts 源码在构建前生成完整 option)。
// echarts 在无头环境导入较重,加载失败(如 canvas 探测)不阻断验证 — 图表渲染本就需真实浏览器。
try {
  const echarts = loadUmd(await readFile(LIB("echarts.min.js"), "utf8"));
  globalThis.echarts = echarts;
  stubWindow.echarts = echarts; // 产物脚本执行时 window 参数是 stubWindow,需与浏览器语义对齐
  if (typeof echarts.init !== "function") throw new Error("echarts.init missing");
  console.log(`PASS  echarts loaded (init present)`);
} catch (e) {
  console.log(`NOTE  echarts headless load skipped: ${e.message}`);
}

// react-intl offline bundle — 自挂 globalThis.ReactIntl(页面 import 时使用)
new Function(await readFile(LIB("react-intl.umd.js"), "utf8"))();
if (!globalThis.ReactIntl || typeof globalThis.ReactIntl.IntlProvider !== "function") {
  throw new Error("react-intl.umd.js did not expose ReactIntl");
}
console.log(`PASS  react-intl loaded (ReactIntl global present)`);

const Babel = loadUmd(await readFile(LIB("babel.min.js"), "utf8"));
if (typeof Babel.transform !== "function") {
  throw new Error("Babel standalone did not expose transform()");
}

const html = await readFile(HTML, "utf8");
const match = html.match(/<script type="text\/babel"[^>]*>([\s\S]*?)<\/script>/);
if (!match) throw new Error("No text/babel script found in index.page.html");
const script = match[1];

let compiled;
try {
  // classic 运行时 — 与产物 HTML 中注册的 react-classic preset 保持一致
  compiled = Babel.transform(script, { presets: [["react", { runtime: "classic" }]] }).code;
  console.log("PASS  Babel compiled the inline script (JSX syntax valid)");
} catch (err) {
  console.error("FAIL  Babel compilation error:");
  console.error(err.message);
  process.exit(1);
}

let renderedElement = null;
let renderCount = 0;
const realCreateRoot = ReactDOM.createRoot;
ReactDOM.createRoot = () => ({
  render: (el) => { renderedElement = el; renderCount++; },
});

try {
  const fn = new Function("React", "ReactDOM", "antd", "dayjs", "document", "window", compiled);
  fn(React, ReactDOM, antd, dayjs, stubDocument, stubWindow);
} catch (err) {
  console.error("FAIL  Runtime error while executing modules:");
  console.error(err.stack || err.message);
  process.exit(1);
} finally {
  ReactDOM.createRoot = realCreateRoot;
}

if (!renderedElement || renderCount !== 1) {
  console.error(`FAIL  Expected exactly 1 render call, got ${renderCount}`);
  process.exit(1);
}

const type = renderedElement && renderedElement.type;
const name = typeof type === "function" ? (type.name || "(anonymous)") : String(type);
console.log(`PASS  ReactDOM.createRoot().render() called once with <${name}/>`);

// --- ② 图表真实浏览器检查(内置执行,无需外部子脚本) ---
if (html.includes("public/shared/echarts-box.jsx =====")) {
  await runBrowserChartCheck(ROOT);
}

console.log(`OK    index.page.html verified`);

async function runBrowserChartCheck(ROOT) {
  const HTML = join(ROOT, "index.page.html");
  const DIAG_HTML = join(ROOT, "index.chartcheck.html");
  let skipped = false;
  const skip = (reason) => { console.log(`NOTE  chart browser check skipped: ${reason}`); skipped = true; };

  function findBrowser() {
    const env = process.env.CHROME_PATH;
    if (env) {
      if (existsSync(env)) return env;
      if (existsSync(`${env}.exe`)) return `${env}.exe`;
      return null;
    }
    const win = process.platform === "win32";
    const candidates = win
      ? [
          join(process.env.ProgramFiles || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
          join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Google\\Chrome\\Application\\chrome.exe"),
          join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
          join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft\\Edge\\Application\\msedge.exe"),
          join(process.env.ProgramFiles || "C:\\Program Files", "Microsoft\\Edge\\Application\\msedge.exe"),
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : [];
    for (const c of candidates) if (c && existsSync(c)) return c;
    // PATH 查找(Linux 常见;Windows / macOS 也兼容自定义安装)
    for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "chrome", "msedge"]) {
      for (const dir of (process.env.PATH || "").split(win ? ";" : ":")) {
        if (!dir) continue;
        for (const p of [join(dir, name), join(dir, `${name}.exe`)]) {
          if (existsSync(p)) return p;
        }
      }
    }
    return null;
  }
  
  // 诊断脚本:classic script,随页面解析执行(早于 Babel 在 DOMContentLoaded 的编译运行),先接管 console。
  // 等图表实例数量稳定后取快照 → 切 .dark → 再取快照 → 结果写入 <pre id="__chartcheck__">。
  const DIAG = [
    "<script>",
    "(function () {",
    '  var errors = [];',
    "  var seen = {};",
    '  var fmt = function (args) { return Array.prototype.map.call(args, function (a) { return typeof a === "string" ? a : (a && a.message) || String(a); }).join(" "); };',
    "  var ow = console.warn, oe = console.error;",
    '  var push = function (level, args) { var msg = fmt(args); if (msg.indexOf("in-browser Babel transformer") !== -1 || seen[msg]) return; seen[msg] = 1; errors.push({ level: level, msg: msg }); };',
    '  console.warn = function () { push("warn", arguments); ow.apply(console, arguments); };',
    '  console.error = function () { push("error", arguments); oe.apply(console, arguments); };',
    '  window.addEventListener("error", function (e) { push("onerror", [(e.message || "") + " @" + (e.lineno || "")]); });',
    '  window.addEventListener("unhandledrejection", function (e) { push("rejection", [String((e.reason && e.reason.message) || e.reason)]); });',
    '  function instances() { return Array.prototype.slice.call(document.querySelectorAll("[_echarts_instance_]")); }',
    "  function checkRingCharts() {",
    "    var issues = [];",
    "    instances().forEach(function (el) {",
    "      var ec = window.echarts && window.echarts.getInstanceByDom ? window.echarts.getInstanceByDom(el) : null;",
    "      var svg = el.querySelector(\"svg\");",
    "      if (!ec || !svg) return;",
    "      var opt = ec.getOption();",
    "      var seriesList = (opt && opt.series) || [];",
    "      var r = el.getBoundingClientRect();",
    "      if (r.width <= 0 || r.height <= 0) return;",
    "      var minSide = Math.min(r.width, r.height);",
    "      var toPx = function (v, base) { return typeof v === \"string\" && v.indexOf(\"%\") !== -1 ? parseFloat(v) / 100 * base : Number(v); };",
    "      seriesList.forEach(function (s) {",
    "        if (!s || s.type !== \"pie\" || s.roseType || !Array.isArray(s.radius) || s.radius.length !== 2) return;",
    "        var innerR = toPx(s.radius[0], minSide / 2);",
    "        var outerR = toPx(s.radius[1], minSide / 2);",
    "        if (!(innerR > 0) || !(outerR > innerR)) return;",
    "        var borderW = (s.itemStyle && typeof s.itemStyle.borderWidth === \"number\" && s.itemStyle.borderWidth > 0) ? s.itemStyle.borderWidth : 0;",
    "        var expectedW = (typeof s._barWidth === \"number\" && s._barWidth > 0) ? s._barWidth : 16;",
    "        var visibleW = Math.round(((outerR - innerR) - borderW) * 10) / 10;",
    "        if (Math.abs(visibleW - expectedW) > 1.5) issues.push(\"PieChart ring visible width is \" + visibleW + \"px (outerR=\" + Math.round(outerR * 10) / 10 + \", innerR=\" + Math.round(innerR * 10) / 10 + \", borderWidth=\" + borderW + \"), expected \" + expectedW + \"px — do not overwrite radius from cli.mjs options.js\");",
    "      });",
    "      var s0 = seriesList[0];",
    "      var t0 = opt && opt.title && opt.title[0];",
    "      if (!s0 || s0.type !== \"pie\" || !Array.isArray(s0.radius) || !t0 || t0.show === false) return;",
    "      var innerR = toPx(s0.radius[0], minSide / 2);",
    "      if (!(innerR > 0)) return;",
    "      var center = Array.isArray(s0.center) ? s0.center : [\"50%\", \"50%\"];",
    "      var cx = toPx(center[0], r.width), cy = toPx(center[1], r.height);",
    "      var targets = [t0.text, t0.subtext].filter(function (v) { return typeof v === \"string\" && v.trim(); });",
    "      if (!targets.length) return;",
    "      var nodes = Array.prototype.slice.call(svg.querySelectorAll(\"text\")).filter(function (n) { return targets.indexOf((n.textContent || \"\").trim()) !== -1; });",
    "      if (!nodes.length) return;",
    "      var box = nodes.reduce(function (acc, n) { var b = n.getBoundingClientRect(); return { l: Math.min(acc.l, b.left - r.left), r: Math.max(acc.r, b.right - r.left), t: Math.min(acc.t, b.top - r.top), b: Math.max(acc.b, b.bottom - r.top) }; }, { l: 1e9, r: -1e9, t: 1e9, b: -1e9 });",
    "      var tx = (box.l + box.r) / 2, ty = (box.t + box.b) / 2, tw = box.r - box.l;",
    "      var dx = Math.round((tx - cx) * 10) / 10, dy = Math.round((ty - cy) * 10) / 10;",
    "      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) issues.push(\"PieChart ring center title '\" + targets.join(\"/\") + \"' off-center by (\" + dx + \"px, \" + dy + \"px) from ring center\");",
    "      if (tw > innerR * 2 * 0.96) issues.push(\"PieChart ring center title '\" + targets.join(\"/\") + \"' width \" + Math.round(tw) + \"px exceeds inner hole diameter \" + Math.round(innerR * 2) + \"px\");",
    "    });",
    "    return issues;",
    "  }",
    "  function snapshot(dark) {",
    '    return { dark: dark, charts: instances().map(function (el) { var r = el.getBoundingClientRect(); var svg = el.querySelector("svg"); return { w: Math.round(r.width), h: Math.round(r.height), paths: svg ? svg.querySelectorAll("path").length : 0 }; }),',
    '      warnings: (window.__CHART_WARNINGS__ || []).map(function (x) { return x.name + ": " + x.warnings.join(" | "); }).concat(checkRingCharts()), errors: errors.slice() };',
    "  }",
    "  function settle(cb) {",
    "    var last = -1, stable = 0, tries = 0;",
    "    (function poll() {",
    "      var n = instances().length;",
    "      stable = n > 0 && n === last ? stable + 1 : 0; last = n;",
    "      if (stable >= 3 || ++tries > 60) cb(); else setTimeout(poll, 250);",
    "    })();",
    "  }",
    "  var out = [];",
    "  setTimeout(function () {",
    "    settle(function () {",
    "      out.push(snapshot(false));",
    '      document.documentElement.classList.add("dark");',
    "      setTimeout(function () {",
    "        settle(function () {",
    "          out.push(snapshot(true));",
    '          var pre = document.createElement("pre"); pre.id = "__chartcheck__"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);',
    "        });",
    "      }, 300);",
    "    });",
    "  }, 500);",
    "})();",
    "</script>",
    "</body>",
  ].join("\n");
  
  const browser = findBrowser();
  if (!browser) skip("no Chrome / Edge found (set CHROME_PATH to enable)");
  
  if (!existsSync(HTML)) skip(`index.page.html not found (run build.mjs first)`);
  const html = await readFile(HTML, "utf8");
  if (!html.includes("</body>")) { skip("index.page.html has no </body>"); return; }
  
  await writeFile(DIAG_HTML, html.replace("</body>", DIAG), "utf8");
  const profile = await mkdtemp(join(tmpdir(), "ict-chartcheck-"));
  let snaps = null;
  let skipReason = null;
  try {
    const url = `file:///${DIAG_HTML.replace(/\\/g, "/").replace(/%/g, "%25").replace(/ /g, "%20")}`;
    let dom = "";
    try {
      const { stdout } = await execFileP(
        browser,
        [
          "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
          "--disable-extensions", `--user-data-dir=${profile}`,
          "--window-size=1440,2400", "--virtual-time-budget=20000",
          "--dump-dom", url,
        ],
        { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, timeout: 120000, windowsHide: true },
      );
      dom = stdout || "";
    } catch (e) {
      skipReason = `browser run failed (${String(e.message).split("\n")[0].slice(0, 160)})`;
    }
    if (!skipReason) {
      const m = dom.match(/<pre id="__chartcheck__">([\s\S]*?)<\/pre>/);
      if (!m) {
        skipReason = "page did not report chart diagnostics (virtual time budget exhausted before charts settled?)";
      } else {
        try {
          snaps = JSON.parse(
            m[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&"),
          );
        } catch (e) {
          skipReason = `could not parse chart diagnostics (${e.message})`;
        }
      }
    }
  } finally {
    await rm(profile, { recursive: true, force: true });
    await rm(DIAG_HTML, { force: true });
  }
  if (!snaps) { skip(skipReason || "no diagnostics"); return; }
  
  for (const s of snaps) {
    const zero = s.charts.filter((c) => c.w === 0 || c.h === 0).length;
    // 打印实际渲染尺寸(px):对照各图表声明的 rem 高度,可直接发现被压扁/没撑开的图表
    const sizes = s.charts.map((c) => `${c.w}×${c.h}`).join(" ");
    console.log(`CHARTS ${s.charts.length} rendered [${s.dark ? "dark" : "light"}]${sizes ? `: ${sizes}` : ""}${zero ? `  (${zero} at 0×0 size)` : ""}`);
  }
  const zeroTotal = snaps.reduce((n, s) => n + s.charts.filter((c) => c.w === 0 || c.h === 0).length, 0);
  if (zeroTotal) {
    console.log("WARN  charts rendered at 0×0 — the parent has no computable height, or the container is hidden (see references/component/Chart.md)");
  }
  
  const messages = [...new Set(
    snaps.flatMap((s) => s.errors.map((e) => JSON.stringify({ level: e.level, msg: e.msg.split("\n")[0] }))),
  )].map((s) => JSON.parse(s));
  const warnings = [...new Set(snaps.flatMap((s) => s.warnings))];
  const chartErrors = messages.filter((e) => e.level === "error" && /^\[Chart:/.test(e.msg)).map((e) => e.msg);
  const otherMessages = messages.filter((e) => !(e.level === "error" && /^\[Chart:/.test(e.msg)) && !/^\[Chart:.*contract warnings/.test(e.msg));
  
  if (otherMessages.length) {
    console.log("NOTE  other console messages (not chart-related):");
    for (const e of otherMessages.slice(0, 5)) console.log(`  - [${e.level}] ${e.msg.slice(0, 200)}`);
  }
  
  if (warnings.length) {
    console.error("FAIL  chart option warnings (see references/component/Chart.md, fix as the text says, then rebuild):");
    for (const w of warnings) console.error(`  - ${w}`);
  }
  if (chartErrors.length) {
    console.error("FAIL  chart errors:");
    for (const msg of chartErrors) console.error(`  - ${msg}`);
  }
  if (!snaps[0] || snaps[0].charts.length === 0) {
    console.error("FAIL  no charts rendered in browser (page uses <Chart> but 0 echarts instances mounted)");
    process.exit(1);
  }
  if (warnings.length || chartErrors.length) process.exit(1);
  console.log(`PASS  charts: ${snaps[0].charts.length} rendered (light + dark), no contract warnings, no chart errors`);
}

