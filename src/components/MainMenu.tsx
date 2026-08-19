import { useEffect, useRef, useState } from "react";
import type { DifficultyKey } from "../game/types";
import { sfx } from "../game/sound";
import {
  IconChevron,
  IconCrown,
  IconFlag,
  IconLock,
  IconMuted,
  IconSliders,
  IconSnakeMark,
  IconSound,
} from "./Icons";

type Sel = "custom" | "campaign";

export function MainMenu({
  onCustom,
  soundOn,
  onToggleSound,
  bests,
}: {
  onCustom: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  bests: Record<DifficultyKey, number>;
}) {
  const [sel, setSel] = useState<Sel>("custom");
  const [shake, setShake] = useState(0);
  const lockTimer = useRef<number | null>(null);
  const totalBest = bests.easy + bests.medium + bests.hard;

  const tryConfirm = (s: Sel) => {
    sfx.unlock();
    if (s === "custom") {
      sfx.start();
      onCustom();
    } else {
      sfx.pause();
      setShake((n) => n + 1);
    }
  };

  const moveSel = (dir: -1 | 1) => {
    sfx.unlock();
    sfx.click();
    setSel((prev) => (prev === "custom" ? (dir === 1 ? "campaign" : "custom") : dir === -1 ? "custom" : "campaign"));
  };

  // аркадный выбор: стрелки/W-S + Enter; перехватываем до игровых биндов
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        e.stopPropagation();
        moveSel(-1);
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        e.stopPropagation();
        moveSel(1);
      } else if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
        tryConfirm(sel);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sel]);

  useEffect(() => {
    if (shake) {
      if (lockTimer.current) window.clearTimeout(lockTimer.current);
      lockTimer.current = window.setTimeout(() => setShake(0), 450);
    }
  }, [shake]);

  useEffect(() => () => {
    if (lockTimer.current) window.clearTimeout(lockTimer.current);
  }, []);

  return (
    <div className="relative z-30 flex min-h-[100dvh] flex-col overflow-hidden">
      {/* верхняя планка */}
      <div className="flex items-center justify-between px-5 pt-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <IconSnakeMark className="h-9 w-9" />
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.3em] text-[#5f8a75]">
            arcade
          </span>
        </div>
        <button
          onClick={() => {
            sfx.unlock();
            onToggleSound();
          }}
          className="btn-press flex h-10 w-10 items-center justify-center rounded-xl border border-[#23503c] bg-[#0f2b20]/80 text-[#bfe3cd] hover:border-[#3a7a5c] hover:text-[#eafff1]"
          aria-label={soundOn ? "Выключить звук" : "Включить звук"}
          title={soundOn ? "Звук включён" : "Звук выключен"}
        >
          {soundOn ? <IconSound className="h-4.5 w-4.5" /> : <IconMuted className="h-4.5 w-4.5" />}
        </button>
      </div>

      {/* центр */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
        <p className="title-in mb-3 text-[11px] font-bold uppercase tracking-[0.42em] text-[#8fb8a3]">
          классика · 1976 · пересборка
        </p>

        <h1
          className="title-in font-display select-none text-[clamp(3.4rem,12vw,7.5rem)] font-black uppercase leading-[0.95] tracking-tight text-[#eafff1]"
          style={{ textShadow: "0 0 60px rgba(184,243,78,0.28), 0 6px 0 rgba(10,30,20,0.9)" }}
        >
          Змей<span className="text-[#b8f34e]">ка</span>
        </h1>

        <p className="title-in mt-4 max-w-md text-sm font-medium leading-relaxed text-[#9cc4ae] sm:text-base">
          Собирай яблоки, расти хвост, обходи ловушки — и не дай себя подрезать.
        </p>

        {/* выбор режима */}
        <div className="rise-in-2 mt-9 w-full max-w-xl">
          <p className="mb-2.5 text-left text-[10px] font-black uppercase tracking-[0.32em] text-[#5f8a75]">
            Режим игры
          </p>
          <div key={shake} className={`flex flex-col gap-2.5 ${shake ? "shake-x" : ""}`}>
            {/* кастом */}
            <button
              onClick={() => {
                setSel("custom");
                tryConfirm("custom");
              }}
              onMouseEnter={() => setSel("custom")}
              className={`btn-press group flex items-center gap-4 rounded-2xl border px-4 py-3.5 text-left sm:px-5 sm:py-4 ${
                sel === "custom"
                  ? "border-[#b8f34e]/70 bg-[#b8f34e]/10 shadow-[0_0_44px_-10px_rgba(184,243,78,0.5)]"
                  : "border-[#1e3f30] bg-[#0c2118]/70 hover:border-[#3a7a5c]"
              }`}
            >
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  sel === "custom"
                    ? "border-[#b8f34e]/60 bg-[#b8f34e] text-[#0c2416]"
                    : "border-[#23503c] bg-[#10301f] text-[#6f9c86]"
                }`}
              >
                <IconSliders className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`font-display block text-base font-bold uppercase tracking-wide sm:text-lg ${sel === "custom" ? "text-[#eafff1]" : "text-[#bfe3cd]"}`}>
                  Кастом
                </span>
                <span className="mt-0.5 block truncate text-xs font-medium text-[#6f9c86]">
                  Свободная игра: сложность, камни и лабиринты, враги, порталы и бонусы
                </span>
              </span>
              <span className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-[#b8f34e]/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#b8f34e] sm:flex">
                рекорд {totalBest}
              </span>
              <IconChevron
                direction="right"
                className={`h-5 w-5 shrink-0 transition-all ${sel === "custom" ? "translate-x-0 text-[#b8f34e] opacity-100" : "-translate-x-1 text-[#5f8a75] opacity-0"}`}
              />
            </button>

            {/* кампания */}
            <button
              onClick={() => {
                setSel("campaign");
                tryConfirm("campaign");
              }}
              onMouseEnter={() => setSel("campaign")}
              aria-disabled
              className={`btn-press group flex items-center gap-4 rounded-2xl border px-4 py-3.5 text-left sm:px-5 sm:py-4 ${
                sel === "campaign"
                  ? "border-[#fbbf24]/50 bg-[#fbbf24]/5 shadow-[0_0_44px_-14px_rgba(251,191,36,0.45)]"
                  : "border-[#1e3f30] bg-[#0c2118]/70 hover:border-[#3a7a5c]"
              }`}
            >
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  sel === "campaign"
                    ? "border-[#fbbf24]/60 bg-[#fbbf24]/15 text-[#fbbf24]"
                    : "border-[#23503c] bg-[#10301f] text-[#6f9c86]"
                }`}
              >
                <IconFlag className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`font-display block text-base font-bold uppercase tracking-wide sm:text-lg ${sel === "campaign" ? "text-[#eafff1]" : "text-[#bfe3cd]"}`}>
                  Кампания
                </span>
                <span className="mt-0.5 block truncate text-xs font-medium text-[#6f9c86]">
                  Уровни с целями и боссами — уже ползёт в игру
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#fbbf24]/40 bg-[#2b2008]/60 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#fbbf24]">
                <IconLock className="h-3 w-3" />
                скоро
              </span>
              <IconChevron
                direction="right"
                className={`h-5 w-5 shrink-0 transition-all ${sel === "campaign" ? "translate-x-0 text-[#fbbf24] opacity-100" : "-translate-x-1 text-[#5f8a75] opacity-0"}`}
              />
            </button>
          </div>

          {shake > 0 && (
            <p className="overlay-fade mt-2.5 text-xs font-bold text-[#fbbf24]">
              Кампания в разработке — пока играй в «Кастом»
            </p>
          )}
        </div>

        {/* кнопка старта */}
        <button
          onClick={() => tryConfirm("custom")}
          className="play-glow btn-press rise-in-3 mt-8 inline-flex items-center justify-center gap-3 rounded-2xl bg-[#b8f34e] px-12 py-4.5 font-display text-base font-black uppercase tracking-[0.22em] text-[#0c2416] sm:px-14"
        >
          Играть
        </button>

        <p className="rise-in-3 mt-5 hidden flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12px] font-medium text-[#6f9c86] sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span>
            выбор режима
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="kbd">Enter</span>
            начать
          </span>
        </p>
        <p className="rise-in-3 mt-4 text-xs font-medium text-[#6f9c86] sm:hidden">
          Коснись режима и жми «Играть»
        </p>
      </div>

      {/* нижняя планка: ползущая змейка и рекорды */}
      <div className="relative pb-5">
        <svg
          className="pointer-events-none absolute inset-x-0 bottom-10 h-16 w-full opacity-70"
          viewBox="0 0 1200 80"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            className="snake-trail"
            d="M -60 52 C 80 8, 200 84, 340 44 S 560 4, 700 46 S 920 84, 1060 40 S 1200 16, 1280 34"
            fill="none"
            stroke="#8be448"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="12 16"
          />
          <path
            d="M -60 52 C 80 8, 200 84, 340 44 S 560 4, 700 46 S 920 84, 1060 40 S 1200 16, 1280 34"
            fill="none"
            stroke="rgba(184,243,78,0.12)"
            strokeWidth="14"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative flex items-center justify-center gap-2 px-5">
          <IconCrown className="h-3.5 w-3.5 text-[#fbbf24]/80" />
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#4f7a64]">
            {totalBest > 0 ? (
              <>
                всего очков: <span className="text-[#fbbf24]">{totalBest}</span> · легк.{" "}
                {bests.easy} · средн. {bests.medium} · сложн. {bests.hard}
              </>
            ) : (
              "рекорды появятся после первой игры"
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
