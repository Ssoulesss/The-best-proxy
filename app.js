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
const themeSelect = document.getElementById("themeSelect");
const cloakSelect = document.getElementById("cloakSelect");
const panicUrlInput = document.getElementById("panicUrlInput");
const savePanicBtn = document.getElementById("savePanicBtn");
const toggleBlobs = document.getElementById("toggleBlobs");
const toggleParticles = document.getElementById("toggleParticles");

const shortcutModal = document.getElementById("shortcutModal");
const shortcutModalTitle = document.getElementById("shortcutModalTitle");
const closeShortcutBtn = document.getElementById("closeShortcutBtn");
const cancelShortcutBtn = document.getElementById("cancelShortcutBtn");
const shortcutForm = document.getElementById("shortcutForm");
const shortcutNameInput = document.getElementById("shortcutNameInput");
const shortcutUrlInput = document.getElementById("shortcutUrlInput");

const blob1 = document.getElementById("blob1");
const blob2 = document.getElementById("blob2");
const canvas = document.getElementById("particlesCanvas");
const ctx = canvas.getContext("2d");

let proxyPrefix = getStore(KEYS.proxy, "");
let shortcuts = loadShortcuts();
let editingIndex = -1;
let splashIndex = 0;

const historyStack = [];
let historyIndex = -1;

function switchView(view) {
  homeView.classList.toggle("hidden", view !== "home");
  appsView.classList.toggle("hidden", view !== "apps");
  browserView.classList.toggle("hidden", view !== "browser");

  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const view = btn.dataset.view;
    if (view === "browser" && (!proxyPrefix || historyIndex < 0)) {
      switchView("home");
      homeSearchInput.focus();
      return;
    }
    switchView(view);
  });
});

splashText.addEventListener("click", () => {
  splashIndex = (splashIndex + 1) % SPLASHES.length;
  splashText.textContent = SPLASHES[splashIndex];
});

function saveShortcuts() {
  setStore(KEYS.shortcuts, JSON.stringify(shortcuts));
}

function openShortcutModal(index = -1) {
  editingIndex = index;
  if (index >= 0) {
    shortcutModalTitle.textContent = "Edit Shortcut";
    shortcutNameInput.value = shortcuts[index].name;
    shortcutUrlInput.value = shortcuts[index].url;
  } else {
    shortcutModalTitle.textContent = "Add Shortcut";
    shortcutNameInput.value = "";
    shortcutUrlInput.value = "";
  }
  shortcutModal.classList.remove("hidden");
  shortcutNameInput.focus();
}

function closeShortcutModal() {
  shortcutModal.classList.add("hidden");
}

function renderShortcuts() {
  shortcutsGrid.replaceChildren();

  shortcuts.forEach((item, idx) => {
    const tile = document.createElement("div");
    tile.className = "shortcut-tile";
    tile.tabIndex = 0;

    const avatar = document.createElement("div");
    avatar.className = "tile-avatar";
    avatar.textContent = (item.name[0] || "?").toUpperCase();

    const name = document.createElement("div");
    name.className = "tile-name";
    name.textContent = item.name;

    const actions = document.createElement("div");
    actions.className = "tile-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "mini-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openShortcutModal(idx);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "mini-btn danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      shortcuts.splice(idx, 1);
      saveShortcuts();
      renderShortcuts();
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    tile.appendChild(avatar);
    tile.appendChild(name);
    tile.appendChild(actions);

    tile.addEventListener("click", () => navigateTo(item.url, true));
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter") navigateTo(item.url, true);
    });

    shortcutsGrid.appendChild(tile);
  });

  const addTile = document.createElement("button");
  addTile.type = "button";
  addTile.className = "shortcut-tile add-tile";
  addTile.textContent = "+ Add Shortcut";
  addTile.addEventListener("click", () => openShortcutModal(-1));
  shortcutsGrid.appendChild(addTile);
}

shortcutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = shortcutNameInput.value.trim();
  const url = normalizeInputToUrl(shortcutUrlInput.value);
  if (!name || !url) return;

  if (editingIndex >= 0) {
    shortcuts[editingIndex] = { name, url };
  } else {
    shortcuts.push({ name, url });
  }
  saveShortcuts();
  renderShortcuts();
  closeShortcutModal();
});

closeShortcutBtn.addEventListener("click", closeShortcutModal);
cancelShortcutBtn.addEventListener("click", closeShortcutModal);
shortcutModal.addEventListener("click", (e) => {
  if (e.target === shortcutModal) closeShortcutModal();
});

function renderApps(filter = "") {
  appsGrid.replaceChildren();
  const q = filter.trim().toLowerCase();
  const list = APPS_CATALOG.filter(
    (app) => app.name.toLowerCase().includes(q) || app.desc.toLowerCase().includes(q)
  );

  list.forEach((app) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "app-card";

    const h3 = document.createElement("h3");
    h3.textContent = app.name;
    const p = document.createElement("p");
    p.textContent = app.desc;

    card.appendChild(h3);
    card.appendChild(p);
    card.addEventListener("click", () => navigateTo(app.url, true));
    appsGrid.appendChild(card);
  });
}

appsFilterInput.addEventListener("input", () => renderApps(appsFilterInput.value));

function normalizeInputToUrl(raw) {
  const input = raw.trim();
  if (!input) return null;
  if (/^https?:\/\//i.test(input)) return input;
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(input)) return `https://${input}`;
  return `${DUCKDUCKGO_LITE}${encodeURIComponent(input)}`;
}

function updateNavButtons() {
  backBtn.disabled = historyIndex <= 0;
  forwardBtn.disabled = historyIndex >= historyStack.length - 1;
}

function updateProxyStatus() {
  proxyInput.value = proxyPrefix;
  if (proxyPrefix) {
    proxyPill.textContent = `Proxy Active: ${proxyPrefix}`;
  } else {
    proxyPill.textContent = "Static Preview Mode (Run node server.js for in-frame proxy)";
  }
}

async function detectLocalProxy() {
  if (getStore(KEYS.proxy, null) !== null) return;
  if (!window.location.protocol.startsWith("http")) return;
  try {
    const res = await fetch("/proxy");
    const txt = await res.text();
    if (res.status === 400 && txt.includes("Missing url parameter")) {
      proxyPrefix = `${window.location.origin}/proxy?url=`;
      updateProxyStatus();
    }
  } catch {
    // No backend running at current origin
  }
}

function navigateTo(targetUrl, recordHistory = true) {
  if (!targetUrl) return;

  if (recordHistory) {
    historyStack.splice(historyIndex + 1);
    historyStack.push(targetUrl);
    historyIndex = historyStack.length - 1;
  }

  addressInput.value = targetUrl;
  updateNavButtons();

  if (!proxyPrefix) {
    switchView("home");
    fallbackText.textContent =
      "No backend proxy server is running in this preview, so sites cannot load inside the frame:";
    fallbackLink.href = targetUrl;
    fallbackBanner.classList.remove("hidden");
    return;
  }

  fallbackBanner.classList.add("hidden");
  switchView("browser");
  browserFrame.src = `${proxyPrefix}${encodeURIComponent(targetUrl)}`;
}

homeSearchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  navigateTo(normalizeInputToUrl(homeSearchInput.value), true);
});

addressForm.addEventListener("submit", (e) => {
  e.preventDefault();
  navigateTo(normalizeInputToUrl(addressInput.value), true);
});

backBtn.addEventListener("click", () => {
  if (historyIndex > 0) {
    historyIndex--;
    navigateTo(historyStack[historyIndex], false);
  }
});

forwardBtn.addEventListener("click", () => {
  if (historyIndex < historyStack.length - 1) {
    historyIndex++;
    navigateTo(historyStack[historyIndex], false);
  }
});

reloadBtn.addEventListener("click", () => {
  if (historyIndex >= 0) navigateTo(historyStack[historyIndex], false);
});

