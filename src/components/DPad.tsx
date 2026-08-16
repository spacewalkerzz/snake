import type { Status, Vec } from "../game/types";
import { IconChevron, IconPause, IconPlay } from "./Icons";

export function DPad({
  status,
  onDir,
  onPause,
}: {
  status: Status;
  onDir: (d: Vec) => void;
  onPause: () => void;
}) {
  const active = status === "running" || status === "paused";
  if (!active) return null;

  const btn =
    "btn-press flex h-14 items-center justify-center rounded-xl border border-[#23503c] bg-[#10301f]/95 text-[#bfe3cd] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.9)] active:bg-[#b8f34e] active:text-[#0c2416] active:border-[#b8f34e]";

  const press = (d: Vec) => (e: React.PointerEvent) => {
    e.preventDefault();
    onDir(d);
  };

  return (
    <div className="rise-in mx-auto grid w-full max-w-[240px] select-none grid-cols-3 gap-2" aria-label="Сенсорное управление">
      <span />
      <button className={btn} onPointerDown={press({ x: 0, y: -1 })} aria-label="Вверх">
        <IconChevron direction="up" className="h-6 w-6" />
      </button>
      <span />
      <button className={btn} onPointerDown={press({ x: -1, y: 0 })} aria-label="Влево">
        <IconChevron direction="left" className="h-6 w-6" />
      </button>
      <button
        className={`${btn} ${status === "paused" ? "border-[#b8f34e] bg-[#b8f34e] text-[#0c2416]" : ""}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onPause();
        }}
        aria-label={status === "paused" ? "Продолжить" : "Пауза"}
      >
        {status === "paused" ? <IconPlay className="h-5 w-5" /> : <IconPause className="h-5 w-5" />}
      </button>
      <button className={btn} onPointerDown={press({ x: 1, y: 0 })} aria-label="Вправо">
        <IconChevron direction="right" className="h-6 w-6" />
      </button>
      <span />
      <button className={btn} onPointerDown={press({ x: 0, y: 1 })} aria-label="Вниз">
        <IconChevron direction="down" className="h-6 w-6" />
      </button>
      <span />
    </div>
  );
}
