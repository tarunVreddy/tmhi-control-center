const THEME_STORAGE_KEY = "tmhi-control-center-theme";
const darkSchemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
const HIDE_PRIVACY_STORAGE_KEY = "tmhi-control-center-hide-privacy-ipv6";
const ACTIVITY_LIMIT = 200;
const ACTIVITY_FILTERS = [
  ["all", "All"],
  ["connection", "Connection"],
  ["access", "Sign-ins"],
  ["changes", "Changes"],
  ["app", "App"],
];
const VIEW_STORAGE_KEY = "tmhi-control-center-view";
const DEFAULT_VIEW = "path";
// Pages that were renamed or merged, so a saved choice still opens the right one.
const MOVED_VIEWS = {
  dashboard: "path",
  devices: "path",
  stability: "history",
  diagnostics: "history",
  signal: "aim",
  map: "aim",
};
const AIM_POLL_INTERVAL_MS = 2000;
const AIM_MAX_CONSECUTIVE_ERRORS = 5;
// Readings kept per metric for the aiming charts: five minutes at one every 2s.
// Best and worst still cover the whole session.
const AIM_HISTORY_SAMPLES = 150;
// Aiming lists metrics by how much they matter for placement. 5G carries most
// of the traffic, so it leads its LTE anchor. Within a radio, SINR tracks
// throughput and responds most to orientation, RSRP follows placement and
// height, RSRQ and CQI confirm a change, and RSSI and bars are too coarse to
// aim by.
const AIM_RADIO_ORDER = ["nr", "lte"];
const SIGNAL_NAMES = { sinr: "Clarity", rsrp: "Power", rsrq: "Signal quality", cqi: "Channel quality", rssi: "Total power" };
const AIM_METRIC_ORDER = ["sinr", "rsrp", "rsrq", "cqi", "rssi", "bars"];
// The narrowest range each aiming chart spans. Gateways report whole numbers,
// so without a floor a 1 dB wobble fills the chart and reads as a cliff.
const AIM_MIN_CHART_SPAN = { sinr: 6, rsrp: 6, rsrq: 4, rssi: 6, cqi: 4, bars: 2 };
const DEFAULT_MAP_CENTER = { latitude: 39.8283, longitude: -98.5795 };
const DEFAULT_MAP_RADIUS_KM = 0.8;
const MAP_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const LIVE_POLL_INTERVAL_MS = 60000;
const STATUS_POLL_INTERVAL_MS = 15000;
// The build this page was served as; the server stamps it into the markup.
const PAGE_BUILD = document.querySelector('meta[name="tmhi-build"]')?.content || "";
const SPEED_TEST_PROFILE_BYTES = {
  gentle: 12_000_000,
  standard: 30_000_000,
  accurate: 125_000_000,
  extended: 300_000_000,
  maximum: 1_000_000_000,
};

// Schedules this sparse would leave the default two weeks nearly empty.
const HISTORY_DAYS_BY_CADENCE = { weekly: 30, monthly: 90 };
const SPEED_TEST_RUNS_PER_DAY = {
  disabled: 0,
  every_5_minutes: 288,
  every_10_minutes: 144,
  every_15_minutes: 96,
  every_30_minutes: 48,
  hourly: 24,
  every_6_hours: 4,
  every_12_hours: 2,
  daily: 1,
  weekly: 1 / 7,
  monthly: 1 / 30,
};

// Signing in saves the gateway password, so this shows only with sign-in off.
const NO_LOGIN_TEXT = "Set GATEWAY_PASSWORD to the gateway admin password and restart the app.";

const state = {
  aimTimer: null,
  aimPaused: false,
  aimSnapshot: null,
  aimTrend: {},
  aimErrors: 0,
  config: null,
  status: null,
  overview: null,
  wifi: null,
  clients: null,
  events: [],
  mapData: null,
  telemetryHistory: null,
  telemetryHours: 24,
  connectionHistory: null,
  historyDays: 14,
  historyDaysPinned: false,
  serverLost: false,
  stop: null,
  timelineSelectedKey: null,
  timelineHidden: new Set(),
  timelineVisible: [],
  timelineRange: null,
  timelineDragging: false,
  updateReady: false,
  updateBuild: null,
  updateChecking: false,
  gatewayDetails: null,
  speedTestStatus: null,
  speedTestHistory: null,
  speedTestBusy: false,
  activeView: DEFAULT_VIEW,
  theme: "system",
  refreshing: false,
  liveRefreshing: false,
  lastLiveRefreshAt: 0,
  mapBusy: false,
  actionBusy: false,
  snapshotBusy: false,
  activityFilter: "all",
  map: null,
  mapLayer: null,
};

const ids = [
  "actionMessage",
  "activityFilters",
  "aimMeterLabel",
  "aimMeterValue",
  "aimMetrics",
  "aimResetButton",
  "aimStateTag",
  "aimStatusMessage",
  "aimToggleButton",
  "aimUpdatedTag",
  "clearOpenCellIdButton",
  "clientCountTag",
  "clientList",
  "connectionChangeCount",
  "connectionChangeDetail",
  "connectionTimeline",
  "cqiTrendChart",
  "dayLanes",
  "downloadSnapshotButton",
  "errorBanner",
  "eventsList",
  "forceReboot",
  "gatewayDetailList",
  "gatewayPanelHeading",
  "gatewaySections",
  "gatewayStopNote",
  "hidePrivacyAddresses",
  "hidePrivacyRow",
  "historyHeadline",
  "homeStopNote",
  "homeStretchNote",
  "homeStretchValue",
  "internetStopNote",
  "internetStretchNote",
  "internetStretchValue",
  "ipv6Card",
  "ipv6Detail",
  "ipv6Status",
  "lastRefresh",
  "latestCheckLabel",
  "lookupClientsButton",
  "mapLatitude",
  "mapLongitude",
  "mapProviderTag",
  "mapRadius",
  "mapRefreshButton",
  "mapStatusMessage",
  "nearbyTowerCountTag",
  "nearbyTowerTableBody",
  "nextRestartNote",
  "openCellIdKey",
  "outageBreakdown",
  "outageCharts",
  "outageDiagnosis",
  "outageHourChart",
  "outageHourZone",
  "outageMedian",
  "outageMedianDetail",
  "outageTotal",
  "outageTotalDetail",
  "pathDetail",
  "pathHeadline",
  "pathLine",
  "probeList",
  "radioCards",
  "rebootButton",
  "rebootMetric",
  "refreshButton",
  "refreshClientsButton",
  "restartCount",
  "restartDays",
  "restartDetail",
  "restartNextRun",
  "restartScheduleDetail",
  "restartTime",
  "rsrpTrendChart",
  "saveMapCenterButton",
  "saveOpenCellIdButton",
  "saveRestartScheduleButton",
  "saveSettingsButton",
  "saveWifiButton",
  "scoreTrendChart",
  "signOutButton",
  "sinrTrendChart",
  "speedConnectionsBlock",
  "speedTestCadence",
  "speedTestConnections",
  "speedTestDataDetail",
  "speedTestDayparts",
  "speedTestDownload",
  "speedTestDownloadDetail",
  "speedTestHistoryTag",
  "speedTestLatency",
  "speedTestLatencyDetail",
  "speedTestNextRun",
  "speedTestProfile",
  "speedTestProfileLabel",
  "speedTestRetention",
  "speedTestRunButton",
  "speedTestSaveButton",
  "speedTestScheduleDetail",
  "speedTestTrendChart",
  "speedTestUpload",
  "speedTestUploadDetail",
  "speedTestUsageEstimate",
  "speedTestUsageWarning",
  "stabilityCheckButton",
  "stabilityCurrentLabel",
  "telemetryHistoryTag",
  "telemetryTrendGrid",
  "temperatureMetric",
  "temperatureMetricCard",
  "temperatureTrendChart",
  "temperatureTrendPanel",
  "testFrequency",
  "themePicker",
  "timelineDetail",
  "timelineFilters",
  "towerIdentityDetails",
  "towerMap",
  "towerStopNote",
  "towerStretchNote",
  "towerStretchValue",
  "updateButton",
  "uptimeMetric",
  "useBrowserLocationButton",
  "useGatewayLocationButton",
  "watchdogNote",
  "wifiDetails",
  "wifiRadioToggle",
  "wifiSsid",
];

const els = {};

const detailLabels = {
  api: "API",
  api_version: "API version",
  apn: "APN",
  architecture: "5G type",
  band: "Band",
  broadcast_enabled: "SSID broadcast",
  cell_id: "Cell ID",
  channel_2g: "2.4 GHz channel",
  channel_5g: "5 GHz channel",
  clients: "Connected clients",
  firmware: "Firmware",
  gateway_clock: "Gateway clock",
  hardware: "Hardware",
  iccid: "ICCID",
  imei: "IMEI",
  imsi: "IMSI",
  ipv6: "IPv6",
  lac: "TAC/LAC",
  manufacturer: "Manufacturer",
  mcc: "MCC",
  mnc: "MNC",
  model: "Model",
  name: "Name",
  network_type: "Network",
  mode: "Radio mode",
  operator: "Operator",
  pci: "PCI",
  phone_number: "Phone number",
  plmn: "PLMN",
  radio: "Radio",
  radio_enabled: "Gateway Wi-Fi radios",
  registration: "Registration",
  roaming: "Roaming",
  serial: "Serial",
  sim_status: "SIM",
  ssid: "SSID",
  ssid_2g: "2.4 GHz SSID",
  ssid_5g: "5 GHz SSID",
  state: "Connection",
  tower_accuracy: "Tower accuracy",
  tower_distance: "Tower distance",
  tower_match: "Tower match",
  tower_match_note: "Match note",
  uptime: "Uptime",
  wan_ipv4: "WAN IPv4",
  wan_ipv6: "WAN IPv6",
};

document.addEventListener("DOMContentLoaded", () => {
  for (const id of ids) {
    els[id] = document.getElementById(id);
  }

  initializeTheme();
  bindControls();
  redrawOnResize(els.telemetryTrendGrid, renderTelemetryTrends);
  redrawOnResize(els.speedTestTrendChart, () => {
    renderConnectionTimeline();
    renderSpeedChart();
  });
  activateView(window.localStorage.getItem(VIEW_STORAGE_KEY) || DEFAULT_VIEW, {
    refreshMap: false,
  });
  refreshAll();
  window.setInterval(refreshLiveData, LIVE_POLL_INTERVAL_MS);
  window.setInterval(pollStatus, STATUS_POLL_INTERVAL_MS);
  // iOS resumes a home-screen app where it left off instead of reloading it,
  // so coming back to the foreground is when a deploy gets noticed.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      checkForUpdate({ reloadWhenSafe: true });
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      checkForUpdate({ reloadWhenSafe: true });
    }
    // Drop the aiming timer while hidden rather than waking every 2s to return
    // early, and pick it back up on return unless the pause was deliberate.
    if (document.hidden) {
      stopAiming();
    } else if (state.activeView === "aim" && !state.aimPaused) {
      startAiming();
    }
    if (!document.hidden && Date.now() - state.lastLiveRefreshAt >= LIVE_POLL_INTERVAL_MS) {
      refreshLiveData();
    }
  });
});

function bindControls() {
  els.refreshButton.addEventListener("click", () => refreshAll());
  els.stabilityCheckButton.addEventListener("click", runCheck);
  els.signOutButton.addEventListener("click", signOut);
  els.saveWifiButton.addEventListener("click", saveWifiSettings);
  els.mapRefreshButton.addEventListener("click", () => refreshTowerMap({ includeNearby: true }));
  els.useBrowserLocationButton.addEventListener("click", useBrowserLocation);
  els.useGatewayLocationButton.addEventListener("click", useGatewayLocation);
  els.saveMapCenterButton.addEventListener("click", saveMapCenter);
  els.saveOpenCellIdButton.addEventListener("click", saveOpenCellIdKey);
  els.clearOpenCellIdButton.addEventListener("click", clearOpenCellIdKey);
  els.refreshClientsButton.addEventListener("click", () => refreshClients(false));
  els.hidePrivacyAddresses.checked = readStoredFlag(HIDE_PRIVACY_STORAGE_KEY);
  els.hidePrivacyAddresses.addEventListener("change", () => {
    writeStoredFlag(HIDE_PRIVACY_STORAGE_KEY, els.hidePrivacyAddresses.checked);
    renderClients();
  });
  els.lookupClientsButton.addEventListener("click", () => refreshClients(true));
  els.downloadSnapshotButton.addEventListener("click", downloadSnapshot);
  els.saveSettingsButton.addEventListener("click", saveSettings);
  els.speedTestRunButton.addEventListener("click", runSpeedTestNow);
  els.speedTestSaveButton.addEventListener("click", saveSpeedTestSchedule);
  els.speedTestCadence.addEventListener("change", renderSpeedTestSchedulePreview);
  els.speedTestProfile.addEventListener("change", renderSpeedTestSchedulePreview);
  els.rebootButton.addEventListener("click", requestReboot);
  els.saveRestartScheduleButton.addEventListener("click", saveRestartSchedule);
  els.wifiSsid.addEventListener("input", updateControlState);
  els.openCellIdKey.addEventListener("input", updateControlState);
  els.mapLatitude.addEventListener("input", updateControlState);
  els.mapLongitude.addEventListener("input", updateControlState);
  els.mapRadius.addEventListener("input", updateControlState);
  els.themePicker.addEventListener("change", (event) => {
    saveTheme(event.target.value);
  });

  // A view switch starts at the top of the new view; otherwise the phone tab
  // bar leaves the reader partway down a page they have not seen.
  const openView = (view) => {
    const changed = view !== state.activeView;
    if (
      changed &&
      state.updateReady &&
      canReloadForUpdate() &&
      !alreadyReloadedFor(state.updateBuild)
    ) {
      // A deliberate move is a natural moment to pick up a waiting update;
      // the chosen view is remembered across the reload.
      selectView(view);
      reloadForUpdate();
      return;
    }
    activateView(view);
    if (changed) {
      window.scrollTo({ top: 0 });
    }
  };
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => openView(button.dataset.view));
    button.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      openView(button.dataset.view);
    });
  });
  els.pathLine.querySelectorAll("[data-stop]").forEach((button) => {
    button.addEventListener("click", () => openStop(button.dataset.stop));
  });
  document.querySelectorAll("[data-telemetry-hours]").forEach((button) => {
    button.addEventListener("click", () => {
      const hours = Number(button.dataset.telemetryHours);
      if (Number.isFinite(hours)) {
        refreshTelemetryHistory(hours);
      }
    });
  });
  document.querySelectorAll("[data-history-days]").forEach((button) => {
    button.addEventListener("click", () => {
      state.historyDaysPinned = true;
      refreshHistory(Number(button.dataset.historyDays));
    });
  });

  els.aimToggleButton.addEventListener("click", toggleAiming);
  els.aimResetButton.addEventListener("click", resetAimSession);
  bindTimeline();
  els.updateButton.addEventListener("click", reloadForUpdate);
}

function initializeTheme() {
  setTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  darkSchemeQuery.addEventListener("change", () => setTheme(state.theme));
}

// Anything but light or dark follows the device, now and when it changes.
function setTheme(theme) {
  state.theme = ["light", "dark"].includes(theme) ? theme : "system";
  const systemTheme = darkSchemeQuery.matches ? "dark" : "light";
  const shown = state.theme === "system" ? systemTheme : state.theme;
  document.documentElement.dataset.theme = shown;
  document.documentElement.style.colorScheme = shown;
  document.querySelector('meta[name="theme-color"]').content = shown === "dark" ? "#130d2c" : "#ffffff";
  for (const input of els.themePicker.querySelectorAll("input")) {
    input.checked = input.value === state.theme;
  }
}

function saveTheme(theme) {
  setTheme(theme);
  // No saved choice means System, which the sign-in page also relies on.
  if (state.theme === "system") {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
  } else {
    window.localStorage.setItem(THEME_STORAGE_KEY, state.theme);
  }
}

function selectView(name) {
  if (name === "devices") {
    state.stop = "home";
  }
  const requestedView = MOVED_VIEWS[name] || String(name || DEFAULT_VIEW);
  const availableViews = new Set(
    Array.from(document.querySelectorAll("[data-view-panel]")).map((panel) => panel.dataset.viewPanel)
  );
  state.activeView = availableViews.has(requestedView) ? requestedView : DEFAULT_VIEW;
  document.querySelectorAll(".nav-item[data-view]").forEach((button) => {
    const active = button.dataset.view === state.activeView;
    button.classList.toggle("is-active", active);
    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
  document.querySelectorAll("[data-view-panel]").forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.viewPanel === state.activeView);
  });
  window.localStorage.setItem(VIEW_STORAGE_KEY, state.activeView);
}

function activateView(name, { refreshMap = true } = {}) {
  selectView(name);
  // Only poll while the view is on screen; nothing else needs a 2s cadence.
  // An explicit Stop is respected until the button is used again.
  if (state.activeView === "aim" && !state.aimPaused) {
    startAiming();
  } else {
    stopAiming();
  }
  if (state.activeView === "history") {
    renderConnectionTimeline();
    renderSpeedChart();
  }
  if (state.activeView === "aim") {
    scheduleMainMapRender();
    if (refreshMap) {
      window.setTimeout(() => {
        refreshTowerMap({ includeNearby: true, quiet: true });
      }, 80);
    }
  }
}

async function refreshAll({ quiet = false } = {}) {
  if (state.refreshing) {
    return;
  }
  state.refreshing = true;
  updateControlState();
  if (!quiet) {
    hideError();
  }

  try {
    const requests = [
      ["config", "Config", "/api/config"],
      ["status", "Status", "/api/status"],
      ["overview", "Gateway", "/api/gateway/overview"],
      ["wifi", "Wi-Fi", "/api/gateway/wifi"],
      ["clients", "Clients", "/api/gateway/clients"],
      ["mapData", "Map", "/api/gateway/map?include_nearby=false"],
      ["events", "Events", `/api/events?limit=${ACTIVITY_LIMIT}`],
      ["telemetryHistory", "History", `/api/gateway/telemetry/history?hours=${state.telemetryHours}`],
      ["restartSchedule", "Restart schedule", "/api/restart-schedule"],
      ["speedTestStatus", "Speed schedule", "/api/speedtest/status"],
      ["speedTestHistory", "Speed history", `/api/speedtest/history?days=${state.historyDays}`],
      ["connectionHistory", "Connection history", `/api/connection/history?days=${state.historyDays}`],
    ];
    const [detailsResult, ...results] = await Promise.allSettled([
      api("/api/gateway/details"),
      ...requests.map(([, , path]) => api(path)),
    ]);

    const errors = [];
    results.forEach((result, index) => {
      const [key, label] = requests[index];
      if (result.status === "fulfilled") {
        state[key] = result.value;
      } else {
        errors.push([key, `${label}: ${result.reason.message}`]);
      }
    });
    // The headline already says the gateway is not answering; its own calls
    // failing as well is not news.
    const silent = state.overview?.detection?.reachable === false;
    const shown = errors
      .filter(([key]) => !(silent && ["overview", "wifi", "clients", "mapData"].includes(key)))
      .map(([, message]) => message);
    // Device details need a gateway login; without one the card falls back to
    // the overview's device block, so a failure here is not worth a banner.
    state.gatewayDetails = detailsResult.status === "fulfilled" ? detailsResult.value : null;

    state.serverLost = results[1].status === "rejected";
    await applyDefaultHistoryRange();

    renderAll();
    setText(els.lastRefresh, `Updated ${formatChartTime(Date.now(), 1)}`);
    if (shown.length) {
      showError(shown.join(" | "));
    }
  } finally {
    // Even if a render throws, or Refresh stays disabled until a reload.
    state.refreshing = false;
    state.lastLiveRefreshAt = Date.now();
    updateControlState();
  }
}

