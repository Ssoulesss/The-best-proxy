
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const path = require("node:path");
const fs = require("node:fs");

const app = express();
const PORT = process.env.PORT || 8080;

const required = ["USER_PASSWORD", "DEV_CODE", "SESSION_SECRET"];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const dataDir = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "duckproxy.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS login_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    timestamp TEXT NOT NULL
  );
`);

app.set("trust proxy", 1);
app.use(express.json());

app.use(session({
  store: new SQLiteStore({
    db: "sessions.sqlite",
    dir: dataDir
  }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 8 * 60 * 60 * 1000
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

function requireLogin(req, res, next) {
  if (!req.session.role) {
    return res.status(401).json({ error: "Login required" });
  }
  next();
}

function requireDeveloper(req, res, next) {
  if (req.session.role !== "developer") {
    return res.status(403).json({ error: "Developer access required" });
  }
  next();
}

function recordLogin(role) {
  db.prepare(
    "INSERT INTO login_events (role, timestamp) VALUES (?, ?)"
  ).run(role, new Date().toISOString());
}

app.get("/login", (req, res) => {
  if (req.session.role) return res.redirect("/");
  res.sendFile(path.join(__dirname, "login.html"));
});

app.post("/api/login", loginLimiter, async (req, res) => {
  const password = String(req.body.password || "");
  const developerCode = String(req.body.developerCode || "");

  const isDeveloper =
    developerCode.length > 0 &&
    developerCode === process.env.DEV_CODE;

  const userHash = await bcrypt.hash(
    process.env.USER_PASSWORD,
    12
  );

  const isUser = await bcrypt.compare(password, userHash);

  if (!isDeveloper && !isUser) {
    return res.status(401).json({
      error: "Incorrect password or developer code"
    });
  }

  const role = isDeveloper ? "developer" : "user";

  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).json({ error: "Session error" });
    }

    req.session.role = role;

    recordLogin(role);

    res.json({
      success: true,
      role,
      redirect: role === "developer" ? "/admin" : "/"
    });
  });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ success: true });
  });
});

app.get("/api/me", requireLogin, (req, res) => {
  res.json({ role: req.session.role });
});

app.get("/admin", requireDeveloper, (req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/api/admin/stats", requireDeveloper, (req, res) => {
  const total = db.prepare(
    "SELECT COUNT(*) AS count FROM login_events"
  ).get();

  const recent = db.prepare(
    "SELECT role, timestamp FROM login_events ORDER BY id DESC LIMIT 50"
  ).all();

  res.json({
    totalLogins: total.count,
    recent
  });
});

app.use("/", requireLogin, express.static(__dirname, {
  index: "index.html"
}));

app.listen(PORT, () => {
  console.log(`DuckProxy running on port ${PORT}`);
});
