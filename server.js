const http = require("node:http");
const dns = require("node:dns");
const fs = require("node:fs");
const path = require("node:path");

// Fixes "fetch failed" caused by IPv6 routing issues on cloud hosts like Render
dns.setDefaultResultOrder("ipv4first");

const PORT = process.env.PORT || 8080;

const STATIC_FILES = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { file: "index.html", type: "text/html; charset=utf-8" },
  "/styles.css": { file: "styles.css", type: "text/css; charset=utf-8" },
  "/app.js": { file: "app.js", type: "application/javascript; charset=utf-8" },
};

function isPrivateHost(hostname) {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "::1" || h === "0.0.0.0" || h.endsWith(".local")) {
    return true;
  }
  if (
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  ) {
    return true;
  }
  return false;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function rewriteHtml(html, baseUrl) {
  let out = html.replace(/<form\b([^>]*)>/gi, (full, attrs) => {
    if (/method\s*=\s*["']?post/i.test(attrs)) return full;
    const actionMatch = attrs.match(/action\s*=\s*["']([^"']+)["']/i);
    let targetAction = baseUrl;
    if (actionMatch) {
      try {
        targetAction = new URL(actionMatch[1], baseUrl).href;
      } catch {}
    }
    const escaped = targetAction.replace(/"/g, "&quot;");
    return `${full}<input type="hidden" name="__proxy_target" value="${escaped}">`;
  });

  out = out
    .replace(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/gi, "")
    .replace(/(href|src|action)=["']([^"']+)["']/gi, (match, attr, val) => {
      if (
        val.startsWith("data:") ||
        val.startsWith("javascript:") ||
        val.startsWith("mailto:") ||
        val.startsWith("#")
      ) {
        return match;
      }
      try {
        const resolved = new URL(val, baseUrl).href;
        return `${attr}="/proxy?url=${encodeURIComponent(resolved)}"`;
      } catch {
        return match;
      }
    });

  return out;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (STATIC_FILES[reqUrl.pathname]) {
    const { file, type } = STATIC_FILES[reqUrl.pathname];
    fs.readFile(path.join(__dirname, file), (err, content) => {
      if (err) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        return res.end(`Error loading ${file}: ${err.message}`);
      }
      res.writeHead(200, { "Content-Type": type });
      res.end(content);
    });
    return;
  }

  if (reqUrl.pathname === "/proxy") {
    let target = reqUrl.searchParams.get("url");

    if (!target && reqUrl.searchParams.get("__proxy_target")) {
      try {
        const base = new URL(reqUrl.searchParams.get("__proxy_target"));
        for (const [k, v] of reqUrl.searchParams.entries()) {
          if (k !== "__proxy_target") {
            base.searchParams.append(k, v);
          }
        }
        target = base.href;
      } catch {
        target = null;
      }
    }

    if (!target) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      return res.end("Missing url parameter");
    }

    let parsedTarget;
    try {
      parsedTarget = new URL(target);
      if (parsedTarget.protocol !== "http:" && parsedTarget.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
      if (isPrivateHost(parsedTarget.hostname)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        return res.end("Access to private/local hosts is blocked.");
      }
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain" });
      return res.end("Invalid URL");
    }

    try {
      const body = req.method === "POST" ? await readBody(req) : null;
      const headers = {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        referer: `${parsedTarget.origin}/`,
      };

      if (req.method === "POST") {
        headers["origin"] = parsedTarget.origin;
        if (req.headers["content-type"]) {
          headers["content-type"] = req.headers["content-type"];
        }
      }

      const upstream = await fetch(parsedTarget.href, {
        method: req.method,
        headers,
        body: body && body.length > 0 ? body : undefined,
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });

      if (upstream.status === 202) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(`
          <body style="font-family:sans-serif;padding:24px;background:#151324;color:#f5f4fa;">
            <h2>DuckDuckGo Rate-Limit / Bot Check (HTTP 202)</h2>
            <p>DuckDuckGo temporarily flagged this proxy request.</p>
            <p>Wait a few seconds and click Reload, or enter a direct website URL in the address bar.</p>
          </body>
        `);
      }

      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      const finalUrl = upstream.url || parsedTarget.href;

      if (contentType.includes("text/html")) {
        const html = await upstream.text();
        const rewritten = rewriteHtml(html, finalUrl);
        res.writeHead(upstream.status, { "Content-Type": contentType });
        res.end(rewritten);
      } else {
        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.writeHead(upstream.status, { "Content-Type": contentType });
        res.end(buffer);
      }
    } catch (err) {
      const causeMsg = err.cause
        ? `${err.cause.code || ""} ${err.cause.message || err.cause}`.trim()
        : "";
      res.writeHead(502, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`
        <body style="font-family:sans-serif;padding:24px;background:#151324;color:#f5f4fa;">
          <h2>Proxy fetch failed</h2>
          <p><strong>Target:</strong> ${escapeHtml(parsedTarget.href)}</p>
          <p><strong>Error:</strong> ${escapeHtml(err.message)}</p>
          ${causeMsg ? `<p><strong>Details:</strong> ${escapeHtml(causeMsg)}</p>` : ""}
        </body>
      `);
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`DuckProxy running at http://localhost:${PORT}`);
});