async function refreshLiveData() {
  if (
    document.hidden ||
    state.refreshing ||
    state.liveRefreshing ||
    state.actionBusy ||
    state.mapBusy
  ) {
    return;
  }

  state.liveRefreshing = true;
  try {
    const [
      statusResult,
      overviewResult,
      historyResult,
      connectionResult,
      restartResult,
    ] = await Promise.allSettled([
      api("/api/status"),
      api("/api/gateway/overview"),
      api(`/api/gateway/telemetry/history?hours=${state.telemetryHours}`),
      api(`/api/connection/history?days=${state.historyDays}`),
      api("/api/restart-schedule"),
    ]);
    if (restartResult.status === "fulfilled") {
      state.restartSchedule = restartResult.value;
    }
    if (statusResult.status === "fulfilled") {
      state.status = statusResult.value;
    }
    state.serverLost = statusResult.status === "rejected";
    if (overviewResult.status === "fulfilled") {
      state.overview = overviewResult.value;
    }
    if (historyResult.status === "fulfilled") {
      state.telemetryHistory = historyResult.value;
    }
    if (connectionResult.status === "fulfilled") {
      state.connectionHistory = connectionResult.value;
    }

    renderPath();
    renderDayLanes();
    renderProbes();
    renderRadioStack();
    renderTelemetryTrends();
    renderHistory();
    renderDetails();
    renderRestartSchedule();
    setText(els.lastRefresh, `Updated ${formatChartTime(Date.now(), 1)}`);
  } finally {
    state.lastLiveRefreshAt = Date.now();
    state.liveRefreshing = false;
  }
  // On screen, only offer the update; reloading under someone is worse.
  checkForUpdate();
}

async function checkForUpdate({ reloadWhenSafe = false } = {}) {
  if (!PAGE_BUILD || PAGE_BUILD === "dev" || state.updateChecking) {
    return;
  }
  if (!state.updateReady) {
    state.updateChecking = true;
    try {
      const info = await api("/api/version");
      state.updateReady = Boolean(info?.build) && info.build !== PAGE_BUILD;
      state.updateBuild = info?.build || null;
    } catch {
      // Offline, or the server is mid-restart; the next check will tell.
    } finally {
      state.updateChecking = false;
    }
  }
  if (!state.updateReady) {
    return;
  }
  if (reloadWhenSafe && canReloadForUpdate() && !alreadyReloadedFor(state.updateBuild)) {
    reloadForUpdate();
    return;
  }
  els.updateButton.hidden = false;
}

// If a reload for this build still came back with the old page, something
// between here and the server is caching it; offer the button rather than
// reloading on every return to the app.
const UPDATE_RELOAD_KEY = "tmhi-control-center-reloaded-for";

function alreadyReloadedFor(build) {
  try {
    return Boolean(build) && window.sessionStorage.getItem(UPDATE_RELOAD_KEY) === build;
  } catch {
    return false;
  }
}

function reloadForUpdate() {
  try {
    if (state.updateBuild) {
      window.sessionStorage.setItem(UPDATE_RELOAD_KEY, state.updateBuild);
    }
  } catch {
    // Storage unavailable: the reload still goes ahead.
  }
  window.location.reload();
}

// A reload would lose whatever is in progress: typing, a running test or
// drag, or a live aiming session.
function canReloadForUpdate() {
  const active = document.activeElement;
  const typing =
    active?.matches?.("input, textarea, select") &&
    !["checkbox", "radio", "button"].includes(active.type);
  return !(
    typing ||
    state.actionBusy ||
    state.speedTestBusy ||
    state.timelineDragging ||
    state.mapBusy ||
    state.snapshotBusy ||
    (state.activeView === "aim" && state.aimTimer)
  );
}

async function refreshTelemetryHistory(hours) {
  state.telemetryHours = Math.max(1, Math.min(336, Number(hours) || 6));
  renderTelemetryTrends();
  try {
    state.telemetryHistory = await api(
      `/api/gateway/telemetry/history?hours=${state.telemetryHours}`
    );
    renderTelemetryTrends();
  } catch (error) {
    showError(`Telemetry history: ${error.message}`);
  }
}

async function refreshHistory(days) {
  state.historyDays = days;
  renderHistory();
  const [connection, speed] = await Promise.allSettled([
    api(`/api/connection/history?days=${days}`),
    api(`/api/speedtest/history?days=${days}`),
  ]);
  if (days !== state.historyDays) {
    // Another range was picked while this one loaded.
    return;
  }
  if (connection.status === "fulfilled") {
    state.connectionHistory = connection.value;
  }
  if (speed.status === "fulfilled") {
    state.speedTestHistory = speed.value;
  }
  renderHistory();
  renderSpeedTests();
  renderPath();
  renderDayLanes();
  renderTelemetryTrends();
  const failed = [connection, speed].find((result) => result.status === "rejected");
  if (failed) {
    showError(`History: ${failed.reason.message}`);
  }
}

async function applyDefaultHistoryRange() {
  const days = HISTORY_DAYS_BY_CADENCE[state.speedTestStatus?.cadence] || 14;
  if (!state.historyDaysPinned && days !== state.historyDays) {
    await refreshHistory(days);
  }
}

async function downloadSnapshot() {
  if (state.snapshotBusy) {
    return;
  }

  state.snapshotBusy = true;
  updateControlState();
  setActionMessage("Building the snapshot.", "");
  hideError();

  try {
    const snapshot = await api("/api/homelab/snapshot?include_nearby=false");
    const serialized = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([serialized], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tmhi-control-center-snapshot-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setActionMessage("Snapshot downloaded.", "success");
  } catch (error) {
    setActionMessage(error.message, "error");
  } finally {
    state.snapshotBusy = false;
    updateControlState();
  }
}

async function api(path, options = {}) {
  const init = {
    method: options.method || "GET",
    headers: {},
  };
  if (options.body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  const response = await fetch(path, init);
  if (response.status === 401) {
    // The session lapsed or the password changed; / serves the sign-in form.
    window.location.reload();
    throw new Error("Sign in required");
  }
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new Error(readError(payload, response.status));
  }
  return payload;
}

function readError(payload, status) {
  if (Array.isArray(payload?.detail)) {
    // FastAPI lists what failed validation, one object per field.
    return payload.detail
      .map((item) => compactJoin([humanize(item.loc?.at(-1)), item.msg], ": "))
      .join("; ");
  }
  if (payload && typeof payload === "object" && payload.detail) {
    return payload.detail;
  }
  if (typeof payload === "string" && payload.trim()) {
    return payload.trim();
  }
  return `HTTP ${status}`;
}

function renderAll() {
  renderPath();
  renderDayLanes();
  renderRadioStack();
  renderTelemetryTrends();
  renderSpeedTests();
  renderHistory();
  renderDetails();
  renderControls();
  renderClients();
  renderTowerMapSummary();
  renderProbes();
  renderEvents();
  renderGatewaySections();
}

// The line from the internet to the home. Checks run from the home end, so a
// break hides everything past it: those stretches are unknown, not fine.
function connectionState() {
  const status = state.status || {};
  const reachable = state.overview?.detection?.reachable ?? status.gateway_reachable;
  if (state.serverLost) {
    return { kind: "lost", broken: "", unknown: ["internet", "tower", "home"] };
  }
  if (typeof status.internet_online !== "boolean") {
    return { kind: "checking", broken: "", unknown: ["internet", "tower", "home"] };
  }
  if (status.internet_online) {
    return reachable === false
      ? { kind: "silent", broken: "", unknown: ["tower"], stop: "gateway" }
      : { kind: "online", broken: "", unknown: [] };
  }
  if (reachable === false) {
    return { kind: "offline", broken: "home", unknown: ["internet", "tower"], stop: "gateway" };
  }
  const radios = Array.isArray(state.overview?.radios) ? state.overview.radios : [];
  const attached = radios.length
    ? radios.some((radio) => radio.active !== false)
    : state.connectionHistory?.current?.mode !== "none";
  return attached
    ? { kind: "offline", broken: "internet", unknown: [], stop: "internet" }
    : { kind: "offline", broken: "tower", unknown: ["internet"], stop: "tower" };
}

function renderPath() {
  const status = state.status || {};
  const overview = state.overview || {};
  const signal = overview.signal || {};
  const connection = connectionState();

  setText(els.pathHeadline, pathHeadline(connection));
  setText(els.pathDetail, pathDetail(connection));

  // A chosen stop stays open; otherwise the panel follows the trouble.
  const open = state.stop || connection.stop || "tower";
  for (const button of els.pathLine.querySelectorAll("[data-stop]")) {
    const stretch = button.dataset.stretch;
    button.classList.toggle("is-open", !stretch && button.dataset.stop === open);
    button.setAttribute("aria-expanded", String(button.dataset.stop === open));
    button.classList.toggle("is-broken", Boolean(stretch) && stretch === connection.broken);
    button.classList.toggle("is-unknown", Boolean(stretch) && connection.unknown.includes(stretch));
  }
  document.querySelectorAll("[data-stop-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.stopPanel !== open;
  });

  const probes = status.last_probe_results || [];
  const latencies = probes
    .filter((probe) => probe.success && isFiniteReading(probe.latency_ms))
    .map((probe) => Number(probe.latency_ms))
    .sort((a, b) => a - b);
  setText(
    els.internetStopNote,
    status.total_probes ? `${status.successful_probes} of ${status.total_probes} checks` : "Not checked yet"
  );
  const speed = latestSpeedTest();
  renderStretch("internet", connection, [
    latencies.length ? `${Math.round(latencies[Math.floor(latencies.length / 2)])} ms` : "--",
    speed ? `${Math.round(speed.download_mbps)} down, ${Math.round(speed.upload_mbps)} up` : "Response time",
  ]);

  const radios = (Array.isArray(overview.radios) ? overview.radios : []).filter((radio) => radio.active !== false);
  setText(
    els.towerStopNote,
    radios.map((radio) => compactJoin([{ nr: "5G", lte: "LTE" }[radio.key] || radio.label, radio.cell?.band])).join(", ") || "No signal data"
  );
  renderStretch("tower", connection, [
    Number.isFinite(signal.score) ? `${signal.score}%` : "--",
    signal.quality ? `${signal.quality} signal` : "No signal reading",
  ]);

  const uptime = overview.system?.uptime;
  const silent = connection.kind === "silent" || connection.broken === "home";
  setText(els.gatewayStopNote, silent ? "Not answering" : uptime ? `Up ${uptime}` : "No uptime reported");

  const devices = state.clients?.count ?? state.clients?.devices?.length;
  renderStretch("home", connection, [
    Number.isFinite(devices) ? String(devices) : "--",
    Number.isFinite(devices) ? (devices === 1 ? "device" : "devices") : "No device list",
  ]);
  const wifi = state.wifi || {};
  setText(els.homeStopNote, wifi.radio_enabled === false ? "Wi-Fi is off" : wifi.ssid || overview.wifi?.ssid || "Your network");

  const device = overview.device || {};
  setText(els.gatewayPanelHeading, compactJoin([device.manufacturer, device.model]) || device.name || "Gateway");
  setText(els.uptimeMetric, uptime || "--");
  setText(els.rebootMetric, String(status.reboot_count_24h || 0));
  const temperature = overview.system?.temperature;
  const hasTemperature = isFiniteReading(temperature?.celsius);
  els.temperatureMetricCard.hidden = !hasTemperature;
  if (hasTemperature) {
    setText(els.temperatureMetric, temperature.display || `${temperature.celsius} C`);
  }
}

function renderStretch(name, connection, [value, note]) {
  const seconds = state.status?.outage_seconds;
  let shown = [value, note];
  if (connection.broken === name) {
    shown = ["Broken", Number.isFinite(seconds) ? `For ${formatOutageDuration(seconds)}` : "No reply"];
  } else if (connection.unknown.includes(name)) {
    shown = ["?", "Can't tell from here"];
  }
  setText(els[`${name}StretchValue`], shown[0]);
  setText(els[`${name}StretchNote`], shown[1]);
}

function pathHeadline(connection) {
  const quality = String(state.overview?.signal?.quality || "").toLowerCase();
  const ago = spokenAgo(state.status?.outage_seconds);
  switch (connection.kind) {
    case "lost":
      return "The Control Center is not responding";
    case "checking":
      return state.status?.watchdog_enabled === false ? "Automatic checks are off" : "Checking your connection";
    case "silent":
      return "The internet works, but the gateway is not answering";
    case "online":
      return ["weak", "poor"].includes(quality) ? "Connected, but the signal is weak" : "Everything is connected";
    default:
      break;
  }
  if (["rebooting", "post_reboot_grace"].includes(state.status?.phase)) {
    return "The gateway is restarting";
  }
  return {
    home: `The gateway stopped answering ${ago}`,
    tower: `The gateway lost the tower ${ago}`,
    internet: `The internet stopped answering ${ago}`,
  }[connection.broken];
}

// What happens next, or when things were last known to be fine.
function pathDetail(connection) {
  const status = state.status || {};
  const config = state.config || {};
  const checked = status.last_check_at ? formatChartTime(status.last_check_at, 1) : "";
  if (connection.kind === "lost") {
    return checked ? `The last check it reported was at ${checked}.` : "";
  }
  if (connection.kind !== "offline") {
    if (state.config && !config.gateway_password_configured) {
      return `Reboots, Wi-Fi, and the device list are off. ${NO_LOGIN_TEXT}`;
    }
    return compactJoin([
      status.last_error,
      checked
        ? `Checked at ${checked}`
        : status.watchdog_enabled === false
          ? "Select Internet, then Check Now, to run one"
          : "Waiting for the first check",
    ], ". ");
  }
  const until = (value) => (value ? ` until ${formatChartTime(value, 1)}` : "");
  const unreachable = "It can't be rebooted from here until it answers.";
  if (connection.broken === "home" && ["confirming_outage", "outage_confirmed"].includes(status.phase)) {
    return unreachable;
  }
  const left = Number(config.failure_threshold_seconds) - Number(status.outage_seconds);
  return {
    confirming_outage:
      left > 0
        ? `The gateway will reboot itself in ${formatOutageDuration(left)} if nothing changes.`
        : "The gateway will reboot itself at the next check if nothing changes.",
    outage_confirmed: "Rebooting the gateway now.",
    rebooting: "Rebooting the gateway now.",
    post_reboot_grace: `Waiting for it to reconnect${until(status.post_reboot_grace_until)}.`,
    startup_grace: `The app just started, so automatic reboots wait${until(status.startup_grace_until)}.`,
    reboot_cooldown: `It rebooted recently, so the next automatic reboot waits${until(status.cooldown_until)}.`,
    reboot_limit_reached: `It has already used its ${config.max_reboots_per_24h} automatic reboots for 24 hours.`,
    reboot_failed: "The last reboot request failed.",
    gateway_unreachable: unreachable,
    login_needed: `Automatic reboots are off. ${NO_LOGIN_TEXT}`,
    disabled: "Automatic reboots are off.",
  }[status.phase] || compactJoin([phaseText(status.phase), status.last_error], ". ");
}

function spokenAgo(seconds) {
  const minutes = Math.floor(Number(seconds) / 60);
  if (!Number.isFinite(minutes)) {
    return "just now";
  }
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 120) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }
  return `${Math.floor(minutes / 60)} hours ago`;
}

function openStop(name) {
  state.stop = name;
  renderPath();
  renderTelemetryTrends();
  // On a phone the panel opens below the line, often off screen.
  const panel = document.querySelector(`[data-stop-panel="${name}"]`);
  if (panel.getBoundingClientRect().top > window.innerHeight * 0.75) {
    panel.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }
}

function latestSpeedTest() {
  const points = Array.isArray(state.speedTestHistory?.points) ? state.speedTestHistory.points : [];
  return points.filter((point) => point.success).at(-1) || null;
}

// The watchdog checks far more often than the full refresh, so an outage
// reaches the headline within seconds instead of up to a minute.
async function pollStatus() {
  if (document.hidden || state.activeView !== "path" || state.refreshing || state.liveRefreshing || state.actionBusy) {
    return;
  }
  const before = state.status?.internet_online;
  const wasLost = state.serverLost;
  try {
    state.status = await api("/api/status");
    state.serverLost = false;
  } catch {
    state.serverLost = true;
  }
  renderPath();
  renderProbes();
  if (!state.serverLost && (wasLost || before !== state.status.internet_online)) {
    refreshLiveData();
  }
}

// One bar per stop for the last day, with a gap wherever it let go.
function renderDayLanes() {
  replaceChildren(els.dayLanes);
  const history = state.connectionHistory;
  const end = Date.parse(history?.range_end);
  if (!Number.isFinite(end)) {
    els.dayLanes.append(emptyNode("The last day appears once connection history loads."));
    return;
  }
  const start = end - 86_400_000;
  const within = (from, to) => to > start && from < end;
  const outages = (history.outages?.periods || [])
    .map((outage) => ({ from: Date.parse(outage.started_at), to: Date.parse(outage.ended_at || history.range_end) }))
    .filter((outage) => within(outage.from, outage.to));
  const offline = outages.reduce((total, outage) => total + Math.min(outage.to, end) - Math.max(outage.from, start), 0);
  const segments = timelineModeSegments(start, end);
  const lost = segments.filter((segment) => segment.mode.mode === "none");
  const unknown = segments.filter((segment) => segment.mode.mode === "unknown");
  const changes = (history.changes || []).map((change) => ({ ...change, time: Date.parse(change.timestamp) }));
  const today = (kind) => changes.filter((change) => change.kind === kind && change.time > start);
  const switches = today("connection_changed");
  const restarts = today("gateway_restarted");
  const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;

  const lanes = [
    [
      "Internet",
      outages.length ? `${count(outages.length, "outage")}, ${formatOutageDuration(offline / 1000)}` : "No outages",
      outages.map((outage) => ({ ...outage, kind: "break", title: "Internet outage" })),
    ],
    [
      "Tower",
      lost.length ? `Lost ${count(lost.length, "time")}` : switches.length ? count(switches.length, "change") : "No changes",
      [
        ...unknown.map((segment) => ({ from: segment.start, to: segment.end, kind: "unknown", title: "Not recorded" })),
        ...lost.map((segment) => ({ from: segment.start, to: segment.end, kind: "break", title: "No tower" })),
        ...switches.map((change) => ({ from: change.time, to: change.time, kind: "tick", title: change.message })),
      ],
    ],
    [
      "Gateway",
      restarts.length ? count(restarts.length, "restart") : "No restarts",
      restarts.map((change) => ({ from: change.time, to: change.time, kind: "break", title: change.message })),
    ],
  ];
  for (const [name, summary, marks] of lanes) {
    const label = document.createElement("b");
    label.textContent = name;
    const bar = document.createElement("div");
    bar.className = "lane";
    for (const mark of marks) {
      const node = document.createElement("i");
      node.className = `lane-${mark.kind}`;
      const from = Math.max(mark.from, start);
      // Something happening right now would otherwise sit past the end.
      node.style.left = `min(${((from - start) / 86_400_000) * 100}%, calc(100% - 12px))`;
      node.style.width = `${((Math.min(mark.to, end) - from) / 86_400_000) * 100}%`;
      node.title = `${mark.title}, ${formatDate(new Date(mark.from))}`;
      bar.append(node);
    }
    const note = document.createElement("span");
    note.textContent = summary;
    els.dayLanes.append(label, note, bar);
  }
  const axis = document.createElement("div");
  axis.className = "lane-axis";
  for (const text of [`Yesterday, ${formatChartTime(start, 1)}`, "Now"]) {
    const label = document.createElement("span");
    label.textContent = text;
    axis.append(label);
  }
  els.dayLanes.append(axis);
}

