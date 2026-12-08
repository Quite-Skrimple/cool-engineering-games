/**
 * Minimal dependency-free server for the browser frontend.
 * Run locally with `node frontend/js/server.js`, or use the Docker service.
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const port = Number(process.env.PORT || 5500);
const types = { ".css":"text/css; charset=utf-8", ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".jpg":"image/jpeg", ".png":"image/png", ".svg":"image/svg+xml" };

http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (pathname === "/config.js") {
    // where the browser finds the API; set API_URL="" when one address serves both the site and the API
    response.writeHead(200, { "content-type":"text/javascript; charset=utf-8", "cache-control":"no-store" });
    response.end(`window.CEG_API = ${JSON.stringify(process.env.API_URL ?? "http://localhost:8000")};`);
    return;
  }
  const relative = pathname === "/" ? "home.html" : pathname.replace(/^\/+/, "");
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) && file !== root) { response.writeHead(403).end("Forbidden"); return; }
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(error.code === "ENOENT" ? 404 : 500, { "content-type":"text/plain; charset=utf-8" }); response.end(error.code === "ENOENT" ? "Not found" : "Unable to read file"); return; }
    response.writeHead(200, { "content-type":types[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control":"no-store" });
    response.end(data);
  });
}).listen(port, "0.0.0.0", () => console.log(`Cool Engineering Games frontend: http://localhost:${port}`));
