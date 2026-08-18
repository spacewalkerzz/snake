import { useEffect, useMemo, useState } from "react";
import { useSnakeGame } from "./hooks/useSnakeGame";
import { HUD } from "./components/HUD";
import { GameOverlay } from "./components/Overlays";
import { ControlsCard, DifficultyList, PanelHeading, SessionCard } from "./components/SidePanel";
import { DPad } from "./components/DPad";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { IconApple, IconCrown, IconHand, IconKeyboard, IconSnakeMark } from "./components/Icons";

const FIREFLIES = [
  { left: "8%", top: "22%", size: 5, color: "#b8f34e", dur: 11, dx: "52px", dy: "-80px", op: 0.5, delay: 0 },
  { left: "16%", top: "68%", size: 4, color: "#4ade80", dur: 14, dx: "70px", dy: "-60px", op: 0.4, delay: 2 },
  { left: "28%", top: "40%", size: 3, color: "#fbbf24", dur: 9, dx: "-40px", dy: "-90px", op: 0.45, delay: 4 },
  { left: "72%", top: "18%", size: 4, color: "#b8f34e", dur: 13, dx: "-60px", dy: "70px", op: 0.5, delay: 1 },
  { left: "86%", top: "52%", size: 5, color: "#4ade80", dur: 10, dx: "-50px", dy: "-70px", op: 0.4, delay: 3 },
  { left: "62%", top: "78%", size: 3, color: "#fbbf24", dur: 12, dx: "46px", dy: "-84px", op: 0.5, delay: 5 },
  { left: "44%", top: "12%", size: 3, color: "#8be448", dur: 15, dx: "60px", dy: "60px", op: 0.35, delay: 2.5 },
];

const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  idle: { label: "Готово к старту", dot: "bg-[#6f9c86]", text: "text-[#8fb8a3]" },
  running: { label: "В игре", dot: "bg-[#b8f34e] animate-pulse", text: "text-[#b8f34e]" },
  paused: { label: "Пауза", dot: "bg-[#fbbf24]", text: "text-[#fbbf24]" },
  over: { label: "Раунд завершён", dot: "bg-[#ff5d5d]", text: "text-[#ff8a8a]" },
};

