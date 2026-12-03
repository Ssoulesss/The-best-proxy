const DUCKDUCKGO_LITE = "https://lite.duckduckgo.com/lite/?q=";

const KEYS = {
  proxy: "dp_proxy_prefix",
  theme: "dp_theme",
  cloak: "dp_cloak",
  panicUrl: "dp_panic_url",
  blobs: "dp_blobs",
  particles: "dp_particles",
  shortcuts: "dp_shortcuts",
};

const SPLASHES = [
  "DuckDuckGo Lite • No AI • No Pop-Up Ads",
  "Private searching, clean glass UI",
  "Click any shortcut card below or add your own",
  "Fast. Minimal. Zero trackers.",
];

const DEFAULT_SHORTCUTS = [
  { name: "DuckDuckGo", url: "https://lite.duckduckgo.com/lite/" },
  { name: "Wikipedia", url: "https://en.m.wikipedia.org/" },
  { name: "Archive.org", url: "https://archive.org/" },
  { name: "GitHub", url: "https://github.com/" },
];

const APPS_CATALOG = [
  { name: "DuckDuckGo Lite", desc: "Plain HTML private search (no AI)", url: "https://lite.duckduckgo.com/lite/" },
  { name: "Wikipedia", desc: "Free online encyclopedia", url: "https://en.m.wikipedia.org/" },
  { name: "Internet Archive", desc: "Books, media, and web archive", url: "https://archive.org/" },
  { name: "Khan Academy", desc: "Free courses and lessons", url: "https://www.khanacademy.org/" },
  { name: "GitHub", desc: "Code repositories & open source", url: "https://github.com/" },
  { name: "MDN Web Docs", desc: "HTML, CSS, and JS documentation", url: "https://developer.mozilla.org/" },
  { name: "OpenStreetMap", desc: "Open-source world maps", url: "https://www.openstreetmap.org/" },
  { name: "Hacker News", desc: "Tech news and discussions", url: "https://news.ycombinator.com/" },
];

const CLOAKS = {
  none: { title: "DuckProxy", color: "#9282fb", letter: "D" },
  classroom: { title: "Google Classroom", color: "#1e8e3e", letter: "C" },
  drive: { title: "My Drive - Google Drive", color: "#1a73e8", letter: "G" },
  canvas: { title: "Dashboard", color: "#e63946", letter: "C" },
  wikipedia: { title: "Wikipedia", color: "#333333", letter: "W" },
};

function getStore(key, fallback = null) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? v : fallback;
  } catch {
    return fallback;
  }
}

function setStore(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore in restricted sandboxes
  }
}

function loadShortcuts() {
  try {
    const raw = getStore(KEYS.shortcuts, null);
    if (!raw) return [...DEFAULT_SHORTCUTS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_SHORTCUTS];
  } catch {
    return [...DEFAULT_SHORTCUTS];
  }
}

const navButtons = document.querySelectorAll(".nav-item[data-view]");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const settingsModal = document.getElementById("settingsModal");

const homeView = document.getElementById("homeView");
const appsView = document.getElementById("appsView");
const browserView = document.getElementById("browserView");

const splashText = document.getElementById("splashText");
const homeSearchForm = document.getElementById("homeSearchForm");
const homeSearchInput = document.getElementById("homeSearchInput");
const proxyPill = document.getElementById("proxyPill");
const shortcutsGrid = document.getElementById("shortcutsGrid");

const fallbackBanner = document.getElementById("fallbackBanner");
const fallbackText = document.getElementById("fallbackText");
const fallbackLink = document.getElementById("fallbackLink");
const dismissFallbackBtn = document.getElementById("dismissFallbackBtn");

const appsFilterInput = document.getElementById("appsFilterInput");
const appsGrid = document.getElementById("appsGrid");

const backBtn = document.getElementById("backBtn");
const forwardBtn = document.getElementById("forwardBtn");
const reloadBtn = document.getElementById("reloadBtn");
const addressForm = document.getElementById("addressForm");
const addressInput = document.getElementById("addressInput");
const openTabBtn = document.getElementById("openTabBtn");
const browserFrame = document.getElementById("browserFrame");

const panicBtn = document.getElementById("panicBtn");
const proxyInput = document.getElementById("proxyInput");
const saveProxyBtn = document.getElementById("saveProxyBtn");
const clearProxyBtn = document.getElementById("clearProxyBtn");
co
