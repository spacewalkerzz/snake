import { BONUS_DEFS, type BonusKind, type SessionStats } from "../game/types";
import { IconBolt, IconClock, IconCrystal, IconGoldApple, IconShield } from "./Icons";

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
