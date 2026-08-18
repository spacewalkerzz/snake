import { BONUS_DEFS, DIFFICULTIES, type BonusKind, type DifficultyKey, type SessionStats } from "../game/types";
import { IconBolt, IconClock, IconCrystal, IconCrown, IconGoldApple, IconShield } from "./Icons";

const BONUS_ORDER: BonusKind[] = ["gold", "bolt", "clock", "crystal", "shield"];

const BONUS_ICON: Record<BonusKind, React.ComponentType<{ className?: string }>> = {
  gold: IconGoldApple,
  bolt: IconBolt,
  clock: IconClock,
  crystal: IconCrystal,
  shield: IconShield,
};

export function BonusLegend() {
  return (
    <div className="flex flex-col gap-1.5">
      {BONUS_ORDER.map((kind) => {
        const d = BONUS_DEFS[kind];
        const Icon = BONUS_ICON[kind];
        return (
          <div
            key={kind}
            className="flex items-center gap-2.5 rounded-xl border border-[#16352a] bg-[#0c2118]/60 px-3 py-2 transition-colors hover:border-[#2b5a44]"
          >
            <Icon className="h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-extrabold leading-tight" style={{ color: d.color }}>
                {d.label}
              </p>
              <p className="truncate text-[11px] font-medium leading-tight text-[#6f9c86]">{d.hint}</p>
            </div>
            <span className="shrink-0 rounded-md bg-[#16352a] px-1.5 py-0.5 text-[10px] font-black text-[#bfe3cd]">
              +{d.points}×
            </span>
          </div>
        );
      })}
      <p className="mt-1 px-1 text-[11px] leading-relaxed text-[#5f8a75]">
        Бонус выпадает с шансом ~42% после каждого яблока и лежит на поле лишь несколько секунд.
      </p>
    </div>
  );
}

export function DifficultyList({
  value,
  onChange,
  bests,
}: {
  value: DifficultyKey;
  onChange: (k: DifficultyKey) => void;
  bests: Record<DifficultyKey, number>;
}) {
  return (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label="Выбор сложности">
      {DIFFICULTIES.map((d) => {
        const active = d.key === value;
        return (
          <button
            key={d.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(d.key)}
            className={`btn-press group flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
              active
                ? "border-[#b8f34e]/60 bg-[#b8f34e]/10 shadow-[0_0_30px_-10px_rgba(184,243,78,0.5)]"
                : "border-[#1e3f30] bg-[#0c2118]/70 hover:border-[#3a7a5c] hover:bg-[#10301f]"
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                active ? "border-[#b8f34e]/50 bg-[#b8f34e]/15 text-[#b8f34e]" : "border-[#23503c] bg-[#0f2b20] text-[#6f9c86]"
              }`}
            >
              <IconBolt className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`flex items-center gap-2 text-sm font-extrabold ${active ? "text-[#eafff1]" : "text-[#bfe3cd]"}`}>
                {d.label}
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-black ${active ? "bg-[#b8f34e] text-[#0c2416]" : "bg-[#1e3f30] text-[#8fb8a3]"}`}>
                  ×{d.mult} очков
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[11px] font-medium text-[#6f9c86]">{d.tagline}</span>
            </span>
            <span className="text-right">
              <span className="flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-wider text-[#b99448]">
                <IconCrown className="h-3 w-3 text-[#fbbf24]" />
                {bests[d.key] || 0}
              </span>
              <span className="mt-1 flex justify-end gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < d.dots ? "bg-[#b8f34e]" : "bg-[#1e3f30]"}`} />
                ))}
              </span>
            </span>
          </button>
        );
      })}
      <p className="mt-1 px-1 text-[11px] leading-relaxed text-[#5f8a75]">
        Скорость растёт с каждым яблоком. Смена сложности применяется сразу и влияет на множитель очков.
      </p>
    </div>
  );
}

function KeyRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-1.5">
      <span className="flex flex-wrap items-center gap-1">
        {keys.map((k) => (
          <kbd key={k} className="kbd">{k}</kbd>
        ))}
      </span>
      <span className="text-[12px] font-medium text-[#8fb8a3]">{label}</span>
    </li>
  );
}

export function ControlsCard() {
  return (
    <ul className="divide-y divide-[#14301f]">
      <KeyRow keys={["↑", "↓", "←", "→"]} label="движение" />
      <KeyRow keys={["W", "A", "S", "D"]} label="движение (альт.)" />
      <KeyRow keys={["Space"]} label="пауза / старт" />
      <KeyRow keys={["R"]} label="перезапуск" />
      <KeyRow keys={["Esc"]} label="пауза" />
    </ul>
  );
}

export function SessionCard({ stats }: { stats: SessionStats }) {
  const items = [
    { label: "Игр", value: String(stats.games) },
    { label: "Яблок", value: String(stats.apples) },
    { label: "Макс. длина", value: String(stats.bestLen) },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl border border-[#1e3f30] bg-[#0c2118]/70 px-2 py-3 text-center">
          <p className="font-display text-xl font-black leading-none text-[#b8f34e]">{it.value}</p>
          <p className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6f9c86]">{it.label}</p>
        </div>
      ))}
    </div>
  );
}

export function PanelHeading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.22em] text-[#8fb8a3]">
      <span className="text-[#b8f34e]">{icon}</span>
      {children}
    </h3>
  );
}
