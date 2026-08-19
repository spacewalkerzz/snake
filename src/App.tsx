import { useEffect, useState } from "react";
import { useSnakeGame } from "./hooks/useSnakeGame";
import { CAMPAIGN_LEVELS } from "./game/campaign";
import { HUD } from "./components/HUD";
import { GameOverlay } from "./components/Overlays";
import { BonusLegend, ControlsCard, PanelHeading } from "./components/SidePanel";
import { DPad } from "./components/DPad";
import { EffectsBar } from "./components/EffectsBar";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { MainMenu } from "./components/MainMenu";
import { CampaignSelect } from "./components/CampaignSelect";
import { IconCrown, IconGoldApple, IconHand, IconKeyboard, IconSnakeMark } from "./components/Icons";

const FIREFLIES = [
  { left: "8%", top: "22%", size: 5, color: "#b8f34e", dur: 11, dx: "52px", dy: "-80px", op: 0.5, delay: 0 },
  { left: "16%", top: "68%", size: 4, color: "#4ade80", dur: 14, dx: "70px", dy: "-60px", op: 0.4, delay: 2 },
  { left: "28%", top: "40%", size: 3, color: "#fbbf24", dur: 9, dx: "-40px", dy: "-90px", op: 0.45, delay: 4 },
  { left: "72%", top: "18%", size: 4, color: "#b8f34e", dur: 13, dx: "-60px", dy: "70px", op: 0.5, delay: 1 },
  { left: "86%", top: "52%", size: 5, color: "#4ade80", dur: 10, dx: "-50px", dy: "-70px", op: 0.4, delay: 3 },
  { left: "62%", top: "78%", size: 3, color: "#fbbf24", dur: 12, dx: "46px", dy: "-84px", op: 0.5, delay: 5 },
  { left: "44%", top: "12%", size: 3, color: "#8be448", dur: 15, dx: "60px", dy: "60px", op: 0.35, delay: 2.5 },
];

export default function App() {
  const game = useSnakeGame();
  const [coarse, setCoarse] = useState(false);
  const [lbOpen, setLbOpen] = useState(false);
  const [screen, setScreen] = useState<"menu" | "game" | "campaign">("menu");

  // выход в главное меню: сбрасываем забег и возвращаемся к выбору режима
  const goMainMenu = () => {
    game.toMenu();
    setScreen("menu");
  };

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const apply = () => setCoarse(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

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

      <div
        className={`relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-8 pt-5 sm:px-6 ${
          screen !== "game" ? "hidden" : ""
        }`}
      >
        {/* шапка */}
        <header className="mb-5 flex items-center gap-3">
          <a href="#" className="logo-wiggle shrink-0" onClick={(e) => e.preventDefault()} aria-label="Змейка">
            <IconSnakeMark className="h-11 w-11" />
          </a>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-black uppercase leading-none tracking-tight text-[#eafff1]">
              Змей<span className="text-[#b8f34e]">ка</span>
            </h1>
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
                <EffectsBar effects={game.effectsUi} />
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
                  onMainMenu={goMainMenu}
                  onLeaderboard={() => setLbOpen(true)}
                  sdkOn={game.sdkOn}
                  reviveAvailable={game.reviveAvailable}
                  reviveBusy={game.reviveBusy}
                  onRevive={game.requestRevive}
                  worldCfg={game.worldCfg}
                  onWorldCfg={game.applyWorldCfg}
                  mode={game.mode}
                  level={game.campaignLevel}
                  hasNext={game.campaignLevel ? game.campaignLevel.id < CAMPAIGN_LEVELS.length : false}
                  onLevelSelect={() => {
                    game.toLevelSelect();
                    setScreen("campaign");
                  }}
                  onRetryLevel={game.retryLevel}
                  onNextLevel={game.nextLevel}
                />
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
              <PanelHeading icon={<IconGoldApple className="h-4 w-4" />}>Бонусы</PanelHeading>
              <BonusLegend />
            </div>
          </aside>
        </main>

      </div>

      {lbOpen && <LeaderboardModal onClose={() => setLbOpen(false)} />}

      {/* главный стартовый экран */}
      {screen === "menu" && (
        <MainMenu
          onCustom={() => {
            game.enterCustom();
            setScreen("game");
          }}
          onCampaign={() => setScreen("campaign")}
          soundOn={game.soundOn}
          onToggleSound={game.toggleSound}
        />
      )}

      {/* выбор уровня кампании */}
      {screen === "campaign" && (
        <CampaignSelect
          progress={game.campaignProgress}
          onPickLevel={(id) => {
            game.startCampaignLevel(id);
            setScreen("game");
          }}
          onBack={() => setScreen("menu")}
        />
      )}
    </div>
  );
}
