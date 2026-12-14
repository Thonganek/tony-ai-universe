// Serve only the production directory on loopback. No third-party modules.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";
import { execFile } from "node:child_process";
const root = fileURLToPath(new URL("./dist/", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain",
};
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!file.startsWith(root) || !types[extname(file)]) throw Error();
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type": types[extname(file)],
      "Content-Length": data.length,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const url = "http://127.0.0.1:4186";
const open = () => {
  if (process.platform === "win32") execFile("cmd", ["/c", "start", "", url]);
};
server.on("error", async (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  // Port taken: if it is this site already running (e.g. a second double-click), just open it.
  const page = await fetch(url).then((r) => r.text(), () => "");
  if (page.includes("TONY AI UNIVERSE")) {
    console.log("TONY AI UNIVERSE is already running at", url, "- opening the browser.");
    open();
  } else console.log("Port 4186 is used by another program. Close it and try again.");
});
server.listen(4186, "127.0.0.1", () => {
  console.log(url, "  Ctrl+C to exit");
  open();
});
