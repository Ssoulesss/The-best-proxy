const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const dns = require("node:dns");
const zlib = require("node:zlib");
const fs = require("node:fs");
const path = require("node:path");

dns.setDefaultResultOrder("ipv4first");
if (typeof net.setDefaultAutoSelectFamily === "function") {
  net.setDefaultAutoSelectFamily(false);
}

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

function decompressBuffer(buf, encoding) {
  const enc = (encoding || "").toLowerCase();
  try {
    if (enc.includes("gzip")) return zlib.gunzipSync(buf);
    if (enc.includes("deflate")) return zlib.inflateSync(buf);
    if (enc.includes("br")) return zlib.brotliDecompressSync(buf);
  } catch {
    return buf;
  }
  return buf;
}

function fetchNative(targetUrl, method, headers, body, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return reject(new Error("Invalid protocol"));
    }
    if (isPrivateHost(parsed.hostname)) {
      return reject(new Error("Access to private/local hosts is blocked"));
    }

    const mod = parsed.protocol === "https:" ? https : http;
    const reqHeaders = {
      ...headers,
      host: parsed.host,
      referer: `${parsed.origin}/`,
    };
    if (method === "POST") {
      reqHeaders.origin = parsed.origin;
      if (body) reqHeaders["content-length"] = body.length;
    }

    const upstreamReq = mod.request(
      parsed,
      {
        method,
        headers: reqHeaders,
        family: 4,
        timeout: 15000,
      },
      (upstreamRes) => {
        const status = upstreamRes.statusCode || 500;
        const location = upstreamRes.headers.location;

        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          upstreamRes.resume();
          try {
            const nextUrl = new URL(location, parsed.href).href;
            const nextMethod = status === 307 || status === 308 ? method : "GET";
            const nextBody = nextMethod === "POST" ? body : null;
            return fetchNative(nextUrl, nextMethod, headers, nextBody, redirectsLeft - 1)
              .then(resolve)
              .catch(reject);
          } catch (err) {
            return reject(err);
          }
        }

        const chunks = [];
        upstreamRes.on("data", (chunk) => chunks.push(chunk));
        upstreamRes.on("end", () => {
          const rawBuffer = Buffer.concat(chunks);
          const buffer = decompressBuffer(rawBuffer, upstreamRes.headers["content-encoding"]);
          resolve({
            status,
            headers: upstreamRes.headers,
            finalUrl: parsed.href,
            buffer,
          });
        });
        upstreamRes.on("error", reject);
      }
    );

    upstreamReq.on("timeout", () => {
      upstreamReq.destroy(new Error(`Connection timed out after 15s (${parsed.hostname})`));
    });
    upstreamReq.on("error", reject);

    if (method === "POST" && body && body.length > 0) {
      upstreamReq.write(body);
    }
    upstreamReq.end();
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
        "accept-encoding": "gzip, deflate",
      };
      if (req.method === "POST" && req.headers["content-type"]) {
        headers["content-type"] = req.headers["content-type"];
      }

      let upstream;
      try {
        upstream = await fetchNative(parsedTarget.href, req.method, headers, body);
      } catch (firstErr) {
        // Fallback from lite.duckduckgo.com to html.duckduckgo.com if lite times out
        if (parsedTarget.hostname === "lite.duckduckgo.com") {
          const fallbackUrl = new URL("https://html.duckduckgo.com/html/");
          fallbackUrl.search = parsedTarget.search;
          upstream = await fetchNative(fallbackUrl.href, req.method, headers, body);
        } else {
          throw firstErr;
        }
      }

      if (upstream.status === 202) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(`
          <body style="font-family:sans-serif;padding:24px;background:#151324;color:#f5f4fa;">
            <h2>DuckDuckGo Rate-Limit / Bot Check (HTTP 202)</h2>
            <p>DuckDuckGo temporarily blocked this cloud server IP.</p>
            <p>Try entering a direct website URL (like <code>https://en.m.wikipedia.org</code>) in the address bar.</p>
          </body>
        `);
      }

      const contentType = upstream.headers["content-type"] || "application/octet-stream";

      if (contentType.includes("text/html")) {
        const html = upstream.buffer.toString("utf8");
        const rewritten = rewriteHtml(html, upstream.finalUrl);
        res.writeHead(upstream.status, { "Content-Type": contentType });
        res.end(rewritten);
      } else {
        res.writeHead(upstream.status, { "Content-Type": contentType });
        res.end(upstream.buffer);
      }
    } catch (err) {
      res.writeHead(502, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`
        <body style="font-family:sans-serif;padding:24px;background:#151324;color:#f5f4fa;">
          <h2>Proxy fetch failed</h2>
          <p><strong>Target:</strong> ${escapeHtml(parsedTarget.href)}</p>
          <p><strong>Details:</strong> ${escapeHtml(err.message)}</p>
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
