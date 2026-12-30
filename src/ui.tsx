import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
} from "react";
import type { Currency } from "./usage/summary";
export function locale(zh: boolean) {
  const currency: Currency = zh ? "CNY" : "USD";
  const symbol = zh ? "¥" : "$";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const money = (cents: number | null | undefined) =>
    cents == null
      ? "—"
      : symbol +
        (cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
  return { zh, t, money, currency, symbol };
}
export const Language = createContext(locale(false));
export const useLocale = () => useContext(Language);
export function Help({
  text,
  children,
}: {
  text: string;
  children?: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [pos, show] = useState<React.CSSProperties | null>(null);
  function display(target: HTMLElement) {
    const r = target.getBoundingClientRect();
    show({
      visibility: r.bottom > 0 && r.top < innerHeight ? "visible" : "hidden",
      left: Math.max(10, Math.min(innerWidth - 290, r.left - 132)),
      top:
        r.bottom + 160 > innerHeight ? Math.max(6, r.top - 154) : r.bottom + 8,
    });
  }
  const open = !!pos;
  useEffect(() => {
    if (!open) return;
    function onScroll() {
      const button = trigger.current;
      // Focus can arrive before smooth scrolling brings the trigger into view.
      if (button && button === document.activeElement) display(button);
      else show(null);
    }
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [open]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={children ? "explainOption" : "help"}
        aria-label={children ? undefined : text}
        aria-describedby={pos ? id : undefined}
        onMouseMove={(e) => {
          if (!open) display(e.currentTarget);
        }}
        onFocus={(e) => display(e.currentTarget)}
        onClick={(e) => display(e.currentTarget)}
        onMouseLeave={() => show(null)}
        onBlur={() => show(null)}
        onKeyDown={(e) => {
          if (e.key === "Escape") show(null);
        }}
      >
        {children ?? "?"}
      </button>
      {pos && (
        <span className="explain" role="tooltip" id={id} style={pos}>
          {text}
        </span>
      )}
    </>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useLocale();
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const first = d.querySelector<HTMLInputElement>("input:not([type=file])");
    first?.focus();
    if (first?.type === "number") first.select();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="modalTitle">
      <div className="row">
        <h2 id="modalTitle">{title}</h2>
        <button onClick={close} aria-label={t("Close", "关闭")}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  name,
  label,
  unit = "",
  value,
  required = false,
  decimal = false,
  min = 0,
  max,
}: {
  name: string;
  label: string;
  unit?: string;
  value?: number;
  required?: boolean;
  decimal?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {label}
      <div className="field">
        <input
          type="number"
          id={name}
          name={name}
          min={min}
          max={max ?? (decimal ? 1e8 : 1e12)}
          step={decimal ? 0.01 : 1}
          defaultValue={value}
          required={required}
        />
        <span>{unit}</span>
      </div>
    </label>
  );
}
export function Step({ number, title }: { number: string; title: string }) {
  return (
    <h2>
      <span className="num">{number}</span>
      {title}
    </h2>
  );
}