openTabBtn.addEventListener("click", () => {
  const current = historyStack[historyIndex] || normalizeInputToUrl(addressInput.value);
  if (current) window.open(current, "_blank", "noopener,noreferrer");
});

dismissFallbackBtn.addEventListener("click", () => fallbackBanner.classList.add("hidden"));

openSettingsBtn.addEventListener("click", () => settingsModal.classList.remove("hidden"));
closeSettingsBtn.addEventListener("click", () => settingsModal.classList.add("hidden"));
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) settingsModal.classList.add("hidden");
});

saveProxyBtn.addEventListener("click", () => {
  proxyPrefix = proxyInput.value.trim();
  setStore(KEYS.proxy, proxyPrefix);
  updateProxyStatus();
});

clearProxyBtn.addEventListener("click", () => {
  proxyPrefix = "";
  setStore(KEYS.proxy, "");
  updateProxyStatus();
});

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeSelect.value = theme;
  setStore(KEYS.theme, theme);
}

function makeFavicon(color, letter) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${color}"/><text x="16" y="22" font-family="sans-serif" font-size="18" font-weight="bold" text-anchor="middle" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function applyCloak(key) {
  const cfg = CLOAKS[key] || CLOAKS.none;
  document.title = cfg.title;
  cloakSelect.value = key;
  setStore(KEYS.cloak, key);

  let link = document.querySelector("link[rel='icon']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  link.href = makeFavicon(cfg.color, cfg.letter);
}

themeSelect.addEventListener("change", () => applyTheme(themeSelect.value));
cloakSelect.addEventListener("change", () => applyCloak(cloakSelect.value));

let panicUrl = getStore(KEYS.panicUrl, "https://classroom.google.com");
panicUrlInput.value = panicUrl;

savePanicBtn.addEventListener("click", () => {
  const cleaned = normalizeInputToUrl(panicUrlInput.value);
  if (cleaned) {
    panicUrl = cleaned;
    panicUrlInput.value = panicUrl;
    setStore(KEYS.panicUrl, panicUrl);
  }
});

panicBtn.addEventListener("click", () => {
  browserFrame.src = "about:blank";
  try {
    window.top.location.replace(panicUrl);
  } catch {
    window.location.replace(panicUrl);
  }
});

function applyBlobs(enabled) {
  toggleBlobs.checked = enabled;
  blob1.classList.toggle("hidden", !enabled);
  blob2.classList.toggle("hidden", !enabled);
  setStore(KEYS.blobs, String(enabled));
}

let particlesEnabled = true;
let stars = [];

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const count = Math.min(75, Math.floor((canvas.width * canvas.height) / 17000));
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.5 + 0.5,
    vx: (Math.random() - 0.5) * 0.25,
    vy: (Math.random() - 0.5) * 0.25,
    a: Math.random() * 0.5 + 0.2,
  }));
}

function drawParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (particlesEnabled) {
    for (const s of stars) {
      s.x = (s.x + s.vx + canvas.width) % canvas.width;
      s.y = (s.y + s.vy + canvas.height) % canvas.height;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${s.a})`;
      ctx.fill();
    }
  }
  requestAnimationFrame(drawParticles);
}

toggleBlobs.addEventListener("change", () => applyBlobs(toggleBlobs.checked));
toggleParticles.addEventListener("change", () => {
  particlesEnabled = toggleParticles.checked;
  setStore(KEYS.particles, String(particlesEnabled));
});

window.addEventListener("resize", resizeCanvas);

renderShortcuts();
renderApps();
applyTheme(getStore(KEYS.theme, "lunaar"));
applyCloak(getStore(KEYS.cloak, "none"));
applyBlobs(getStore(KEYS.blobs, "true") !== "false");
particlesEnabled = getStore(KEYS.particles, "true") !== "false";
toggleParticles.checked = particlesEnabled;
updateProxyStatus();
updateNavButtons();
resizeCanvas();
drawParticles();
detectLocalProxy();
