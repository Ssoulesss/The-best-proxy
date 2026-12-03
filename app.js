
"use strict";

const DUCKDUCKGO_LITE = "https://lite.duckduckgo.com/lite/?q=";

const KEYS = {
  theme: "dp_theme",
  blobs: "dp_blobs",
  particles: "dp_particles",
  shortcuts: "dp_shortcuts",
  bookmarks: "dp_bookmarks",
  history: "dp_history"
};

const DEFAULT_SHORTCUTS = [
  { name: "DuckDuckGo", url: "https://lite.duckduckgo.com/lite/" },
  { name: "Wikipedia", url: "https://en.wikipedia.org/" },
  { name: "Internet Archive", url: "https://archive.org/" },
  { name: "GitHub", url: "https://github.com/" }
];

const APPS = [
  { name: "DuckDuckGo Lite", desc: "Private web search", url: "https://lite.duckduckgo.com/lite/" },
  { name: "Wikipedia", desc: "Online encyclopedia", url: "https://en.wikipedia.org/" },
  { name: "Internet Archive", desc: "Books and digital archives", url: "https://archive.org/" },
  { name: "Khan Academy", desc: "Free learning resources", url: "https://www.khanacademy.org/" },
  { name: "GitHub", desc: "Code and open source", url: "https://github.com/" },
  { name: "MDN Web Docs", desc: "Web development documentation", url: "https://developer.mozilla.org/" },
  { name: "OpenStreetMap", desc: "Open maps", url: "https://www.openstreetmap.org/" },
  { name: "Hacker News", desc: "Technology discussions", url: "https://news.ycombinator.com/" }
];

const SPLASHES = [
  "DuckDuckGo Lite • No AI • No Pop-Up Ads",
  "Simple searching, clean glass UI",
  "Your shortcuts, all in one place",
  "Fast. Minimal. Easy to use."
];

const $ = id => document.getElementById(id);

function getStore(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function setStore(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Storage unavailable:", error);
  }
}

function getJSON(key, fallback) {
  try {
    const result = JSON.parse(getStore(key, ""));
    return Array.isArray(result) ? result : fallback;
  } catch {
    return fallback;
  }
}

function normalizeInput(raw) {
  const input = raw.trim();

  if (!input) return null;

  if (/^https?:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      if (!["http:", "https:"].includes(url.protocol)) return null;
      return url.href;
    } catch {
      return null;
    }
  }

  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(input)) {
    try {
      return new URL("https://" + input).href;
    } catch {
      return null;
    }
  }

  return DUCKDUCKGO_LITE + encodeURIComponent(input);
}

const navButtons = document.querySelectorAll(".nav-item[data-view]");
const homeView = $("homeView");
const appsView = $("appsView");
const browserView = $("browserView");

const homeSearchForm = $("homeSearchForm");
const homeSearchInput = $("homeSearchInput");
const addressForm = $("addressForm");
const addressInput = $("addressInput");
const browserFrame = $("browserFrame");

const shortcutsGrid = $("shortcutsGrid");
const appsGrid = $("appsGrid");
const appsFilterInput = $("appsFilterInput");

const settingsModal = $("settingsModal");
const shortcutModal = $("shortcutModal");

const shortcutForm = $("shortcutForm");
const shortcutNameInput = $("shortcutNameInput");
const shortcutUrlInput = $("shortcutUrlInput");

const themeSelect = $("themeSelect");
const toggleBlobs = $("toggleBlobs");
const toggleParticles = $("toggleParticles");

const backBtn = $("backBtn");
const forwardBtn = $("forwardBtn");
const reloadBtn = $("reloadBtn");

const canvas = $("particlesCanvas");
const ctx = canvas.getContext("2d");

let shortcuts = getJSON(KEYS.shortcuts, DEFAULT_SHORTCUTS);
let bookmarks = getJSON(KEYS.bookmarks, []);
let history = getJSON(KEYS.history, []);
let historyIndex = -1;
let editingIndex = -1;
let splashIndex = 0;
let particlesEnabled = true;
let animationId = null;
let stars = [];

function switchView(view) {
  homeView.classList.toggle("hidden", view !== "home");
  appsView.classList.toggle("hidden", view !== "apps");
  browserView.classList.toggle("hidden", view !== "browser");

  navButtons.forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    switchView(button.dataset.view);
  });
});

function openExternal(url) {
  const parsed = normalizeInput(url);
  if (!parsed) return;

  window.open(parsed, "_blank", "noopener,noreferrer");
}

