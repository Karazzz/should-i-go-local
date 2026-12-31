import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { Case, LongDog } from "../Art";
import { Step, useLocale, Help } from "../ui";
import {
  category,
  hardware,
  partColor as color,
  partPrice,
  type Part,
  type Rig,
} from "./capacity";
import { PartForm, Specifications } from "./Specifications";
import { Detect } from "../detect/Detect";
import type { Detection } from "../detect/match";

const norm = (s: string) => s.toLowerCase().replace(/[\s-]/g, "");
const slotType = (i: number) => (i < 2 ? "CPU" : "GPU");
const slot = (i: number) => (i < 2 ? `CPU ${i + 1}` : `GPU ${i - 1}`);
function abbreviation(p: Part) {
  const name = p.name.replace(/^(Intel |AMD )/, "");
  if (p.type === "CPU") {
    const code = name
      .replace(
        /^(Core (Ultra \d )?|Ryzen \d |Ryzen Threadripper (PRO )?|EPYC |Xeon ((Gold|Platinum|Silver) )?)/,
        "",
      )
      .replace(/^i\d-/, "");
    return code.length > 9 ? code.slice(0, 8) + "…" : code;
  }
  const short = name
    .replace(
      / (Generation|Workstation Edition|Server Edition|Blackwell|\(per GPU\))/g,
      "",
    )
    .replace("Radeon Pro", "Pro")
    .replace("Embedded", "Emb.")
    .replace("Instinct ", "");
  return short.length > 16 ? short.slice(0, 15) + "…" : short;
}
const showPhotos =
  !import.meta.env.VITE_SKETCHES &&
  typeof document !== "undefined" &&
  !document.documentElement.hasAttribute("data-bundled");