// The rest of what the radio reports; the charts above cover clarity, power,
// and channel quality.
function renderRadioStack() {
  const radios = Array.isArray(state.overview?.radios) ? state.overview.radios : [];
  replaceChildren(els.radioCards);
  if (!radios.length) {
    els.radioCards.append(emptyNode("No LTE or 5G radio details were returned by this firmware."));
    return;
  }

  for (const radio of radios) {
    const block = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = radio.label || humanize(radio.key);
    // One radio's score is already on the line above.
    if (radio.active === false || radios.length > 1) {
      title.append(" ", ratingNode(
        radio.active === false ? "Not registered" : compactJoin([radio.quality, `${radio.score ?? "--"}%`], ", "),
        radio.active === false ? "muted" : toneFromQuality(radio.quality)
      ));
    }
    block.append(title);

    const cell = radio.cell && typeof radio.cell === "object" ? radio.cell : {};
    const metrics = (Array.isArray(radio.metrics) ? radio.metrics : [])
      .filter((metric) => !["sinr", "rsrp", "cqi"].includes(metric.key))
      .map((metric) => [metric.label || humanize(metric.key), metric.display || metric.value]);
    const facts = document.createElement("dl");
    facts.className = "facts";
    for (const [label, text] of [
      ...metrics,
      ["Band", cell.band],
      ["Bandwidth", cell.bandwidth],
      ["Antenna", radio.antenna],
      ["PCI", cell.pci],
      [cell.arfcn_label || "Channel", cell.arfcn],
      ["Cell ID", cell.cell_id],
      [cell.node_label || "Node ID", cell.node_id],
      ["TAC", cell.tac],
    ].filter(([, value]) => hasDisplayValue(value))) {
      const item = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const value = document.createElement("dd");
      value.textContent = formatValue(text);
      item.append(term, value);
      facts.append(item);
    }
    block.append(facts);
    if (radio.note) {
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = radio.note;
      block.append(note);
    }
    els.radioCards.append(block);
  }
}

// A status word with its colored dot, so color never carries it alone.
function ratingNode(text, tone) {
  const node = document.createElement("small");
  node.className = "rating";
  const dot = document.createElement("i");
  dot.className = "status-dot";
  node.dataset.tone = tone;
  node.append(dot, text);
  return node;
}

function redrawOnResize(element, draw) {
  let drawn = 0;
  new ResizeObserver(() => {
    const width = element.clientWidth;
    if (width && width !== drawn) {
      drawn = width;
      draw();
    }
  }).observe(element);
}

function renderTelemetryTrends() {
  const points = telemetryPointsWithCurrent();
  const hasTemperature = isFiniteReading(state.overview?.system?.temperature?.celsius);
  const collector = state.telemetryHistory?.collector || {};
  const collecting = collector.enabled ?? state.config?.telemetry_history?.enabled ?? true;
  let note = "";
  if (collector.last_error) {
    note = "The last reading failed";
  } else if (!collecting) {
    note = "Recording is off";
  } else if (Number(state.telemetryHistory?.count || 0) < 2) {
    note = "Just started recording";
  }
  setText(els.telemetryHistoryTag, note);
  els.telemetryHistoryTag.hidden = !note;
  document.querySelectorAll("[data-telemetry-hours]").forEach((button) => {
    const active = Number(button.dataset.telemetryHours) === state.telemetryHours;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  const shared = { hours: state.telemetryHours, markers: connectionMarkers(), group: "signal" };
  const current = Array.isArray(state.overview?.radios) ? state.overview.radios : [];
  const radioSeries = (metric) =>
    [["nr", "5G"], ["lte", "LTE"]].map(([key, label]) => ({
      label,
      className: `trend--${key}`,
      read: (point) => point.radios?.[key]?.metrics?.[metric],
      rating: current
        .find((radio) => radio.key === key && radio.active !== false)
        ?.metrics?.find((item) => item.key === metric)?.rating,
    }));
  renderTrendChart(els.sinrTrendChart, points, radioSeries("sinr"), {
    ...shared, unit: "dB", minSpan: 8, emptyText: "SINR appears when the gateway reports it.",
  });
  renderTrendChart(els.rsrpTrendChart, points, radioSeries("rsrp"), {
    ...shared, unit: "dBm", minSpan: 8, emptyText: "RSRP appears after a gateway reading.",
  });
  renderTrendChart(els.cqiTrendChart, points, radioSeries("cqi"), {
    ...shared, unit: "", minSpan: 5, emptyText: "CQI needs the gateway login.",
  });
  renderTrendChart(
    els.scoreTrendChart,
    points,
    [{ label: "Score", className: "trend--nr", read: (point) => point.signal_score, rating: state.overview?.signal?.quality }],
    { ...shared, unit: "%", minSpan: 12, emptyText: "The score appears after a gateway reading." }
  );
  els.temperatureTrendPanel.hidden = !hasTemperature;
  if (hasTemperature) {
    renderTrendChart(
      els.temperatureTrendChart,
      points,
      [{ label: "Gateway", className: "trend--nr", read: (point) => point.system?.temperature_c }],
      { ...shared, group: "", unit: "C", decimals: 1, minSpan: 6, better: null, emptyText: "Temperature appears after a reading." }
    );
  }
}

// Draws at the container's own size so text stays readable at any width. A
// hidden container has no width; the resize observer draws it once it shows.
function renderTrendChart(container, points, seriesDefinitions, options) {
  const width = Math.floor(container.clientWidth);
  if (!width) {
    return;
  }
  replaceChildren(container);
  const series = seriesDefinitions
    .map((definition) => ({
      ...definition,
      values: points
        .map((point) => ({ time: new Date(point.observed_at).getTime(), value: definition.read(point) }))
        .filter((item) => Number.isFinite(item.time) && isFiniteReading(item.value))
        .filter((item) => !options.period || (item.time >= options.period.start && item.time <= options.period.end))
        .map((item) => ({ time: item.time, value: Number(item.value) })),
    }))
    .filter((definition) => definition.values.length)
    .map((definition) => {
      const [now, best, worst] = chartLevels(definition.values, options.better);
      return { ...definition, now, best, worst };
    });
  if (!series.length) {
    container.append(emptyNode(options.emptyText));
    return;
  }

  const format = (value) => formatChartNumber(value, options.decimals);
  const single = series.length === 1;
  container.append(trendValues(series, options, format));

  const height = options.height || 112;
  const margin = { top: 8, right: 6, bottom: 24, left: 2, ...options.inset };
  const plotRight = width - margin.right;
  const plotBottom = height - margin.bottom;
  const allValues = series.flatMap((item) => item.values.map((entry) => entry.value));
  const times = [...new Set(series.flatMap((item) => item.values.map((entry) => entry.time)))].sort((a, b) => a - b);
  let low = Math.min(...allValues);
  let high = Math.max(...allValues);
  const padding = Math.max((high - low) * 0.1, (options.minSpan - (high - low)) / 2);
  low -= padding;
  high += padding;
  let start = options.period?.start ?? times[0];
  let end = options.period?.end ?? times[times.length - 1];
  if (start === end) {
    start -= 30000;
    end += 30000;
  }
  const x = (time) => margin.left + ((time - start) / (end - start)) * (plotRight - margin.left);
  const y = (value) => margin.top + ((high - value) / (high - low)) * (plotBottom - margin.top);

  const svg = svgElement("svg", {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    tabindex: 0,
    "aria-label": series
      .map((item) =>
        `${item.label}: ${[item.now, item.best, item.worst].map((level) => `${level.label} ${format(level.value)}`).join(", ")} ${options.unit}`.trim()
      )
      .join(". "),
  });
  const line = (x1, y1, x2, y2, className) => svgElement("line", { x1, y1, x2, y2, class: className });
  svg.append(line(margin.left, plotBottom, plotRight, plotBottom, "trend-axis"));

  for (const marker of options.markers || []) {
    if (marker.time >= start && marker.time <= end) {
      svg.append(line(x(marker.time), margin.top, x(marker.time), plotBottom, "trend-marker"));
    }
  }

  const gap = options.sparse ? Infinity : trendGap(times);
  for (const item of series) {
    for (const [level, className] of [[item.now, "trend-now"], [item.best, "trend-best"], [item.worst, "trend-worst"]]) {
      svg.append(line(margin.left, y(level.value), plotRight, y(level.value), `trend-level ${className} ${item.className}`));
    }
    for (const run of trendRuns(item.values, gap)) {
      const path = run.map((entry, index) => `${index ? "L" : "M"}${x(entry.time).toFixed(1)} ${y(entry.value).toFixed(1)}`).join("");
      const first = x(run[0].time).toFixed(1);
      const last = x(run[run.length - 1].time).toFixed(1);
      if (single) {
        svg.append(svgElement("path", { d: `${path}L${last} ${plotBottom}L${first} ${plotBottom}Z`, class: `trend-area ${item.className}` }));
      }
      // A lone reading still shows, as the line's round cap.
      svg.append(svgElement("path", { d: run.length > 1 ? path : `${path}h0`, class: `trend-line ${item.className}` }));
    }
    if (options.sparse && item.values.length <= 60) {
      for (const entry of item.values) {
        svg.append(svgElement("circle", { cx: x(entry.time), cy: y(entry.value), r: 3, class: `trend-point ${item.className}` }));
      }
    }
    const latest = item.values[item.values.length - 1];
    svg.append(svgElement("circle", { cx: x(latest.time), cy: y(latest.value), r: 4, class: `trend-dot ${item.className}` }));
  }

  const text = (value, textX, textY, anchor = "start") => {
    const node = svgElement("text", { x: textX, y: textY, "text-anchor": anchor, class: "trend-label" });
    node.textContent = value;
    svg.append(node);
  };
  // A full day starts and ends at the same clock time.
  text(options.hours === 24 && end - start > 72_000_000 ? "Yesterday" : formatChartTime(start, options.hours), margin.left, height - 6);
  text(formatChartTime(end, options.hours), plotRight, height - 6, "end");

  const plot = document.createElement("div");
  plot.className = "trend-plot";
  plot.append(svg);
  bindTrendReadout(container, plot, svg, { series, times, start, end, gap, x, y, format, options, width, top: margin.top, bottom: plotBottom });
  container.append(plot);
}

function trendValues(series, options, format) {
  const row = document.createElement("div");
  row.className = "trend-values";
  for (const item of series) {
    const block = document.createElement("div");
    if (series.length > 1) {
      const name = document.createElement("span");
      name.append(trendKey(item), ` ${item.label}`);
      block.append(name);
    }
    const value = document.createElement("strong");
    value.textContent = format(item.now.value);
    if (options.unit) {
      const unit = document.createElement("span");
      unit.textContent = options.unit;
      value.append(" ", unit);
    }
    block.append(value);
    if (item.rating) {
      block.append(ratingNode(humanize(item.rating), toneFromQuality(item.rating)));
    }
    const range = document.createElement("small");
    range.className = "trend-range";
    if (item.best.value === item.worst.value) {
      range.textContent = "No change";
    } else {
      for (const [level, kind] of [[item.best, "best"], [item.worst, "worst"]]) {
        const part = document.createElement("span");
        const key = document.createElement("i");
        key.className = `level-key level-key--${kind} ${item.className}`;
        part.append(key, `${level.label} ${format(level.value)}`);
        range.append(part);
      }
    }
    block.append(range);
    row.append(block);
  }
  return row;
}

function trendKey(item) {
  const key = document.createElement("i");
  key.className = `trend-key ${item.className}`;
  return key;
}

// How long without a reading counts as missing data rather than a slow sample.
function trendGap(times) {
  const steps = times.slice(1).map((time, index) => time - times[index]).sort((a, b) => a - b);
  return Math.max(5 * 60000, (steps[Math.floor(steps.length / 2)] || 0) * 4);
}

function trendRuns(values, gap) {
  const runs = [];
  for (const entry of values) {
    const run = runs[runs.length - 1];
    if (run && entry.time - run[run.length - 1].time <= gap) {
      run.push(entry);
    } else {
      runs.push([entry]);
    }
  }
  return runs;
}

// Charts drawn over the same period share one cursor.
const cursorGroups = {};

function joinCursor(group, container, showAt) {
  if (group) {
    cursorGroups[group] ??= new Map();
    cursorGroups[group].set(container, showAt);
  }
}

// A null time clears the other charts.
function shareCursor(group, source, time) {
  for (const [container, showAt] of cursorGroups[group] || []) {
    if (container !== source) {
      showAt(time);
    }
  }
}

// Hover, touch, or arrow keys read out the nearest sample.
function bindTrendReadout(container, plot, svg, chart) {
  const cursor = svgElement("line", { y1: chart.top, y2: chart.bottom, class: "trend-cursor" });
  const dots = chart.series.map((item) => svgElement("circle", { r: 4, class: `trend-dot ${item.className}` }));
  const group = svgElement("g", { visibility: "hidden" });
  group.append(cursor, ...dots);
  svg.append(group);
  const tip = document.createElement("div");
  tip.className = "trend-tip";
  tip.hidden = true;
  plot.append(tip);
  let index = chart.times.length - 1;
  const slack = (chart.end - chart.start) / 60;

  const nearest = (time) =>
    chart.times.reduce((best, at, position) =>
      Math.abs(at - time) < Math.abs(chart.times[best] - time) ? position : best, 0);
  const showAt = (time) => {
    if (!Number.isFinite(time)) {
      group.setAttribute("visibility", "hidden");
      tip.hidden = true;
      return;
    }
    index = nearest(time);
    const sample = chart.times[index];
    // Far from any reading, the cursor stands alone rather than borrow one.
    const close = Math.abs(sample - time) <= slack;
    const at = chart.x(close ? sample : time);
    cursor.setAttribute("x1", at);
    cursor.setAttribute("x2", at);
    group.setAttribute("visibility", "visible");
    replaceChildren(tip);
    chart.series.forEach((item, position) => {
      const entry = close ? item.values.find((value) => value.time === sample) : null;
      dots[position].setAttribute("visibility", entry ? "inherit" : "hidden");
      if (!entry) {
        return;
      }
      dots[position].setAttribute("cx", at);
      dots[position].setAttribute("cy", chart.y(entry.value));
      const row = document.createElement("div");
      const value = document.createElement("strong");
      value.textContent = `${chart.format(entry.value)} ${chart.options.unit}`.trim();
      row.append(value);
      if (chart.series.length > 1) {
        row.append(trendKey(item), item.label);
      }
      tip.append(row);
    });
    tip.hidden = !close;
    if (!close) {
      return;
    }
    const when = document.createElement("small");
    when.textContent = formatDate(new Date(sample));
    tip.append(when);
    const step = (chart.end - chart.start) / chart.width;
    for (const marker of chart.options.markers || []) {
      if (Math.abs(marker.time - sample) <= step * 5) {
        const note = document.createElement("small");
        note.textContent = marker.label;
        tip.append(note);
      }
    }
    const left = at + 12 + tip.offsetWidth > chart.width ? at - 12 - tip.offsetWidth : at + 12;
    tip.style.left = `${Math.max(0, left)}px`;
  };
  joinCursor(chart.options.group, container, showAt);

  const show = (time) => {
    showAt(time);
    shareCursor(chart.options.group, container, time);
  };
  const hide = () => show(null);
  const follow = (event) => {
    const ratio = (event.clientX - svg.getBoundingClientRect().left - chart.x(chart.start)) /
      (chart.x(chart.end) - chart.x(chart.start));
    show(chart.start + clamp(ratio, 0, 1) * (chart.end - chart.start));
  };
  svg.addEventListener("pointermove", follow);
  svg.addEventListener("pointerdown", follow);
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      show(chart.times[tip.hidden ? index : clamp(index + step, 0, chart.times.length - 1)]);
    } else if (event.key === "Escape") {
      hide();
    }
  });
}

function speedTestUsageEstimate(cadence, profile) {
  const perRunBytes = SPEED_TEST_PROFILE_BYTES[profile] || SPEED_TEST_PROFILE_BYTES.gentle;
  const runsPerDay = SPEED_TEST_RUNS_PER_DAY[cadence] ?? 0;
  return {
    perRunBytes,
    runsPerDay,
    dailyBytes: perRunBytes * runsPerDay,
    thirtyDayBytes: perRunBytes * runsPerDay * 30,
  };
}

function speedTestRetentionDays() {
  return Number(
    state.speedTestStatus?.retention_days ||
      state.config?.speed_test?.retention_days ||
      730
  );
}

function formatRetention(days) {
  const value = Number(days) || 730;
  const labels = {
    30: "30 days",
    90: "90 days",
    180: "6 months",
    365: "1 year",
    730: "2 years",
  };
  return labels[value] || `${value} days`;
}

