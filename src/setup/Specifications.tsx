import type { FormEvent, ReactNode } from "react";
import { Field, Modal, Help, useLocale } from "../ui";
import { partPrice, type Part } from "./capacity";

type Spec = [label: string, value: ReactNode, help?: string];

export function Specifications({
  p,
  slot,
  update,
  edit,
}: {
  p: Part;
  slot: string;
  update: (next: Part) => void;
  edit: () => void;
}) {
  const { zh, t, money, currency } = useLocale();
  const gpu = p.type === "GPU";
  const query = encodeURIComponent(p.name);
  const lookup = `site:www.techpowerup.com/${gpu ? "gpu" : "cpu"}-specs/ ${p.name}`;
  const unit = (value: number | undefined, suffix: string) =>
    value ? `${value} ${suffix}` : "—";
  function memory(
    key: "ram" | "memorySpeed" | "channels",
    label: string,
    max: number,
  ) {
    return (
      <input
        name={key}
        aria-label={slot + " " + label}
        type="number"
        min={1}
        max={max}
        placeholder="—"
        value={p[key] ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          if (!v || (Number.isInteger(+v) && +v > 0 && +v <= max))
            update({ ...p, [key]: v ? +v : undefined });
        }}
      />
    );
  }
  const pcie: Spec = ["PCIe", p.pcie ? `Gen ${p.pcie}` : "—"];
  const lanes: Spec = [
    gpu ? t("PCIe width", "PCIe 宽度") : t("PCIe lanes", "PCIe 通道"),
    p.lanes ? `×${p.lanes}` : "—",
  ];
  const columns: Spec[][] = gpu
    ? [
        [[t("VRAM", "显存"), unit(p.vram, "GB")], pcie],
        [[t("VRAM bandwidth", "显存带宽"), unit(p.bandwidth, "GB/s")], lanes],
        [
          [
            t("Peak dense", "稠密峰值"),
            p.dense ?? "—",
            t(
              "Peak math at the lowest documented precision, without skipping zeros. A dash means no verified figure. This is not token speed.",
              "在有资料的最低精度下，不跳过零值时的最高算力。缺少可靠数据时显示横杠。它不能直接换算成出字速度。",
            ),
          ],
          [
            t("GPU link", "GPU 互联"),
            p.link === "None" ? t("No", "无") : (p.link ?? "—"),
          ],
        ],
        [
          [
            t("Platform", "平台"),
            (
              { NVIDIA: "CUDA", AMD: "ROCm", Intel: "oneAPI" } as Record<
                string,
                string
              >
            )[p.brand] ?? "—",
          ],
          [t("Link bandwidth", "互联带宽"), unit(p.linkBandwidth, "GB/s")],
        ],
      ]
    : [
        [
          [
            t("Cores / threads", "核心 / 线程"),
            `${p.cores ?? "—"} / ${p.threads ?? "—"}`,
          ],
          pcie,
        ],
        [
          [
            t("RAM · MT/s", "内存速度 · MT/s"),
            memory("memorySpeed", "MT/s", 50000),
          ],
          lanes,
        ],
        [
          [
            t("RAM · GB", "内存容量 · GB"),
            <>
              {memory("ram", "GB", 262144)}
              {!p.ram && (
                <small className="warn">
                  {t("Enter installed RAM", "请填写内存容量")}
                </small>
              )}
            </>,
          ],
          [
            "AVX-512",
            p.avx512 === undefined
              ? "—"
              : p.avx512
                ? t("Yes", "支持")
                : t("No", "不支持"),
          ],
        ],
        [[t("Channels", "通道"), memory("channels", "Channels", 64)]],
      ];
  return (
    <div className="component">
      <div className="specLine">
        <div>
          <strong>
            {slot} · {p.name}
          </strong>
          {p.devices && p.vram && (
            <small>
              {t("OAM module", "OAM 模块")} · {p.devices} × {p.vram / p.devices}{" "}
              GB{" "}
              <Help
                text={t(
                  "ROCm sees two separate devices. Use multi-GPU split to use both memory pools.",
                  "ROCm 会识别出两个独立设备。选择跨卡切分才能使用两边的显存。",
                )}
              />
            </small>
          )}
          <small className="partLinks">
            {p.source && (
              <a target="_blank" rel="noreferrer" href={p.source}>
                {t("Source", "来源")} ↗
              </a>
            )}
            <span>
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={
                  zh
                    ? `https://www.goofish.com/search?q=${query}`
                    : `https://www.ebay.com/sch/i.html?_nkw=${query}&LH_Sold=1&LH_Complete=1&_sop=13`
                }
                title={t(
                  `Latest eBay sales for ${p.name}`,
                  `在闲鱼搜索 ${p.name}`,
                )}
              >
                {t("eBay sold", "闲鱼最新成交")} ↗
              </a>
              {zh && (
                <Help text="闲鱼搜索结果可能显示的是卖家标价，实际成交价请在闲鱼 App 内核实。" />
              )}
            </span>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href={
                p.techPowerUp ??
                `https://www.google.com/search?q=${encodeURIComponent(lookup)}`
              }
              title={
                p.techPowerUp
                  ? `TechPowerUp · ${p.name}`
                  : t(
                      `Search TechPowerUp for ${p.name} via Google`,
                      `通过 Google 搜索 TechPowerUp 上的 ${p.name}`,
                    )
              }
            >
              {p.techPowerUp
                ? "TechPowerUp"
                : t("TechPowerUp search", "搜索 TechPowerUp")}{" "}
              ↗
            </a>
          </small>
        </div>
        {columns.map((column) => (
          <div className="specPair" key={column[0][0]}>
            {column.map(([label, value, help]) => (
              <div key={label}>
                <small>
                  {label} {help && <Help text={help} />}
                </small>
                <b>{value}</b>
              </div>
            ))}
          </div>
        ))}
        <div className="specPair">
          <div>
            <small>{t("Rated power", "标称功耗")}</small>
            <b>{unit(p.watts, "W")}</b>
          </div>
          <div>
            <small>{t("Price", "价格")}</small>
            <button
              className="editPrice"
              aria-label={`${t("Edit price", "修改价格")} ${slot}`}
              onClick={edit}
            >
              {money(partPrice(p, currency))}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
export function PartForm({
  selected,
  kind,
  save,
  close,
}: {
  selected: Part | null;
  kind: Part["type"];
  save: (p: Part) => void;
  close: () => void;
}) {
  const { t, currency, symbol } = useLocale();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const num = (key: string) => Number(data.get(key));
    const price =
      data.get("actualPrice") === ""
        ? null
        : Math.round(num("actualPrice") * 100);
    if (selected) {
      save({ ...selected, price, currency });
    } else {
      const name = String(data.get("name")).trim();
      if (!name) return;
      save({
        type: kind,
        name,
        brand: t("Custom", "自定义"),
        price,
        currency,
        owned: data.has("owned"),
        watts: num("wattsInput"),
        ...(kind === "CPU"
          ? {
              avx2: true,
              cores: num("cores"),
              threads: num("threads"),
              ram: 32,
              channels: 2,
              memorySpeed: 3200,
            }
          : {
              vram: num("vramInput"),
              bandwidth: num("bandwidth"),
              dense: String(data.get("dense") || "—"),
            }),
      });
    }
  }
  return (
    <Modal
      title={
        selected ? t("Edit price", "修改价格") : t("Custom ", "自定义 ") + kind
      }
      close={close}
    >
      <form onSubmit={submit}>
        {selected ? (
          <p>{selected.name}</p>
        ) : (
          <>
            <label>
              {t("Model", "型号")}
              <input required name="name" pattern=".*\S.*" maxLength={60} />
            </label>
            <Field
              name="wattsInput"
              label={t("Rated power", "标称功耗")}
              min={1}
              max={10000}
              unit="W"
              required
            />
            {kind === "GPU" ? (
              <>
                <Field
                  name="vramInput"
                  label={t("Memory", "显存")}
                  min={1}
                  max={4096}
                  unit="GB"
                  required
                />
                <Field
                  name="bandwidth"
                  label={t("VRAM bandwidth", "显存带宽")}
                  unit="GB/s"
                  decimal
                />
                <label>
                  {t("Peak dense", "稠密峰值")}
                  <input
                    name="dense"
                    maxLength={30}
                    placeholder="FP8 · … TFLOPS"
                  />
                </label>
              </>
            ) : (
              <>
                <Field
                  name="cores"
                  min={1}
                  label={t("Cores", "核心")}
                  required
                />
                <Field
                  name="threads"
                  min={1}
                  label={t("Threads", "线程")}
                  required
                />
                <label className="checkRow">
                  <input type="checkbox" name="avx2" required />
                  <span>
                    <b>{t("Supports AVX2", "支持 AVX2")}</b>
                    <small>
                      {t(
                        "Required for this CPU catalog",
                        "此 CPU 库要求支持 AVX2",
                      )}
                    </small>
                  </span>
                </label>
              </>
            )}
            <label className="checkRow">
              <input type="checkbox" name="owned" defaultChecked />
              <span>
                <b>{t("I already own this part", "我已有这件硬件")}</b>
                <small>
                  {t(
                    "Uncheck to include its purchase price.",
                    "取消勾选后，价格计入新增购置费。",
                  )}
                </small>
              </span>
            </label>
          </>
        )}
        <Field
          name="actualPrice"
          unit={symbol}
          label={t("Price", "价格")}
          decimal
          required={!!selected}
          value={
            selected && selected.price !== null
              ? partPrice(selected, currency)! / 100
              : undefined
          }
        />
        <button className="primary" type="submit">
          {t("Save", "保存")}
        </button>
      </form>
    </Modal>
  );
}
