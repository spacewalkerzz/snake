import { DIFFICULTIES, OBSTACLE_MODES, type DifficultyKey, type GameMode, type ObstacleMode, type Status, type WorldConfig } from "../game/types";
import type { CampaignLevel } from "../game/campaign";
import { IconApple, IconChevron, IconCrown, IconFlag, IconFoe, IconPause, IconPlay, IconPortal, IconRestart, IconStar } from "./Icons";

function WorldToggle({
  on,
  onClick,
  icon,
  label,
  accent,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  accent: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`btn-press flex flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
        on ? "bg-[#123326]" : "border-[#23503c] bg-[#0f2b20]/80 hover:bg-[#123326]"
      }`}
      style={on ? { borderColor: accent } : undefined}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="shrink-0" style={{ color: on ? accent : "#6f9c86" }}>{icon}</span>
        <span className={`truncate text-[12px] font-extrabold ${on ? "text-[#eafff1]" : "text-[#8fb8a3]"}`}>{label}</span>
      </span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${on ? "" : "border-[#2b5a44] bg-[#0c2118]"}`}
        style={on ? { backgroundColor: accent, borderColor: accent } : undefined}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-[#eafff1] shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

export function DifficultyPicker({
  value,
  onChange,
  bests,
  compact,
}: {
  value: DifficultyKey;
  onChange: (k: DifficultyKey) => void;
  bests?: Record<DifficultyKey, number>;
  compact?: boolean;
}) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${compact ? "" : "w-full"}`} role="radiogroup" aria-label="Сложность">
      {DIFFICULTIES.map((d) => {
        const active = d.key === value;
        return (
          <button
            key={d.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(d.key)}
            className={`btn-press group relative rounded-xl border px-2 py-2.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
              active
                ? "border-[#b8f34e]/70 bg-[#b8f34e] text-[#0c2416] shadow-[0_8px_28px_-8px_rgba(184,243,78,0.5)]"
                : "border-[#23503c] bg-[#0f2b20]/80 text-[#bfe3cd] hover:border-[#3a7a5c] hover:bg-[#123326]"
            }`}
          >
            <span className="font-display block text-[11px] font-bold uppercase tracking-wide sm:text-xs">
              {d.label}
            </span>
            <span className={`mt-1 flex items-center justify-center gap-1 ${active ? "text-[#274d12]" : "text-[#6f9c86]"}`}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${
                    i < d.dots ? (active ? "bg-[#274d12]" : "bg-[#b8f34e]") : active ? "bg-[#274d12]/25" : "bg-[#2b5a44]"
                  }`}
                />
              ))}
              <span className="ml-1 text-[10px] font-bold">×{d.mult}</span>
            </span>
            {bests && (bests[d.key] ?? 0) > 0 && (
              <span
                className={`mt-1 block text-[10px] font-semibold ${active ? "text-[#274d12]" : "text-[#fbbf24]/90"}`}
              >
                рекорд {bests[d.key]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8fb8a3]">
      {children}
    </span>
  );
}

export function GameOverlay({
  status,
  score,
  best,
  isNewRecord,
  eaten,
  difficultyKey,
  bests,
  onDifficulty,
  onStart,
  onResume,
  onRestart,
  onMenu,
  onMainMenu,
  onLeaderboard,
  sdkOn,
  reviveAvailable,
  reviveBusy,
  onRevive,
  worldCfg,
  onWorldCfg,
  mode,
  level,
  hasNext,
  onLevelSelect,
  onRetryLevel,
  onNextLevel,
}: {
  status: Status;
  score: number;
  best: number;
  isNewRecord: boolean;
  eaten: number;
  difficultyKey: DifficultyKey;
  bests: Record<DifficultyKey, number>;
  onDifficulty: (k: DifficultyKey) => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onMainMenu: () => void;
  onLeaderboard: () => void;
  sdkOn: boolean;
  reviveAvailable: boolean;
  reviveBusy: boolean;
  onRevive: () => void;
  worldCfg: WorldConfig;
  onWorldCfg: (patch: Partial<WorldConfig>) => void;
  mode: GameMode;
  level: CampaignLevel | null;
  hasNext: boolean;
  onLevelSelect: () => void;
  onRetryLevel: () => void;
  onNextLevel: () => void;
}) {
  if (status === "running") return null;

  return (
    <div className="overlay-fade absolute inset-0 z-20 flex overflow-y-auto rounded-[22px] bg-[#06140e]/82 p-4 backdrop-blur-[3px]">
      {status === "idle" && mode === "custom" && (
        <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
          <button
            onClick={onMainMenu}
            className="btn-press rise-in mb-3 inline-flex items-center gap-1.5 rounded-lg border border-[#23503c] bg-[#0f2b20]/80 px-3 py-1.5 text-[11px] font-bold text-[#bfe3cd] hover:border-[#3a7a5c] hover:text-[#eafff1]"
          >
            <IconChevron direction="left" className="h-3.5 w-3.5" />
            В главное меню
          </button>
          <div className="rise-in mb-3 inline-flex items-center gap-2 rounded-full border border-[#fbbf24]/40 bg-[#fbbf24]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#fbbf24]">
            <IconApple className="h-3.5 w-3.5" />
            Аркадная классика
          </div>
          <h2 className="rise-in font-display text-4xl font-black leading-none tracking-tight text-[#eafff1] sm:text-5xl">
            ЗМЕЙ<span className="text-[#b8f34e]">КА</span>
          </h2>
          <p className="rise-in-1 mt-3 max-w-[300px] text-sm leading-relaxed text-[#9cc4ae]">
            Собирай яблоки, расти хвост и не врезайся в стены. Лови бонусы — золото, турбо,
            замедление, кристалл и щит: они исчезают за считанные секунды.
          </p>
          <div className="rise-in-2 mt-5 w-full">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#6f9c86]">Сложность</p>
            <DifficultyPicker value={difficultyKey} onChange={onDifficulty} bests={bests} />
          </div>
          <div className="rise-in-2 mt-4 w-full">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#6f9c86]">Препятствия</p>
            <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Препятствия">
              {OBSTACLE_MODES.map((m) => {
                const active = worldCfg.obstacleMode === m.key;
                return (
                  <button
                    key={m.key}
                    role="radio"
                    aria-checked={active}
                    onClick={() => onWorldCfg({ obstacleMode: m.key as ObstacleMode })}
                    className={`btn-press rounded-lg border px-1 py-2 font-display text-[10px] font-bold uppercase tracking-wide outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
                      active
                        ? "border-[#ff9f43]/70 bg-[#ff9f43] text-[#3a1c05] shadow-[0_6px_22px_-8px_rgba(255,159,67,0.55)]"
                        : "border-[#23503c] bg-[#0f2b20]/80 text-[#8fb8a3] hover:border-[#3a7a5c] hover:bg-[#123326]"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <WorldToggle
                on={worldCfg.enemiesOn}
                onClick={() => onWorldCfg({ enemiesOn: !worldCfg.enemiesOn })}
                icon={<IconFoe className="h-4 w-4" />}
                label="Враги-змейки"
                accent="#ff7a45"
              />
              <WorldToggle
                on={worldCfg.portalsOn}
                onClick={() => onWorldCfg({ portalsOn: !worldCfg.portalsOn })}
                icon={<IconPortal className="h-4 w-4" />}
                label="Порталы"
                accent="#a78bfa"
              />
            </div>
          </div>
          <button
            onClick={onStart}
            className="play-glow btn-press rise-in-3 mt-6 inline-flex w-full max-w-[260px] items-center justify-center gap-2.5 rounded-xl bg-[#b8f34e] px-8 py-4 font-display text-sm font-bold uppercase tracking-widest text-[#0c2416]"
          >
            <IconPlay className="h-4 w-4" />
            Играть
          </button>
          <button
            onClick={onLeaderboard}
            className="btn-press rise-in-3 mt-2.5 inline-flex w-full max-w-[260px] items-center justify-center gap-2 rounded-xl border border-[#fbbf24]/35 bg-[#2b2008]/40 px-6 py-3 font-display text-[11px] font-bold uppercase tracking-widest text-[#fbbf24] hover:bg-[#2b2008]/70"
          >
            <IconCrown className="h-4 w-4" />
            Таблица рекордов
          </button>
          <div className="rise-in-3 mt-5 hidden flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:flex">
            <Hint>
              <span className="kbd">↑</span>
              <span className="kbd">↓</span>
              <span className="kbd">←</span>
              <span className="kbd">→</span>
              движение
            </Hint>
            <Hint>
              <span className="kbd">Space</span> пауза
            </Hint>
            <Hint>
              <span className="kbd">R</span> заново
            </Hint>
          </div>
          <p className="rise-in-3 mt-4 text-[12px] font-medium text-[#6f9c86] sm:hidden">
            Свайпы по полю · клавиши-стрелки на клавиатуре
          </p>
        </div>
      )}

      {status === "idle" && mode === "campaign" && level && (
        <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
          <button
            onClick={onLevelSelect}
            className="btn-press rise-in mb-4 inline-flex items-center gap-1.5 rounded-lg border border-[#23503c] bg-[#0f2b20]/80 px-3 py-1.5 text-[11px] font-bold text-[#bfe3cd] hover:border-[#3a7a5c] hover:text-[#eafff1]"
          >
            <IconChevron direction="left" className="h-3.5 w-3.5" />
            К уровням
          </button>
          <p className="rise-in text-[11px] font-black uppercase tracking-[0.3em] text-[#fbbf24]">
            Уровень {level.id} из 10
          </p>
          <h2 className="rise-in font-display mt-2 text-3xl font-black uppercase leading-none tracking-tight text-[#eafff1] sm:text-4xl">
            {level.name}
          </h2>
          <p className="rise-in-1 mt-3 max-w-[300px] text-sm leading-relaxed text-[#9cc4ae]">{level.desc}</p>

          <div className="rise-in-2 mt-5 w-full rounded-xl border border-[#23503c] bg-[#0f2b20]/85 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f9c86]">Цель уровня</p>
            <p className="font-display mt-1 text-3xl font-black text-[#b8f34e]">{level.target} очков</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              {level.obstacleMode !== "none" && (
                <span className="rounded-md bg-[#16352a] px-2 py-1 text-[10px] font-black uppercase text-[#ff9f43]">
                  {level.obstacleMode === "stones" ? "Камни" : level.obstacleMode === "maze" ? "Лабиринт" : "Блоки"}
                </span>
              )}
              {level.portalsOn && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#16352a] px-2 py-1 text-[10px] font-black uppercase text-[#a78bfa]">
                  <IconPortal className="h-3 w-3" /> Порталы
                </span>
              )}
              {level.enemies > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#16352a] px-2 py-1 text-[10px] font-black uppercase text-[#ff7a45]">
                  <IconFoe className="h-3 w-3" /> Враги: {level.enemies}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onStart}
            className="play-glow btn-press rise-in-3 mt-5 inline-flex w-full max-w-[260px] items-center justify-center gap-2.5 rounded-xl bg-[#b8f34e] px-8 py-4 font-display text-sm font-bold uppercase tracking-widest text-[#0c2416]"
          >
            <IconPlay className="h-4 w-4" />
            Старт
          </button>
        </div>
      )}

      {status === "paused" && (
        <div className="m-auto flex w-full max-w-xs flex-col items-center text-center">
          <div className="rise-in flex h-14 w-14 items-center justify-center rounded-2xl border border-[#3a7a5c] bg-[#123326] text-[#b8f34e] shadow-[0_0_40px_-6px_rgba(184,243,78,0.45)]">
            <IconPause className="h-6 w-6" />
          </div>
          <h2 className="rise-in font-display mt-4 text-3xl font-black uppercase tracking-tight text-[#eafff1]">
            Пауза
          </h2>
          <p className="rise-in-1 mt-2 text-sm text-[#9cc4ae]">
            Змейка замерла. Счёт: <span className="font-bold text-[#b8f34e]">{score}</span>
          </p>
          <div className="rise-in-2 mt-6 flex w-full flex-col gap-2.5">
            <button
              onClick={onResume}
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl bg-[#b8f34e] px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#0c2416] shadow-[0_10px_30px_-8px_rgba(184,243,78,0.55)]"
            >
              <IconPlay className="h-4 w-4" />
              Продолжить
            </button>
            <button
              onClick={onRestart}
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl border border-[#3a7a5c] bg-[#0f2b20] px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#bfe3cd] hover:bg-[#143828]"
            >
              <IconRestart className="h-4 w-4" />
              {mode === "campaign" ? "Уровень заново" : "Заново"}
            </button>
            {mode === "campaign" && (
              <button
                onClick={onLevelSelect}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-xl border border-[#fbbf24]/35 bg-[#2b2008]/40 px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#fbbf24] hover:bg-[#2b2008]/70"
              >
                <IconFlag className="h-4 w-4" />
                К уровням
              </button>
            )}
            <button
              onClick={onMainMenu}
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2 font-display text-[10px] font-bold uppercase tracking-widest text-[#5f8a75] hover:text-[#8fb8a3]"
            >
              В главное меню
            </button>
          </div>
          <p className="rise-in-3 mt-4 hidden items-center gap-1.5 text-[12px] text-[#6f9c86] sm:inline-flex">
            <span className="kbd">Space</span> — вернуться в игру
          </p>
        </div>
      )}

      {status === "over" && (
        <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
          {mode === "custom" && isNewRecord && (
            <div className="ribbon-sway rise-in inline-flex items-center gap-2 rounded-lg border border-[#fbbf24]/60 bg-gradient-to-b from-[#fbbf24]/20 to-[#b47b12]/10 px-4 py-1.5">
              <IconCrown className="h-4 w-4 text-[#fbbf24]" />
              <span className="gold-shimmer font-display text-sm font-black uppercase tracking-[0.14em]">
                Новый рекорд!
              </span>
            </div>
          )}
          {!(mode === "custom" && isNewRecord) && (
            <div className="rise-in inline-flex items-center gap-2 rounded-full border border-[#ff5d5d]/40 bg-[#ff5d5d]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#ff8a8a]">
              {mode === "campaign" && level ? `Уровень ${level.id} · ${level.name}` : "Столкновение"}
            </div>
          )}
          <h2 className="rise-in font-display mt-3 text-3xl font-black uppercase leading-none tracking-tight text-[#eafff1] sm:text-4xl">
            {mode === "campaign" ? "Не вышло" : "Игра окончена"}
          </h2>
          <div className="rise-in-1 mt-5 grid w-full grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#23503c] bg-[#0f2b20]/85 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f9c86]">Счёт</p>
              <p className="font-display mt-1 text-3xl font-black text-[#b8f34e]">{score}</p>
            </div>
            {mode === "campaign" && level ? (
              <div className="rounded-xl border border-[#fbbf24]/30 bg-[#2b2008]/60 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b99448]">Цель</p>
                <p className="font-display mt-1 flex items-center gap-1.5 text-3xl font-black text-[#fbbf24]">
                  <IconStar className="h-5 w-5" />
                  {level.target}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#fbbf24]/30 bg-[#2b2008]/60 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b99448]">Рекорд</p>
                <p className="font-display mt-1 flex items-center gap-1.5 text-3xl font-black text-[#fbbf24]">
                  <IconCrown className="h-5 w-5" />
                  {best}
                </p>
              </div>
            )}
          </div>
          {mode === "campaign" && level && (
            <div className="rise-in-1 mt-3 w-full">
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#23503c] bg-[#0c2118]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#f5a623] to-[#fbbf24] transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (score / level.target) * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] font-bold text-[#b99448]">
                до цели не хватило {Math.max(0, level.target - score)} очков
              </p>
            </div>
          )}
          <p className="rise-in-2 mt-3 text-sm text-[#9cc4ae]">
            Съедено яблок: <span className="font-bold text-[#ff8a7a]">{eaten}</span>
          </p>
          {sdkOn && reviveAvailable && (
            <button
              onClick={onRevive}
              disabled={reviveBusy}
              className={`play-glow btn-press rise-in-2 mt-5 flex w-full flex-col items-center justify-center rounded-xl bg-gradient-to-b from-[#ffd166] to-[#f5a623] px-6 py-3 text-[#3a2503] ${
                reviveBusy ? "cursor-wait opacity-80" : ""
              }`}
            >
              <span className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-widest">
                {reviveBusy ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3a2503]/30 border-t-[#3a2503]" />
                    Загружаем…
                  </>
                ) : (
                  <>
                    <IconPlay className="h-4 w-4" />
                    {mode === "campaign" ? "Продолжить уровень" : "Продолжить игру"}
                  </>
                )}
              </span>
              <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">
                короткий ролик · 1 раз за попытку
              </span>
            </button>
          )}
          <div className="rise-in-2 mt-5 flex w-full flex-col gap-2.5 sm:flex-row">
            <button
              onClick={mode === "campaign" ? onRetryLevel : onRestart}
              className="play-glow btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#b8f34e] px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#0c2416]"
            >
              <IconRestart className="h-4 w-4" />
              {mode === "campaign" ? "Повторить" : "Ещё раз"}
            </button>
            {mode === "campaign" ? (
              <button
                onClick={onLevelSelect}
                className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#fbbf24]/35 bg-[#2b2008]/40 px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#fbbf24] hover:bg-[#2b2008]/70"
              >
                <IconFlag className="h-4 w-4" />
                К уровням
              </button>
            ) : (
              <button
                onClick={onMenu}
                className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#3a7a5c] bg-[#0f2b20] px-6 py-3.5 font-display text-xs font-bold uppercase tracking-widest text-[#bfe3cd] hover:bg-[#143828]"
              >
                Настройки
              </button>
            )}
          </div>
          <button
            onClick={onMainMenu}
            className="btn-press rise-in-2 mt-2.5 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2 font-display text-[10px] font-bold uppercase tracking-widest text-[#5f8a75] hover:text-[#8fb8a3]"
          >
            В главное меню
          </button>
          <p className="rise-in-3 mt-3 hidden items-center gap-1.5 text-[12px] text-[#6f9c86] sm:inline-flex">
            <span className="kbd">Enter</span> — сыграть ещё раз
          </p>
        </div>
      )}

      {status === "won" && level && (
        <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
          <div className="ribbon-sway rise-in inline-flex items-center gap-2 rounded-lg border border-[#fbbf24]/60 bg-gradient-to-b from-[#fbbf24]/20 to-[#b47b12]/10 px-4 py-1.5">
            <IconStar className="h-4 w-4 text-[#fbbf24]" />
            <span className="gold-shimmer font-display text-sm font-black uppercase tracking-[0.14em]">
              Уровень пройден!
            </span>
          </div>
          <h2 className="rise-in font-display mt-3 text-3xl font-black uppercase leading-none tracking-tight text-[#eafff1] sm:text-4xl">
            {level.name}
          </h2>
          <p className="rise-in-1 mt-2 text-[11px] font-black uppercase tracking-[0.3em] text-[#fbbf24]">
            Уровень {level.id} из 10
          </p>
          <div className="rise-in-1 mt-5 grid w-full grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#23503c] bg-[#0f2b20]/85 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f9c86]">Счёт</p>
              <p className="font-display mt-1 text-3xl font-black text-[#b8f34e]">{score}</p>
            </div>
            <div className="rounded-xl border border-[#fbbf24]/30 bg-[#2b2008]/60 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b99448]">Яблок</p>
              <p className="font-display mt-1 flex items-center gap-1.5 text-3xl font-black text-[#ff8a7a]">
                <IconApple className="h-5 w-5" />
                {eaten}
              </p>
            </div>
          </div>
          <div className="rise-in-2 mt-5 flex w-full flex-col gap-2.5">
            {hasNext ? (
              <button
                onClick={onNextLevel}
                className="play-glow btn-press inline-flex items-center justify-center gap-2 rounded-xl bg-[#b8f34e] px-6 py-4 font-display text-sm font-bold uppercase tracking-widest text-[#0c2416]"
              >
                Следующий уровень
                <IconChevron direction="right" className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={onLevelSelect}
                className="play-glow btn-press inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#fde68a] to-[#fbbf24] px-6 py-4 font-display text-sm font-bold uppercase tracking-widest text-[#3d2b00]"
              >
                <IconStar className="h-4 w-4" />
                Кампания пройдена!
              </button>
            )}
            <button
              onClick={onRetryLevel}
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl border border-[#3a7a5c] bg-[#0f2b20] px-6 py-3 font-display text-xs font-bold uppercase tracking-widest text-[#bfe3cd] hover:bg-[#143828]"
            >
              <IconRestart className="h-4 w-4" />
              Переиграть — улучшить счёт
            </button>
            <button
              onClick={onLevelSelect}
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl border border-[#fbbf24]/35 bg-[#2b2008]/40 px-6 py-3 font-display text-xs font-bold uppercase tracking-widest text-[#fbbf24] hover:bg-[#2b2008]/70"
            >
              <IconFlag className="h-4 w-4" />
              К уровням
            </button>
          </div>
          <button
            onClick={onMainMenu}
            className="btn-press rise-in-3 mt-2.5 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2 font-display text-[10px] font-bold uppercase tracking-widest text-[#5f8a75] hover:text-[#8fb8a3]"
          >
            В главное меню
          </button>
        </div>
      )}
    </div>
  );
}