function renderSpeedTestSchedulePreview() {
  const cadence = els.speedTestCadence.value || "disabled";
  const profile = els.speedTestProfile.value || "gentle";
  const usage = speedTestUsageEstimate(cadence, profile);
  const intervalLabels = {
    every_5_minutes: "5 minutes",
    every_10_minutes: "10 minutes",
    every_15_minutes: "15 minutes",
    every_30_minutes: "30 minutes",
    hourly: "hour",
    every_6_hours: "6 hours",
    every_12_hours: "12 hours",
  };

  if (cadence === "disabled") {
    setText(
      els.speedTestScheduleDetail,
      `${formatDataSize(usage.perRunBytes)} per manual run. Automatic tests do not use data.`
    );
    setText(els.speedTestUsageEstimate, "No scheduled test traffic");
    setText(els.speedTestUsageWarning, "Manual tests use the currently saved profile.");
    els.speedTestUsageWarning.classList.remove("is-warning", "is-danger");
    return;
  }

  const scheduleDetail = intervalLabels[cadence]
    ? `Runs every ${intervalLabels[cadence]} from the time this schedule is saved.`
    : "Run times rotate through night, morning, afternoon, and evening.";
  setText(
    els.speedTestScheduleDetail,
    `${formatDataSize(usage.perRunBytes)} maximum per run. ${scheduleDetail}`
  );
  setText(
    els.speedTestUsageEstimate,
    `${formatDataSize(usage.dailyBytes)} per day; ${formatDataSize(usage.thirtyDayBytes)} per 30 days`
  );

  const warnings = [];
  if (usage.runsPerDay >= 144) {
    warnings.push(
      `${usage.runsPerDay.toFixed(0)} tests per day can briefly compete with active internet use.`
    );
  }
  if (usage.thirtyDayBytes >= 500_000_000_000) {
    warnings.push("This selection can exceed 500 GB of test traffic in 30 days.");
  } else if (usage.thirtyDayBytes >= 100_000_000_000) {
    warnings.push("This selection can exceed 100 GB of test traffic in 30 days.");
  }
  setText(
    els.speedTestUsageWarning,
    warnings.join(" ") || "Estimated maximum; failed or interrupted tests may use less."
  );
  els.speedTestUsageWarning.classList.toggle(
    "is-danger",
    usage.thirtyDayBytes >= 500_000_000_000
  );
  els.speedTestUsageWarning.classList.toggle(
    "is-warning",
    usage.thirtyDayBytes >= 100_000_000_000 && usage.thirtyDayBytes < 500_000_000_000
  );
}

function renderSpeedTests() {
  const status = state.speedTestStatus || {};
  const history = state.speedTestHistory || {};
  const latest = latestSpeedTest();
  const cadence = status.cadence || state.config?.speed_test?.cadence || "disabled";
  const profileKey = status.profile?.key || state.config?.speed_test?.profile || "gentle";
  const cadenceLabels = {
    disabled: "Automatic tests off",
    every_5_minutes: "Every 5 minutes",
    every_10_minutes: "Every 10 minutes",
    every_15_minutes: "Every 15 minutes",
    every_30_minutes: "Every 30 minutes",
    hourly: "Hourly schedule",
    every_6_hours: "Every 6 hours",
    every_12_hours: "Every 12 hours",
    daily: "Daily schedule",
    weekly: "Weekly schedule",
    monthly: "Monthly schedule",
  };

  setTag(
    els.speedTestHistoryTag,
    status.running || state.speedTestBusy
      ? "Test running"
      : cadenceLabels[cadence] || "Schedule unknown",
    status.running || state.speedTestBusy ? "warn" : cadence === "disabled" ? "muted" : "good"
  );
  // Surface the configured test size next to the heading: it decides how much
  // data each run spends, and it was otherwise only visible in Settings.
  const profile = status.profile || {};
  const profileLabel = profile.label || humanize(profileKey);
  const perRunBytes = Number.isFinite(profile.estimated_bytes)
    ? profile.estimated_bytes
    : SPEED_TEST_PROFILE_BYTES[profileKey] || 0;
  setText(
    els.speedTestProfileLabel,
    perRunBytes
      ? `${profileLabel} test, ${formatDataSize(perRunBytes)} each`
      : `${profileLabel} test`,
  );

  setReading(els.speedTestDownload, formatSpeedResult(latest?.download_mbps));
  setReading(els.speedTestUpload, formatSpeedResult(latest?.upload_mbps));
  setReading(els.speedTestLatency, formatMillisecondResult(latest?.latency_ms));
  const range = historyRangeText();
  setText(els.speedTestDownloadDetail, latest ? `Measured ${formatDate(latest.observed_at)}` : `No tests in ${range}`);
  setText(
    els.speedTestUploadDetail,
    history.averages?.upload_mbps != null ? `${formatSpeedResult(history.averages.upload_mbps)} average` : ""
  );
  setText(
    els.speedTestLatencyDetail,
    latest?.jitter_ms != null ? `${formatMillisecondResult(latest.jitter_ms)} jitter` : ""
  );
  const completed = Number(history.successful_count || 0);
  const failed = Number(history.failed_count || 0);
  setText(
    els.speedTestDataDetail,
    `${completed} test${completed === 1 ? "" : "s"} in ${range}${failed ? `, plus ${failed} that failed` : ""}, ` +
      `using ${formatDataSize(history.total_bytes || 0)}. Results are kept for ${formatRetention(speedTestRetentionDays())}.`
  );

  if (document.activeElement !== els.speedTestCadence) {
    els.speedTestCadence.value = cadence;
  }
  if (document.activeElement !== els.speedTestProfile) {
    els.speedTestProfile.value = profileKey;
  }
  if (document.activeElement !== els.speedTestRetention) {
    els.speedTestRetention.value = String(speedTestRetentionDays());
  }

  const nextRun = status.next_run_at ? formatDate(status.next_run_at) : "";
  // Dayparts follow the gateway's clock when it reports a zone, which keeps
  // them right across daylight-saving changes; otherwise the saved offset.
  const zoneNote = Number.isFinite(status.timezone_offset_minutes)
    ? ` · dayparts in ${formatUtcOffset(status.timezone_offset_minutes)}${
        status.timezone_source === "gateway" ? " from the gateway clock" : ""
      }`
    : "";
  setText(
    els.speedTestNextRun,
    nextRun
      ? `Next: ${nextRun}${status.next_daypart ? ` (${status.next_daypart})` : ""}${zoneNote}`
      : "Automatic tests are off"
  );
  renderSpeedTestSchedulePreview();

  renderSpeedChart();

  // Averages per radio connection: the comparison that tells whether a mode
  // or band change actually moved throughput.
  replaceChildren(els.speedTestConnections);
  const connections = Array.isArray(history.connections) ? history.connections : [];
  els.speedConnectionsBlock.hidden = !connections.length;
  for (const group of connections) {
    const item = document.createElement("div");
    item.className = "reading reading--text";
    const label = document.createElement("span");
    label.textContent = group.label;
    const value = document.createElement("strong");
    value.textContent = `${Number(group.download_mbps).toFixed(0)} down, ${Number(group.upload_mbps).toFixed(0)} up`;
    const count = document.createElement("small");
    count.textContent = `${group.count} sample${group.count === 1 ? "" : "s"}${
      group.count < 5 ? ", too few to compare yet" : ""
    }`;
    item.append(label, value, count);
    els.speedTestConnections.append(item);
  }

  replaceChildren(els.speedTestDayparts);
  const dayparts = Array.isArray(history.dayparts) ? history.dayparts : [];
  for (const part of dayparts) {
    const item = document.createElement("div");
    item.className = "reading reading--text";
    const label = document.createElement("span");
    label.textContent = part.label;
    const value = document.createElement("strong");
    value.textContent = part.count
      ? `${Number(part.download_mbps).toFixed(0)} down, ${Number(part.upload_mbps).toFixed(0)} up`
      : "No sample";
    const count = document.createElement("small");
    count.textContent = part.count ? `${part.count} sample${part.count === 1 ? "" : "s"}` : "Waiting";
    item.append(label, value, count);
    els.speedTestDayparts.append(item);
  }
  if (!dayparts.length) {
    els.speedTestDayparts.append(emptyNode("Daypart averages will appear as scheduled tests rotate."));
  }
}

// Shares the timeline's period and cursor, so a slow test lines up with what
// was going on at the time.
function renderSpeedChart() {
  const plot = els.connectionTimeline.querySelector(".timeline-plot");
  const range = state.timelineRange;
  if (!plot || !range) {
    return;
  }
  const points = Array.isArray(state.speedTestHistory?.points) ? state.speedTestHistory.points : [];
  const outer = els.speedTestTrendChart.getBoundingClientRect();
  const inner = plot.getBoundingClientRect();
  renderTrendChart(
    els.speedTestTrendChart,
    points.filter((point) => point.success),
    [
      { label: "Download", className: "trend--nr", read: (point) => point.download_mbps },
      { label: "Upload", className: "trend--lte", read: (point) => point.upload_mbps },
    ],
    {
      unit: "Mbps",
      height: 150,
      minSpan: 10,
      sparse: true,
      hours: state.historyDays * 24,
      period: { start: range.start, end: range.start + range.span },
      inset: { left: Math.max(4, inner.left - outer.left), right: Math.max(4, outer.right - inner.right) },
      group: "history",
      emptyText: `No speed tests in ${historyRangeText()}.`,
    }
  );
}

function historyRangeText() {
  return state.historyDays === 365 ? "the last year" : `the last ${state.historyDays} days`;
}

// A figure with its unit set smaller beside it.
function setReading(element, text) {
  const [, number, unit] = /^(-?[\d.,]+)\s+(\S+)$/.exec(text) || [];
  setText(element, number || text);
  if (unit) {
    const node = document.createElement("span");
    node.textContent = unit;
    element.append(" ", node);
  }
}

// Handovers and restarts drawn onto the history charts, so a step in signal
// or throughput can be read against what the radio was doing at the time.
function connectionMarkers() {
  const changes = Array.isArray(state.connectionHistory?.changes)
    ? state.connectionHistory.changes
    : [];
  return changes
    .filter((event) => event.kind !== "registration_changed")
    .map((event) => ({
      time: new Date(event.timestamp).getTime(),
      label: event.message,
      tone: event.kind === "gateway_restarted" ? "restart" : "connection",
    }))
    .filter((marker) => Number.isFinite(marker.time));
}

