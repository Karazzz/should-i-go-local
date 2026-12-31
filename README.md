# Should I Go Local?

[简体中文](README.zh-CN.md) · **[Run on your computer](#run-on-your-computer)** · [How estimates work](docs/methodology.md) · [CLI & MCP](docs/cli.md)

**Which models can my computer run? What GPU would I need for a bigger model?** Find out if you should go local! No sign-in, API key or model download required.

**Already downloaded it?** In the project folder, run `npm ci` once, then **`npm run dev`**. Open the address next to `Local:` in your terminal.

![Add an RTX 4090, select Qwen3 8B, check speed and context estimates, then save a PNG or copy an HTML card](docs/share-demo.gif)

## Run on your computer

### Option 1: Ask your AI assistant

Paste this into an assistant that can access the repository and run commands on your computer:

```text
Download https://github.com/Karazzz/should-i-go-local to a new folder on my computer.
Check for Node.js 24 or newer. If it's missing, help me install it first.
In the project folder, run npm ci, then npm run dev. Leave it running.
Open the Local URL in my browser. Don't download any AI models.
```

### Option 2: Start it yourself

1. Install [Node.js 24 or newer](https://nodejs.org/en/download). It includes `npm`.
2. On the [GitHub project page](https://github.com/Karazzz/should-i-go-local), click **Code → Download ZIP**. If you see a 404, sign in with a GitHub account that has access. Extract the ZIP and open the folder containing `package.json`.
3. Open a terminal **in that folder**. On Windows, type `cmd` in File Explorer’s address bar and press Enter. On macOS or Linux, open Terminal, type `cd` followed by a space, drag the folder into the window and press Enter.
4. Run these commands one at a time. Wait for the first to finish.

```sh
npm ci
npm run dev
```

Open the **`Local:`** address printed in the terminal (usually `http://localhost:5173/`). Keep the terminal open while you use the app. Press **Ctrl+C** to stop it. **Next time, just run `npm run dev`** in the same folder.

## Share your result

Click **Share build** in your report. Both options work on your computer:

- **Save PNG** downloads a 1200 × 630 card you can send to a friend.
- **Copy HTML** gives you a dark green card to paste into a webpage’s HTML editor. For a GitHub README or issue, paste it after a blank line without code fences. GitHub strips inline styles and keeps the full table and project link.

<details>
<summary>Preview the HTML card on GitHub</summary>

<table>
  <thead>
    <tr><th><a href="https://github.com/Karazzz/should-i-go-local">Should I Go Local?</a></th><th>Yes 😎</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Hardware</th><td>RTX 4090</td></tr>
    <tr><th scope="row">Model</th><td>Qwen3 8B · Q4</td></tr>
    <tr><th scope="row">Deployment</th><td>Single GPU · 1 user</td></tr>
    <tr><th scope="row">Total VRAM</th><td>24 GB</td></tr>
    <tr><th scope="row">System RAM</th><td>—</td></tr>
    <tr><th scope="row">Context per user</th><td>32K</td></tr>
    <tr><th scope="row">Est. speed per user · 4K</th><td>53–114.9 tok/s</td></tr>
  </tbody>
</table>

</details>

Both cards omit local URLs, prices, custom part names and benchmark records. Review the hardware and model details before sharing.

If this helped you decide whether to upgrade, **star this repository** so you can find it for your next model.

<details>
<summary>Compare hardware, models and running costs</summary>

- Click or drag parts into the case. Drag between highlighted slots of the same type to move or swap parts with their settings. Drag back to the catalog to remove. Extra GPUs get slots automatically. **+ CPU** adds a second socket; **+ GPU** reserves a slot.
- Parts start as owned. Enter your electricity price and daily run time (default: two hours) to estimate monthly electricity costs.
- Models appear newest first. Filter by provider or sort by **Model size (Q4)** for weight files and **Memory needed** for a 4K context including cache and reserved space. The arrow reverses the sort. You can also [import public model metadata from Hugging Face](docs/hub.md).
- Change deployment or compare 1, 2, 4 or 8 concurrent users. Three green gauges mean **Yes**. Green checks mark recommended software and use cases. **Run it now** shows installation steps and commands.
- Try adding a fifth GPU slot for a surprise.

</details>

<details>
<summary>Developer tools, tests and publishing</summary>

After `npm ci`, run `npm run build:public` to generate the static site, GPU reports and [CLI](docs/cli.md). Then use `npm start` to scan hardware and open a local page, `node lib/cli.mjs --recommend` for terminal recommendations, or `npm run preview` to preview the site. Try `/?model=Qwen/Qwen3-4B` or `reports/Qwen/Qwen3-4B/` on that site.

`npm test` runs unit tests. Run `npm run e2e` after building (Edge on Windows; `npx playwright install chromium` elsewhere).

`npm pack` creates a local, self-contained CLI and typed ESM library. Try `npx --offline --yes --package=./should-i-go-local-0.1.0.tgz should-i-go-local --help`. The package is private; no registry install is required. [Pages, binaries, new-model PRs and release checks](docs/publishing.md).

</details>

## Sources and contributions

[Privacy](docs/privacy.md) · [Calculation method](docs/methodology.md) · [Contribute hardware](docs/contributing-data.md) · [Contribute a benchmark](docs/benchmarks.md)

Sources: [CPUs](docs/cpu-sources.md) · [GPUs](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [Images and licensing](docs/photo-sources.md) · [Models](docs/model-sources.md)

Project code: [MIT](LICENSE). [Third-party notices](THIRD_PARTY.md). The public build uses illustrations. Vendor photos and model weights are excluded.
