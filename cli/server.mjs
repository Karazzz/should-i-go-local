import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { join } from "node:path";

export async function listen(site) {
  const host = "127.0.0.1";
  const server = createServer((req, res) => {
    const end = (code) => res.writeHead(code).end();
    const authority = `${host}:${req.socket.localPort}`;
    if (
      req.headers.host !== authority ||
      (req.headers.origin && req.headers.origin !== `http://${authority}`)
    )
      return end(403);
    if (req.method !== "GET" && req.method !== "HEAD") return end(405);
    const path = req.url.split("?")[0];
    if (!Object.hasOwn(site, path)) return end(404);
    const type = path.endsWith(".js")
      ? "text/javascript"
      : path.endsWith(".css")
        ? "text/css"
        : "text/html";
    res.writeHead(200, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    res.end(site[path]);
  });
  server.listen(0, host);
  await once(server, "listening");
  return { server, url: `http://${host}:${server.address().port}/` };
}

export function openBrowser(url) {
  const app =
    process.platform === "win32"
      ? join(process.env.SystemRoot || "C:\\Windows", "explorer.exe")
      : process.platform === "darwin"
        ? "/usr/bin/open"
        : "xdg-open";
  const child = spawn(app, [url], {
    stdio: "ignore",
    detached: true,
    windowsHide: true,
  });
  child.on("error", () =>
    console.error("Open the URL above manually. / 请手动打开上方网址。"),
  );
  child.unref();
}
