import { parse } from "./import";
self.onmessage = async ({ data: { file, source, currency, timeZone } }) => {
  try {
    self.postMessage({ batch: await parse(file, source, currency, timeZone) });
  } catch (e) {
    self.postMessage({
      error:
        e instanceof Error && ["conflict", "limit"].includes(e.message)
          ? e.message
          : "format",
    });
  }
};
