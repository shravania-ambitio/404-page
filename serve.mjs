// npm start, then open http://localhost:4040 or any address that does not exist, such as /blog/old-post
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT) || 4040;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ttf": "font/ttf" };

http.createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const send = (status, body, type) => { response.writeHead(status, { "content-type": type, "cache-control": "no-store" }); response.end(body); };
  try {
    if (path === "/") throw 0;
    send(200, await readFile(join(root, normalize(path))), types[extname(path)] || "application/octet-stream");
  } catch {
    send(path === "/" ? 200 : 404, await readFile(join(root, "404.html")), types[".html"]);
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
