import { existsSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const photos = mode !== "public" && existsSync("public/hardware");
  return {
    base: "./",
    publicDir: photos ? "public" : false,
    define: { "import.meta.env.VITE_SKETCHES": JSON.stringify(!photos) },
  };
});
