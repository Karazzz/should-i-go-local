"""Build processors.json from the two vendor CSVs described in docs/cpu-sources.md."""

import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path


HASHES = {
    "amd": "58e1c1f65f2cfd9a4077ba8cc2b9bbc5c2826913410afd840e261d32d9d27683",
    "intel": "516e0c96474cd5731c00ea7b0f416f8914c034eedff2f11b75d706233f45cf7a",
}

# Order is editorial. IDs select actual rows; specifications come from the inputs.
FEATURED = """
9950X i9-14900K 7950X 9800X3D 285K 7800X3D i7-14700K 5950X 9950X3D 9700X
i9-13900K 5900X 5800X3D 5600X i5-13600K 7600 5700X3D 3600 i5-12400F
7980X 7995WX 9995WX 9654 7763 7742 9965 w9-3495X 8380 8480+ E5-2699V4
""".split()

RYZEN = """
9850X3D 9900X3D 9900X 9600X 9600 9500F
8700G 8600G 8500G 8400F
7950X3D 7900X3D 7900X 7900 7700X 7700 7600X3D 7600X 7500X3D 7500F
5800X 5700X 5700G 5700 5600X3D 5600GT 5600G 5600 5500GT 5500
3950X 3900X 3800X 3700X 3600X 2700X 2600
""".split()

EPYC = """
9755 9655 9555 9455 9355
9754 9684X 9654P 9554 9454 9354 9124
8534P 4585PX 4564P
7773X 7713 7543 7543P 7443 7313P
7702 7502 7502P 7402 7302P
""".split()

CORE = """
265K 265 245K 225F
i9-14900KF i9-14900 i7-14700KF i7-14700
i5-14600K i5-14600KF i5-14500 i5-14400F i3-14100
i9-13900KF i7-13700K i7-13700
i5-13600KF i5-13500 i5-13400F
i9-12900K i9-12900KF i7-12700K i7-12700KF i7-12700 i7-12700F
i5-12600K i5-12600KF i5-12600 i5-12500 i5-12400 i3-12100F i3-12100
i9-11900K i7-11700K i5-11400F
i9-10980XE i9-10900K i7-10700K i5-10400F
i9-9900K i7-9700K i5-9400F i7-8700K
""".split()

XEON = """
w9-3595X w7-2595X w5-2565X
w9-3475X w7-3465X w7-2495X w5-2465X
W-2295 6980P 6780E
8592+ 8580 8490H 8468 6430 5418Y
8358 6338 6330 4314 8280 6248R 6230 4210
6148 6130 E5-2697V4 E5-2690V4 E5-2680V4 E5-2680V3
""".split()

RYZEN_LAPTOP = "4900HS 4800H 5600H 5800H 6800H 8845HS".split()
CORE_LAPTOP = "i7-10750H i7-11800H i7-12700H i7-13700H i9-14900HX 155H".split()

# Zen generation by AMD codename or EPYC series. Desktop table supplements:
# (Zen generation, max MT/s, total PCIe lanes), see docs/cpu-sources.md.
DESKTOP = {
    "Summit Ridge": (1, 2667, 24),
    "Raven Ridge": (1, 2933, 16),
    "Pinnacle Ridge": (1, 2933, 24),
    "Picasso": (1, 2933, 20),
    "Matisse": (2, 3200, 24),
    "Renoir": (2, 3200, 24),
    "Vermeer": (3, 3200, 24),
    "Cezanne": (3, 3200, 24),
    "Raphael AM5": (4, 5200, 28),
    "Phoenix": (4, 5200, 20),
    "Granite Ridge AM5": (5, 5600, 28),
}
# Mobile parts can share a desktop codename but have different I/O and memory.
LAPTOP = {
    "Renoir": (2, 3200, 16),
    "Cezanne": (3, 3200, 16),
    "Rembrandt": (3, 4800, 16),
    "Hawk Point": (4, 5600, None),
}
SERVER = {
    "7001": 1,
    "7002": 2,
    "7003": 3,
    "4004": 4,
    "8004": 4,
    "9004": 4,
    "4005": 5,
    "9005": 5,
}
HEDT = {"1": 1, "2": 1, "3": 2, "5": 3, "7": 4, "9": 5}


def rows(directory, brand):
    data = (directory / f"{brand}-cpus.csv").read_bytes()
    if hashlib.sha256(data).hexdigest() != HASHES[brand]:
        raise ValueError(
            f"Review updated {brand} dataset before replacing the checksum"
        )
    return csv.DictReader(io.StringIO(data.decode("utf-8")))


def maximum(text, pattern):
    return max(map(int, re.findall(pattern, text)), default=None)