function renderHistory() {
  const history = state.connectionHistory;
  document.querySelectorAll("[data-history-days]").forEach((button) => {
    const active = Number(button.dataset.historyDays) === state.historyDays;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (!history) {
    return;
  }

  const outages = history.outages || {};
  const current = history.current;
  setText(
    els.stabilityCurrentLabel,
    current && current.mode !== "none"
      ? compactJoin(
          [
            `Now on ${current.label}`,
            current.bands,
            current.site ? `site ${current.site}` : "",
          ],
          ", "
        )
      : "Current connection unknown"
  );

  const unrequested = Number(history.unrequested_restart_count || 0);
  const outageCount = Number(outages.count || 0);
  const rangeLabel = history.range_days === 365 ? "the last year" : `the last ${history.range_days} days`;
  setText(
    els.historyHeadline,
    `${outageCount || "No"} outage${outageCount === 1 ? "" : "s"} in ${rangeLabel}`
  );
  setText(els.outageTotal, outageCount ? formatOutageDuration(outages.total_seconds || 0) : "None");
  setText(els.outageTotalDetail, outageCount ? "All outages together" : "");
  setText(
    els.outageMedian,
    outages.median_seconds != null ? formatOutageDuration(outages.median_seconds) : "--"
  );
  setText(
    els.outageMedianDetail,
    outages.longest_seconds != null
      ? `Longest ${formatOutageDuration(outages.longest_seconds)}; measured to ${outages.resolution_seconds} s`
      : ""
  );
  setText(els.restartCount, String(history.restart_count || 0));
  setText(
    els.restartDetail,
    unrequested
      ? `${unrequested} not requested by this app`
      : history.restart_count
        ? "All requested by this app"
        : ""
  );
  const changes = Array.isArray(history.changes) ? history.changes : [];
  const lastChange = changes.find((event) => event.kind === "connection_changed");
  setText(els.connectionChangeCount, String(history.change_count || 0));
  setText(
    els.connectionChangeDetail,
    lastChange ? `Last ${formatDate(lastChange.timestamp)}` : ""
  );

  renderIpv6Summary(history.ipv6);
  els.outageCharts.hidden = !outageCount;
  if (outageCount) {
    renderOutageHours(outages);
    renderOutageBreakdown(outages);
  }
  renderConnectionTimeline();
  renderSpeedChart();
}

function renderIpv6Summary(ipv6) {
  const reported = Boolean(ipv6?.reported);
  els.ipv6Card.hidden = !reported;
  if (!reported) {
    return;
  }
  const down = ipv6.status === "down";
  const count = Number(ipv6.outages?.count || 0);
  const prefixChanges = (ipv6.prefix_changes || []).length;
  setText(els.ipv6Status, down ? "Down" : "Reachable");
  els.ipv6Status.classList.toggle("is-bad", down);
  setText(
    els.ipv6Detail,
    compactJoin(
      [
        count ? `${count} outage${count === 1 ? "" : "s"}` : "No outages",
        prefixChanges ? `${prefixChanges} prefix change${prefixChanges === 1 ? "" : "s"}` : "",
        ipv6.checked_at ? `checked ${formatRelative(Date.parse(ipv6.checked_at))}` : "",
      ],
      ", "
    )
  );
  els.ipv6Card.title = ipv6.public_prefix ? `Current prefix ${ipv6.public_prefix}` : "";
}

function renderOutageHours(outages) {
  const offset = Number(outages.timezone_offset_minutes);
  setText(
    els.outageHourZone,
    Number.isFinite(offset) ? `Gateway time, ${formatUtcOffset(offset)}` : "Gateway time"
  );
  replaceChildren(els.outageHourChart);
  const hourly = Array.isArray(outages.hourly) ? outages.hourly : [];
  if (hourly.length !== 24) {
    return;
  }

  const peak = Math.max(...hourly, 1);
  const bars = document.createElement("div");
  bars.className = "hour-bars";
  bars.setAttribute("role", "img");
  bars.setAttribute(
    "aria-label",
    `Outage starts by hour; most at ${formatHour(outages.peak_hour)} with ${outages.peak_hour_count}`
  );
  hourly.forEach((count, hour) => {
    const bar = document.createElement("div");
    bar.className = "hour-bar";
    bar.classList.toggle("is-peak", count > 0 && count === peak);
    bar.style.setProperty("--level", String(count / peak));
    bar.title = `${formatHour(hour)}-${formatHour((hour + 1) % 24)}: ${count} outage${count === 1 ? "" : "s"}`;
    bars.append(bar);
  });
  const axis = document.createElement("div");
  axis.className = "hour-axis";
  for (const hour of [0, 6, 12, 18]) {
    const label = document.createElement("span");
    label.textContent = formatHour(hour);
    axis.append(label);
  }
  els.outageHourChart.append(bars, axis);
}

const TIMELINE_TYPES = {
  outage: { label: "Outages", title: "Internet outage", icon: "outage", tone: "red" },
  ipv6_outage: { label: "IPv6 outages", title: "IPv6 outage", icon: "outage", tone: "amber" },
  ipv6_prefix: { label: "IPv6 prefix", title: "IPv6 prefix change", icon: "prefix", tone: "amber" },
  restart: { label: "Restarts", title: "Gateway restart", icon: "restart", tone: "magenta" },
  mode: { label: "Mode changes", title: "Mode change", icon: "mode", tone: "blue" },
  site: { label: "Site changes", title: "New cell site", icon: "site", tone: "blue" },
  sector: { label: "Sector changes", title: "Sector change", icon: "sector", tone: "teal" },
  band: { label: "Band changes", title: "Band change", icon: "band", tone: "teal" },
  cell: { label: "Cell changes", title: "Cell change", icon: "sector", tone: "teal" },
  firmware: { label: "Firmware", title: "Firmware update", icon: "firmware", tone: "amber" },
  registration: { label: "Registration", title: "Registration change", icon: "registration", tone: "amber" },
};

const MODE_SHORT_LABELS = {
  "5g_sa": "5G SA",
  nsa: "LTE+5G",
  lte: "LTE",
  none: "No service",
  unknown: "Not recorded",
};

const DIAGNOSIS_SHORT_LABELS = {
  upstream: "Radio up, fault upstream",
  cellular: "Cellular lost",
  gateway_unreachable: "Gateway silent",
};

// 24px stroke icons, drawn with currentColor so they follow the theme.
const ICON_PATHS = {
  restart: "M12 3v8 M6.3 6.3a8 8 0 1 0 11.4 0",
  mode: "M4 8h14 M14 4l4 4-4 4 M20 16H6 M10 12l-4 4 4 4",
  site: "M12 11v10 M8 21h8 M12 11l-4 10 M12 11l4 10 M8.5 7.5a5 5 0 0 1 7 0 M6 5a8.5 8.5 0 0 1 12 0",
  sector: "M21 12a9 9 0 1 1-3-6.7 M21 4v5h-5",
  band: "M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0",
  firmware: "M7 7h10v10H7z M9 3v3 M15 3v3 M9 18v3 M15 18v3 M3 9h3 M3 15h3 M18 9h3 M18 15h3",
  registration: "M4 20v-3 M9 20v-7 M14 20V9 M19 20V5 M3 3l18 18",
  outage: "M9 17H7a5 5 0 0 1 0-10h2 M15 7h2a5 5 0 0 1 4 8 M8 12h3 M3 3l18 18",
  prefix: "M4 7h16 M4 12h9 M4 17h5 M15 14l3 3-3 3 M21 17h-6",
  prev: "M15 18l-6-6 6-6",
  next: "M9 18l6-6-6-6",
};

const TIMELINE_ICON_SIZE = 22;
const TIMELINE_ICON_GAP = 3;
const TIMELINE_MAX_ROWS = 3;

function iconNode(name) {
  const svg = svgElement("svg", {
    viewBox: "0 0 24 24",
    class: "icon",
    "aria-hidden": "true",
    focusable: "false",
  });
  svg.append(svgElement("path", { d: ICON_PATHS[name] || "" }));
  return svg;
}

// Every selectable moment in range: logged changes plus outage periods.
function timelineEvents() {
  const history = state.connectionHistory || {};
  const items = [];
  for (const change of Array.isArray(history.changes) ? history.changes : []) {
    const type =
      change.kind === "connection_changed"
        ? change.details?.change || "cell"
        : {
            gateway_restarted: "restart",
            firmware_changed: "firmware",
            registration_changed: "registration",
          }[change.kind];
    const time = Date.parse(change.timestamp);
    if (!TIMELINE_TYPES[type] || !Number.isFinite(time)) {
      continue;
    }
    items.push({ key: `${change.kind}:${change.timestamp}`, type, time, event: change });
  }
  const periods = Array.isArray(history.outages?.periods) ? history.outages.periods : [];
  for (const outage of periods) {
    const time = Date.parse(outage.started_at);
    if (!Number.isFinite(time)) {
      continue;
    }
    const end = Date.parse(outage.ended_at || history.range_end);
    items.push({
      key: `outage:${outage.started_at}`,
      type: "outage",
      time,
      end: Number.isFinite(end) ? end : time,
      outage,
    });
  }
  // IPv6 only appears once it has worked from this install; see ipv6.py.
  const ipv6 = history.ipv6?.reported ? history.ipv6 : null;
  for (const outage of ipv6?.outages?.periods || []) {
    const time = Date.parse(outage.started_at);
    if (!Number.isFinite(time)) {
      continue;
    }
    const end = Date.parse(outage.ended_at || history.range_end);
    items.push({
      key: `ipv6_outage:${outage.started_at}`,
      type: "ipv6_outage",
      time,
      end: Number.isFinite(end) ? end : time,
      outage,
    });
  }
  for (const change of ipv6?.prefix_changes || []) {
    const time = Date.parse(change.timestamp);
    if (Number.isFinite(time)) {
      items.push({ key: `ipv6_prefix:${change.timestamp}`, type: "ipv6_prefix", time, event: { details: change } });
    }
  }
  return items.sort((left, right) => left.time - right.time);
}

// Mode bands between logged switches. Before the change log began the mode
// is unknown, not whatever the first switch happened to leave.
function timelineModeSegments(start, end) {
  const history = state.connectionHistory || {};
  const knownSince = Date.parse(history.known_since);
  const switches = (Array.isArray(history.changes) ? history.changes : [])
    .filter((event) => event.kind === "connection_changed" && event.details?.to)
    .map((event) => ({ time: Date.parse(event.timestamp), from: event.details.from, to: event.details.to }))
    .filter((item) => Number.isFinite(item.time))
    .sort((left, right) => left.time - right.time);

  const segments = [];
  let cursor = start;
  if (Number.isFinite(knownSince) && knownSince > start) {
    cursor = Math.min(knownSince, end);
    segments.push({ start, end: cursor, mode: { mode: "unknown" } });
  }
  let mode = switches.length ? switches[0].from : history.current;
  for (const item of switches) {
    if (item.time > cursor) {
      segments.push({ start: cursor, end: Math.min(item.time, end), mode });
      cursor = Math.min(item.time, end);
    }
    mode = item.to;
  }
  if (cursor < end) {
    segments.push({ start: cursor, end, mode: mode || history.current });
  }
  // A sector or site change keeps the mode; draw it as one continuous band.
  const merged = [];
  for (const segment of segments) {
    const previous = merged[merged.length - 1];
    if (
      previous &&
      previous.mode?.mode === segment.mode?.mode &&
      previous.mode?.bands === segment.mode?.bands
    ) {
      previous.end = segment.end;
    } else {
      merged.push({ ...segment });
    }
  }
  return merged.filter((segment) => segment.mode && segment.end > segment.start);
}

function renderConnectionTimeline() {
  if (state.timelineDragging) {
    return;
  }
  const container = els.connectionTimeline;
  const history = state.connectionHistory;
  replaceChildren(container);
  replaceChildren(els.timelineFilters);
  const start = Date.parse(history?.range_start);
  const end = Date.parse(history?.range_end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    container.append(emptyNode("The timeline appears once connection history loads."));
    replaceChildren(els.timelineDetail);
    state.timelineVisible = [];
    return;
  }
  state.timelineRange = { start, span: end - start };
  const position = (time) => `${clamp(((time - start) / (end - start)) * 100, 0, 100)}%`;

  const items = timelineEvents();
  renderTimelineFilters(items);
  const visible = items.filter((item) => !state.timelineHidden.has(item.type));
  state.timelineVisible = visible;

  const labels = document.createElement("div");
  labels.className = "timeline-labels";
  for (const text of ["Mode", "Events", "Online"]) {
    const label = document.createElement("span");
    label.textContent = text;
    labels.append(label);
  }

  const plot = document.createElement("div");
  plot.className = "timeline-plot";

  const grid = document.createElement("div");
  grid.className = "timeline-grid";
  const axis = document.createElement("div");
  axis.className = "timeline-axis";
  // Space date labels by the room available, about 64px each, so a phone
  // gets fewer of them rather than an overlapping row.
  const days = (end - start) / 86_400_000;
  const plotWidth = Math.max(120, container.clientWidth - 80);
  const labelEvery =
    [1, 2, 3, 5, 7, 10, 14, 30, 60].find((step) => days / step <= plotWidth / 64) || 90;
  const midnight = new Date(start);
  midnight.setHours(24, 0, 0, 0);
  for (let day = 0, tick = midnight.getTime(); tick < end; day += 1) {
    if (day % labelEvery === 0) {
      const line = document.createElement("i");
      line.style.left = position(tick);
      grid.append(line);
      const label = document.createElement("span");
      label.style.left = position(tick);
      label.textContent = new Date(tick).toLocaleDateString([], { month: "short", day: "numeric" });
      axis.append(label);
    }
    const next = new Date(tick);
    next.setDate(next.getDate() + 1);
    tick = next.getTime();
  }

  const modeLane = document.createElement("div");
  modeLane.className = "timeline-lane timeline-lane--mode";
  for (const segment of timelineModeSegments(start, end)) {
    const bar = document.createElement("span");
    bar.className = `timeline-segment mode--${segment.mode.mode || "unknown"}`;
    bar.style.left = position(segment.start);
    bar.style.width = `${((segment.end - segment.start) / (end - start)) * 100}%`;
    bar.title = `${modeChipText(segment.mode)}: ${formatDate(new Date(segment.start))} to ${formatDate(new Date(segment.end))}`;
    modeLane.append(bar);
  }

  const eventLane = document.createElement("div");
  eventLane.className = "timeline-lane timeline-lane--events";
  const internetLane = document.createElement("div");
  internetLane.className = "timeline-lane timeline-lane--internet";
  for (const item of visible) {
    const type = TIMELINE_TYPES[item.type];
    if (item.type === "outage" || item.type === "ipv6_outage") {
      const bar = document.createElement("span");
      bar.className = item.type === "ipv6_outage" ? "timeline-outage timeline-outage--ipv6" : "timeline-outage";
      bar.dataset.key = item.key;
      bar.style.left = `min(${position(item.time)}, calc(100% - 10px))`;
      bar.style.width = `${((item.end - item.time) / (end - start)) * 100}%`;
      bar.title = `${type.title}, ${formatOutageDuration(item.outage.duration_seconds)}: ${formatDate(new Date(item.time))}`;
      internetLane.append(bar);
      continue;
    }
    const marker = document.createElement("span");
    marker.className = `timeline-event tone--${type.tone}`;
    marker.dataset.key = item.key;
    marker.dataset.time = String(item.time);
    marker.style.left = position(item.time);
    marker.title = `${type.title}: ${formatDate(new Date(item.time))}`;
    marker.append(iconNode(type.icon));
    eventLane.append(marker);
  }

  const cursor = document.createElement("div");
  cursor.className = "timeline-cursor";
  cursor.append(document.createElement("b"));

  plot.append(grid, modeLane, eventLane, internetLane, axis, cursor);
  container.append(labels, plot);
  layoutTimelineIcons();

  const selected =
    visible.find((item) => item.key === state.timelineSelectedKey) ||
    [...visible].reverse().find((item) => item.type !== "outage" && item.type !== "ipv6_outage") ||
    visible[visible.length - 1] ||
    null;
  selectTimelineItem(selected?.key ?? null);
  joinCursor("history", container, (time) => {
    const current = state.timelineVisible.find((item) => item.key === state.timelineSelectedKey);
    positionTimelineCursor(time ?? current?.time);
  });
}

// Stack icons that would overlap into up to three rows; beyond that they
// overlap, which only happens with several changes within minutes.
function layoutTimelineIcons() {
  const lane = els.connectionTimeline.querySelector(".timeline-lane--events");
  if (!lane) {
    return;
  }
  const width = lane.clientWidth;
  const rowEnds = [];
  for (const marker of lane.querySelectorAll(".timeline-event")) {
    const left = (parseFloat(marker.style.left) / 100) * width - TIMELINE_ICON_SIZE / 2;
    let row = rowEnds.findIndex((rowEnd) => rowEnd + TIMELINE_ICON_GAP <= left);
    if (row === -1) {
      row = rowEnds.length < TIMELINE_MAX_ROWS
        ? rowEnds.length
        : rowEnds.indexOf(Math.min(...rowEnds));
    }
    rowEnds[row] = left + TIMELINE_ICON_SIZE;
    marker.style.top = `${row * (TIMELINE_ICON_SIZE + 4)}px`;
  }
  lane.style.height = `${Math.max(1, rowEnds.length) * (TIMELINE_ICON_SIZE + 4)}px`;
  const label = els.connectionTimeline.querySelector(".timeline-labels span:nth-child(2)");
  if (label) {
    label.style.height = lane.style.height;
  }
}

function selectTimelineItem(key, { moveCursor = true } = {}) {
  const visible = state.timelineVisible || [];
  const selected = visible.find((item) => item.key === key) || null;
  state.timelineSelectedKey = selected?.key ?? null;
  els.connectionTimeline.querySelectorAll("[data-key]").forEach((node) => {
    node.classList.toggle("is-selected", node.dataset.key === state.timelineSelectedKey);
  });
  if (moveCursor) {
    positionTimelineCursor(selected?.time);
  }
  const index = selected ? visible.indexOf(selected) : -1;
  els.connectionTimeline.setAttribute("aria-valuemin", "0");
  els.connectionTimeline.setAttribute("aria-valuemax", String(Math.max(0, visible.length - 1)));
  els.connectionTimeline.setAttribute("aria-valuenow", String(Math.max(0, index)));
  els.connectionTimeline.setAttribute(
    "aria-valuetext",
    selected
      ? `${TIMELINE_TYPES[selected.type].title}, ${formatDate(new Date(selected.time))}`
      : "No events"
  );
  renderTimelineDetail(selected, index, visible.length);
}

function positionTimelineCursor(time) {
  const cursor = els.connectionTimeline.querySelector(".timeline-cursor");
  const range = state.timelineRange;
  if (!cursor || !range) {
    return;
  }
  cursor.hidden = !Number.isFinite(time);
  if (Number.isFinite(time)) {
    cursor.style.left = `${clamp(((time - range.start) / range.span) * 100, 0, 100)}%`;
  }
}

function stepTimeline(delta) {
  const visible = state.timelineVisible || [];
  if (!visible.length) {
    return;
  }
  const current = visible.findIndex((item) => item.key === state.timelineSelectedKey);
  const next = current === -1
    ? (delta > 0 ? 0 : visible.length - 1)
    : clamp(current + delta, 0, visible.length - 1);
  selectTimelineItem(visible[next].key);
}

// Dragging moves the cursor freely and selects whichever event is nearest in
// time; letting go snaps the cursor onto that event.
function scrubTimeline(clientX, forcedKey) {
  const plot = els.connectionTimeline.querySelector(".timeline-plot");
  const range = state.timelineRange;
  const visible = state.timelineVisible || [];
  if (!plot || !range || !visible.length) {
    return;
  }
  const rect = plot.getBoundingClientRect();
  const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
  const time = range.start + ratio * range.span;
  let nearest = forcedKey ? visible.find((item) => item.key === forcedKey) : null;
  if (!nearest) {
    nearest = visible.reduce((best, item) =>
      Math.abs(item.time - time) < Math.abs(best.time - time) ? item : best
    );
  }
  positionTimelineCursor(forcedKey ? nearest.time : time);
  shareCursor("history", els.connectionTimeline, forcedKey ? nearest.time : time);
  if (nearest.key !== state.timelineSelectedKey) {
    selectTimelineItem(nearest.key, { moveCursor: false });
  }
}

function bindTimeline() {
  const timeline = els.connectionTimeline;
  const finish = () => {
    if (!state.timelineDragging) {
      return;
    }
    state.timelineDragging = false;
    timeline.classList.remove("is-dragging");
    const selected = (state.timelineVisible || []).find(
      (item) => item.key === state.timelineSelectedKey
    );
    positionTimelineCursor(selected?.time);
    shareCursor("history", timeline, null);
  };
  timeline.addEventListener("pointerdown", (event) => {
    if (!state.timelineVisible?.length || event.button > 0) {
      return;
    }
    state.timelineDragging = true;
    timeline.classList.add("is-dragging");
    timeline.setPointerCapture(event.pointerId);
    timeline.focus({ preventScroll: true });
    scrubTimeline(event.clientX, event.target.closest("[data-key]")?.dataset.key);
  });
  timeline.addEventListener("pointermove", (event) => {
    if (state.timelineDragging) {
      scrubTimeline(event.clientX);
    }
  });
  timeline.addEventListener("pointerup", finish);
  timeline.addEventListener("pointercancel", finish);
  timeline.addEventListener("keydown", (event) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 };
    if (event.key in steps) {
      event.preventDefault();
      stepTimeline(steps[event.key]);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      stepTimeline(event.key === "Home" ? -Infinity : Infinity);
    }
  });
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => window.requestAnimationFrame(layoutTimelineIcons)).observe(timeline);
  }
}

function renderTimelineFilters(items) {
  const counts = {};
  for (const item of items) {
    counts[item.type] = (counts[item.type] || 0) + 1;
  }
  for (const [type, definition] of Object.entries(TIMELINE_TYPES)) {
    if (!counts[type]) {
      continue;
    }
    const hidden = state.timelineHidden.has(type);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `timeline-filter tone--${definition.tone}`;
    button.setAttribute("aria-pressed", String(!hidden));
    button.title = `${hidden ? "Show" : "Hide"} ${definition.label.toLowerCase()} (${counts[type]})`;
    const count = document.createElement("span");
    count.textContent = String(counts[type]);
    button.append(iconNode(definition.icon), count);
    button.addEventListener("click", () => {
      if (hidden) {
        state.timelineHidden.delete(type);
      } else {
        state.timelineHidden.add(type);
      }
      renderConnectionTimeline();
    });
    els.timelineFilters.append(button);
  }
}

function renderTimelineDetail(item, index, total) {
  const detail = els.timelineDetail;
  replaceChildren(detail);
  const stepButton = (direction, disabled) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "timeline-step";
    button.disabled = disabled;
    button.setAttribute("aria-label", direction < 0 ? "Previous event" : "Next event");
    button.append(iconNode(direction < 0 ? "prev" : "next"));
    button.addEventListener("click", () => stepTimeline(direction));
    return button;
  };

  const body = document.createElement("div");
  body.className = "timeline-detail-body";
  if (!item) {
    body.append(emptyNode("No events in this range."));
    detail.append(stepButton(-1, true), body, stepButton(1, true));
    return;
  }

  const type = TIMELINE_TYPES[item.type];
  const badge = document.createElement("span");
  badge.className = `timeline-detail-icon tone--${type.tone}`;
  badge.append(iconNode(type.icon));

  const header = document.createElement("div");
  header.className = "timeline-detail-header";
  const title = document.createElement("strong");
  title.textContent = type.title;
  const when = document.createElement("span");
  when.textContent = `${formatDate(new Date(item.time))} · ${formatRelative(item.time)}`;
  const position = document.createElement("small");
  position.textContent = `${index + 1} / ${total}`;
  header.append(title, when, position);

  const chips = document.createElement("div");
  chips.className = "timeline-chips";
  chips.append(...timelineChips(item));
  body.append(header, chips);
  detail.append(stepButton(-1, index <= 0), badge, body, stepButton(1, index >= total - 1));
}

function timelineChips(item) {
  const details = item.event?.details || {};
  const arrow = () => {
    const node = document.createElement("span");
    node.className = "timeline-arrow";
    node.textContent = "→";
    return node;
  };
  switch (item.type) {
    case "outage": {
      const outage = item.outage;
      return [
        chip(outage.ongoing ? `${formatOutageDuration(outage.duration_seconds)} so far` : formatOutageDuration(outage.duration_seconds), "red"),
        DIAGNOSIS_SHORT_LABELS[outage.diagnosis]
          ? chip(DIAGNOSIS_SHORT_LABELS[outage.diagnosis])
          : chip("Not diagnosed", "muted"),
      ];
    }
    case "ipv6_outage": {
      const outage = item.outage;
      return [
        chip(outage.ongoing ? `${formatOutageDuration(outage.duration_seconds)} so far` : formatOutageDuration(outage.duration_seconds), "amber"),
        chip("IPv4 stayed up", "muted"),
      ];
    }
    case "ipv6_prefix":
      return [chip(String(details.from ?? "?")), arrow(), chip(String(details.to ?? "?"))];
    case "restart":
      return [
        chip(`Up ${formatOutageDuration(details.previous_uptime_seconds)} before`),
        details.requested_by_app
          ? chip("Requested by this app", "muted")
          : chip("Not requested by this app", "magenta"),
      ];
    case "site":
      return [chip(`Site ${details.from?.site ?? "?"}`), arrow(), chip(`Site ${details.to?.site ?? "?"}`), modeChip(details.to)];
    case "sector": {
      const radio = ["nr", "lte"].find(
        (key) => details.from?.cells?.[key]?.cell_id !== details.to?.cells?.[key]?.cell_id
      ) || "nr";
      return [
        chip(`${radio === "nr" ? "5G" : "LTE"} cell ${details.from?.cells?.[radio]?.cell_id ?? "?"}`),
        arrow(),
        chip(`cell ${details.to?.cells?.[radio]?.cell_id ?? "?"}`),
        chip(`Site ${details.to?.site ?? "?"}`, "muted"),
      ];
    }
    case "firmware":
    case "registration":
      return [chip(String(details.from ?? "?")), arrow(), chip(String(details.to ?? "?"))];
    default:
      return [modeChip(details.from), arrow(), modeChip(details.to)];
  }
}

function chip(text, tone = "") {
  const node = document.createElement("span");
  node.className = `timeline-chip${tone ? ` tone--${tone}` : ""}`;
  node.textContent = text;
  return node;
}

function modeChipText(mode) {
  const label = MODE_SHORT_LABELS[mode?.mode] || "Unknown";
  return mode?.bands ? `${label} · ${mode.bands}` : label;
}

function modeChip(mode) {
  const node = chip(modeChipText(mode));
  const dot = document.createElement("i");
  dot.className = `mode-dot mode--${mode?.mode || "unknown"}`;
  node.prepend(dot);
  return node;
}

function formatRelative(time) {
  const minutes = Math.round((Date.now() - time) / 60000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `${hours} h ago`;
  }
  return `${Math.round(hours / 24)} days ago`;
}

function renderOutageBreakdown(outages) {
  replaceChildren(els.outageBreakdown);
  const buckets = Array.isArray(outages.duration_buckets) ? outages.duration_buckets : [];
  const largest = Math.max(1, ...buckets.map((bucket) => bucket.count));
  for (const bucket of buckets) {
    const row = document.createElement("div");
    row.className = "bar-row";
    const label = document.createElement("span");
    label.textContent = bucket.label;
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("i");
    fill.style.setProperty("--level", String(bucket.count / largest));
    track.append(fill);
    const value = document.createElement("strong");
    value.textContent = String(bucket.count);
    row.append(label, track, value);
    els.outageBreakdown.append(row);
  }

  const notes = [];
  const count = Number(outages.count || 0);
  if (outages.peak_hour_count >= 3 && outages.peak_hour_count / count >= 0.25) {
    notes.push(
      `${outages.peak_hour_count} of ${count} started ${formatHour(outages.peak_hour)}–` +
        `${formatHour((outages.peak_hour + 1) % 24)}, a fixed window that suggests scheduled network work.`
    );
  }
  const diagnoses = Array.isArray(outages.diagnoses) ? outages.diagnoses : [];
  const diagnosed = diagnoses.filter((item) => item.key !== "unknown");
  if (diagnosed.length) {
    notes.push(
      diagnosed
        .map((item) => `${DIAGNOSIS_SHORT_LABELS[item.key] || item.label}: ${item.count}`)
        .join(" · ")
    );
  } else {
    notes.push("New outages record whether the radio was still connected.");
  }
  setText(els.outageDiagnosis, notes.join(" "));
}

function formatHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function formatUtcOffset(minutes) {
  const sign = minutes < 0 ? "−" : "+";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const remainder = absolute % 60;
  return `UTC${sign}${hours}${remainder ? `:${String(remainder).padStart(2, "0")}` : ""}`;
}

function formatOutageDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) {
    return `${total} s`;
  }
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours >= 48) {
    return `${Math.floor(hours / 24)} d ${hours % 24} h`;
  }
  if (hours) {
    return `${hours} h ${minutes} min`;
  }
  return secs ? `${minutes} min ${secs} s` : `${minutes} min`;
}

function telemetryPointsWithCurrent() {
  const stored = Array.isArray(state.telemetryHistory?.points)
    ? state.telemetryHistory.points.slice()
    : [];
  const current = currentTelemetryPoint();
  if (current) {
    const currentTime = new Date(current.observed_at).getTime();
    const lastTime = stored.length ? new Date(stored[stored.length - 1].observed_at).getTime() : NaN;
    if (!Number.isFinite(lastTime) || Math.abs(currentTime - lastTime) > 1000) {
      stored.push(current);
    }
  }
  return stored
    .filter((point) => Number.isFinite(new Date(point.observed_at).getTime()))
    .sort((left, right) => new Date(left.observed_at) - new Date(right.observed_at));
}

function currentTelemetryPoint() {
  const overview = state.overview;
  if (!overview?.observed_at || overview?.detection?.reachable !== true) {
    return null;
  }
  const radios = {};
  for (const radio of Array.isArray(overview.radios) ? overview.radios : []) {
    const metrics = {};
    for (const metric of Array.isArray(radio.metrics) ? radio.metrics : []) {
      const value = Number(metric.value);
      if (Number.isFinite(value)) {
        metrics[metric.key] = value;
      }
    }
    radios[radio.key] = { metrics };
  }
  return {
    observed_at: overview.observed_at,
    signal_score: overview.signal?.score,
    radios,
    system: {
      temperature_c: overview.system?.temperature?.celsius,
      uptime_seconds: overview.system?.uptime_seconds,
    },
  };
}

// The reference levels drawn across a chart for one series: the latest reading
// and the range's best and worst. better is "higher", "lower", or null for a
// reading like temperature where neither end is better, which gets High/Low.
function chartLevels(values, better = "higher") {
  const readings = values.map((item) => item.value);
  const high = Math.max(...readings);
  const low = Math.min(...readings);
  const [best, worst] = better === "lower" ? [low, high] : [high, low];
  const named = better ? ["Best", "Worst"] : ["High", "Low"];
  return [
    { kind: "now", label: "Now", value: readings[readings.length - 1] },
    { kind: "dash", label: named[0], value: better ? best : high },
    { kind: "dot", label: named[1], value: better ? worst : low },
  ];
}

function svgElement(name, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  return element;
}

function formatChartNumber(value, decimals = 0) {
  return Number(value).toFixed(decimals);
}

function formatChartTime(timestamp, hours) {
  const date = new Date(timestamp);
  if (hours > 24) {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function hasDisplayValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function isFiniteReading(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

function renderDetails() {
  renderDetailList(els.gatewayDetailList, gatewayDetailData(), "No gateway data yet.");
  renderDetailList(els.wifiDetails, wifiDetailData(), wifiEmptyText());
}

function gatewayDetailData() {
  // The band, cell, and uptime already have a place in the radio cards and
  // tiles above.
  const { band, cell_id, uptime, ...connection } = state.overview?.connection || {};
  const device = Object.entries(deviceDetailData()).filter(([, value]) => hasValue(value));
  return { ...connection, ...Object.fromEntries(device) };
}

function deviceDetailData() {
  const overviewDevice = state.overview?.device || {};
  const details = state.gatewayDetails;
  if (!details) {
    return overviewDevice;
  }
  const device = details.device || {};
  const sim = details.sim || {};
  const network = details.network || {};
  const clock = details.clock || {};
  let gatewayClock;
  if (clock.timezone) {
    const drift = Number(clock.drift_seconds);
    gatewayClock = Number.isFinite(drift) && Math.abs(drift) >= 60
      ? `${clock.timezone}, ${Math.abs(Math.round(drift / 60))} min ${drift > 0 ? "ahead" : "behind"}`
      : `${clock.timezone}, in sync`;
  }
  return {
    manufacturer: device.manufacturer || overviewDevice.manufacturer,
    model: device.model || overviewDevice.model,
    firmware: device.firmware || overviewDevice.firmware,
    hardware: device.hardware || overviewDevice.hardware,
    api_version: device.api_version,
    serial: device.serial,
    sim_status: sim.status,
    phone_number: sim.phone_number,
    iccid: sim.iccid,
    imei: sim.imei,
    imsi: sim.imsi,
    apn: network.apn,
    ipv6: network.ipv6,
    gateway_clock: gatewayClock,
  };
}

function wifiEmptyText() {
  if (!state.config?.gateway_password_configured) {
    return NO_LOGIN_TEXT;
  }
  return "No Wi-Fi data returned by the gateway yet.";
}

// The name, radio switch, and device count are already on the panel.
function wifiDetailData() {
  const { ssid, radio_enabled, clients, ...rest } = state.overview?.wifi || {};
  const broadcast = state.wifi?.broadcast_enabled;
  return typeof broadcast === "boolean" ? { ...rest, broadcast_enabled: broadcast } : rest;
}

function renderDetailList(container, data, emptyText) {
  replaceChildren(container);
  const entries = Object.entries(data || {}).filter(([, value]) => hasValue(value));
  if (!entries.length) {
    container.append(emptyNode(emptyText));
    return;
  }

  for (const [key, value] of entries) {
    const row = document.createElement("div");
    row.className = "detail-row";

    const dt = document.createElement("dt");
    dt.textContent = detailLabels[key] || (/[A-Z]/.test(key) ? key : humanize(key));

    const dd = document.createElement("dd");
    dd.textContent = formatValue(value);

    row.append(dt, dd);
    container.append(row);
  }
}

function renderControls() {
  if (state.config) {
    setText(els.watchdogNote, watchdogNote(state.config));
    els.testFrequency.value = String(state.config.tests_per_hour || 180);
  }
  renderWifiControls();
  renderRestartSchedule();

  updateControlState();
}

function watchdogNote(config) {
  if (!config.watchdog_enabled) {
    return "Automatic reboots are off because WATCHDOG_ENABLED is false.";
  }
  if (!config.gateway_password_configured) {
    return `Automatic reboots are off. ${NO_LOGIN_TEXT}`;
  }
  const wait = formatOutageDuration(config.reboot_cooldown_seconds);
  return (
    `Reboots the gateway when the internet has been down for ${formatOutageDuration(config.failure_threshold_seconds)}, ` +
    `at most once every ${wait} and ${config.max_reboots_per_24h} times in 24 hours.`
  );
}

function restartDayInputs() {
  return [...els.restartDays.querySelectorAll("input")];
}

function renderRestartSchedule() {
  const schedule = state.restartSchedule;
  if (!schedule) {
    return;
  }
  // Fill the form only when the saved schedule changes, so a refresh does not
  // undo days that are picked but not saved yet.
  const saved = JSON.stringify([schedule.days, schedule.time]);
  if (state.restartFormSaved !== saved) {
    state.restartFormSaved = saved;
    for (const input of restartDayInputs()) {
      input.checked = schedule.days.includes(input.value);
    }
    els.restartTime.value = schedule.time;
  }

  const next = schedule.next_restart_at;
  const when = next
    ? new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: schedule.timezone,
      }).format(new Date(next))
    : "";
  setText(els.restartNextRun, next ? `Next restart: ${when}` : "Scheduled restarts are off");
  let detail = "Choose at least one day to turn them on.";
  if (next) {
    detail = state.config?.gateway_password_configured
      ? `Times are in ${schedule.timezone.replaceAll("_", " ")}.`
      : `These restarts will be skipped. ${NO_LOGIN_TEXT}`;
  }
  setText(els.restartScheduleDetail, detail);
  setText(els.nextRestartNote, when || "Not scheduled");
}

function renderWifiControls() {
  const currentSsid = state.wifi?.ssid || state.overview?.wifi?.ssid || "";
  if (document.activeElement !== els.wifiSsid) {
    els.wifiSsid.value = currentSsid;
  }
  if (typeof state.wifi?.radio_enabled === "boolean") {
    els.wifiRadioToggle.checked = state.wifi.radio_enabled;
  } else {
    els.wifiRadioToggle.checked = true;
  }
}

function renderClients() {
  const devices = state.clients?.devices || [];
  const count = state.clients?.count ?? devices.length;
  const reached = state.clients?.reached_count || 0;
  setText(
    els.clientCountTag,
    `${count} ${count === 1 ? "device" : "devices"}${reached ? `, and ${reached} seen through IPv6` : ""}`
  );
  replaceChildren(els.clientList);
  els.hidePrivacyRow.hidden = !devices.some((device) =>
    (device.ipv6_addresses || []).some((entry) => entry.kind === "random")
  );
  if (!devices.length) {
    els.clientList.append(emptyNode(clientsEmptyText()));
    return;
  }

  const hidePrivacy = els.hidePrivacyAddresses.checked;
  for (const device of devices) {
    const guess = device.identification || {};
    const through = device.reached_through;
    const name = device.hostname || guess.name || "Unknown device";
    const row = document.createElement("div");
    row.className = "row device";

    const identity = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = name;
    const about = document.createElement("small");
    const confidence = Math.round(Number(guess.confidence || 0) * 100);
    about.textContent = through
      ? `Reached through ${through.hostname || through.ip_address || through.mac_address || "another device"}`
      : compactJoin([
          guess.name && guess.name !== name ? `Probably ${guess.name} (${confidence}%)` : "",
          // A locally administered MAC (randomized for privacy, or virtual)
          // has no maker to look up, so say why.
          device.vendor || (device.mac_randomized ? "Randomized MAC" : ""),
        ], ", ");
    identity.append(title, about);

    const link = document.createElement("span");
    link.textContent =
      compactJoin([device.interface, device.band || device.ssid], ", ") ||
      (through ? "Through another device" : "Connection unknown");

    const addresses = document.createElement("div");
    addresses.className = "device-addresses";
    for (const address of [device.ip_address, device.mac_address].filter(Boolean)) {
      const line = document.createElement("code");
      line.textContent = address;
      addresses.append(line);
    }
    if (device.ipv6_addresses?.length) {
      addresses.append(ipv6ListNode(device.ipv6_addresses, hidePrivacy));
    }
    row.append(identity, link, addresses);
    els.clientList.append(row);
  }
}

function ipv6ListNode(addresses, hidePrivacy) {
  const shown = addresses
    .filter((entry) => !(hidePrivacy && entry.kind === "random"))
    .sort((a, b) => (a.kind === "random") - (b.kind === "random"));
  const hidden = addresses.length - shown.length;
  if (!shown.length) {
    return document.createTextNode(hidden ? `${hidden} privacy hidden` : "—");
  }

  const list = document.createElement("ul");
  list.className = "ipv6-list";
  for (const entry of shown) {
    const item = document.createElement("li");
    const code = document.createElement("code");
    code.textContent = entry.address;
    item.append(code);
    const label = entry.kind === "random" ? "privacy" : entry.scope === "unique-local" ? "ULA" : "";
    if (label) {
      const tag = document.createElement("small");
      tag.textContent = label;
      item.append(tag);
    }
    list.append(item);
  }
  if (hidden) {
    const item = document.createElement("li");
    item.className = "ipv6-list__hidden";
    item.textContent = `${hidden} privacy hidden`;
    list.append(item);
  }
  if (shown.length <= 3) {
    return list;
  }
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = `${shown.length} addresses`;
  details.append(summary, list);
  return details;
}

function readStoredFlag(key) {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function writeStoredFlag(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Private windows can refuse storage; the toggle still works for this visit.
  }
}

function clientsEmptyText() {
  if (!state.config?.gateway_password_configured) {
    return NO_LOGIN_TEXT;
  }
  if (state.clients === null) {
    return "Connected-device data is not available yet.";
  }
  return "The gateway reported no connected devices.";
}

function renderTowerMapSummary() {
  const data = state.mapData || {};
  const provider = data.provider || {};
  const providerReady = Boolean(provider.configured);
  const nearbyCount = Array.isArray(data.nearby) ? data.nearby.length : 0;

  setTag(
    els.mapProviderTag,
    providerReady
      ? nearbyCount
        ? "OpenCellID active"
        : "OpenCellID ready"
      : "Add OpenCellID key",
    providerReady ? "good" : "warn"
  );
  setTag(
    els.nearbyTowerCountTag,
    `${nearbyCount} ${nearbyCount === 1 ? "tower" : "towers"}`,
    nearbyCount ? "info" : "muted"
  );

  renderMapInputs(data);
  renderTowerIdentityDetails(data);
  renderNearbyTowers(data);
  renderMapStatus(data);
  renderMaps(data);
}

function renderMapInputs(data) {
  const mapConfig = state.config?.map || {};
  const center = data.map?.center || {};
  const editableLatitude =
    mapConfig.latitude ?? (center.source !== "default_us" ? center.latitude : "");
  const editableLongitude =
    mapConfig.longitude ?? (center.source !== "default_us" ? center.longitude : "");
  const radius = mapConfig.radius_km ?? data.map?.radius_km ?? DEFAULT_MAP_RADIUS_KM;

  if (document.activeElement !== els.mapLatitude) {
    els.mapLatitude.value = hasValue(editableLatitude) ? String(editableLatitude) : "";
  }
  if (document.activeElement !== els.mapLongitude) {
    els.mapLongitude.value = hasValue(editableLongitude) ? String(editableLongitude) : "";
  }
  if (document.activeElement !== els.mapRadius) {
    els.mapRadius.value = String(radius);
  }
}

// Gateways often report only the tower's eNB/gNB ID as the connection's cell.
// When a radio lists that same number as its node, name it that way and take
// the cell ID from the radio.
function cellIdentity(value) {
  const radios = Array.isArray(state.overview?.radios) ? state.overview.radios : [];
  const cell = radios
    .map((radio) => radio.cell || {})
    .find((item) => hasValue(item.node_id) && String(item.node_id) === String(value));
  return cell
    ? { cell_id: cell.cell_id, [cell.node_label || "Node ID"]: value }
    : { cell_id: value };
}

function renderTowerIdentityDetails(data) {
  const identity = data.connected?.identity || {};
  const location = data.connected?.location || null;
  const details = {
    operator: identity.operator,
    radio: identity.radio,
    network_type: identity.network_type,
    band: identity.band,
    pci: identity.pci,
    ...cellIdentity(identity.cell_id),
    lac: identity.lac,
    mcc: identity.mcc,
    mnc: identity.mnc,
    tower_distance:
      location && Number.isFinite(location.distance_km)
        ? `${location.distance_km} km`
        : undefined,
    tower_accuracy:
      location && location.range_m ? `${location.range_m} m` : undefined,
    tower_match: location?.match_confidence,
    tower_match_note: location?.match_note,
  };
  renderDetailList(
    els.towerIdentityDetails,
    details,
    "No serving-cell identity has been reported by the gateway yet."
  );
}

function renderNearbyTowers(data) {
  replaceChildren(els.nearbyTowerTableBody);
  const towers = data.nearby || [];
  if (!towers.length) {
    let message = "Save an OpenCellID API key in Settings to load nearby tower records.";
    if (data.provider?.nearby_loaded) {
      message = "OpenCellID found no nearby tower records around this map center.";
    } else if (data.provider?.configured) {
      message = "No nearby tower records loaded yet. Refresh Towers to query OpenCellID.";
    }
    addEmptyTableRow(els.nearbyTowerTableBody, 6, message);
    return;
  }

  for (const tower of towers) {
    const row = document.createElement("tr");
    row.append(
      tableCell(tower.label || "Cell tower"),
      tableCell(tower.radio || "Unknown"),
      tableCell(formatDistance(tower.distance_km)),
      tableCell(formatSignal(tower.average_signal)),
      tableCell(tower.range_m ? `${tower.range_m} m` : "Unknown"),
      tableCell(tower.samples ?? "Unknown")
    );
    els.nearbyTowerTableBody.append(row);
  }
}

function renderMapStatus(data) {
  const errors = data.errors || [];
  const notices = data.notices || [];
  if (errors.length) {
    setMapStatus(errors.join(" | "), "error");
    return;
  }
  if (notices.length) {
    setMapStatus(notices.join(" "), "warn");
    return;
  }
  if (!data.provider?.configured) {
    setMapStatus("OpenCellID key is optional, but needed for real tower locations.", "");
    return;
  }
  if (state.mapBusy) {
    setMapStatus("Refreshing tower map.", "");
    return;
  }
  if (data.location?.center_source === "public_ip" && data.location?.auto_detected) {
    const location = data.location.auto_detected;
    const place = compactJoin([location.city, location.region, location.country], ", ");
    setMapStatus(
      place
        ? `Map centered from public IP estimate near ${place}.`
        : "Map centered from public IP estimate.",
      "info"
    );
    return;
  }
  setMapStatus(data.provider?.nearby_loaded ? "Tower map refreshed." : "", "success");
}

function renderMaps(data) {
  if (isMapViewVisible()) {
    renderLeafletMap(data);
  }
}

function renderLeafletMap(data) {
  const container = els.towerMap;
  if (!container) {
    return;
  }
  if (!window.L) {
    container.textContent = "Map library is loading.";
    return;
  }
  if (!isElementRenderable(container)) {
    scheduleMainMapRender(120);
    return;
  }

  const map = ensureLeafletMap(container);
  if (!map) {
    return;
  }

  if (state.mapLayer) {
    state.mapLayer.remove();
  }

  const layer = window.L.layerGroup().addTo(map);
  state.mapLayer = layer;

  const center = mapCenter(data);
  const points = [];
  const home = data.home;
  const connectedTower = data.connected?.location;

  if (home) {
    const position = [home.latitude, home.longitude];
    points.push(position);
    window.L.circleMarker(position, {
      radius: 8,
      color: "#2563eb",
      weight: 2,
      fillColor: "#2563eb",
      fillOpacity: 0.78,
    })
      .bindPopup("Saved gateway location")
      .addTo(layer);
  }

  if (connectedTower) {
    const position = [connectedTower.latitude, connectedTower.longitude];
    points.push(position);
    window.L.circleMarker(position, {
      radius: 10,
      color: "#e20074",
      weight: 3,
      fillColor: "#e20074",
      fillOpacity: 0.82,
    })
      .bindPopup(towerPopup(connectedTower, "Serving tower"))
      .bindTooltip("Serving tower", {
        direction: "top",
        offset: [0, -8],
        permanent: true,
        className: "tower-tooltip tower-tooltip--connected",
      })
      .addTo(layer);

    if (connectedTower.range_m) {
      window.L.circle(position, {
        radius: connectedTower.range_m,
        color: "#e20074",
        fillColor: "#e20074",
        fillOpacity: 0.08,
        weight: 1,
      }).addTo(layer);
    }
  }

  for (const tower of data.nearby || []) {
    if (!Number.isFinite(tower.latitude) || !Number.isFinite(tower.longitude)) {
      continue;
    }
    const position = [tower.latitude, tower.longitude];
    const isConnected = connectedTower && tower.id === connectedTower.id;
    if (isConnected) {
      continue;
    }
    points.push(position);
    window.L.circleMarker(position, {
      radius: isConnected ? 10 : 7,
      color: isConnected ? "#e20074" : "#0f766e",
      weight: isConnected ? 3 : 2,
      fillColor: isConnected ? "#e20074" : "#0f766e",
      fillOpacity: isConnected ? 0.82 : 0.66,
    })
      .bindPopup(towerPopup(tower, isConnected ? "Connected tower" : "Nearby tower"))
      .addTo(layer);
  }

  if (home && connectedTower) {
    window.L.polyline(
      [
        [home.latitude, home.longitude],
        [connectedTower.latitude, connectedTower.longitude],
      ],
      {
        color: "#e20074",
        weight: 2,
        dashArray: "6 6",
      }
    ).addTo(layer);
  }

  if (!points.length) {
    points.push([center.latitude, center.longitude]);
    window.L.circleMarker(points[0], {
      radius: 8,
      color: "#64748b",
      weight: 2,
      fillColor: "#64748b",
      fillOpacity: 0.72,
    })
      .bindPopup("Map center")
      .addTo(layer);
  }

  if (points.length > 1) {
    map.fitBounds(window.L.latLngBounds(points), { padding: [28, 28], maxZoom: 14 });
  } else {
    map.setView(points[0], center.source === "default_us" ? 4 : 12);
  }
  window.setTimeout(() => map.invalidateSize(), 0);
}

function scheduleMainMapRender(delay = 0) {
  window.setTimeout(() => {
    window.requestAnimationFrame(() => {
      if (!isMapViewVisible()) {
        return;
      }
      renderLeafletMap(mapRenderData());
      window.setTimeout(() => {
        renderLeafletMap(mapRenderData());
      }, 180);
    });
  }, delay);
}

function mapRenderData() {
  if (state.mapData) {
    return state.mapData;
  }
  const latitude = Number.parseFloat(els.mapLatitude?.value || "");
  const longitude = Number.parseFloat(els.mapLongitude?.value || "");
  const hasInputCenter = Number.isFinite(latitude) && Number.isFinite(longitude);
  const center = hasInputCenter
    ? { latitude, longitude, source: "form" }
    : { ...DEFAULT_MAP_CENTER, source: "default_us" };
  return {
    map: {
      center,
      radius_km: DEFAULT_MAP_RADIUS_KM,
    },
    home: hasInputCenter ? { latitude, longitude, source: "form" } : null,
    connected: { identity: {}, location: null },
    nearby: [],
    provider: {},
    errors: [],
    notices: [],
  };
}

function ensureLeafletMap(container) {
  if (state.map) {
    return state.map;
  }

  try {
    const map = window.L.map(container);
    window.L.tileLayer(MAP_TILE_URL, {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    window.L.control.scale({ imperial: true, metric: true }).addTo(map);
    state.map = map;
    return map;
  } catch (error) {
    container.textContent = `Map could not initialize: ${error.message}`;
    return null;
  }
}

function isMapViewVisible() {
  const panel = document.querySelector('[data-view-panel="aim"]');
  return Boolean(panel?.classList.contains("is-active") && isElementRenderable(els.towerMap));
}

function isElementRenderable(element) {
  if (!element) {
    return false;
  }
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

function mapCenter(data) {
  const center = data?.map?.center || DEFAULT_MAP_CENTER;
  return {
    latitude: Number.isFinite(center.latitude) ? center.latitude : DEFAULT_MAP_CENTER.latitude,
    longitude: Number.isFinite(center.longitude)
      ? center.longitude
      : DEFAULT_MAP_CENTER.longitude,
    source: center.source || "default_us",
  };
}

function towerPopup(tower, title) {
  return `
    <strong>${escapeHtml(title)}</strong><br>
    ${escapeHtml(tower.label || "Cell tower")}<br>
    Distance: ${escapeHtml(formatDistance(tower.distance_km))}<br>
    Signal: ${escapeHtml(formatSignal(tower.average_signal))}<br>
    Accuracy: ${escapeHtml(tower.range_m ? `${tower.range_m} m` : "Unknown")}
  `;
}

async function refreshTowerMap({ includeNearby = false, quiet = false, force = false } = {}) {
  if (state.mapBusy && !force) {
    return;
  }
  const ownsBusyState = !state.mapBusy;
  if (ownsBusyState) {
    state.mapBusy = true;
    updateControlState();
  }
  if (!quiet) {
    setMapStatus(includeNearby ? "Refreshing tower data." : "Refreshing map.", "");
  }

  const params = new URLSearchParams({
    include_nearby: includeNearby ? "true" : "false",
  });
  const latitude = Number.parseFloat(els.mapLatitude.value);
  const longitude = Number.parseFloat(els.mapLongitude.value);
  const radiusKm = Number.parseFloat(els.mapRadius.value);
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
    params.set("latitude", String(latitude));
    params.set("longitude", String(longitude));
  }
  if (Number.isFinite(radiusKm)) {
    params.set("radius_km", String(radiusKm));
  }

  try {
    state.mapData = await api(`/api/gateway/map?${params.toString()}`);
    renderTowerMapSummary();
  } catch (error) {
    setMapStatus(error.message, "error");
  } finally {
    if (ownsBusyState) {
      state.mapBusy = false;
      updateControlState();
    }
    renderTowerMapSummary();
  }
}

async function useBrowserLocation() {
  if (!navigator.geolocation) {
    setMapStatus("Browser location is not available in this browser.", "error");
    return;
  }

  state.mapBusy = true;
  updateControlState();
  setMapStatus("Requesting browser location.", "");

  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      });
    });
    els.mapLatitude.value = position.coords.latitude.toFixed(6);
    els.mapLongitude.value = position.coords.longitude.toFixed(6);
    await saveMapCenter({ quiet: true });
    setMapStatus("Browser location saved as the map center.", "success");
  } catch (error) {
    setMapStatus(error.message || "Browser location was not allowed.", "error");
  } finally {
    state.mapBusy = false;
    updateControlState();
  }
}