export default function App() {
  const game = useSnakeGame();
  const [coarse, setCoarse] = useState(false);
  const [lbOpen, setLbOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const apply = () => setCoarse(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const hint = useMemo(() => {
    switch (game.status) {
      case "idle":
        return coarse ? "Выберите сложность и нажмите «Играть»" : "Выберите сложность и нажмите Enter";
      case "running":
        return coarse ? "Свайпы по полю управляют змейкой" : "Стрелки / WASD — движение · Space — пауза · R — заново";
      case "paused":
        return coarse ? "Коснитесь поля, чтобы продолжить" : "Space или Esc — вернуться в игру";
      case "over":
        return coarse ? "Коснитесь поля для реванша" : "Enter — реванш · R — заново";
    }
  }, [game.status, coarse]);

  const meta = STATUS_META[game.status];

  return (
    <div className="relative min-h-screen">
      {/* сцена */}
      <div className="scene-bg" aria-hidden>
        <div className="scene-grid" />
        <div className="scene-noise" />
        {FIREFLIES.map((f, i) => (
          <span
            key={i}
            className="firefly"
            style={{
              left: f.left,
              top: f.top,
              width: f.size,
              height: f.size,
              background: f.color,
              boxShadow: `0 0 ${f.size * 3}px ${f.color}`,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
              ["--fly-dx" as string]: f.dx,
              ["--fly-dy" as string]: f.dy,
              ["--fly-op" as string]: f.op,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-8 pt-5 sm:px-6">
        {/* шапка */}
        <header className="mb-5 flex items-center gap-3">
          <a href="#" className="logo-wiggle shrink-0" onClick={(e) => e.preventDefault()} aria-label="Змейка">
            <IconSnakeMark className="h-11 w-11" />
          </a>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-black uppercase leading-none tracking-tight text-[#eafff1]">
              Змей<span className="text-[#b8f34e]">ка</span>
            </h1>
            <p className="mt-1 truncate text-[11px] font-semibold uppercase tracking-[0.24em] text-[#5f8a75]">
              неоновая аркада
            </p>
          </div>
          <div className="ml-auto hidden items-center gap-2 rounded-xl border border-[#fbbf24]/25 bg-[#2b2008]/50 px-3.5 py-2 sm:flex">
            <IconCrown className="h-4 w-4 text-[#fbbf24]" />
            <div className="leading-tight">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#b99448]">Рекорд · {game.difficulty.label}</p>
              <p className="font-display text-sm font-black text-[#fbbf24]">{game.best}</p>
            </div>
          </div>
        </header>

        {/* основная сетка */}
        <main className="grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* игровая колонка */}
          <section className="flex flex-col">
            <div className="board-frame rounded-[26px] p-3 sm:p-4">
              <HUD
                score={game.score}
                best={game.best}
                len={game.len}
                eaten={game.eaten}
                difficulty={game.difficulty}
                status={game.status}
                soundOn={game.soundOn}
                onTogglePause={game.togglePause}
                onToggleSound={game.toggleSound}
                onRestart={game.restart}
              />

              <div
                ref={game.boardWrapRef}
                onContextMenu={(e) => e.preventDefault()}
                className="board-touch relative mt-3 aspect-square w-full overflow-hidden rounded-[22px] border border-[#1b3a2b] bg-[#0a1f17] shadow-[inset_0_0_60px_rgba(0,0,0,0.5)]"
              >
                <canvas ref={game.canvasRef} className="absolute inset-0 h-full w-full" />
                <GameOverlay
                  status={game.status}
                  score={game.score}
                  best={game.best}
                  isNewRecord={game.isNewRecord}
                  eaten={game.eaten}
                  difficultyKey={game.difficultyKey}
                  bests={game.bests}
                  onDifficulty={game.setDifficulty}
                  onStart={game.start}
                  onResume={game.togglePause}
                  onRestart={game.restart}
                  onMenu={game.toMenu}
                  onLeaderboard={() => setLbOpen(true)}
                  sdkOn={game.sdkOn}
                  reviveAvailable={game.reviveAvailable}
                  reviveBusy={game.reviveBusy}
                  onRevive={game.requestRevive}
                />
              </div>

              {/* нижняя строка */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className={`inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider ${meta.text}`}>
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                <span className="ml-auto text-[12px] font-medium text-[#5f8a75]">{hint}</span>
              </div>
            </div>

            {/* сенсорный D-pad */}
            {coarse && (
              <div className="mt-4 lg:hidden">
                <DPad status={game.status} onDir={game.steer} onPause={game.togglePause} />
              </div>
            )}
          </section>

          {/* боковая панель */}
          <aside className="flex flex-col gap-4">
            <div className="panel rounded-2xl p-4">
              <PanelHeading icon={<IconApple className="h-4 w-4" />}>Сложность</PanelHeading>
              <DifficultyList value={game.difficultyKey} onChange={game.setDifficulty} bests={game.bests} />
            </div>

            <div className="panel rounded-2xl p-4">
              <PanelHeading icon={<IconKeyboard className="h-4 w-4" />}>Управление</PanelHeading>
              {coarse ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#23503c] bg-[#0f2b20] text-[#8be448]">
                    <IconHand className="h-4 w-4" />
                  </span>
                  <p className="text-[13px] leading-relaxed text-[#9cc4ae]">
                    Свайп в любую сторону — поворот змейки. Быстрый тап по полю — старт, пауза или реванш.
                    Кнопки-стрелки под полем продублируют свайпы.
                  </p>
                </div>
              ) : (
                <ControlsCard />
              )}
            </div>

            <div className="panel rounded-2xl p-4">
              <PanelHeading icon={<IconCrown className="h-4 w-4" />}>Сессия</PanelHeading>
              <SessionCard stats={game.stats} />
              <p className="mt-3 text-[11px] leading-relaxed text-[#5f8a75]">
                Рекорды каждого режима хранятся в этом браузере — никто не побьёт их без вашего ведома.
              </p>
            </div>
          </aside>
        </main>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] font-medium text-[#4c7561]">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-1.5 w-1.5 rounded-full ${game.sdkOn ? "bg-[#b8f34e] shadow-[0_0_8px_#b8f34e]" : "bg-[#5f8a75]"}`}
            />
            {game.sdkOn ? "Yandex Games SDK подключен" : "Локальный режим · совместимо с Яндекс Играми"}
          </span>
          <span className="font-display uppercase tracking-[0.2em]">
            {game.difficulty.label} · ×{game.difficulty.mult} очков за яблоко
          </span>
        </footer>
      </div>

      {lbOpen && <LeaderboardModal onClose={() => setLbOpen(false)} />}
    </div>
  );
}