def amd(row, name, model):
    link = row["PCI Express® Version"]
    speed = maximum(row["System Memory Specification"], r"\d{4}")
    channels = int(row["Memory Channels"]) if row["Memory Channels"] else None
    if name.startswith("AMD EPYC "):
        zen = SERVER[row["Series"].split()[1]]
        lanes = maximum(link, r"x(\d+)")
    elif "Threadripper" in name:
        zen = HEDT[model[0]]
        lanes = None
        if zen <= 3:
            lanes = 128 if "PRO" in name else 64
        if model == "3990X":
            speed = 3200
    elif model in RYZEN_LAPTOP:
        zen, speed, lanes = LAPTOP[row["Former Codename"]]
        channels = channels or 2
    else:
        zen, group_speed, lanes = DESKTOP[row["Former Codename"]]
        speed = speed or group_speed
        channels = channels or 2
        if model in ("8300G", "8500G"):
            lanes = 14
        if model == "7900X":
            link = "PCIe 5.0"
    return dict(
        name=name,
        brand="AMD",
        watts=int(row["Default TDP"].removesuffix("W")),
        cores=int(row["# of CPU Cores"]),
        threads=int(row["# of Threads"]),
        avx2=True,
        avx512=zen >= 4,
        memorySpeed=speed,
        channels=channels,
        pcie=maximum(link, r"(\d)\.0"),
        lanes=lanes,
        source=row["SourceUrl"],
        sockets=maximum(row["Socket Count"], r"(\d)P"),
    )


def intel(row):
    isa = row["Instruction Set Extensions"]
    model = row["Processor Number"]
    name = row["CpuName"].replace("®", "").replace("™", "")
    if model.startswith("i"):
        name = "Intel Core " + model
    else:
        name = name.replace(" Processor", "")
    watts = row["Processor Base Power"] or row["TDP"] or row["Configurable TDP-up"]
    memory = row["Maximum Memory Speed"] or row["Memory Types"]
    link = row["PCI Express Revision"] or row["Microprocessor PCIe Revision"]
    if model in CORE_LAPTOP:
        # Use the DDR configuration, excluding alternate soldered LPDDR rates.
        memory = re.sub(r"LPDDR\S* \d{4}", "", memory)
    return dict(
        name=name,
        brand="Intel",
        watts=int(watts.removesuffix(" W")),
        cores=int(row["Total Cores"]),
        threads=int(row["Total Threads"]),
        avx2="AVX2" in isa,
        avx512="AVX-512" in isa,
        memorySpeed=maximum(memory, r"\d{4}"),
        channels=int(row["Max # of Memory Channels"]),
        pcie=maximum(link, r"[345]"),
        lanes=int(row["Max # of PCI Express Lanes"]),
        source=row["SourceUrl"],
        sockets=maximum(row["Scalability"], r"(\d)S"),
    )


def collect(directory):
    cpus = {}
    threadrippers = []
    for row in rows(directory, "amd"):
        name = (
            row["Name"].replace("™", "").split(" with ")[0].removesuffix(" Processor")
        )
        model = name.split()[-1]
        if "Threadripper" in name:
            if model[0] in "12" or model in {"3945WX","3955WX","5945WX","5955WX","7945WX","9945WX"}:
                continue
            threadrippers.append(model)
        elif model in RYZEN_LAPTOP:
            if row["Family"] != "Ryzen" or not row["CPU Socket"].startswith("FP"):
                continue
        elif not (
            row["Family"] == "Ryzen"
            and row["CPU Socket"] in ("AM4", "AM5")
            or name.startswith("AMD EPYC ")
        ):
            continue
        elif model not in FEATURED + RYZEN + EPYC:
            continue
        if model in cpus:
            raise ValueError(f"Ambiguous AMD model {model}")
        cpus[model] = amd(row, name, model)

    for row in rows(directory, "intel"):
        model = row["Processor Number"]
        segments = ("Mobile",) if model in CORE_LAPTOP else ("Desktop", "Workstation", "Server")
        if (
            model not in FEATURED + CORE + XEON + CORE_LAPTOP
            or "Optane" in row["CpuName"]
            or row["Vertical Segment"] not in segments
            or "AVX2" not in row["Instruction Set Extensions"]
        ):
            continue
        if model in cpus:
            raise ValueError(f"Ambiguous Intel model {model}")
        cpus[model] = intel(row)

    tr = sorted(set(threadrippers) - set(FEATURED), reverse=True)
    laptops = RYZEN_LAPTOP + CORE_LAPTOP
    order = FEATURED + RYZEN + CORE + tr + EPYC + XEON + laptops
    if len(set(order)) != len(order) or set(order) != set(cpus):
        raise ValueError(f"Duplicate or missing selection: {set(order) ^ set(cpus)}")
    for model in laptops:
        cpus[model]["segment"] = "Laptop"
    return [{k: v for k, v in cpus[key].items() if v is not None} for key in order]


if __name__ == "__main__":
    catalog = collect(Path(sys.argv[1]))
    target = Path(__file__).resolve().parents[1] / "src/data/processors.json"
    target.write_text(
        json.dumps(catalog, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"{len(catalog)} processors")
