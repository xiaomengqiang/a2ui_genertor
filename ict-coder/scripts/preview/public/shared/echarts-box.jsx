import { useRef, useEffect, useState, forwardRef, useImperativeHandle } from "react";

// EchartsBox — 纯 ECharts (SVG) 渲染组件，只接收最终的 ECharts option 对象（或 cli.mjs 产出的 { light, dark } 对象）。
// 所有规范套用、校验、动态数据与事件样式组装均由大模型调用 scripts/charts/cli.mjs
// 或页面自身的 JS 逻辑完成后，将最终 option 传给本组件渲染：
//
//   <Chart option={storeCompareBar} style={{ height: "19rem" }} />       // 自动跟随 <html class="dark"> 切换
//   <Chart option={finalOption} style={{ height: "19rem" }} />           // 单主题/动态组装 option

// 兼容直接传入 { light, dark } 双主题对象，按当前暗色状态选取对应 option
function resolveThemeOption(opt, isDark) {
  if (
    opt &&
    typeof opt === "object" &&
    opt.light &&
    opt.dark &&
    typeof opt.light === "object" &&
    typeof opt.dark === "object"
  ) {
    return isDark ? opt.dark : opt.light;
  }
  return opt;
}

// 注入页面计算字体，使图表文字与设计系统字体保持一致
function withPageFont(opt, dom) {
  const fontFamily = window.getComputedStyle(dom).fontFamily;
  if (!fontFamily) return opt;
  return { ...opt, textStyle: { ...(opt.textStyle || {}), fontFamily } };
}

const Chart = forwardRef(function Chart(
  { option, notMerge = true, className, style, onChartRendered, onResize },
  ref
) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const renderedRef = useRef(onChartRendered);
  const resizeRef = useRef(onResize);
  renderedRef.current = onChartRendered;
  resizeRef.current = onResize;

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );

  // 监听 <html class="dark"> 变化，自动跟随深浅色主题切换
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  // 挂载时初始化 ECharts 实例并监听容器尺寸变化；卸载时销毁
  useEffect(() => {
    const dom = containerRef.current;
    if (!dom || !window.echarts) return;

    const ecInstance = window.echarts.init(dom, null, { renderer: "svg" });
    chartRef.current = ecInstance;
    if (renderedRef.current) renderedRef.current(ecInstance);

    const ro = new ResizeObserver(() => {
      if (ecInstance.isDisposed()) return;
      ecInstance.resize();
      if (resizeRef.current) resizeRef.current(ecInstance, dom);
    });
    ro.observe(dom);

    return () => {
      ro.disconnect();
      if (!ecInstance.isDisposed()) {
        try { ecInstance.dispose(); } catch { /* ignore */ }
      }
      chartRef.current = null;
    };
  }, []);

  // option 或深浅色主题变化时直接应用最终 option
  useEffect(() => {
    const dom = containerRef.current;
    const ecInstance = chartRef.current;
    if (!dom || !ecInstance || ecInstance.isDisposed()) return;
    const resolved = resolveThemeOption(option, isDark);
    if (!resolved || typeof resolved !== "object") return;
    ecInstance.setOption(withPageFont(resolved, dom), notMerge);
    if (resizeRef.current) resizeRef.current(ecInstance, dom);
  }, [option, isDark, notMerge]);

  useImperativeHandle(ref, () => ({
    getEchartsInstance: () => chartRef.current,
    resizeHandler: () => {
      if (chartRef.current && typeof chartRef.current.resize === "function") chartRef.current.resize();
    },
  }), []);

  const wrapperStyle = { width: "100%", height: "100%", ...style };
  return <div ref={containerRef} className={className} style={wrapperStyle} />;
});

export default Chart;