async function useGatewayLocation() {
  state.mapBusy = true;
  updateControlState();
  setMapStatus("Reading the location the gateway reports.", "");

  try {
    const location = await api("/api/gateway/location");
    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error("The gateway returned an unusable location.");
    }
    els.mapLatitude.value = latitude.toFixed(6);
    els.mapLongitude.value = longitude.toFixed(6);
    setMapStatus(
      "Filled in the location the gateway reports. Select Save Map Center to keep it.",
      "success",
    );
  } catch (error) {
    setMapStatus(error.message || "The gateway did not report a location.", "error");
  } finally {
    state.mapBusy = false;
    updateControlState();
  }
}

async function saveMapCenter({ quiet = false } = {}) {
  const latitude = Number.parseFloat(els.mapLatitude.value);
  const longitude = Number.parseFloat(els.mapLongitude.value);
  const radiusKm = Number.parseFloat(els.mapRadius.value);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    setMapStatus("Latitude must be between -90 and 90.", "error");
    els.mapLatitude.focus();
    return;
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    setMapStatus("Longitude must be between -180 and 180.", "error");
    els.mapLongitude.focus();
    return;
  }
  if (!Number.isFinite(radiusKm) || radiusKm < 0.25 || radiusKm > 100) {
    setMapStatus("Radius must be between 0.25 and 100 km.", "error");
    els.mapRadius.focus();
    return;
  }

  await runMapAction(quiet ? "" : "Saving map center.", async () => {
    state.config = await api("/api/map/settings", {
      method: "POST",
      body: {
        latitude,
        longitude,
        radius_km: radiusKm,
      },
    });
    await refreshTowerMap({ includeNearby: true, quiet: true, force: true });
    return "Map center saved.";
  });
}

async function saveOpenCellIdKey() {
  const key = els.openCellIdKey.value.trim();
  if (!key) {
    setActionMessage("Enter an OpenCellID API key first.", "error");
    els.openCellIdKey.focus();
    return;
  }

  await runAction("Saving OpenCellID key.", async () => {
    state.config = await api("/api/map/settings", {
      method: "POST",
      body: { opencellid_api_key: key },
    });
    els.openCellIdKey.value = "";
    await refreshTowerMap({ includeNearby: true, quiet: true });
    return "OpenCellID key saved.";
  });
}

async function clearOpenCellIdKey() {
  if (!window.confirm("Clear the saved OpenCellID API key?")) {
    return;
  }

  await runAction("Clearing OpenCellID key.", async () => {
    state.config = await api("/api/map/settings", {
      method: "POST",
      body: { clear_opencellid_api_key: true },
    });
    els.openCellIdKey.value = "";
    await refreshTowerMap({ includeNearby: false, quiet: true });
    return "OpenCellID key cleared.";
  });
}

async function runMapAction(workingMessage, action) {
  state.mapBusy = true;
  updateControlState();
  if (workingMessage) {
    setMapStatus(workingMessage, "");
  }
  try {
    const message = await action();
    if (message) {
      setMapStatus(message, "success");
    }
  } catch (error) {
    setMapStatus(error.message, "error");
  } finally {
    state.mapBusy = false;
    updateControlState();
  }
}

function setMapStatus(message, tone) {
  setText(els.mapStatusMessage, message || "");
  els.mapStatusMessage.className = "message";
  if (tone) {
    els.mapStatusMessage.classList.add(`message--${tone}`);
  }
}

function toggleAiming() {
  if (state.aimTimer) {
    // Record that the pause was deliberate. Leaving and re-entering the view
    // calls stopAiming()/startAiming() on its own, and without this flag that
    // would silently undo an explicit Stop.
    state.aimPaused = true;
    stopAiming();
    setAimStatus("Paused. Select Start Aiming to resume.", "");
  } else {
    state.aimPaused = false;
    startAiming();
  }
}

function startAiming() {
  if (state.aimTimer) {
    return;
  }
  state.aimErrors = 0;
  state.aimTimer = window.setInterval(pollAimSignal, AIM_POLL_INTERVAL_MS);
  setText(els.aimToggleButton, "Stop Aiming");
  setTag(els.aimStateTag, "Live", "good");
  setAimStatus("", "");
  pollAimSignal();
}

function stopAiming() {
  if (state.aimTimer) {
    window.clearInterval(state.aimTimer);
    state.aimTimer = null;
  }
  setText(els.aimToggleButton, "Start Aiming");
  setTag(els.aimStateTag, "Paused", "muted");
}

async function pollAimSignal() {
  // The timer is stopped on hide and on leaving the view, so this is only a
  // guard against a poll already in flight when either happens.
  if (document.hidden || state.activeView !== "aim") {
    return;
  }

  try {
    const snapshot = await api("/api/gateway/signal");
    state.aimSnapshot = snapshot;
    state.aimErrors = 0;
    recordAimSample(snapshot);
    renderAim();
    setAimStatus("", "");
  } catch (error) {
    state.aimErrors += 1;
    setAimStatus(error.message || "The gateway did not return a signal reading.", "error");
    if (state.aimErrors >= AIM_MAX_CONSECUTIVE_ERRORS) {
      // Stop rather than keep hammering a gateway that is not answering.
      stopAiming();
      setAimStatus(
        `Stopped after ${AIM_MAX_CONSECUTIVE_ERRORS} failed reads. Select Start Aiming to retry.`,
        "error",
      );
    }
  }
}

function aimMetricRows(snapshot) {
  const rows = [];
  for (const radio of snapshot?.radios || []) {
    for (const metric of radio.metrics || []) {
      rows.push({ radio, metric });
    }
  }
  return rows;
}

function aimMetricKey(radio, metric) {
  return `${radio.key}:${metric.key}`;
}

function aimMetricRank(key) {
  const [radioKey, metricKey] = key.split(":");
  const rank = (order, value) => {
    const index = order.indexOf(value);
    return index === -1 ? order.length : index;
  };
  return (
    rank(AIM_RADIO_ORDER, radioKey) * (AIM_METRIC_ORDER.length + 1) +
    rank(AIM_METRIC_ORDER, metricKey)
  );
}

function recordAimSample(snapshot) {
  const seen = new Set();
  for (const { radio, metric } of aimMetricRows(snapshot)) {
    if (!Number.isFinite(metric.value)) {
      continue;
    }
    const key = aimMetricKey(radio, metric);
    seen.add(key);
    const entry = state.aimTrend[key] || {
      best: metric.value,
      worst: metric.value,
      samples: 0,
      history: [],
    };
    // Every metric here reads better as it rises, so best is simply the maximum.
    entry.label = `${radio.label} ${metric.label || humanize(metric.key)}`;
    entry.unit = metric.unit || "";
    entry.current = metric.value;
    entry.best = Math.max(entry.best, metric.value);
    entry.worst = Math.min(entry.worst, metric.value);
    entry.samples += 1;
    entry.history.push(metric.value);
    state.aimTrend[key] = entry;
  }

  // A metric that drops out, such as 5G losing its anchor mid-turn, leaves a
  // gap in its line instead of a straight join across the missing readings.
  for (const [key, entry] of Object.entries(state.aimTrend)) {
    if (!seen.has(key)) {
      entry.current = null;
      entry.history.push(null);
    }
    if (entry.history.length > AIM_HISTORY_SAMPLES) {
      entry.history.splice(0, entry.history.length - AIM_HISTORY_SAMPLES);
    }
  }
}

function resetAimSession() {
  state.aimTrend = {};
  renderAimMetrics();
  setAimStatus("Session reset. History, best, and worst start again from the next reading.", "success");
}

function formatAimNumber(value, unit) {
  if (!Number.isFinite(value)) {
    return "--";
  }
  const rounded = Math.round(value * 10) / 10;
  return unit ? `${rounded} ${unit}` : String(rounded);
}

function renderAim() {
  const snapshot = state.aimSnapshot;
  if (!snapshot) {
    return;
  }

  const signal = snapshot.signal || {};
  setText(els.aimMeterValue, Number.isFinite(signal.score) ? `${signal.score}%` : "--");
  setText(els.aimMeterLabel, signal.quality ? `${signal.quality.toLowerCase()} signal` : "no signal reading");

  const observed = new Date(snapshot.observed_at);
  setText(
    els.aimUpdatedTag,
    Number.isNaN(observed.getTime()) ? "Updated" : `Updated ${observed.toLocaleTimeString()}`
  );

  renderAimMetrics();
}

function renderAimMetrics() {
  replaceChildren(els.aimMetrics);
  const current = new Map(
    aimMetricRows(state.aimSnapshot).map((row) => [aimMetricKey(row.radio, row.metric), row]),
  );
  // Metrics that dropped out this session stay in place, so a lost 5G reading
  // keeps its history and best on screen and no card shifts position.
  const keys = [
    ...current.keys(),
    ...Object.keys(state.aimTrend).filter((key) => !current.has(key)),
  ].sort((a, b) => aimMetricRank(a) - aimMetricRank(b));
  if (!keys.length) {
    els.aimMetrics.append(
      emptyNode(
        state.aimSnapshot
          ? "The gateway returned no signal metrics."
          : "Readings and their history appear once sampling starts.",
      ),
    );
    return;
  }

  for (const key of keys) {
    els.aimMetrics.append(aimMetricCard(key, current.get(key), state.aimTrend[key]));
  }
}

function aimMetricCard(key, row, entry) {
  const metric = row?.metric;
  const item = document.createElement("article");
  item.className = "aim-metric";

  const technical = metric ? `${row.radio.label} ${metric.label || humanize(metric.key)}` : entry.label;
  const label = document.createElement("h2");
  const plain = SIGNAL_NAMES[key.split(":")[1]];
  label.textContent = plain || technical;
  if (plain) {
    const small = document.createElement("small");
    small.textContent = technical;
    label.append(" ", small);
  }

  const reading = document.createElement("div");
  reading.className = "aim-reading";
  const value = document.createElement("strong");
  setReading(value, metric ? metric.display || formatValue(metric.value) : "--");
  reading.append(
    value,
    metric ? ratingNode(humanize(metric.rating || ""), toneFromQuality(metric.rating)) : ratingNode("Not reported", "muted")
  );

  item.append(label, reading);
  if (entry) {
    item.append(aimRange(entry));
  }
  item.append(aimSparkline(entry, key));
  return item;
}

// Where the current reading sits between the session's worst and best.
function aimRange(entry) {
  const box = document.createElement("div");
  box.className = "aim-range";
  const track = document.createElement("div");
  const spread = entry.best - entry.worst;
  if (Number.isFinite(entry.current)) {
    const now = document.createElement("i");
    now.style.left = `${spread ? ((entry.current - entry.worst) / spread) * 100 : 50}%`;
    track.append(now);
  }
  box.append(track);
  const ends = spread
    ? [`Worst ${formatAimNumber(entry.worst, "")}`, `Best ${formatAimNumber(entry.best, "")}`]
    : ["No change yet"];
  for (const text of ends) {
    const end = document.createElement("span");
    end.textContent = text;
    box.append(end);
  }
  return box;
}

function aimSparkline(entry, key) {
  const box = document.createElement("div");
  box.className = "aim-spark";
  const values = entry?.history || [];
  if (!values.some(Number.isFinite)) {
    return box;
  }

  // Best and worst bound every reading in the window, so they set the scale,
  // widened to the metric's minimum span around their midpoint.
  const width = 100;
  const height = 40;
  const middle = (entry.best + entry.worst) / 2;
  const minimumSpan = AIM_MIN_CHART_SPAN[key.split(":")[1]] || 2;
  const halfSpan = Math.max((entry.best - entry.worst) * 0.65, minimumSpan / 2);
  const high = middle + halfSpan;
  const low = middle - halfSpan;
  const x = (index) => (values.length > 1 ? (index / (values.length - 1)) * width : width);
  const y = (value) => ((high - value) / (high - low)) * height;
  const level = (value, className) =>
    svgElement("line", { x1: 0, x2: width, y1: y(value), y2: y(value), class: className });

  // preserveAspectRatio="none" stretches the chart to the card; the strokes
  // are non-scaling, and the dot is HTML so it stays round.
  const svg = svgElement("svg", {
    viewBox: `0 0 ${width} ${height}`,
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });
  svg.append(level(entry.best, "aim-spark-best"), level(entry.worst, "aim-spark-worst"));
  const live = Number.isFinite(entry.current);
  if (live) {
    svg.append(level(entry.current, "aim-spark-now"));
  }

  let path = "";
  let penDown = false;
  values.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      penDown = false;
      return;
    }
    path += `${penDown ? "L" : "M"}${x(index).toFixed(2)} ${y(value).toFixed(2)} `;
    penDown = true;
  });
  svg.append(svgElement("path", { d: path.trim(), class: "aim-spark-history" }));
  box.append(svg);

  if (live) {
    // The newest reading is always the last point, at the right edge.
    const dot = document.createElement("i");
    dot.className = "aim-spark-dot";
    dot.style.top = `${(y(entry.current) / height) * 100}%`;
    box.append(dot);
  }
  return box;
}

