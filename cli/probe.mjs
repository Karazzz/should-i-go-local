import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join } from "node:path";

// Local utilities are optional. Never run a shell command constructed from
// device output, or install a missing driver/tool.
function run(file, ...args) {
  try {
    return execFileSync(file, args, {
      encoding: "utf8",
      timeout: 5000,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function json(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const label = (value) =>
  String(value ?? "")
    .replace(/\p{Cc}/gu, "")
    .trim()
    .slice(0, 160);
const gib = 2 ** 30;
function card(raw, size) {
  const name = label(raw);
  const vram = Math.round(size);
  return vram > 0 && vram <= 4096 ? { name, vram } : { name };
}

export function nvidiaCards(text) {
  return text
    .split(/\r?\n/)
    .filter((s) => s.includes(","))
    .map((line) => {
      const i = line.lastIndexOf(",");
      return card(line.slice(0, i), Number(line.slice(i + 1)) / 1024);
    });
}

export function windowsCards(text) {
  return [json(text)]
    .flat()
    .filter((p) => p?.Name && !/^Sharing Monitor$/i.test(p.Name))
    .map((p) => card(p.Name, Number(p.Bytes) / gib));
}

// Win32_VideoController.AdapterRAM is a uint32, unusable for modern cards.
const displayQuery = String.raw`
  $ErrorActionPreference='SilentlyContinue'
  [Console]::OutputEncoding=[System.Text.UTF8Encoding]::new()
  Get-CimInstance Win32_VideoController | Select-Object Name,@{N='Bytes';E={
    $d=(Get-ItemProperty -LiteralPath ('HKLM:\SYSTEM\CurrentControlSet\Enum\'+$_.PNPDeviceID)).Driver
    if ($d) { (Get-ItemProperty -LiteralPath ('HKLM:\SYSTEM\CurrentControlSet\Control\Class\'+$d)).'HardwareInformation.qwMemorySize' }
  }} | ConvertTo-Json -Compress`;

export function macCards(text) {
  const rows = json(text)?.SPDisplaysDataType;
  if (!Array.isArray(rows)) return [];
  return rows.map((p) => {
    const memory = /^(\d+)\s*(MB|GB)$/i.exec(p.spdisplays_vram);
    return card(
      p.sppci_model ?? p._name,
      memory &&
        Number(memory[1]) / (memory[2].toUpperCase() === "MB" ? 1024 : 1),
    );
  });
}

function read(path) {
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return "";
  }
}

export function linuxCard(description, bytes) {
  const model = description
    .split(": ")
    .at(-1)
    .replace(/ \(rev \w+\)$/, "");
  const product = model.match(/\[([^\]]+)\]$/)?.[1];
  return card(
    /mobile|laptop|max-q|notebook/i.test(model) ? model : (product ?? model),
    Number(bytes) / gib,
  );
}

function linuxCards() {
  const drm = "/sys/class/drm";
  let entries;
  try {
    entries = readdirSync(drm);
  } catch {
    return [];
  }
  return entries
    .filter((id) => /^card\d+$/.test(id))
    .map((id) => {
      const device = join(drm, id, "device");
      const pci = read(join(device, "uevent")).match(
        /^PCI_SLOT_NAME=([\da-f:.]+)$/im,
      )?.[1];
      return linuxCard(
        pci ? run("lspci", "-s", pci) : "",
        read(join(device, "mem_info_vram_total")),
      );
    });
}

export function probe() {
  const cores = cpus();
  const windows = process.platform === "win32";
  const mac = process.platform === "darwin";
  const system = join(process.env.SystemRoot || "C:\\Windows", "System32");
  const nvidia = mac
    ? []
    : nvidiaCards(
        run(
          windows ? join(system, "nvidia-smi.exe") : "nvidia-smi",
          "--query-gpu=name,memory.total",
          "--format=csv,noheader,nounits",
        ),
      );
  const others = windows
    ? windowsCards(
        run(
          join(system, "WindowsPowerShell/v1.0/powershell.exe"),
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          displayQuery,
        ),
      )
    : mac
      ? macCards(
          run("/usr/sbin/system_profiler", "SPDisplaysDataType", "-json"),
        )
      : linuxCards();
  const gpus = [
    ...nvidia,
    ...others.filter((g) => !nvidia.length || !/nvidia|geforce/i.test(g.name)),
  ];
  return {
    cpu: label(cores[0]?.model) || undefined,
    threads: cores.length || undefined,
    ram: Math.round(totalmem() / gib) || undefined,
    gpus: gpus
      .filter((g) => g.name && !/virtual display/i.test(g.name))
      .slice(0, 32),
  };
}
