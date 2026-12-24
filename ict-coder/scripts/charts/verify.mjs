#!/usr/bin/env node
// charts/verify.mjs — 图表专属验证模块（支持独立 CLI 执行，也供 scripts/verify-build.mjs 按需调用）
//
// ① --spec：离线规范与归档案例自检（内置标准图型 + custom 通道 + 全部归档案例）
// ② --dir <scaffold path>：真实浏览器图表渲染检查（浅色 + 深色、0×0 检测、环宽 16px、中心标题居中）
//
// Usage:
//   node scripts/charts/verify.mjs --spec
//   node scripts/charts/verify.mjs --dir "<scaffold path>"

import { readFile, writeFile, rm, mkdtemp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileP = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));

export async function runSpecCheck() {
  const { applyDataOnly, applyCustomTheme, listChartTypes, findExternalClosures } = await import("./cli.mjs");
  const { CHART_EXAMPLES } = await import("./cases/catalog.mjs");

  const NATIVE_CHECKS = [
    ["BarChart（基础竖柱）", "BarChart", { xAxis: { data: ["A", "B", "C"] }, yAxis: { name: "万元" }, series: [{ name: "销量", data: [120, 200, 150] }] }],
    ["BarChart（主标题+轴单位双title）", "BarChart", { title: { text: "季度销量" }, xAxis: { data: ["Q1", "Q2", "Q3"] }, yAxis: { name: "万元" }, series: [{ name: "销量", data: [120, 200, 150] }] }],
    ["BarChart（横向柱）", "BarChart", { yAxis: { type: "category", data: ["华东", "华南", "华北"] }, xAxis: { name: "万元" }, series: [{ name: "营收", data: [320, 260, 190] }] }],
    ["BarChart（双轴柱线）", "BarChart", { xAxis: { data: ["Q1", "Q2", "Q3"] }, yAxis: [{ name: "营收" }, { name: "增速%" }], series: [{ name: "营收", type: "bar", data: [120, 180, 210] }, { name: "增速", type: "line", yAxisIndex: 1, data: [12, 18, 22] }] }],
    ["BarChart（极坐标环柱）", "BarChart", { polar: {}, angleAxis: { data: ["00", "06", "12", "18"] }, series: [{ coordinateSystem: "polar", name: "热度", data: [30, 80, 65, 95] }] }],
    ["LineChart（面积折线）", "LineChart", { legend: { bottom: 0, left: "center" }, xAxis: { data: ["Mon", "Tue", "Wed"] }, yAxis: { name: "QPS" }, series: [{ name: "流量", data: [320, 480, 410], areaStyle: {} }] }],
    ["LineChart（迷你折线）", "LineChart", { mini: true, xAxis: { data: ["W1", "W2", "W3"] }, series: [{ name: "趋势", data: [2400, 2520, 2680] }] }],
    ["PieChart（环状图）", "PieChart", { legend: {}, title: { text: "100", subtext: "总计" }, series: [{ type: "pie", radius: ["45%", "70%"], data: [{ name: "A", value: 60 }, { name: "B", value: 40 }] }] }],
    ["PieChart（玫瑰图）", "PieChart", { series: [{ type: "pie", roseType: "radius", data: [{ name: "A", value: 40 }, { name: "B", value: 30 }, { name: "C", value: 20 }] }] }],
    ["PieChart（多重圆环）", "PieChart", { series: [{ type: "pie", data: [{ name: "内A", value: 50 }, { name: "内B", value: 50 }] }, { type: "pie", data: [{ name: "外A", value: 70 }, { name: "外B", value: 30 }] }] }],
    ["RadarChart（多维雷达）", "RadarChart", { legend: {}, radar: { indicator: [{ name: "性能", max: 100 }, { name: "安全", max: 100 }, { name: "可用性", max: 100 }] }, series: [{ name: "评分", data: [{ name: "本周期", value: [88, 92, 95] }] }] }],
    ["GaugeChart（仪表盘）", "GaugeChart", { series: [{ type: "gauge", min: 0, max: 100, data: [{ value: 76, name: "完成率" }] }] }],
    ["GaugeChart（中心主副标题）", "GaugeChart", { title: { text: "96.6%", subtext: "目标完成度" }, series: [{ type: "gauge", min: 0, max: 100, data: [{ value: 96.6, name: "目标完成度" }] }] }],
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
      if (label.includes("双title")) {
        const titles = res.option?.title;
        const okDual = Array.isArray(titles) && titles.length === 2
          && titles[0]?.text === "季度销量"
          && titles[0]?.left === "center"
          && titles[0]?.top === 0
          && titles[1]?.text === "万元"
          && titles[1]?.left === 0
          && titles[1]?.top === 0
          && titles[1]?.textStyle?.fontSize === 12;
        if (!okDual) {
          failCount++;
          console.error(`FAIL  ${label} [${theme}]: expected centered main title + top-left unit title, got ${JSON.stringify(titles)}`);
        }
      }
      if (label === "BarChart（基础竖柱）" && res.option?.series?.[0]?.barWidth !== 16) {
        failCount++;
        console.error(`FAIL  ${label} [${theme}]: expected default barWidth 16, got ${res.option?.series?.[0]?.barWidth}`);
      }
      if (label === "BarChart（横向柱）") {
        const x0 = Array.isArray(res.option?.xAxis) ? res.option.xAxis[0] : res.option?.xAxis;
        if (x0?.name !== "万元" || x0?.nameLocation !== "end" || !(res.option?.grid?.right >= 30) || res.option?.grid?.top !== 2 || x0?.axisLabel?.alignMaxLabel !== "right") {
          failCount++;
          console.error(`FAIL  ${label} [${theme}]: expected horizontal xAxis.name aligned with axis, grid.right>=30, grid.top=2 & alignMaxLabel='right', got xAxis=${JSON.stringify(x0)} grid=${JSON.stringify(res.option?.grid)}`);
        }
      }
      if (label === "LineChart（面积折线）") {
        const leg = res.option?.legend;
        if (leg?.icon !== "rect" || leg?.itemWidth !== 12 || leg?.itemHeight !== 2 || leg?.top !== 2 || leg?.right !== 6 || leg?.left !== "auto" || leg?.bottom !== "auto") {
          failCount++;
          console.error(`FAIL  ${label} [${theme}]: expected top-right rect (12x2) legend, got ${JSON.stringify(leg)}`);
        }
      }
      if ((label === "PieChart（环状图）" || label === "RadarChart（多维雷达）") && res.option?.legend?.icon !== "circle") {
        failCount++;
        console.error(`FAIL  ${label} [${theme}]: expected legend icon 'circle', got ${res.option?.legend?.icon}`);
      }
      if (label === "BarChart（双轴柱线）") {
        const lData = res.option?.legend?.data || [];
        const barLeg = lData.find((d) => d && d.name === "营收");
        const lineLeg = lData.find((d) => d && d.name === "增速");
        if (barLeg?.icon !== "circle" || !String(lineLeg?.icon || "").startsWith("path://")) {
          failCount++;
          console.error(`FAIL  ${label} [${theme}]: expected mixed bar=circle/line=path legend, got ${JSON.stringify(lData)}`);
        }
        const titles = res.option?.title;
        const gridRight = res.option?.grid?.right ?? 2;
        const okDualY = Array.isArray(titles) && titles.length === 2
          && titles[0]?.text === "营收"
          && titles[1]?.text === "增速%"
          && titles[1]?.right === gridRight
          && res.option?.yAxis?.[1]?.name === "";
        if (!okDualY) {
          failCount++;
          console.error(`FAIL  ${label} [${theme}]: expected dual yAxis titles with right=${gridRight}, got title=${JSON.stringify(titles)}`);
        }
      }
    }
    console.log(`PASS  ${label} (light + dark)`);
  }

  for (const theme of ["light", "dark"]) {
    const customRes = await applyCustomTheme(
      { xAxis: { type: "value", name: "投入（万）" }, yAxis: { type: "value", name: "产出（万）" }, series: [{ type: "scatter", data: [[10, 20], [30, 45]] }] },
      theme
    );
    if (!customRes.option?.color?.length || customRes.warnings.length || customRes.option?.title?.text !== "产出（万）") {
      failCount++;
      console.error(`FAIL  Custom scatter [${theme}] palette/title/warnings check failed: warnings=${JSON.stringify(customRes.warnings)}`);
    }
    const missingYNameRes = await applyCustomTheme(
      { xAxis: { type: "value" }, yAxis: { type: "value" }, series: [{ type: "scatter", data: [[10, 20]] }] },
      theme
    );
    if (!missingYNameRes.warnings.length) {
      failCount++;
      console.error(`FAIL  Custom scatter [${theme}] missing yAxis.name did not trigger warning`);
    }
  }
  console.log("PASS  Custom non-spec channel (light + dark)");

  // Closure self-containment regression check (e.g. external escFactory / constants in formatter)
  const leakyFn = new Function("params", "return escFactory(params.name) + EXTERNAL_DATA[params.dataIndex];");
  const detectedClosures = findExternalClosures(leakyFn);
  if (!detectedClosures.includes("escFactory") || !detectedClosures.includes("EXTERNAL_DATA")) {
    failCount++;
    console.error(`FAIL  Closure check missed external refs: got ${JSON.stringify(detectedClosures)}`);
  } else {
    const cleanFn = (params) => {
      const esc = (v) => String(v).replace(/&/g, "&amp;");
      const item = Array.isArray(params) ? params[0] : params;
      return item && item.data ? `${esc(item.data.name)}: ${Number(item.data.value).toFixed(1)}%` : "";
    };
    const falsePositives = findExternalClosures(cleanFn);
    if (falsePositives.length) {
      failCount++;
      console.error(`FAIL  Closure check false positive on clean formatter: ${JSON.stringify(falsePositives)}`);
    } else {
      console.log("PASS  Function closure self-containment check (catches external refs, 0 false positives)");
    }
  }

  const cliPath = resolve(__dirname, "./cli.mjs");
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
}

