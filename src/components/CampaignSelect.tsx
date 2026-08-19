import { useEffect, useState } from "react";
import { CAMPAIGN_LEVELS, starsFor, type CampaignProgress } from "../game/campaign";
import { sfx } from "../game/sound";
import { IconChevron, IconFlag, IconFoe, IconLock, IconMover, IconPortal, IconStar, IconWall } from "./Icons";

const OBSTACLE_LABEL: Record<string, string> = {
  none: "Чистое поле",
  stones: "Камни",
  maze: "Лабиринт",
  movers: "Блоки",
};

function ObstacleGlyph({ mode }: { mode: string }) {
  if (mode === "maze" || mode === "stones") return <IconWall className="h-3.5 w-3.5" />;
  if (mode === "movers") return <IconMover className="h-3.5 w-3.5" />;
  return null;
}

export function CampaignSelect({
  progress,
  onPickLevel,
  onBack,
}: {
  progress: CampaignProgress;
  onPickLevel: (id: number) => void;
  onBack: () => void;
}) {
  const [denied, setDenied] = useState<number | null>(null);

  useEffect(() => {
    if (denied === null) return;
    const t = window.setTimeout(() => setDenied(null), 500);
    return () => window.clearTimeout(t);
  }, [denied]);

  const handlePick = (id: number, unlocked: boolean) => {
    sfx.unlock();
    if (unlocked) {
      sfx.start();
      onPickLevel(id);
    } else {
      sfx.pause();
      setDenied(id);
    }
  };

  return (
    <div className="relative z-30 flex min-h-[100dvh] flex-col overflow-y-auto px-5 py-6 sm:px-8">
      {/* шапка */}
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
        <button
          onClick={() => {
            sfx.unlock();
            sfx.click();
            onBack();
          }}
          className="btn-press flex h-10 items-center gap-1.5 rounded-xl border border-[#23503c] bg-[#0f2b20]/80 px-3 text-xs font-bold text-[#bfe3cd] hover:border-[#3a7a5c] hover:text-[#eafff1]"
        >
          <IconChevron direction="left" className="h-4 w-4" />
          Меню
        </button>
        <div className="flex items-center gap-2.5">
          <IconFlag className="h-6 w-6 text-[#fbbf24]" />
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-[#eafff1] sm:text-3xl">
            Кампания
          </h1>
        </div>
        <p className="ml-auto hidden text-[11px] font-bold uppercase tracking-[0.2em] text-[#5f8a75] sm:block">
          {progress.unlocked}/{CAMPAIGN_LEVELS.length} открыто
        </p>
      </div>

      {/* сетка уровней */}
      <div className="mx-auto mt-6 grid w-full max-w-3xl flex-1 grid-cols-2 content-start gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:grid-rows-2">
        {CAMPAIGN_LEVELS.map((lvl) => {
          const unlocked = lvl.id <= progress.unlocked;
          const best = progress.best[lvl.id] ?? 0;
          const stars = unlocked ? starsFor(best, lvl.target) : 0;
          const isDenied = denied === lvl.id;
          return (
            <button
              key={lvl.id}
              onClick={() => handlePick(lvl.id, unlocked)}
              disabled={!unlocked}
              className={`btn-press group relative flex min-h-[132px] flex-col rounded-2xl border p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
                isDenied ? "shake-x" : ""
              } ${
                unlocked
                  ? "border-[#2b5a44] bg-[#0f2b20]/85 hover:border-[#b8f34e]/60 hover:bg-[#123326] hover:shadow-[0_0_36px_-10px_rgba(184,243,78,0.4)]"
                  : "border-[#16352a] bg-[#0a1f17]/60 opacity-60"
              }`}
            >
              <div className="flex items-start justify-between">
                <span
                  className={`font-display text-2xl font-black leading-none ${
                    unlocked ? "text-[#b8f34e]" : "text-[#3a5c4a]"
                  }`}
                >
                  {String(lvl.id).padStart(2, "0")}
                </span>
                {unlocked ? (
                  <span className="flex gap-0.5">
                    {[1, 2, 3].map((i) => (
                      <IconStar
                        key={i}
                        className={`h-3.5 w-3.5 ${i <= stars ? "text-[#fbbf24]" : "text-[#2b5a44]"}`}
                      />
                    ))}
                  </span>
                ) : (
                  <IconLock className="h-4 w-4 text-[#3a5c4a]" />
                )}
              </div>

              <p className={`mt-2 font-display text-[13px] font-bold uppercase leading-tight ${unlocked ? "text-[#eafff1]" : "text-[#5f8a75]"}`}>
                {lvl.name}
              </p>

              <div className="mt-auto pt-2">
                {unlocked ? (
                  <>
                    <p className="truncate text-[10px] font-semibold text-[#6f9c86]">{OBSTACLE_LABEL[lvl.obstacleMode]}</p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[#6f9c86]">
                      {lvl.obstacleMode !== "none" && <ObstacleGlyph mode={lvl.obstacleMode} />}
                      {lvl.portalsOn && <IconPortal className="h-3.5 w-3.5 text-[#a78bfa]" />}
                      {lvl.enemies > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#ff7a45]">
                          <IconFoe className="h-3.5 w-3.5" />
                          <span className="text-[10px] font-black">{lvl.enemies}</span>
                        </span>
                      )}
                      <span className="ml-auto text-[10px] font-black uppercase tracking-wide text-[#8fb8a3]">
                        цель {lvl.target}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-[10px] font-semibold text-[#3a5c4a]">Пройди уровень {lvl.id - 1}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="mx-auto mt-4 w-full max-w-3xl text-center text-[11px] font-medium text-[#4f7a64]">
        Набери цель очков, чтобы открыть следующий уровень. Звёзды — за перевыполнение цели.
      </p>
    </div>
  );
}
