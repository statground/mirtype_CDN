(function () {
  "use strict";

  const DATA_ID = "mirtype-admin-traffic-data";
  const CHART_ID = "mirtype-admin-traffic-chart";
  const ROOT_SELECTOR = "[data-admin-dashboard-root]";
  const STATUS_SELECTOR = "[data-admin-dashboard-status]";
  const TAB_SELECTOR = "[data-admin-chart-tab]";
  const COPY = {
    ko: {
      locale: "ko-KR", heading: "방문 추이", day: "일", month: "월", year: "년",
      daily: "일별 방문 추이", monthly: "월별 방문 추이", yearly: "연도별 방문 추이",
      period: "기간", visitors: "방문자 수", pageviews: "페이지 뷰", table: "추이 데이터 표",
      show: "표시", hide: "숨기기", axes: "방문자 수는 왼쪽 축, 페이지뷰는 오른쪽 축을 사용합니다.",
      zoom: "영역 확대", back: "확대 이전", reset: "처음으로", export: "이미지 저장",
      rangeStart: "시작 범위", rangeEnd: "끝 범위", range: "표시 범위", controls: "차트 도구",
      empty: "이 기간의 기록이 없습니다.", updated: "마지막 집계",
      loading: "집계 데이터를 불러오는 중입니다.",
      stale: "최신 집계가 지연되어 마지막 정상 집계를 표시합니다.",
      error: "집계 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."
    },
    en: {
      locale: "en-US", heading: "Visitor trends", day: "Day", month: "Month", year: "Year",
      daily: "Daily visitor trends", monthly: "Monthly visitor trends", yearly: "Yearly visitor trends",
      period: "Period", visitors: "Visitors", pageviews: "Page views", table: "Trend data table",
      show: "Show", hide: "Hide", axes: "Visitors use the left axis and page views use the right axis.",
      zoom: "Area zoom", back: "Previous zoom", reset: "Reset zoom", export: "Save image",
      rangeStart: "Range start", rangeEnd: "Range end", range: "Visible range", controls: "Chart tools",
      empty: "No records in this period.", updated: "Last updated",
      loading: "Loading traffic figures.",
      stale: "The latest figures are delayed. Showing the last available figures.",
      error: "Could not load traffic figures. Try again shortly."
    },
    ru: {
      locale: "ru-RU", heading: "Динамика посещений", day: "День", month: "Месяц", year: "Год",
      daily: "Посещения по дням", monthly: "Посещения по месяцам", yearly: "Посещения по годам",
      period: "Период", visitors: "Посетители", pageviews: "Просмотры страниц", table: "Таблица посещений",
      show: "Показать", hide: "Скрыть", axes: "Посетители показаны по левой оси, просмотры страниц — по правой.",
      zoom: "Увеличить область", back: "Предыдущий масштаб", reset: "Сбросить масштаб", export: "Сохранить изображение",
      rangeStart: "Начало диапазона", rangeEnd: "Конец диапазона", range: "Видимый диапазон", controls: "Инструменты графика",
      empty: "За этот период записей нет.", updated: "Последнее обновление",
      loading: "Загрузка статистики посещений.",
      stale: "Обновление задерживается. Показаны последние доступные данные.",
      error: "Не удалось загрузить статистику. Повторите попытку позже."
    }
  };
  const ACTIVE_CLASS = "site-menu-action is-active";
  const INACTIVE_CLASS = "site-menu-action";
  const METRIC_KEYS = [
    "PageviewToday",
    "PageviewYesterday",
    "PageviewMonth",
    "PageviewYear",
    "PageviewTotal",
    "VisitorToday",
    "VisitorYesterday",
    "VisitorMonth",
    "VisitorYear",
    "VisitorTotal"
  ];
  let dashboardData = {};
  let activeMode = "daily";
  let chart = null;
  let domainNavigator = null;
  let resizeBound = false;
  let resizeObserver = null;
  let chartReady = false;
  let dashboardState = "loading";
  let labels = COPY.ko;

  function currentLabels() {
    return COPY[document.documentElement?.lang.split("-")[0]] || COPY.ko;
  }

  function updateLabels() {
    document.querySelectorAll("[data-admin-chart-label]").forEach(node => {
      node.textContent = labels[node.getAttribute("data-admin-chart-label")];
    });
  }

  function lowerCamel(key) {
    return key ? key.charAt(0).toLowerCase() + key.slice(1) : key;
  }

  function valueFor(object, key) {
    if (!object || typeof object !== "object") return undefined;
    if (Object.prototype.hasOwnProperty.call(object, key)) return object[key];
    return object[lowerCamel(key)];
  }

  function parseSeedData() {
    const node = document.getElementById(DATA_ID);
    if (!node) return {};
    try {
      return normalizeDashboard(JSON.parse(node.textContent || "{}"));
    } catch (_) {
      return {};
    }
  }

  function normalizeDashboard(payload) {
    if (!payload || typeof payload !== "object") return {};
    const data = payload.dashboard || payload.Admin || payload;
    return data && typeof data === "object" ? data : {};
  }

  function isReady(data) {
    return Boolean(valueFor(data, "Ready"));
  }

  function rowsFor(data, mode) {
    const key = mode === "yearly" ? "YearlyRows" : mode === "monthly" ? "MonthlyRows" : "DailyRows";
    const rows = valueFor(data, key);
    return Array.isArray(rows) ? rows : [];
  }

  function numberValue(value) {
    const parsed = Number(value || 0);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(labels.locale).format(numberValue(value));
  }

  function setDashboardState(state) {
    dashboardState = state;
    const root = document.querySelector(ROOT_SELECTOR);
    if (root) root.setAttribute("data-admin-dashboard-state", state);
    const status = document.querySelector(STATUS_SELECTOR);
    if (!status) return;
    status.hidden = state === "ready";
    if (status.hidden) return;
    status.textContent = labels[state];
    status.className = state === "error" || state === "stale"
      ? "mt-5 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-black text-amber-700"
      : "mt-5 rounded-2xl bg-indigo-50 px-4 py-3 text-sm font-black text-app-primary";
  }

  function setReadyState(data) {
    setDashboardState(valueFor(data, "CacheStatus") === "stale" ? "stale" : "ready");
  }

  function updateMetrics(data) {
    METRIC_KEYS.forEach((key) => {
      document.querySelectorAll(`[data-admin-metric="${key}"]`).forEach((node) => {
        node.textContent = formatNumber(valueFor(data, key));
      });
    });
  }

  function setTabs(mode) {
    document.querySelectorAll(TAB_SELECTOR).forEach((button) => {
      const active = button.getAttribute("data-admin-chart-tab") === mode;
      button.className = active ? ACTIVE_CLASS : INACTIVE_CLASS;
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function chartSpec(rows, mode) {
    const title = labels[mode];
    const data = rows.map((row) => ({
      label: String(valueFor(row, "Date") || ""),
      visitors: numberValue(valueFor(row, "Visitors")),
      pageviews: numberValue(valueFor(row, "Pageviews"))
    }));
    const numberFormat = { type: "number", useGrouping: true };
    const valueScale = data.length ? { zero: true, nice: true } : { domain: [0, 1], zero: true, nice: true };
    return {
      width: "container",
      height: "container",
      data,
      title: { text: title, align: "center" },
      padding: { left: 91, right: 114, top: 6, bottom: 92 },
      locale: labels.locale,
      theme: {
        colors: { text: "#4B5563", mutedText: "#6B7280", palette: ["#6366F1", "#B8DE29"] },
        typography: { titleSize: 22, titleWeight: 900, legendLabelWeight: 700 },
        legend: { surfaceOpacity: 0, borderWidth: 0 }
      },
      axes: {
        x: { title: false, grid: false, labels: { color: "#6B7280" } },
        y: { title: labels.visitors, position: "left", format: numberFormat, grid: true },
        y2: { title: { text: labels.pageviews, padding: 72 }, position: "right", format: numberFormat, grid: false }
      },
      layers: [
        {
          id: "visitors",
          mark: { type: "bar", position: "group", maxThickness: 28, cornerRadius: 0, fill: "#6366F1" },
          x: { field: "label", type: "ordinal" },
          y: { field: "visitors", type: "quantitative", axisId: "y", title: labels.visitors, scale: valueScale }
        },
        {
          id: "pageviews",
          mark: { type: "bar", position: "group", maxThickness: 28, cornerRadius: 0, fill: "#B8DE29" },
          x: { field: "label", type: "ordinal" },
          y: { field: "pageviews", type: "quantitative", axisId: "y2", title: labels.pageviews, scale: valueScale }
        }
      ],
      legend: {
        mode: "layers", position: "top", align: "center", orientation: "horizontal", interactive: true,
        items: [
          { id: "visitors", label: labels.visitors, color: "#6366F1", layerId: "visitors" },
          { id: "pageviews", label: labels.pageviews, color: "#B8DE29", layerId: "pageviews" }
        ],
        labels: { show: labels.show, hide: labels.hide }
      },
      interaction: {
        hover: true,
        tooltip: {
          trigger: "axis", axis: "x", shared: true, titleField: "label", pointer: "shadow",
          fields: [
            { field: "visitors", label: labels.visitors, format: "number" },
            { field: "pageviews", label: labels.pageviews, format: "number" }
          ]
        },
        domainNavigation: { axes: ["x"], wheel: "always", drag: true, keyboard: true },
        controls: false
      },
      accessibility: {
        label: title,
        description: labels.axes,
        table: true,
        navigation: true
      }
    };
  }

  function destroyChart() {
    if (domainNavigator) {
      domainNavigator.destroy();
      domainNavigator = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (chart) {
      chart.destroy();
      chart = null;
    }
  }

  function renderTable(rows) {
    const table = document.querySelector("[data-admin-traffic-table]");
    if (!table) return;
    const body = table.querySelector("[data-admin-traffic-rows]");
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const tr = document.createElement("tr");
      const date = document.createElement("th");
      date.scope = "row";
      date.textContent = valueFor(row, "Date");
      tr.append(date);
      for (const key of ["Visitors", "Pageviews"]) {
        const cell = document.createElement("td");
        const value = valueFor(row, key);
        cell.textContent = value == null ? "—" : formatNumber(value);
        tr.append(cell);
      }
      fragment.append(tr);
    }
    if (!rows.length) {
      const tr = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 3;
      cell.textContent = labels.empty;
      tr.append(cell);
      fragment.append(tr);
    }
    body.replaceChildren(fragment);
    table.hidden = false;

    const timestamp = document.querySelector("[data-admin-traffic-timestamp]");
    const generated = valueFor(dashboardData, "CacheGeneratedAt");
    if (timestamp) {
      timestamp.hidden = !generated;
      timestamp.textContent = generated ? labels.updated + " · " + generated : "";
    }
  }

  function draw(mode, previous = {}) {
    activeMode = mode;
    setTabs(mode);
    const el = document.getElementById(CHART_ID);
    if (!el || !isReady(dashboardData)) return;
    const rows = rowsFor(dashboardData, mode);
    renderTable(rows);
    const graflume = window.Graflume;
    if (!chartReady || !graflume) {
      el.hidden = true;
      const table = document.querySelector("[data-admin-traffic-table]");
      if (table) table.open = true;
      return;
    }

    el.hidden = false;
    destroyChart();
    const zoomStart = rows.length > 18 ? Math.max(0, 100 - Math.round((18 / rows.length) * 100)) : 0;
    // Preserve the inclusive first category of the original percentage window.
    const initialStart = rows.length ? Math.round((zoomStart / 100) * (rows.length - 1)) / rows.length : 0;
    const currentChart = graflume.create(el, chartSpec(rows, mode), { autoResize: true, adaptive: false });
    chart = currentChart;
    domainNavigator = graflume.attachDomainNavigator(currentChart, {
      target: el,
      axis: "x",
      initialWindow: previous.range || { start: initialStart, end: 1 },
      slider: true,
      controls: { boxZoom: true, back: true, reset: true, export: true },
      labels: {
        boxZoom: labels.zoom, back: labels.back, reset: labels.reset, exportPng: labels.export,
        rangeStart: labels.rangeStart, rangeEnd: labels.rangeEnd, range: labels.range, controls: labels.controls
      },
      filename: labels[mode] + ".png"
    });
    for (const item of previous.legend || []) {
      if (item.toggleable && !item.visible) currentChart.setLegendItemVisible(item.id, false);
    }

    requestAnimationFrame(() => {
      if (chart === currentChart) currentChart.resize();
    });
    if (!resizeBound) {
      window.addEventListener("resize", () => {
        if (chart) chart.resize();
      }, { passive: true });
      window.addEventListener("pagehide", (event) => {
        if (!event.persisted) destroyChart();
      });
      resizeBound = true;
    }
    if ((el.offsetWidth === 0 || el.offsetHeight === 0) && "ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        if (el.offsetWidth > 0 && el.offsetHeight > 0) {
          resizeObserver.disconnect();
          resizeObserver = null;
          if (chart === currentChart) currentChart.resize();
        }
      });
      resizeObserver.observe(el);
    }
  }

  function dashboardURL() {
    const root = document.querySelector(ROOT_SELECTOR);
    return root && root.getAttribute("data-admin-dashboard-url") ? root.getAttribute("data-admin-dashboard-url") : "/admin/api/dashboard/";
  }

  async function fetchDashboard() {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(dashboardURL(), {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      const payload = await response.json().catch(() => ({}));
      const next = normalizeDashboard(payload);
      if (!response.ok || !payload.ok || !isReady(next)) {
        throw new Error("dashboard_unavailable");
      }
      dashboardData = next;
      updateMetrics(dashboardData);
      setReadyState(dashboardData);
      draw(activeMode);
    } catch (_) {
      setDashboardState("error");
      if (isReady(dashboardData)) {
        updateMetrics(dashboardData);
        draw(activeMode);
      }
    } finally {
      window.clearTimeout(timer);
    }
  }

  function waitForChart(attempt) {
    if (window.Graflume?.attachDomainNavigator) {
      chartReady = true;
      draw(activeMode);
    } else if (attempt < 40) {
      if (attempt === 0) draw(activeMode);
      window.setTimeout(() => waitForChart(attempt + 1), 75);
    }
  }

  function boot() {
    if (!document.getElementById(CHART_ID)) return;
    dashboardData = parseSeedData();
    labels = currentLabels();
    updateLabels();
    setTabs(activeMode);
    document.querySelectorAll(TAB_SELECTOR).forEach((button) => {
      button.addEventListener("click", () => draw(button.getAttribute("data-admin-chart-tab") || "daily"));
    });
    if (isReady(dashboardData)) {
      updateMetrics(dashboardData);
      setReadyState(dashboardData);
    } else {
      setDashboardState("loading");
    }
    window.addEventListener("mirtype:languagechange", () => {
      const next = currentLabels();
      if (next === labels) return;
      const view = {range: chart?.getDomainViewState()?.axes?.x, legend: chart?.getLegendState()?.items};
      labels = next;
      updateLabels();
      setDashboardState(dashboardState);
      if (isReady(dashboardData)) {
        updateMetrics(dashboardData);
        draw(activeMode, view);
      }
    });
    waitForChart(0);
    fetchDashboard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
