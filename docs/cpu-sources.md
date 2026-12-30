# Processor catalog

`src/data/processors.json` contains 187 distinct AVX2 processors: 50 AMD Ryzen
desktop models, 24 Ryzen Threadripper models (including PRO), 30 AMD EPYC,
49 Intel Core (including Ultra), and 34 Intel Xeon. The first 30 are a curated
selection of common desktop and high-core-count options. Order is editorial;
there is no sales or benchmark ranking.

## Inputs

The numeric specifications and model URLs come from Felix Steinke's
[CPU Specification Dataset](https://github.com/felixsteinke/cpu-spec-dataset/tree/c1eb2bf35d30b6bd8ca6940623bf9756a4764776/dataset),
revision `c1eb2bf35d30b6bd8ca6940623bf9756a4764776`, accessed 2026-12-29.
The [upstream repository](https://github.com/felixsteinke/cpu-spec-dataset/tree/c1eb2bf35d30b6bd8ca6940623bf9756a4764776)
lists AGPL-3.0. Only the AMD and Intel manufacturer tables were used. Each
`source` retains the row's `SourceUrl`, including AMD support pages for some
older models. The CSVs are the snapshot for verification; vendor pages can
change or redirect. No prices, benchmark scores or TechPowerUp data are included.

- [Intel CSV](https://raw.githubusercontent.com/felixsteinke/cpu-spec-dataset/c1eb2bf35d30b6bd8ca6940623bf9756a4764776/dataset/intel-cpus.csv):
  Intel ARK `Instruction Set Extensions` must explicitly list AVX2. AVX-512
  follows that same field. Only Desktop, Workstation and Server segments were
  considered. Optane bundles were excluded to avoid duplicate processors.
- [AMD CSV](https://raw.githubusercontent.com/felixsteinke/cpu-spec-dataset/c1eb2bf35d30b6bd8ca6940623bf9756a4764776/dataset/amd-cpus.csv):
  AMD's table lacks consistent instruction flags. The collector identifies
  desktop Ryzen by codename, Threadripper by series, and EPYC by product family.
  [GCC's x86 target descriptions](https://gcc.gnu.org/onlinedocs/gcc/x86-Options.html)
  list AVX2 for `znver1` through `znver5`, and AVX512F starting with `znver4`.
  The selected Zen and Zen+ chips use the first group's flags. Zen 4/4c and
  Zen 5/5c have `avx512: true`. These flags describe advertised CPU capability;
  firmware and virtualization can restrict what software sees.
- [Wikipedia contributors, List of AMD Ryzen processors, desktop tables](https://en.wikipedia.org/w/index.php?title=List_of_AMD_Ryzen_processors&oldid=1390791964)
  ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)): used for
  architecture mapping, total Ryzen PCIe lanes, the 7900X PCIe generation,
   and missing memory speeds and channel counts. Phoenix 2
  (8300G, 8500G) has 14 lanes. Threadripper 1000/2000/3000 have 64 lanes;
  PRO 3000/5000 have 128. Lane counts for sTR5 are omitted because platform
  and generation breakdowns vary.
- AMD's [EPYC overview](https://www.amd.com/en/partner/articles/epyc-processor-overview.html)
  and [server series](https://www.amd.com/en/products/processors/server/epyc.html):
  7001/7002/7003 map to Zen/Zen 2/Zen 3; 4004/8004/9004 to Zen 4 or 4c;
  4005/9005 to Zen 5 or 5c. See also the [7002](https://www.amd.com/en/products/processors/server/epyc/7002-series.html),
  [9004](https://www.amd.com/en/products/processors/server/epyc/9004-series.html)
  and [9005](https://www.amd.com/en/products/processors/server/epyc/9005-series.html) specifications.

## Field conventions

- `watts` is AMD Default TDP or Intel Processor Base Power (TDP when base power
  is absent). It is a per-processor rating. Actual usage and turbo power vary.
- `cores` and `threads` are per processor, using vendor totals for hybrid CPUs
  and parts with SMT disabled.
- `memorySpeed` is the maximum listed transfer rate in MT/s. This can require
  specific DIMMs or one DIMM per channel, including MRDIMMs for 8800 MT/s.
  `channels` is the processor's memory channel count.
- `pcie` is the highest supported generation. `lanes` counts CPU lanes per
  vendor or generation table, including reserved links where counted. Some
  run at lower generations or connect to the chipset or another CPU.
- `sockets` is the maximum stated socket count (AMD Socket Count or Intel
  Scalability). It is omitted for Ryzen and Threadripper, where the CSV does
  not specify this field. It does not indicate installed processors.

## Rebuild

Save the two linked raw CSVs as `amd-cpus.csv` and `intel-cpus.csv` under
`.superpowers/cpu/`, preserving their bytes. From the project root:

```sh
python scripts/collect-cpu.py .superpowers/cpu
npx vitest run tests/processors.test.ts --no-cache
```

The collector uses Python 3.10+ and the standard library. It checks both
SHA-256 digests before reading rows. Review source changes, model selections
and generation mappings before updating those digests for a later snapshot.
