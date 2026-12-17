/* ==========================================================================
   NovaPulse · charts.js
   ECharts option builders. Kept intentionally plain: one accent colour family,
   no gradients, no animation tricks.
   ========================================================================== */

window.NP = window.NP || {};
NP.charts = {};

NP.COLORS = {
  navy: "#0b2545",
  navy2: "#2c4d75",
  teal: "#0f9d8b",
  tealLight: "#7fc9bd",
  orange: "#e0861a",
  gray: "#c7d0db",
  red: "#d0453b",
  green: "#2f8f5b",
};

const AXIS_STYLE = {
  axisLine: { lineStyle: { color: "#e4e9f0" } },
  axisTick: { show: false },
  axisLabel: { color: "#6b7c93", fontSize: 11 },
  splitLine: { lineStyle: { color: "#eef2f7" } },
};

NP.charts.base = function (extra) {
  return Object.assign(
    {
      textStyle: {
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", "PingFang SC", Arial, sans-serif',
      },
      animationDuration: 450,
      tooltip: {
        backgroundColor: "rgba(11,37,69,.94)",
        borderWidth: 0,
        textStyle: { color: "#fff", fontSize: 12 },
        padding: [8, 10],
      },
    },
    extra || {}
  );
};

NP.charts.get = function (id) {
  const el = document.getElementById(id);
  if (!el) return null;
  let inst = echarts.getInstanceByDom(el);
  if (!inst) inst = echarts.init(el, null, { renderer: "canvas" });
  NP.charts._instances = NP.charts._instances || [];
  if (NP.charts._instances.indexOf(inst) === -1) NP.charts._instances.push(inst);
  return inst;
};

NP.charts.resizeAll = function () {
  (NP.charts._instances || []).forEach(function (i) {
    if (i && !i.isDisposed()) i.resize();
  });
};

window.addEventListener("resize", NP.debounce(NP.charts.resizeAll, 150));

/* --------------------------------------------------- horizontal theme bars */
NP.charts.themeRanking = function (id, rows, highlightKey) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  const sorted = rows.slice().sort((a, b) => a.value - b.value);
  inst.setOption(
    NP.charts.base({
      grid: { left: 6, right: 46, top: 8, bottom: 6, containLabel: true },
      xAxis: Object.assign({ type: "value" }, AXIS_STYLE),
      yAxis: Object.assign(
        {
          type: "category",
          data: sorted.map((r) => r.label),
          axisLabel: { color: "#2b3f57", fontSize: 11.5 },
        },
        AXIS_STYLE
      ),
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: function (p) {
          const r = sorted[p[0].dataIndex];
          return (
            "<b>" + r.label + "</b><br/>" + r.zh + "<br/>" + r.value + " comments · " + r.share
          );
        },
      },
      series: [
        {
          type: "bar",
          data: sorted.map(function (r) {
            return {
              value: r.value,
              itemStyle: {
                color: highlightKey && r.key === highlightKey ? NP.COLORS.navy : NP.COLORS.teal,
                borderRadius: [0, 3, 3, 0],
              },
            };
          }),
          barWidth: 14,
          label: {
            show: true,
            position: "right",
            color: "#6b7c93",
            fontSize: 11,
            formatter: "{c}",
          },
        },
      ],
    }),
    true
  );
};

/* ------------------------------------------------------------------- donut */
NP.charts.donut = function (id, items, centerLabel) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  const total = items.reduce((s, i) => s + i.value, 0);
  inst.setOption(
    NP.charts.base({
      tooltip: {
        trigger: "item",
        formatter: function (p) {
          return p.name + ": " + p.value + " (" + p.percent + "%)";
        },
      },
      legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 7,
        itemHeight: 7,
        textStyle: { fontSize: 11, color: "#6b7c93" },
      },
      series: [
        {
          type: "pie",
          radius: ["52%", "74%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: "#fff", borderWidth: 2 },
          label: { show: false },
          data: items.map((i) => ({ name: i.name, value: i.value, itemStyle: { color: i.color } })),
        },
      ],
      graphic: [
        {
          type: "text",
          left: "center",
          top: "38%",
          style: {
            text: NP.fmt(total),
            fontSize: 17,
            fontWeight: 700,
            fill: "#0b2545",
            textAlign: "center",
          },
        },
        {
          type: "text",
          left: "center",
          top: "50%",
          style: { text: centerLabel, fontSize: 10.5, fill: "#93a1b3", textAlign: "center" },
        },
      ],
    }),
    true
  );
};

/* ------------------------------------------------------------- vertical bar */
NP.charts.bar = function (id, labels, values, opts) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  opts = opts || {};
  inst.setOption(
    NP.charts.base({
      grid: { left: 4, right: 12, top: 18, bottom: 4, containLabel: true },
      xAxis: Object.assign(
        { type: "category", data: labels, axisLabel: { color: "#6b7c93", fontSize: 10.5, interval: 0 } },
        AXIS_STYLE
      ),
      yAxis: Object.assign({ type: "value" }, AXIS_STYLE),
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      series: [
        {
          type: "bar",
          data: values.map(function (v) {
            return { value: v, itemStyle: { color: opts.color || NP.COLORS.navy2, borderRadius: [3, 3, 0, 0] } };
          }),
          barMaxWidth: 26,
        },
      ],
    }),
    true
  );
};

