import type { EffectKind } from "../game/types";
import { IconBolt, IconClock, IconShield } from "./Icons";

export interface EffectUi {
  kind: EffectKind;
  ttl: number;
  total: number;
}

const META: Record<EffectKind, { label: string; color: string }> = {
  speed: { label: "Турбо", color: "#ffe14d" },
  slow: { label: "Замедление", color: "#5eead4" },
  shield: { label: "Щит", color: "#60a5fa" },
};

function EffectIcon({ kind, className }: { kind: EffectKind; className?: string }) {
  if (kind === "speed") return <IconBolt className={className} />;
  if (kind === "slow") return <IconClock className={className} />;
  return <IconShield className={className} />;
}

export function EffectsBar({ effects }: { effects: EffectUi[] }) {
  if (!effects.length) return null;
  return (
    <div className="pointer-events-none absolute left-3 top-3 z-30 flex flex-col items-start gap-1.5">
      {effects.map((e) => {
        const meta = META[e.kind];
        const frac = Math.max(0, Math.min(1, e.ttl / e.total));
        const secs = Math.ceil(e.ttl / 1000);
        return (
          <div
            key={e.kind}
            className="overlay-fade flex items-center gap-2 rounded-lg border border-[#1e3f30] bg-[#081a12]/85 px-2.5 py-1.5 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.9)] backdrop-blur-[2px]"
            style={{ borderColor: `${meta.color}55` }}
          >
            <span style={{ color: meta.color }}>
              <EffectIcon kind={e.kind} className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: meta.color }}>
              {meta.label}
            </span>
            <span className="font-display text-[11px] font-black leading-none text-[#eafff1]">{secs}с</span>
            <span className="h-1 w-12 overflow-hidden rounded-full bg-[#16352a]">
              <span
                className="block h-full rounded-full transition-[width] duration-150 ease-linear"
                style={{ width: `${frac * 100}%`, backgroundColor: meta.color }}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}
