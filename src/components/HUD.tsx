import { tickFor, type Difficulty, type Status } from "../game/types";
import { IconBolt, IconCrown, IconMuted, IconPause, IconPlay, IconRestart, IconRuler, IconSound } from "./Icons";

export function HUD({
  score,
  best,
  len,
  eaten,
  difficulty,
  status,
  soundOn,
  onTogglePause,
  onToggleSound,
  onRestart,
}: {
  score: number;
  best: number;
  len: number;
  eaten: number;
  difficulty: Difficulty;
  status: Status;
  soundOn: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
}) {
  const pauseDisabled = status !== "running" && status !== "paused";
  const restartDisabled = status === "idle";

  // темп = базовый интервал / текущий (каждое яблоко ускоряет игру,
  // но скорость плавно упирается в предел режима)
  const base = difficulty.interval;
  const tickNow = tickFor(difficulty, eaten);
  const pace = base / tickNow;
  const paceText = `×${pace.toFixed(2).replace(".", ",")}`;
  const hot = pace >= 1.25;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex items-end gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#6f9c86]">Счёт</p>
          <p key={score} className="score-pop font-display text-3xl font-black leading-none text-[#eafff1]">
            {score}
          </p>
        </div>
        <div className="border-l border-[#1e3f30] pl-4">
          <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#b99448]">
            <IconCrown className="h-3 w-3 text-[#fbbf24]" />
            Рекорд
          </p>
          <p className="font-display text-2xl font-black leading-none text-[#fbbf24]">{best}</p>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span
          key={paceText}
          title="Скорость растёт с каждым яблоком и плавно упирается в предел режима"
          className={`score-pop inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
            hot
              ? "border-[#ff5d5d]/50 bg-[#ff5d5d]/10 text-[#ff8a8a]"
              : pace > 1.01
                ? "border-[#fbbf24]/40 bg-[#fbbf24]/10 text-[#fbbf24]"
                : "border-[#23503c] bg-[#0f2b20] text-[#8fb8a3]"
          }`}
        >
          <IconBolt className={`h-3.5 w-3.5 ${hot ? "animate-pulse" : ""}`} />
          Темп {paceText}
        </span>
        <span className="hidden items-center gap-1.5 rounded-lg border border-[#23503c] bg-[#0f2b20] px-2.5 py-1.5 text-[11px] font-bold text-[#bfe3cd] sm:inline-flex">
          <IconRuler className="h-3.5 w-3.5 text-[#8be448]" />
          Длина {len}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8f34e]/30 bg-[#b8f34e]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#b8f34e]">
          {difficulty.label} · ×{difficulty.mult}
        </span>

        <button
          onClick={onTogglePause}
          disabled={pauseDisabled}
          aria-label={status === "paused" ? "Продолжить" : "Пауза"}
          title={status === "paused" ? "Продолжить (Space)" : "Пауза (Space)"}
          className={`btn-press inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
            status === "paused"
              ? "border-[#b8f34e]/60 bg-[#b8f34e] text-[#0c2416]"
              : "border-[#23503c] bg-[#0f2b20] text-[#bfe3cd] hover:border-[#3a7a5c]"
          }`}
        >
          {status === "paused" ? <IconPlay className="h-4 w-4" /> : <IconPause className="h-4 w-4" />}
        </button>
        <button
          onClick={onToggleSound}
          aria-label={soundOn ? "Выключить звук" : "Включить звук"}
          title={soundOn ? "Звук вкл" : "Звук выкл"}
          className={`btn-press inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
            soundOn
              ? "border-[#23503c] bg-[#0f2b20] text-[#bfe3cd] hover:border-[#3a7a5c]"
              : "border-[#ff5d5d]/40 bg-[#ff5d5d]/10 text-[#ff8a8a]"
          }`}
        >
          {soundOn ? <IconSound className="h-4 w-4" /> : <IconMuted className="h-4 w-4" />}
        </button>
        <button
          onClick={onRestart}
          disabled={restartDisabled}
          aria-label="Перезапустить"
          title="Перезапустить (R)"
          className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#23503c] bg-[#0f2b20] text-[#bfe3cd] transition-colors hover:border-[#3a7a5c] disabled:cursor-not-allowed disabled:opacity-35"
        >
          <IconRestart className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