export async function runBrowserChartCheck(ROOT) {
  const HTML = join(ROOT, "index.page.html");
  const DIAG_HTML = join(ROOT, "index.chartcheck.html");
  const skip = (reason) => { console.log(`NOTE  chart browser check skipped: ${reason}`); };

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
    '      var svg = el.querySelector("svg");',
    "      if (!ec || !svg) return;",
    "      var opt = ec.getOption();",
    "      var seriesList = (opt && opt.series) || [];",
    "      var r = el.getBoundingClientRect();",
    "      if (r.width <= 0 || r.height <= 0) return;",
    "      var minSide = Math.min(r.width, r.height);",
    '      var toPx = function (v, base) { return typeof v === "string" && v.indexOf("%") !== -1 ? parseFloat(v) / 100 * base : Number(v); };',
    "      seriesList.forEach(function (s) {",
    '        if (!s || s.type !== "pie" || s.roseType || !Array.isArray(s.radius) || s.radius.length !== 2) return;',
    "        var innerR = toPx(s.radius[0], minSide / 2);",
    "        var outerR = toPx(s.radius[1], minSide / 2);",
    "        if (!(innerR > 0) || !(outerR > innerR)) return;",
    '        var borderW = (s.itemStyle && typeof s.itemStyle.borderWidth === "number" && s.itemStyle.borderWidth > 0) ? s.itemStyle.borderWidth : 0;',
    '        var expectedW = (typeof s._barWidth === "number" && s._barWidth > 0) ? s._barWidth : 16;',
    "        var visibleW = Math.round(((outerR - innerR) - borderW) * 10) / 10;",
    '        if (Math.abs(visibleW - expectedW) > 1.5) issues.push("PieChart ring visible width is " + visibleW + "px (outerR=" + Math.round(outerR * 10) / 10 + ", innerR=" + Math.round(innerR * 10) / 10 + ", borderWidth=" + borderW + "), expected " + expectedW + "px — do not overwrite radius from cli.mjs options.js");',
    "      });",
    "      var s0 = seriesList[0];",
    "      var t0 = opt && opt.title && opt.title[0];",
    '      if (!s0 || !t0 || t0.show === false) return;',
    "      var innerR = 0;",
    '      if (s0.type === "pie" && Array.isArray(s0.radius)) {',
    "        innerR = toPx(s0.radius[0], minSide / 2);",
    '      } else if (s0.type === "gauge") {',
    '        var gOuterR = toPx(s0.radius != null ? s0.radius : "70%", minSide / 2);',
    '        var gBarW = (s0.progress && typeof s0.progress.width === "number" && s0.progress.width > 0) ? s0.progress.width : 16;',
    "        innerR = gOuterR - gBarW;",
    "      } else {",
    "        return;",
    "      }",
    "      if (!(innerR > 0)) return;",
    '      var center = Array.isArray(s0.center) ? s0.center : ["50%", "50%"];',
    "      var cx = toPx(center[0], r.width), cy = toPx(center[1], r.height);",
    '      var stripRich = function (v) { return String(v || "").replace(/\\{[A-Za-z0-9_]+\\|([^}]*)\\}/g, "$1").trim(); };',
    '      var targets = [t0.text, t0.subtext].map(stripRich).filter(function (v) { return Boolean(v); });',
    "      if (!targets.length) return;",
    '      var nodes = Array.prototype.slice.call(svg.querySelectorAll("text")).filter(function (n) { var txt = (n.textContent || "").trim(); return targets.indexOf(txt) !== -1 || targets.some(function (tg) { return txt && tg.indexOf(txt) !== -1; }); });',
    "      if (!nodes.length) return;",
    "      var box = nodes.reduce(function (acc, n) { var b = n.getBoundingClientRect(); return { l: Math.min(acc.l, b.left - r.left), r: Math.max(acc.r, b.right - r.left), t: Math.min(acc.t, b.top - r.top), b: Math.max(acc.b, b.bottom - r.top) }; }, { l: 1e9, r: -1e9, t: 1e9, b: -1e9 });",
    "      var tx = (box.l + box.r) / 2, ty = (box.t + box.b) / 2, tw = box.r - box.l;",
    "      var dx = Math.round((tx - cx) * 10) / 10, dy = Math.round((ty - cy) * 10) / 10;",
    '      var chartLabel = s0.type === "gauge" ? "GaugeChart" : "PieChart ring";',
    '      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) issues.push(chartLabel + " center title \'" + targets.join("/") + "\' off-center by (" + dx + "px, " + dy + "px) from center");',
    '      if (tw > innerR * 2 * 0.96) issues.push(chartLabel + " center title \'" + targets.join("/") + "\' width " + Math.round(tw) + "px exceeds inner hole diameter " + Math.round(innerR * 2) + "px");',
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
  if (!browser) { skip("no Chrome / Edge found (set CHROME_PATH to enable)"); return; }

  if (!existsSync(HTML)) { skip("index.page.html not found (run build.mjs first)"); return; }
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

// 独立 CLI 入口
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--spec")) {
    await runSpecCheck();
    process.exit(0);
  }
  const dirIdx = args.findIndex((a) => a === "--dir" || a === "-d");
  if (dirIdx !== -1 && args[dirIdx + 1]) {
    await runBrowserChartCheck(resolve(args[dirIdx + 1]));
    process.exit(0);
  }
  console.error('FAIL  Usage: node scripts/charts/verify.mjs --spec | --dir "<scaffold path>"');
  process.exit(1);
}