function navigateTo(raw, record = true) {
  const url = normalizeInput(raw);
  if (!url) return;

  if (record) {
    history.splice(historyIndex + 1);
    history.push(url);
    historyIndex = history.length - 1;

    history = history.slice(-100);
    historyIndex = history.length - 1;

    setStore(KEYS.history, JSON.stringify(history));
  }

  addressInput.value = url;
  updateHistoryButtons();

  switchView("browser");

  browserFrame.src = "about:blank";
  browserFrame.classList.add("hidden");

  const message = document.createElement("div");
  message.className = "browser-placeholder";

  const heading = document.createElement("h2");
  heading.textContent = "Open website";

  const description = document.createElement("p");
  description.textContent =
    "This website will open in a separate browser tab. Some websites do not permit embedding.";

  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = "accent-btn";
  link.textContent = "Open website";

  message.append(heading, description, link);

  const old = document.querySelector(".browser-placeholder");
  if (old) old.remove();

  browserView.appendChild(message);
}

function updateHistoryButtons() {
  backBtn.disabled = historyIndex <= 0;
  forwardBtn.disabled = historyIndex >= history.length - 1;
}

homeSearchForm.addEventListener("submit", event => {
  event.preventDefault();
  navigateTo(homeSearchInput.value);
});

addressForm.addEventListener("submit", event => {
  event.preventDefault();
  navigateTo(addressInput.value);
});

backBtn.addEventListener("click", () => {
  if (historyIndex <= 0) return;
  historyIndex--;
  navigateTo(history[historyIndex], false);
});

forwardBtn.addEventListener("click", () => {
  if (historyIndex >= history.length - 1) return;
  historyIndex++;
  navigateTo(history[historyIndex], false);
});

reloadBtn.addEventListener("click", () => {
  if (historyIndex >= 0) {
    openExternal(history[historyIndex]);
  }
});

$("openTabBtn").addEventListener("click", () => {
  openExternal(addressInput.value);
});

function saveShortcuts() {
  setStore(KEYS.shortcuts, JSON.stringify(shortcuts));
}

function openShortcutModal(index = -1) {
  editingIndex = index;

  $("shortcutModalTitle").textContent =
    index >= 0 ? "Edit Shortcut" : "Add Shortcut";

  shortcutNameInput.value =
    index >= 0 ? shortcuts[index].name : "";

  shortcutUrlInput.value =
    index >= 0 ? shortcuts[index].url : "";

  shortcutModal.classList.remove("hidden");
}

function closeShortcutModal() {
  shortcutModal.classList.add("hidden");
}

function renderShortcuts() {
  shortcutsGrid.replaceChildren();

  shortcuts.forEach((item, index) => {
    const tile = document.createElement("div");
    tile.className = "shortcut-tile";

    const avatar = document.createElement("div");
    avatar.className = "tile-avatar";
    avatar.textContent = (item.name || "?")[0].toUpperCase();

    const name = document.createElement("div");
    name.className = "tile-name";
    name.textContent = item.name;

    const actions = document.createElement("div");
    actions.className = "tile-actions";

    const open = document.createElement("button");
    open.className = "mini-btn";
    open.type = "button";
    open.textContent = "Open";
    open.addEventListener("click", () => openExternal(item.url));

    const edit = document.createElement("button");
    edit.className = "mini-btn";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openShortcutModal(index));

    const remove = document.createElement("button");
    remove.className = "mini-btn danger";
    remove.type = "button";
    remove.textContent = "Delete";

    remove.addEventListener("click", () => {
      shortcuts.splice(index, 1);
      saveShortcuts();
      renderShortcuts();
    });

    actions.append(open, edit, remove);
    tile.append(avatar, name, actions);
    shortcutsGrid.appendChild(tile);
  });

  const add = document.createElement("button");
  add.className = "shortcut-tile add-tile";
  add.type = "button";
  add.textContent = "+ Add Shortcut";
  add.addEventListener("click", () => openShortcutModal());

  shortcutsGrid.appendChild(add);
}

shortcutForm.addEventListener("submit", event => {
  event.preventDefault();

  const name = shortcutNameInput.value.trim();
  const url = normalizeInput(shortcutUrlInput.value);

  if (!name || !url) {
    alert("Please enter a valid name and URL.");
    return;
  }

  const item = { name, url };

  if (editingIndex >= 0) {
    shortcuts[editingIndex] = item;
  } else {
    shortcuts.push(item);
  }

  saveShortcuts();
  renderShortcuts();
  closeShortcutModal();
});

