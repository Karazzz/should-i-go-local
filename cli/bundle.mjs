import { build } from "vite";

// Use Vite's Node target for TypeScript and JSON, keeping builtins external.
export async function bundle(input, format, define = {}) {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    define,
    ssr: { noExternal: true },
    build: {
      ssr: input,
      target: "node24",
      write: false,
      rolldownOptions: { output: { format } },
    },
  });
  const [chunk] = result.output;
  if (
    result.output.length !== 1 ||
    chunk.type !== "chunk" ||
    chunk.imports.some((s) => !s.startsWith("node:")) ||
    chunk.dynamicImports.length
  )
    throw new Error(`Expected a self-contained bundle: ${input}`);
  return chunk.code.replace(/^#![^\n]*\n/, "");
}