function Thumbnail({ p }: { p: Part }) {
  const { t } = useLocale();
  if (p.photo && showPhotos)
    return (
      <img src={"." + p.photo} alt={p.name} loading="lazy" draggable={false} />
    );
  return (
    <div
      className="drawing"
      title={t("Illustration · photo unavailable", "示意图 · 暂无实物照")}
    >
      {p.type === "CPU" ? (
        <span className="cpuIcon" style={{ background: color(p) }}>
          CPU
        </span>
      ) : (
        <svg viewBox="0 0 114 55">
          <rect y="3" width="114" height="49" rx="6" fill={color(p)} />
          <use href="#fan" x="28" y="27" />
          <use href="#fan" x="85" y="27" />
        </svg>
      )}
    </div>
  );
}
export function Builder({
  rig,
  setRig,
  settings,
  tools,
  local,
}: {
  rig: Rig;
  setRig: (next: Rig) => void;
  settings: ReactNode;
  tools?: ReactNode;
  local: Detection | null;
}) {
  const { t, money, currency } = useLocale();
  const [kind, tab] = useState<Part["type"]>("GPU");
  const [dual, setDual] = useState(!!rig[1]);
  useEffect(() => {
    if (rig[1]) setDual(true);
  }, [rig[1]]);
  const [segment, selectSegment] = useState("");
  const [search, filter] = useState(""),
    [custom, setCustom] = useState<Part[]>([]);
  const [dialog, open] = useState<number | "custom" | null>(null);
  const [drag, setDrag] = useState<Part | number | null>(null);
  const [cpuFull, setCpuFull] = useState(false);
  const [surprise, setSurprise] = useState<8 | 16 | null>(null);
  const installedList = useRef<HTMLDivElement>(null);
  const addedSlot = useRef<number | null>(null);
  useLayoutEffect(() => {
    const list = installedList.current;
    if (!list || addedSlot.current === null) return;
    const row = list.querySelector(`[data-index="${addedSlot.current}"]`);
    addedSlot.current = null;
    if (!row) return;
    const slotBox = row.getBoundingClientRect();
    const listBox = list.getBoundingClientRect();
    if (slotBox.bottom > listBox.bottom)
      list.scrollTop += Math.ceil(slotBox.bottom - listBox.bottom);
    else if (slotBox.top < listBox.top)
      list.scrollTop -= Math.ceil(listBox.top - slotBox.top);
  }, [rig]);
  useEffect(() => {
    if (!surprise) return;
    const timer = window.setTimeout(() => setSurprise(null), 6500);
    return () => window.clearTimeout(timer);
  }, [surprise]);
  const parts = rig.filter((x): x is Part => !!x);
  // The first two positions are reserved for CPUs, including the optional socket.
  const gpuSlots = rig.slice(2);
  const all = [...custom, ...hardware].filter((p) => p.type === kind);
  const list = all.filter(
    (c) =>
      (!segment || category(c) === segment) &&
      norm(`${c.brand} ${c.name} ${c.vram || ""} GB`).includes(norm(search)),
  );
  function put(i: number, p: Part | null) {
    setCpuFull(false);
    setRig(rig.map((old, k) => (i === k ? p : old)));
  }
  function appendGpu(p: Part | null) {
    addedSlot.current = rig.length;
    const count = gpuSlots.length + 1;
    if (count === 8 || count === 16) setSurprise(count);
    setCpuFull(false);
    setRig([...rig, p]);
  }
  function install(p: Part, index?: number) {
    const compatible = (i: number) =>
      (dual || i !== 1) && slotType(i) === p.type && !rig[i];
    const i =
      index !== undefined && compatible(index)
        ? index
        : rig.findIndex((_, j) => compatible(j));
    if (i < 0) {
      if (p.type === "GPU") {
        appendGpu({ ...p });
      } else setCpuFull(true);
      return;
    }
    addedSlot.current = i;
    put(i, { ...p });
  }
  function start(e: DragEvent, item: Part | number) {
    e.dataTransfer.setData(
      "text/plain",
      typeof item === "number" ? slot(item) : item.name,
    );
    e.dataTransfer.effectAllowed = typeof item === "number" ? "move" : "copy";
    setDrag(item);
  }
  function slotProps(i: number, className: string) {
    const target =
      typeof drag === "number" && drag !== i && rig[drag]?.type === slotType(i);
    return {
      "data-index": i,
      draggable: !!rig[i],
      className: className + (target ? " target" : ""),
      onDragStart: (e: DragEvent) => start(e, i),
      onDragOver(e: DragEvent) {
        if (target) e.preventDefault();
      },
      onDrop(e: DragEvent) {
        if (!target) return;
        e.preventDefault();
        e.stopPropagation();
        const next = [...rig];
        [next[drag], next[i]] = [next[i], next[drag]];
        setRig(next);
        setDrag(null);
      },
    };
  }
  function chip(i: number) {
    const p = rig[i],
      cpu = i < 2;
    return (
      <div
        key={i}
        {...slotProps(
          i,
          `chip ${cpu ? "socket" : "board"} ${p ? "installed" : ""} ${p && cpu ? "cpuChip" : ""}`,
        )}
        style={p ? { backgroundColor: color(p) } : undefined}
        title={p?.name}
      >
        {p && !cpu && (
          <svg viewBox="-22 -22 44 44">
            <use href="#fan" />
          </svg>
        )}
        <span>{p ? abbreviation(p) : `＋ ${slot(i)}`}</span>
        {p && !cpu && (
          <svg viewBox="-22 -22 44 44">
            <use href="#fan" />
          </svg>
        )}
      </div>
    );
  }
  const extended = gpuSlots.length > 4;
  function selectTab(k: Part["type"]) {
    tab(k);
    filter("");
    setCpuFull(false);
    selectSegment("");
  }
  const detect = (
    <Detect
      local={local}
      install={(part) => {
        const index = rig.findIndex(
          (p) => p?.type === "CPU" && p.name === part.name && !p.ram,
        );
        if (index >= 0) put(index, { ...rig[index]!, ram: part.ram });
        else install(part);
      }}
      parts={parts}
      choose={(type) => {
        selectTab(type);
        document.getElementById("search")?.focus();
      }}
    />
  );
  const grow = extended ? 180 + (gpuSlots.length - 5) * 95 : 0;
  const tower = (
    <div className="tower" style={{ aspectRatio: `380/${295 + grow}` }}>
      <Case grow={grow} />
      <div className="sockets">
        {chip(0)}
        {dual ? chip(1) : <div className="ramSticks" />}
      </div>
      <div className="boards">{gpuSlots.map((_, i) => chip(i + 2))}</div>
      {!extended && detect}
    </div>
  );
  return (
    <section id="setup" onDragEnd={() => setDrag(null)}>
      <div className="row wrap">
        <Step number="01" title={t("Your local setup", "你的本地配置")} />
        {tools}
        <small>
          {t(
            "Click or drag to install · Drag to move or swap · Drag back to remove",
            "点选或拖入装机 · 拖动移位或互换 · 拖回硬件库移除",
          )}
        </small>
      </div>
      <div className="assembly">
        <div className="settings">
          <h4>{t("Running costs", "运行费用")}</h4>
          {settings}
        </div>
        <div
          id="stage"
          className={
            "stage" + (drag && typeof drag !== "number" ? " over" : "")
          }
          onDragOver={(e) => {
            if (drag && typeof drag !== "number") e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const target = (e.target as Element).closest("[data-index]");
            if (drag && typeof drag !== "number")
              install(
                drag,
                target ? Number(target.getAttribute("data-index")) : undefined,
              );
            setDrag(null);
          }}
        >
          {extended ? (
            <LongDog count={gpuSlots.length}>{tower}</LongDog>
          ) : (
            tower
          )}
          <div className="parts" id="parts" ref={installedList}>
            {rig.map((p, i) =>
              i === 1 && !dual ? null : (
                <div key={i} {...slotProps(i, p ? "part" : "part empty")}>
                  <b>{slot(i)}</b>
                  <span title={p?.name}>{p?.name || t("Empty", "空槽")}</span>
                  {p && (
                    <>
                      <small>
                        {money(p.owned ? 0 : partPrice(p, currency))}
                      </small>
                      <div
                        className="ownership"
                        role="group"
                        aria-label={slot(i)}
                      >
                        {[true, false].map((owned) => (
                          <button
                            key={String(owned)}
                            aria-pressed={p.owned === owned}
                            onClick={() => put(i, { ...p, owned })}
                          >
                            {owned ? t("Owned", "已有") : t("Buy", "新购")}
                          </button>
                        ))}
                      </div>
                      <button
                        className="del"
                        aria-label={`${t("Remove", "移除")} ${slot(i)}`}
                        onClick={() => put(i, null)}
                      >
                        ×
                      </button>
                    </>
                  )}
                </div>
              ),
            )}
          </div>
          <div className="inline slotActions">
            {extended && detect}
            {!dual ? (
              <button
                id="addCpu"
                onClick={() => {
                  setCpuFull(false);
                  setDual(true);
                }}
              >
                ＋ CPU
              </button>
            ) : (
              !rig[1] && <button onClick={() => setDual(false)}>− CPU</button>
            )}
            <button id="addGpu" onClick={() => appendGpu(null)}>
              ＋ GPU
            </button>
            {rig.length > 4 && !rig.at(-1) && (
              <button
                onClick={() => {
                  setSurprise(null);
                  setRig(rig.slice(0, -1));
                }}
              >
                − GPU
              </button>
            )}
          </div>
          {local && (
            <small role="status" className="localScan">
              {t("Local scan", "本机检测")} ·{" "}
              {[
                local.cpu,
                local.ram && `${local.ram} GB RAM`,
                ...local.gpus.map((g) => `${g.name} (${g.vram ?? "?"} GB)`),
              ]
                .filter(Boolean)
                .join(" · ")}
              <br />
              {t(
                "Only GPUs matching both name and VRAM were added. Unlisted CPUs count RAM only; their power is excluded. Review before sharing.",
                "仅添加型号和显存均匹配的显卡。未收录的 CPU 只计内存，不计功耗。分享前请核对。",
              )}
            </small>
          )}
          {cpuFull && (
            <small role="alert">
              {dual
                ? t("Both sockets are full.", "两个 CPU 插槽均已使用。")
                : t(
                    "Use + CPU for a second socket.",
                    "点击 ＋ CPU 添加第二个插槽。",
                  )}
            </small>
          )}
          {rig[0] && rig[1] && (
            <small className="warn">
              {t(
                "Check dual-socket support and use matching CPUs.",
                "请核对双路支持并使用匹配的 CPU。",
              )}
            </small>
          )}
        </div>
        <div
          className={"library" + (typeof drag === "number" ? " returning" : "")}
          onDragOver={(e) => {
            if (typeof drag === "number") e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (typeof drag === "number") put(drag, null);
            setDrag(null);
          }}
        >
          <div className="row">
            <div className="tabs">
              {(["GPU", "CPU"] as const).map((k) => (
                <button
                  key={k}
                  className={kind === k ? "active" : ""}
                  onClick={() => selectTab(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <small>
              {list.length} / {all.length}{" "}
              <Help
                text={t(
                  "Common models first. Desktop GPU popularity uses the Steam survey; workstation and CPU picks are curated. Images may show a product family or packaging.",
                  "常用型号优先。消费显卡参考 Steam 调查；专业卡和 CPU 人工精选。部分图片展示同系列产品或包装。",
                )}
              />
            </small>
          </div>
          <div className="libraryActions">
            <input
              type="search"
              id="search"
              aria-label={t("Search hardware", "搜索硬件")}
              value={search}
              onChange={(e) => filter(e.target.value)}
              placeholder={
                kind === "CPU"
                  ? t("CPU or brand", "型号或品牌")
                  : t("GPU, brand or VRAM", "型号、品牌或显存")
              }
            />
            <select
              id="segment"
              aria-label={t(`${kind} category`, `${kind} 类别`)}
              value={segment}
              onChange={(e) => selectSegment(e.target.value)}
            >
              <option value="">
                {t(`All ${kind}s`, kind === "GPU" ? "全部显卡" : "全部 CPU")}
              </option>
              <option value="Desktop">{t("Desktop", "消费级")}</option>
              <option value="Laptop">{t("Laptop", "笔记本")}</option>
              <option value="Workstation">{t("Workstation", "工作站")}</option>
              <option value="Server">{t("Server", "服务器")}</option>
              {kind === "GPU" && (
                <option value="Industrial">{t("Industrial", "工业级")}</option>
              )}
            </select>
          </div>
          <div id="list" key={kind + segment + search}>
            {list.map((c, i) => (
              <button
                key={i}
                className={
                  "item" +
                  (parts.some((p) => p.name === c.name) ? " picked" : "")
                }
                draggable
                onDragStart={(e) => start(e, c)}
                onClick={() => install(c)}
              >
                <span className="grip">⠿</span>
                <Thumbnail p={c} />
                <span>
                  {c.name}
                  <small>
                    {c.brand} ·{" "}
                    {c.vram ? `${c.vram} GB` : `${c.cores}C/${c.threads}T`} ·{" "}
                    {c.watts} W
                  </small>
                  {c.familyPhoto && showPhotos && (
                    <small className="familyImage">
                      {t("Family image", "系列图")}
                    </small>
                  )}
                </span>
                <i>+</i>
              </button>
            ))}
            {!list.length && t("No matches", "无匹配结果")}
          </div>
          <button id="custom" onClick={() => open("custom")}>
            ＋ {t("Custom", "自定义")} {kind}
          </button>
          {typeof drag === "number" && (
            <div className="dropNotice">
              {t("Drop here to remove", "松开即可移除")}
            </div>
          )}
        </div>
      </div>
      {surprise && (
        <div className="dogSurprise" role="status" key={surprise}>
          <svg
            viewBox="0 0 16 19"
            aria-hidden="true"
            shapeRendering="crispEdges"
          >
            <use href="#dogFace" />
          </svg>
          <div>
            <strong>
              {surprise === 8
                ? t("Are you serious?", "你认真的吗？")
                : t("Is this a data center?", "这是要开数据中心吗？")}
            </strong>
            <span>
              {surprise === 8
                ? t(
                    "Lesser Dog shows no signs of stopping.",
                    "Lesser Dog 没有停止的迹象。",
                  )
                : t(
                    "Lesser Dog has gone where no Dog has gone before.",
                    "Lesser Dog 已经到了没有狗能到的地方。",
                  )}
            </span>
          </div>
          <button
            type="button"
            aria-label={t("Dismiss", "关闭")}
            onClick={() => setSurprise(null)}
          >
            ×
          </button>
        </div>
      )}
      {!!parts.length && (
        <div className="details">
          {rig.map(
            (p, i) =>
              p && (
                <Specifications
                  key={i + p.name}
                  p={p}
                  slot={slot(i)}
                  update={(next) => put(i, next)}
                  edit={() => open(i)}
                />
              ),
          )}
        </div>
      )}
      {dialog !== null && (
        <PartForm
          selected={typeof dialog === "number" ? rig[dialog] : null}
          kind={kind}
          close={() => open(null)}
          save={(p) => {
            if (dialog === "custom") {
              setCustom([p, ...custom]);
              filter("");
              selectSegment("");
              install(p);
            } else put(dialog, p);
            open(null);
          }}
        />
      )}
    </section>
  );
}