$("closeShortcutBtn").addEventListener("click", closeShortcutModal);
$("cancelShortcutBtn").addEventListener("click", closeShortcutModal);

shortcutModal.addEventListener("click", event => {
  if (event.target === shortcutModal) closeShortcutModal();
});

function renderApps(filter = "") {
  appsGrid.replaceChildren();

  APPS.filter(app =>
    (app.name + " " + app.desc).toLowerCase().includes(filter.toLowerCase())
  ).forEach(app => {
    const card = document.createElement("button");
    card.className = "app-card";
    card.type = "button";

    const heading = document.createElement("h3");
    heading.textContent = app.name;

    const description = document.createElement("p");
    description.textContent = app.desc;

    card.append(heading, description);
    card.addEventListener("click", () => openExternal(app.url));

    appsGrid.appendChild(card);
  });
}

appsFilterInput.addEventListener("input", () => {
  renderApps(appsFilterInput.value);
});

$("splashText").addEventListener("click", () => {
  splashIndex = (splashIndex + 1) % SPLASHES.length;
  $("splashText").textContent = SPLASHES[splashIndex];
});

function saveBookmarks() {
  setStore(KEYS.bookmarks, JSON.stringify(bookmarks));
}

function addBookmark(url, name) {
  const normalized = normalizeInput(url);
  if (!normalized) return;

  if (bookmarks.some(item => item.url === normalized)) return;

  bookmarks.push({ name, url: normalized });
  saveBookmarks();
  renderShortcuts();
}

function applyTheme(theme) {
  const valid = ["lunaar", "crimson", "ocean", "duck"];
  if (!valid.includes(theme)) theme = "lunaar";

  document.documentElement.dataset.theme = theme;
  themeSelect.value = theme;
  setStore(KEYS.theme, theme);
}

themeSelect.addEventListener("change", () => {
  applyTheme(themeSelect.value);
});

function applyBlobs(enabled) {
  toggleBlobs.checked = enabled;

  $("blob1").classList.toggle("hidden", !enabled);
  $("blob2").classList.toggle("hidden", !enabled);

  setStore(KEYS.blobs, String(enabled));
}

toggleBlobs.addEventListener("change", () => {
  applyBlobs(toggleBlobs.checked);
});

function resizeCanvas() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;

  canvas.style.width = window.innerWidth + "px";
  canvas.style.height = window.innerHeight + "px";

  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const count = Math.min(
    75,
    Math.floor((window.innerWidth * window.innerHeight) / 17000)
  );

  stars = Array.from({ length: count }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: Math.random() * 1.5 + 0.5,
    vx: (Math.random() - 0.5) * 0.25,
    vy: (Math.random() - 0.5) * 0.25,
    a: Math.random() * 0.5 + 0.2
  }));
}

function drawParticles() {
  if (!particlesEnabled) {
    animationId = null;
    return;
  }

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  stars.forEach(star => {
    star.x = (star.x + star.vx + window.innerWidth) % window.innerWidth;
    star.y = (star.y + star.vy + window.innerHeight) % window.innerHeight;

    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${star.a})`;
    ctx.fill();
  });

  animationId = requestAnimationFrame(drawParticles);
}

function setParticles(enabled) {
  particlesEnabled = enabled;
  toggleParticles.checked = enabled;
  setStore(KEYS.particles, String(enabled));

  if (enabled && !animationId) {
    animationId = requestAnimationFrame(drawParticles);
  }

  if (!enabled && animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

toggleParticles.addEventListener("change", () => {
  setParticles(toggleParticles.checked);
});

window.addEventListener("resize", resizeCanvas);

$("openSettingsBtn").addEventListener("click", () => {
  settingsModal.classList.remove("hidden");
});

$("closeSettingsBtn").addEventListener("click", () => {
  settingsModal.classList.add("hidden");
});

settingsModal.addEventListener("click", event => {
  if (event.target === settingsModal) {
    settingsModal.classList.add("hidden");
  }
});

$("panicBtn").addEventListener("click", () => {
  browserFrame.src = "about:blank";
  switchView("home");
  homeSearchInput.value = "";
  homeSearchInput.focus();
});

function init() {
  renderShortcuts();
  renderApps();

  applyTheme(getStore(KEYS.theme, "lunaar"));

  applyBlobs(
    getStore(KEYS.blobs, "true") !== "false"
  );

  setParticles(
    getStore(KEYS.particles, "true") !== "false"
  );

  updateHistoryButtons();
  resizeCanvas();
}

init();
