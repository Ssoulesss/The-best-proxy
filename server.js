
const http = require("node:http");
const https = require("node:https");
const dns = require("node:dns");
const zlib = require("node:zlib");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 8080;
const MAX_BODY_SIZE = 5 * 1024 * 1024;
const TIMEOUT = 15000;

const STATIC_FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "application/javascript; charset=utf-8"]
};

function send(res, status, type, body) {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function parseTarget(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid URL");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Unsupported protocol");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not supported");
  }

  return url;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on("data", chunk => {
      size += chunk.length;

      if (size > MAX_BODY_SIZE) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }

      chunks.push(chunk);
    });

    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function decompress(buffer, encoding) {
  return new Promise((resolve, reject) => {
    const enc = (encoding || "").toLowerCase();

    const methods = {
      gzip: zlib.gunzip,
      deflate: zlib.inflate,
      br: zlib.brotliDecompress
    };

    const method = Object.entries(methods)
      .find(([key]) => enc.includes(key));

    if (!method) return resolve(buffer);

    method[1](buffer, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
}

function serveStatic(req, res, file, type) {
  fs.readFile(path.join(__dirname, file), (err, content) => {
    if (err) {
      return send(res, 500, "text/plain", "Unable to load application file.");
    }

    send(res, 200, type, content);
  });
}

const server = http.createServer(async (req, res) => {
  let requestUrl;

  try {
    requestUrl = new URL(
      req.url,
      `http://${req.headers.host || "localhost"}`
    );
  } catch {
    return send(res, 400, "text/plain", "Invalid request.");
  }

  const staticFile = STATIC_FILES[requestUrl.pathname];

  if (staticFile) {
    return serveStatic(req, res, staticFile[0], staticFile[1]);
  }

  if (requestUrl.pathname === "/health") {
    return send(res, 200, "application/json", JSON.stringify({
      status: "ok",
      application: "DuckProxy"
    }));
  }

  if (requestUrl.pathname === "/proxy") {
    return send(
      res,
      403,
      "text/plain",
      "Remote proxy access is not enabled in this deployment."
    );
  }

  send(res, 404, "text/plain", "Page not found.");
});

server.listen(PORT, () => {
  console.log(`DuckProxy running on port ${PORT}`);
});