function setAimStatus(message, tone) {
  setText(els.aimStatusMessage, message || "");
  els.aimStatusMessage.className = "message";
  if (tone) {
    els.aimStatusMessage.classList.add(`message--${tone}`);
  }
}

function renderProbes() {
  const checkedAt = state.status?.last_check_at;
  setText(
    els.latestCheckLabel,
    checkedAt
      ? `Checked ${formatRelative(Date.parse(checkedAt))}, every ${state.config?.check_interval_seconds || 20} s`
      : "Waiting for the first check"
  );
  replaceChildren(els.probeList);
  const probes = state.status?.last_probe_results || [];
  if (!probes.length) {
    els.probeList.append(emptyNode("No check results yet."));
    return;
  }

  for (const probe of probes) {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("strong");
    name.textContent = cleanUrl(probe.url);
    const latency = document.createElement("span");
    latency.textContent = probe.success ? formatLatency(probe.latency_ms) : probe.error || `HTTP ${probe.status_code}`;
    row.append(name, latency, ratingNode(probe.success ? "Answered" : "Failed", probe.success ? "good" : "bad"));
    els.probeList.append(row);
  }
}

function eventCategory(kind) {
  if (/^(dashboard_login|gateway_login)/.test(kind)) {
    return "access";
  }
  if (/^reboot_|^scheduled_restart_|settings_updated$/.test(kind)) {
    return "changes";
  }
  if (/^(internet_|ipv6_|gateway_unreachable|gateway_restarted|connection_changed|registration_changed|firmware_changed)/.test(kind)) {
    return "connection";
  }
  return "app";
}

function renderActivityFilters() {
  const counts = { all: state.events.length };
  for (const event of state.events) {
    const category = eventCategory(event.kind || "");
    counts[category] = (counts[category] || 0) + 1;
  }
  replaceChildren(els.activityFilters);
  for (const [key, label] of ACTIVITY_FILTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `segment-button${state.activityFilter === key ? " is-active" : ""}`;
    button.textContent = `${label} ${counts[key] || 0}`;
    button.setAttribute("aria-pressed", String(state.activityFilter === key));
    button.addEventListener("click", () => {
      state.activityFilter = key;
      renderEvents();
    });
    els.activityFilters.append(button);
  }
}

function renderEvents() {
  renderActivityFilters();
  replaceChildren(els.eventsList);
  const events =
    state.activityFilter === "all"
      ? state.events
      : state.events.filter((event) => eventCategory(event.kind || "") === state.activityFilter);
  if (!events.length) {
    els.eventsList.append(
      emptyNode(state.events.length ? "No events of this kind in the latest entries." : "No events recorded yet.")
    );
    return;
  }

  for (const event of events) {
    const item = document.createElement("article");
    item.className = "event-item";

    const header = document.createElement("div");
    const kind = document.createElement("strong");
    kind.textContent = humanize(event.kind || "event");
    const time = document.createElement("span");
    time.textContent = formatDate(event.timestamp) || "";
    header.append(kind, time);

    const message = document.createElement("p");
    message.textContent = event.message || "";

    item.append(header, message);
    els.eventsList.append(item);
  }
}

function renderGatewaySections() {
  replaceChildren(els.gatewaySections);
  const sections = state.overview?.sections || [];
  if (!sections.length) {
    els.gatewaySections.append(emptyNode("No gateway data sections yet."));
    return;
  }

  for (const section of sections) {
    const details = document.createElement("details");
    details.className = "gateway-data";

    const summary = document.createElement("summary");
    const title = document.createElement("strong");
    title.textContent = section.title || humanize(section.key);
    const count = document.createElement("span");
    count.textContent = `${section.items?.length || 0} fields`;
    summary.append(title, count);
    details.append(summary);

    const list = document.createElement("dl");
    list.className = "gateway-data-list";
    for (const item of section.items || []) {
      const row = document.createElement("div");
      row.className = "detail-row";
      const dt = document.createElement("dt");
      dt.textContent = item.label || "Value";
      const dd = document.createElement("dd");
      dd.textContent = item.value || "";
      row.append(dt, dd);
      list.append(row);
    }
    details.append(list);
    els.gatewaySections.append(details);
  }
}

async function runCheck() {
  await runAction("Running connectivity check.", async () => {
    state.status = await api("/api/check", { method: "POST" });
    await refreshGatewayAndEvents();
    renderAll();
    return "Connectivity check complete.";
  });
}

async function signOut() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } finally {
    window.location.reload();
  }
}

async function saveWifiSettings() {
  const ssid = els.wifiSsid.value.trim();
  const radioEnabled = els.wifiRadioToggle.checked;

  if (!state.config?.gateway_password_configured) {
    setActionMessage(NO_LOGIN_TEXT, "error");
    return;
  }
  if (ssid.length < 1 || ssid.length > 32) {
    setActionMessage("SSID must be between 1 and 32 characters.", "error");
    els.wifiSsid.focus();
    return;
  }
  // Send only what changed: the gateway client applies a radio setting to every
  // network's enabled and broadcast flags, so repeating the current one while
  // renaming would turn on a disabled guest network or reveal a hidden one.
  const changes = {};
  if (ssid !== state.wifi?.ssid) {
    changes.ssid = ssid;
    // Names the network to rename, so any others keep their own names.
    changes.current_ssid = state.wifi?.ssid ?? undefined;
  }
  if (radioEnabled !== (state.wifi?.radio_enabled ?? true)) {
    changes.radio_enabled = radioEnabled;
  }
  if (!Object.keys(changes).length) {
    setActionMessage("No Wi-Fi changes to apply.", "");
    return;
  }
  if (changes.radio_enabled === false && !window.confirm("Turn off the gateway Wi-Fi radios?")) {
    return;
  }

  await runAction("Applying Wi-Fi settings.", async () => {
    const result = await api("/api/gateway/wifi", {
      method: "POST",
      body: changes,
    });
    state.wifi = result.wifi;
    await refreshGatewayAndEvents();
    renderAll();
    return changes.radio_enabled === false
      ? "Gateway Wi-Fi radios disabled."
      : "Wi-Fi settings applied.";
  });
}

async function refreshClients(onlineLookup) {
  await runAction(
    onlineLookup ? "Running reverse vendor lookup." : "Refreshing connected devices.",
    async () => {
      state.clients = await api(`/api/gateway/clients?online_lookup=${onlineLookup ? "true" : "false"}`);
      renderDetails();
      renderClients();
      return onlineLookup
        ? "Connected devices refreshed with vendor lookup."
        : "Connected devices refreshed.";
    }
  );
}

async function saveSettings() {
  const testsPerHour = Number.parseInt(els.testFrequency.value, 10);
  if (!Number.isFinite(testsPerHour) || testsPerHour < 1 || testsPerHour > 720) {
    setActionMessage("Checks per hour must be between 1 and 720.", "error");
    els.testFrequency.focus();
    return;
  }

  await runAction("Saving settings.", async () => {
    state.config = await api("/api/settings", {
      method: "POST",
      body: {
        tests_per_hour: testsPerHour,
      },
    });
    renderAll();
    return "Settings saved.";
  });
}

async function saveRestartSchedule() {
  const days = restartDayInputs()
    .filter((input) => input.checked)
    .map((input) => input.value);
  if (!els.restartTime.value) {
    setActionMessage("Choose a restart time.", "error");
    els.restartTime.focus();
    return;
  }
  if (days.length && !state.config?.gateway_password_configured) {
    setActionMessage(NO_LOGIN_TEXT, "error");
    return;
  }
  await runAction("Saving restart schedule.", async () => {
    state.restartSchedule = await api("/api/restart-schedule", {
      method: "POST",
      body: {
        days,
        // Some browsers add seconds to a time input's value.
        time: els.restartTime.value.slice(0, 5),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      },
    });
    renderRestartSchedule();
    return days.length ? "Restart schedule saved." : "Scheduled restarts turned off.";
  });
}

async function saveSpeedTestSchedule() {
  const cadence = els.speedTestCadence.value;
  const profile = els.speedTestProfile.value;
  const retentionDays = Number(els.speedTestRetention.value);
  const timezoneOffsetMinutes = -new Date().getTimezoneOffset();
  const usage = speedTestUsageEstimate(cadence, profile);
  const currentRetentionDays = speedTestRetentionDays();
  const confirmations = [];

  if (
    cadence !== "disabled" &&
    (usage.runsPerDay >= 144 || usage.thirtyDayBytes >= 100_000_000_000)
  ) {
    confirmations.push(
      `This schedule can run ${usage.runsPerDay.toFixed(0)} tests per day and transfer up to ${formatDataSize(usage.thirtyDayBytes)} in 30 days.`
    );
  }
  if (retentionDays < currentRetentionDays) {
    confirmations.push(
      `Reducing history from ${formatRetention(currentRetentionDays)} to ${formatRetention(retentionDays)} permanently removes older speed-test records.`
    );
  }
  if (confirmations.length) {
    const confirmed = window.confirm(
      `${confirmations.join("\n\n")}\n\nSave these settings?`
    );
    if (!confirmed) {
      return;
    }
  }

  await runAction("Saving speed test schedule.", async () => {
    state.speedTestStatus = await api("/api/speedtest/settings", {
      method: "POST",
      body: {
        cadence,
        profile,
        timezone_offset_minutes: timezoneOffsetMinutes,
        retention_days: retentionDays,
      },
    });
    await applyDefaultHistoryRange();
    state.config = await api("/api/config");
    renderAll();
    return cadence === "disabled"
      ? "Speed settings saved; automatic tests are off."
      : "Speed test settings saved.";
  });
}

async function runSpeedTestNow() {
  const savedProfile = state.speedTestStatus?.profile?.key || "gentle";
  const estimatedBytes =
    Number(state.speedTestStatus?.profile?.estimated_bytes) ||
    SPEED_TEST_PROFILE_BYTES[savedProfile] ||
    SPEED_TEST_PROFILE_BYTES.gentle;
  const confirmed = window.confirm(
    `Run one ${savedProfile} speed test now? It can transfer up to ${formatDataSize(estimatedBytes)} and may briefly use part of the internet connection.`
  );
  if (!confirmed) {
    return;
  }

  state.speedTestBusy = true;
  await runAction("Running sequential download and upload samples.", async () => {
    const result = await api("/api/speedtest/run", { method: "POST" });
    const [status, history] = await Promise.all([
      api("/api/speedtest/status"),
      api(`/api/speedtest/history?days=${state.historyDays}`),
    ]);
    state.speedTestStatus = status;
    state.speedTestHistory = history;
    renderAll();
    return `Speed test complete: ${formatSpeedResult(result.download_mbps)} down, ${formatSpeedResult(result.upload_mbps)} up.`;
  });
  state.speedTestBusy = false;
  renderSpeedTests();
  updateControlState();
}

async function requestReboot() {
  const force = els.forceReboot.checked;
  const confirmed = window.confirm(
    force
      ? "Force a gateway reboot request now?"
      : "Request a gateway reboot if limits allow it?"
  );
  if (!confirmed) {
    return;
  }

  await runAction("Requesting gateway reboot.", async () => {
    state.status = await api("/api/reboot", {
      method: "POST",
      body: { force },
    });
    await refreshGatewayAndEvents();
    renderAll();
    return "Gateway reboot request sent.";
  });
}

async function refreshGatewayAndEvents() {
  const [overviewResult, wifiResult, clientsResult, mapResult, eventsResult] = await Promise.allSettled([
    api("/api/gateway/overview"),
    api("/api/gateway/wifi"),
    api("/api/gateway/clients"),
    api("/api/gateway/map?include_nearby=false"),
    api(`/api/events?limit=${ACTIVITY_LIMIT}`),
  ]);
  if (overviewResult.status === "fulfilled") {
    state.overview = overviewResult.value;
  }
  if (wifiResult.status === "fulfilled") {
    state.wifi = wifiResult.value;
  }
  if (clientsResult.status === "fulfilled") {
    state.clients = clientsResult.value;
  }
  if (mapResult.status === "fulfilled") {
    state.mapData = mapResult.value;
  }
  if (eventsResult.status === "fulfilled") {
    state.events = eventsResult.value;
  }
  try {
    state.telemetryHistory = await api(
      `/api/gateway/telemetry/history?hours=${state.telemetryHours}`
    );
  } catch {
    // A check can still finish even if chart history is temporarily unavailable.
  }
}

async function runAction(workingMessage, action) {
  state.actionBusy = true;
  updateControlState();
  setActionMessage(workingMessage, "");
  hideError();
  try {
    const message = await action();
    setActionMessage(message, "success");
  } catch (error) {
    setActionMessage(error.message, "error");
  } finally {
    state.actionBusy = false;
    updateControlState();
  }
}

function updateControlState() {
  const busy =
    state.refreshing ||
    state.actionBusy ||
    state.mapBusy ||
    state.snapshotBusy ||
    state.speedTestBusy;
  const configured = Boolean(state.config?.gateway_password_configured);
  const openCellIdConfigured = Boolean(state.config?.map?.opencellid_configured);

  els.refreshButton.disabled = state.refreshing;
  els.refreshClientsButton.disabled = busy || !configured;
  els.lookupClientsButton.disabled = busy || !configured;
  els.stabilityCheckButton.disabled = busy;
  els.saveWifiButton.disabled = busy || !configured || !els.wifiSsid.value.trim();
  els.saveSettingsButton.disabled = busy;
  els.saveRestartScheduleButton.disabled = busy;
  els.speedTestRunButton.disabled = busy || Boolean(state.speedTestStatus?.running);
  els.speedTestSaveButton.disabled = busy;
  els.speedTestCadence.disabled = busy;
  els.speedTestProfile.disabled = busy;
  els.speedTestRetention.disabled = busy;
  els.downloadSnapshotButton.disabled = busy;
  els.rebootButton.disabled = busy || !configured;
  els.wifiSsid.disabled = busy || !configured;
  els.wifiRadioToggle.disabled = busy || !configured;
  els.testFrequency.disabled = busy;
  els.forceReboot.disabled = busy;
  els.mapRefreshButton.disabled = busy;
  els.useBrowserLocationButton.disabled = busy;
  els.useGatewayLocationButton.disabled = busy;
  els.saveMapCenterButton.disabled =
    busy ||
    !els.mapLatitude.value.trim() ||
    !els.mapLongitude.value.trim() ||
    !els.mapRadius.value.trim();
  els.saveOpenCellIdButton.disabled = busy || !els.openCellIdKey.value.trim();
  els.clearOpenCellIdButton.disabled = busy || !openCellIdConfigured;
  els.mapLatitude.disabled = busy;
  els.mapLongitude.disabled = busy;
  els.mapRadius.disabled = busy;
  els.openCellIdKey.disabled = busy;
}

let actionMessageTimer = 0;

function setActionMessage(message, tone) {
  // The server words its limits in UTC timestamps; show the local time.
  setText(
    els.actionMessage,
    String(message || "").replace(/\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)/g, (time) => formatDate(time))
  );
  els.actionMessage.className = "message toast";
  window.clearTimeout(actionMessageTimer);
  if (tone) {
    els.actionMessage.classList.add(`message--${tone}`);
    // Results clear themselves; a message without a tone is still in progress.
    actionMessageTimer = window.setTimeout(() => setActionMessage("", ""), tone === "error" ? 12000 : 6000);
  }
}

function showError(message) {
  setText(els.errorBanner, message);
  els.errorBanner.classList.remove("alert--hidden");
}

function hideError() {
  els.errorBanner.classList.add("alert--hidden");
  setText(els.errorBanner, "");
}

function setTag(element, label, tone = "muted") {
  setText(element, label);
  element.className = `tag tag--${tone}`;
}

function toneFromQuality(value) {
  const quality = String(value || "").toLowerCase();
  if (quality === "excellent" || quality === "good") {
    return "good";
  }
  if (quality === "fair") {
    return "warn";
  }
  if (quality === "weak" || quality === "poor") {
    return "bad";
  }
  return "muted";
}

function phaseText(value) {
  return value ? humanize(value) : "";
}

function tableCell(value) {
  const cell = document.createElement("td");
  if (value instanceof Node) {
    cell.append(value);
  } else {
    cell.textContent = formatValue(value);
  }
  return cell;
}

function addEmptyTableRow(body, columns, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columns;
  cell.append(emptyNode(message));
  row.append(cell);
  body.append(row);
}

function emptyNode(message) {
  const node = document.createElement("p");
  node.className = "empty-state";
  node.textContent = message;
  return node;
}

function replaceChildren(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function setText(element, value) {
  element.textContent = value;
}

function compactJoin(values, separator = " ") {
  return values.filter((value) => hasValue(value)).join(separator);
}

function hasValue(value) {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "string") {
    return Boolean(value.trim());
  }
  return true;
}

function formatValue(value) {
  if (value === null || value === undefined) {
    return "Unknown";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  return String(value);
}

function formatDate(value) {
  if (!value) {
    return "";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatLatency(value) {
  if (!Number.isFinite(value)) {
    return "Unknown";
  }
  if (value < 1000) {
    return `${Math.round(value)} ms`;
  }
  return `${(value / 1000).toFixed(2)} s`;
}

function formatSpeedResult(value) {
  const speed = Number(value);
  return Number.isFinite(speed) ? `${speed.toFixed(speed >= 100 ? 0 : 1)} Mbps` : "--";
}

function formatMillisecondResult(value) {
  const milliseconds = Number(value);
  return Number.isFinite(milliseconds) ? `${milliseconds.toFixed(milliseconds >= 100 ? 0 : 1)} ms` : "--";
}

function formatDataSize(value) {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes >= 1_000_000_000_000) {
    return `${(bytes / 1_000_000_000_000).toFixed(2)} TB`;
  }
  if (bytes >= 1_000_000_000) {
    return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  }
  return `${(bytes / 1_000_000).toFixed(bytes >= 100_000_000 ? 0 : 1)} MB`;
}

function formatDistance(value) {
  if (!Number.isFinite(value)) {
    return "Unknown";
  }
  if (value < 1) {
    return `${Math.round(value * 1000)} m`;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} km`;
}

function formatSignal(value) {
  if (!Number.isFinite(value)) {
    return "Unknown";
  }
  return `${Math.round(value)} dBm`;
}

function cleanUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.host;
  } catch {
    return url || "Probe";
  }
}

function humanize(value) {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
