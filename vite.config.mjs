import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import { localScan } from "./cli/server.mjs";
import { probe } from "./cli/probe.mjs";

function setupDetection(server) {
  server.middlewares.use("/api/detect", (req, res) =>
    localScan(req, res, probe),
  );
}

export default defineConfig(({ mode }) => {
  const photos = mode !== "public" && existsSync("public/hardware");
  return {
    base: "./",
    plugins: [
      {
        name: "local-hardware",
        configureServer: setupDetection,
        configurePreviewServer: setupDetection,
      },
    ],
    publicDir: photos ? "public" : false,
    define: { "import.meta.env.VITE_SKETCHES": JSON.stringify(!photos) },
  };
});
