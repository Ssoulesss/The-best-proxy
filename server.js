const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 8080;

const FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"]
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": "no-cache"
  };

  if (url.pathname === "/health") {
    res.writeHead(200, {
      ...headers,
      "Content-Type": "application/json"
    });
    return res.end(JSON.stringify({ status: "ok" }));
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, headers);
    return res.end("Method not allowed");
  }

  const file = FILES[url.pathname];

  if (!file) {
    res.writeHead(404, headers);
    return res.end("Not found");
  }

  const filePath = path.join(__dirname, file[0]);

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(500, headers);
      return res.end("Unable to load application");
    }

    res.writeHead(200, {
      ...headers,
      "Content-Type": file[1]
    });

    res.end(req.method === "HEAD" ? undefined : content);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`DuckProxy running on port ${PORT}`);
});