/* ------------------------------------------------ ladder: count + price line */
NP.charts.ladder = function (id, rows, opts) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  opts = opts || {};
  inst.setOption(
    NP.charts.base({
      grid: { left: 4, right: 4, top: 30, bottom: 4, containLabel: true },
      legend: {
        top: 0,
        right: 0,
        icon: "roundRect",
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#6b7c93" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: function (ps) {
          const i = ps[0].dataIndex;
          const r = rows[i];
          let s = "<b>" + r.label + "</b><br/>Products: " + r.products + "<br/>Median price: " + NP.naira(r.medianPrice);
          if (r.ratings !== undefined) s += "<br/>Ratings: " + NP.fmt(r.ratings);
          if (r.comments !== undefined) s += "<br/>Comments: " + NP.fmt(r.comments);
          return s;
        },
      },
      xAxis: Object.assign(
        { type: "category", data: rows.map((r) => r.label), axisLabel: { color: "#6b7c93", fontSize: 10.5 } },
        AXIS_STYLE
      ),
      yAxis: [
        Object.assign(
          { type: "value", name: "products", nameTextStyle: { fontSize: 10, color: "#93a1b3" } },
          AXIS_STYLE
        ),
        Object.assign(
          {
            type: "value",
            name: "₦",
            nameTextStyle: { fontSize: 10, color: "#93a1b3" },
            axisLabel: { color: "#93a1b3", fontSize: 10, formatter: (v) => (v >= 1e6 ? v / 1e6 + "M" : v / 1e3 + "k") },
          },
          AXIS_STYLE,
          { splitLine: { show: false } }
        ),
      ],
      series: [
        {
          name: "Products",
          type: "bar",
          data: rows.map((r) => r.products),
          barMaxWidth: 30,
          itemStyle: { color: opts.barColor || NP.COLORS.teal, borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "Median price",
          type: "line",
          yAxisIndex: 1,
          data: rows.map((r) => r.medianPrice),
          smooth: false,
          symbol: "circle",
          symbolSize: 5,
          lineStyle: { color: NP.COLORS.orange, width: 2 },
          itemStyle: { color: NP.COLORS.orange },
        },
      ],
    }),
    true
  );
};

/* ------------------------------------------------------------ grouped bars */
NP.charts.groupedBar = function (id, categories, series) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  inst.setOption(
    NP.charts.base({
      grid: { left: 4, right: 8, top: 26, bottom: 4, containLabel: true },
      legend: {
        top: 0,
        left: 0,
        icon: "roundRect",
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 10.5, color: "#6b7c93" },
      },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      xAxis: Object.assign(
        { type: "category", data: categories, axisLabel: { color: "#6b7c93", fontSize: 10.5 } },
        AXIS_STYLE
      ),
      yAxis: Object.assign({ type: "value" }, AXIS_STYLE),
      series: series.map(function (s) {
        return {
          name: s.name,
          type: "bar",
          data: s.data,
          barMaxWidth: 22,
          itemStyle: { color: s.color, borderRadius: [3, 3, 0, 0] },
        };
      }),
    }),
    true
  );
};

/* ------------------------------------------------------------- price spread */
NP.charts.priceBars = function (id, rows) {
  const inst = NP.charts.get(id);
  if (!inst) return;
  inst.setOption(
    NP.charts.base({
      grid: { left: 4, right: 8, top: 20, bottom: 4, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: function (ps) {
          const r = rows[ps[0].dataIndex];
          return (
            "<b>" + r.brand + "</b><br/>Products: " + r.products + "<br/>Median: " + NP.naira(r.medianPrice) +
            "<br/>Range: " + NP.naira(r.minPrice) + " – " + NP.naira(r.maxPrice)
          );
        },
      },
      xAxis: Object.assign(
        {
          type: "category",
          data: rows.map((r) => r.brand),
          axisLabel: { color: "#2b3f57", fontSize: 11, interval: 0 },
        },
        AXIS_STYLE
      ),
      yAxis: Object.assign(
        {
          type: "value",
          axisLabel: { color: "#93a1b3", fontSize: 10, formatter: (v) => (v >= 1e6 ? v / 1e6 + "M" : v / 1e3 + "k") },
        },
        AXIS_STYLE
      ),
      series: [
        {
          type: "bar",
          data: rows.map((r) => r.medianPrice),
          barMaxWidth: 46,
          itemStyle: { color: NP.COLORS.navy2, borderRadius: [3, 3, 0, 0] },
          label: {
            show: true,
            position: "top",
            fontSize: 10.5,
            color: "#6b7c93",
            formatter: (p) => (p.value >= 1e6 ? (p.value / 1e6).toFixed(2) + "M" : Math.round(p.value / 1e3) + "k"),
          },
        },
      ],
    }),
    true
  );
};
