# TechPowerUp product URL research

Research date: 2026-12-30. [The link table](../src/data/techpowerup.json) uses the literal `name` keys from `src/data/graphics.json` and `src/data/processors.json` covering 246 GPUs and 187 CPUs.

**415 of 433 unique names mapped (95.8%).** The URLs came from GpuIndexer (168), Boavizta (103) and indexed TechPowerUp results (144). The 18 gaps below are omitted from the JSON.

## Evidence and limits

Direct requests to the [GPU](https://www.techpowerup.com/gpu-specs/) and [CPU](https://www.techpowerup.com/cpu-specs/) indexes returned HTTP 403. I used published URL fields and publicly indexed TechPowerUp product results. Verification means the direct URL was observed in one of those sources and matched to the product. Live HTTP status, redirects and every specification have not been tested. Older snapshots sometimes use an earlier slug (for instance `16-gb` vs `16gb`). I preferred the indexed product slug when found for the same ID.

* [ApolloC0/GpuIndexer, gpu_database.json](https://raw.githubusercontent.com/ApolloC0/GpuIndexer/HEAD/src/main/resources/gpu_database.json): `tpu_url`, model and memory size. Snapshot SHA-256 `cc5d804a979172f0eb0451888bec543d7b2db97d23476d495118f4bacb34fc2e`.
* [MMC313/GPU_DB, gpus.csv](https://raw.githubusercontent.com/MMC313/GPU_DB/HEAD/gpus.csv): `url`, `memory.memory_size` and `memory.bandwidth`. Tesla V100 SXM2 16GB has two entries; `c3018` is the 897 GB/s one, consistent with the catalog's 900 GB/s, while `c3471` lists 1,133 GB/s. Snapshot SHA-256 `4e4a9edbf6c21c24fc31b900647c07b5cb33f8b2c7b93fdbe85118e60b04c081`.
* [Boavizta/boaviztapi, cpu_specs.csv](https://raw.githubusercontent.com/Boavizta/boaviztapi/main/boaviztapi/data/crowdsourcing/cpu_specs.csv): `source` for exact CPU names, with model slug and core-count checks. Snapshot SHA-256 `a6ce9f3731de50643fdde33a1816791e5a21365b15f1d65df6650fea60a99d9e`.
* Site-restricted public web search, including [Yahoo! Japan](https://search.yahoo.co.jp/), for individual TechPowerUp product titles, database listings and board links. Only product (`.c`) and specific board (`.b`) links are used. No numeric IDs were derived from adjacent models.

## Variant notes

* `Arc A770` is the 16 GB catalog entry. Intel's [Limited Edition 16GB](https://www.techpowerup.com/gpu-specs/intel-arc-a770-limited-edition-16gb.b9789) matches 559.9 GB/s; the indexed [base A770](https://www.techpowerup.com/gpu-specs/arc-a770.c3914) now shows 8 GB and 512 GB/s. This supersedes an older snapshot that reported 16 GB on the base page.
* `RX 570 8GB` and `RX 5500 XT 8GB` use MSI ARMOR and MECH boards explicitly listed with 8 GB and 1750 MHz memory in the [RX 570](https://www.techpowerup.com/gpu-specs/radeon-rx-570.c2939) and [RX 5500 XT](https://www.techpowerup.com/gpu-specs/radeon-rx-5500-xt.c3468) board tables. The reference entries list 4 GB.
* [Instinct listings](https://www.techpowerup.com/gpu-specs/?q=instinct) distinguish the 16 GB and 32 GB MI50 and list MI6 at 16 GB; an older dataset lists MI6 at 8 GB. [Blackwell PRO workstation listings](https://www.techpowerup.com/gpu-specs/?generation=NVIDIA%20Blackwell%20PRO%20W) distinguish the 48 and 72 GB RTX PRO 5000.
* `Quadro P1000` uses the current standard desktop entry `c3680`; the older `c2932` now identifies the 512SP model. The 4 GB MXM variant is `c3201`.
* For MXM, the links point to the corresponding Embedded or Mobile GPU where the indexed specs identify an MXM module and the capacity matches. The pages may cover multiple board configurations. In particular, the A4500, A500 and 5000/2000 Ada embedded reference power limits differ from the PNY catalog values. Use the vendor datasheets for board-specific details. The links establish product identity only; do not import specifications from these snapshots.

## Unresolved entries and search fallbacks

Each link below searches only the relevant TechPowerUp database. For an application fallback, build `https://www.google.com/search?q=` plus `encodeURIComponent('site:techpowerup.com/' + kind + '-specs/ "' + model + '"')`, where `kind` is `gpu` or `cpu`. Label this **Search TechPowerUp**. If empty, try the model number alone under the same site restriction. Check the result title, suffixes, capacity and interface before saving a direct URL.

* I found no verified per-GPU product page for either NVL72 system. The [B300 SXM6 AC](https://www.techpowerup.com/gpu-specs/b300-sxm6-ac.c4375) listing says 288 GB; the catalog says 270 GB. [K40c](https://www.techpowerup.com/gpu-specs/tesla-k40c.c2505) and [K40m](https://www.techpowerup.com/gpu-specs/tesla-k40m.c2529) are separate products and the catalog does not identify the suffix.
* The 16 GB RTX 2000E workstation card is distinct from the 8 GB RTX 2000 Embedded. For the unmapped MXM entries, I could not confirm the requested form factor or configuration. The [Blackwell 2000 Embedded](https://www.techpowerup.com/gpu-specs/rtx-pro-2000-blackwell-embedded.c4366) lists PCIe 5.0; the indexed [A2000 8 GB board](https://www.techpowerup.com/gpu-specs/pc-partner-rtx-a2000-embedded-8-gb.b10661) is 60 W. The [E6465](https://www.techpowerup.com/gpu-specs/radeon-e6465.c2766) is a single-slot card. I excluded generic laptop listings without MXM confirmation.
* CPU searches found no exact matches for the following eight models. Examples of misleading results include 9600X, W-2195, and Gold 6338N/6338T.

### GPUs: 236 of 246 mapped

* [GB200 NVL72 (per GPU)](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22GB200+NVL72%22)
* [B300 SXM](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22B300%22+SXM)
* [GB300 NVL72 (per GPU)](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22GB300+NVL72%22)
* [RTX 2000E Ada Generation](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22RTX+2000E%22+Ada+16GB)
* [Tesla K40](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22Tesla+K40%22)
* [RTX PRO 2000 Blackwell MXM Type A](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22RTX+PRO+2000+Blackwell%22+MXM)
* [RTX A2000 MXM Type B](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22RTX+A2000%22+MXM)
* [Quadro RTX 5000 MXM Type B](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22Quadro+RTX+5000%22+MXM)
* [Quadro T1000 MXM Type A](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22Quadro+T1000%22+MXM)
* [Embedded Radeon E6465 MXM Type A](https://www.google.com/search?q=site%3Atechpowerup.com%2Fgpu-specs%2F+%22Radeon+E6465%22+MXM)

### CPUs: 179 of 187 mapped

* [AMD Ryzen 5 9600](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22AMD+Ryzen+5+9600%22)
* [Intel Xeon W-2295](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+W-2295%22)
* [Intel Xeon Gold 6338](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Gold+6338%22)
* [Intel Xeon Gold 6248R](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Gold+6248R%22)
* [Intel Xeon Gold 6230](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Gold+6230%22)
* [Intel Xeon Silver 4210](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Silver+4210%22)
* [Intel Xeon Gold 6148](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Gold+6148%22)
* [Intel Xeon Gold 6130](https://www.google.com/search?q=site%3Atechpowerup.com%2Fcpu-specs%2F+%22Intel+Xeon+Gold+6130%22)
