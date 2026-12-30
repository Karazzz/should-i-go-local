# Should I Go Local?

[简体中文](README.zh-CN.md) · [Run locally](#local-development) · [CLI & MCP](docs/cli.md) · [Contribute a benchmark](docs/benchmarks.md)

**What can my PC run? Which GPU would I need for a bigger model?** Try both directions in a visual PC builder. Get estimated context and generation speed per user, then share a build that anyone can edit. No login, API key or model download required for estimates.

![An RTX 4090 build, model picks, the performance report and a shareable README card](docs/share-demo.gif)

## Try a build

1. **Your local setup.** Click or drag parts into the case. Extra GPUs automatically get a slot when all slots are occupied. Use **+ CPU** for a second socket and **+ GPU** to reserve empty slots. Drag parts back to the catalog to remove them. Parts start as owned. Check your installed RAM and tariff. The initial electricity estimate assumes two hours a day.
2. **Local model you want to run.** Filter by one or more providers, then select a model. Press **Should I Go Local?** and choose a deployment and 1, 2, 4 or 8 concurrent users. The report recalculates quantization, context and speed per user. Three green gauges give **Yes**. Green checks mark suggested software and tasks. Hover or tap for details on the gray alternatives.

Models start in newest-first order. Use **Sort by** to choose a field and the adjacent arrow to reverse the order. **Model size (Q4)** compares weight files. **Memory needed** compares estimated capacity for a 4K context on the current setup, including cache and reserved space. Sorting keeps your selection. Cards stay disabled until hardware is installed and the model fits.

- **Detect GPU** suggests a desktop card when the browser exposes a usable name. Confirm its memory. The [local CLI](docs/cli.md) can also read system RAM and CPU, and match multiple GPUs.
- **[Model picks & GPU planner](docs/advice.md)** filters by speed, quantization, context and concurrency. Compare minimal changes, lowest power and fastest generation. Check motherboard, cooling, PSU and runtime compatibility yourself.
- **[Import from Hugging Face](docs/hub.md)** sits below the model list. Paste a public repo ID or URL, confirm the metadata request, then open **Run locally** in the report for commands. Review commands before executing them.
- **Benchmarks** compares matching [llama-bench](docs/benchmarks.md) JSON with estimates and reviewed community data. The database starts empty. Please submit only real, sanitized runs.

## Share a build on GitHub

Generate a report and press **Share build**. **Copy link** includes the hardware specs, model, deployment and concurrency. **Fork this build** opens an editable copy without modifying the original link. Anyone with the link can read the shared fields. Private prices, custom part names and local measurements stay out.

**README badge** copies linked Markdown. **Save PNG** exports a 1200 × 630 card. Under **More options**, copy the card Markdown and commit the PNG next to your README, or save SVG. **Model badge** lets readers check their own hardware. On a public HTTPS build, catalog badges show the number of boards estimated to fit Q4 at 4K and regenerate on deployment. Localhost links are for testing.

For example, open `/?model=Qwen/Qwen3-4B` under the hosted site or `reports/Qwen/Qwen3-4B/` for a per-GPU table. The fifth GPU slot reveals a long-necked pixel dog.

## Local development

With Node 24, run these in the checkout:

```sh
npm ci
npm run build:public
npm start
```

`npm start` detects local hardware and opens a private loopback page. For terminal recommendations run `node lib/cli.mjs --recommend`. To develop the UI, use `npm run dev`; for the static site including all GPU reports use `npm run preview` after building. `npm test` runs unit tests. Run `npm run e2e` after building (Edge on Windows; `npx playwright install chromium` elsewhere).

`npm pack` creates a local, self-contained CLI and typed ESM library. Try `npx --offline --yes --package=./should-i-go-local-0.1.0.tgz should-i-go-local --help`. The package is private; no registry install is required. [Pages, binaries, new-model PRs and release checks](docs/publishing.md).

[Privacy](docs/privacy.md) · [Calculation method](docs/methodology.md) · [Contributing hardware](docs/contributing-data.md)

Sources: [CPUs](docs/cpu-sources.md) · [GPUs](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [Images and licensing](docs/photo-sources.md) · [Models](docs/model-sources.md)

Project code: [MIT](LICENSE). [Third-party notices](THIRD_PARTY.md). The public build uses illustrations. Vendor photos and model weights are excluded.
