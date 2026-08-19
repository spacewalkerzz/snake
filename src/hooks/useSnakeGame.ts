import { useCallback, useEffect, useRef, useState } from "react";
import {
  BASE_POINTS,
  BONUS_DEFS,
  BONUS_DROP_CHANCE,
  COLS,
  ROWS,
  SLOW_FACTOR,
  SPEED_FACTOR,
  difficultyOf,
  tickFor,
  type BonusKind,
  type Difficulty,
  type DifficultyKey,
  type EffectKind,
  type GameMode,
  type ObstacleMode,
  type Status,
  type Vec,
  type WorldConfig,
} from "../game/types";
import {
  CAMPAIGN_LEVELS,
  levelById,
  loadCampaignProgress,
  nextLevelOf,
  saveCampaignProgress,
  type CampaignLevel,
  type CampaignProgress,
} from "../game/campaign";
import { sfx } from "../game/sound";
import {
  cloudGet,
  cloudSave,
  gameplayStart,
  gameplayStop,
  initYaSdk,
  loadingReady,
  showInterstitial,
  showRewarded,
  submitScore,
} from "../game/yandex";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface FloatText {
  x: number;
  y: number;
  life: number;
  max: number;
  text: string;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  t: number;
}

interface Engine {
  snake: Vec[];
  /** след головы: клетки, которые голова уже прошла (P[0] — самая свежая) */
  path: Vec[];
  dir: Vec;
  queue: Vec[];
  food: Vec;
  acc: number;
  tick: number;
  status: Status;
  score: number;
  eaten: number;
  particles: Particle[];
  floats: FloatText[];
  rings: Ring[];
  shake: number;
  flash: number;
  pw: number;
  dpr: number;
  bonuses: BonusItem[];
  effects: ActiveEffect[];
  uiAcc: number;
  blocked: Set<string>;
  blockedCells: Vec[];
  obstacleStyle: "stone" | "maze" | null;
  patrol: Set<string>;
  movers: Mover[];
  portal: { a: Vec; b: Vec } | null;
  enemies: Enemy[];
}

interface BonusItem {
  kind: BonusKind;
  x: number;
  y: number;
  ttl: number;
  total: number;
}

interface ActiveEffect {
  kind: EffectKind;
  ttl: number;
  total: number;
}

const EAT_COLORS = ["#ffd166", "#ff6b6b", "#b8f34e", "#4ade80"];
const DIE_COLORS = ["#ff5d5d", "#ffd166", "#b8f34e", "#f97316"];

function speedFactor(effects: ActiveEffect[]): number {
  let f = 1;
  for (const e of effects) {
    if (e.kind === "speed") f *= SPEED_FACTOR;
    else if (e.kind === "slow") f *= SLOW_FACTOR;
  }
  return f;
}

const hasShield = (effects: ActiveEffect[]) => effects.some((e) => e.kind === "shield");

/* ---------- препятствия, порталы, враги ---------- */

interface Mover {
  cells: Vec[];
  i: number;
  d: 1 | -1;
}

interface Enemy {
  cells: Vec[];
  path: Vec[];
  dir: Vec;
  dead: boolean;
  respawnIn: number;
}

const DIRS: Vec[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

const cellKey = (x: number, y: number) => `${x},${y}`;

function mazeCells(): Vec[] {
  const cells: Vec[] = [];
  const h = (y: number, x0: number, x1: number) => {
    for (let x = x0; x <= x1; x++) cells.push({ x, y });
  };
  const v = (x: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++) cells.push({ x, y });
  };
  h(4, 3, 9);
  h(4, 16, 22);
  h(21, 3, 9);
  h(21, 16, 22);
  v(4, 7, 11);
  v(4, 14, 18);
  v(21, 7, 11);
  v(21, 14, 18);
  h(8, 10, 15);
  h(17, 10, 15);
  v(13, 10, 15);
  v(13, 1, 2);
  v(13, 23, 24);
  return cells;
}

function moverDefs(): Vec[][] {
  const h = (y: number, x0: number, x1: number) => {
    const arr: Vec[] = [];
    for (let x = x0; x <= x1; x++) arr.push({ x, y });
    return arr;
  };
  const v = (x: number, y0: number, y1: number) => {
    const arr: Vec[] = [];
    for (let y = y0; y <= y1; y++) arr.push({ x, y });
    return arr;
  };
  return [h(6, 3, 22), h(19, 3, 22), v(13, 7, 18)];
}

interface WorldLike {
  blocked: Set<string>;
  patrol: Set<string>;
  movers: Mover[];
  portal: { a: Vec; b: Vec } | null;
  enemies: Enemy[];
  snake: Vec[];
  food: Vec;
}

const moverAt = (s: WorldLike, x: number, y: number) =>
  s.movers.some((m) => m.cells[m.i].x === x && m.cells[m.i].y === y);

function portalTarget(s: WorldLike, x: number, y: number): Vec | null {
  if (!s.portal) return null;
  const { a, b } = s.portal;
  if (a.x === x && a.y === y) return b;
  if (b.x === x && b.y === y) return a;
  return null;
}

const inSpawnBox = (x: number, y: number) => x >= 1 && x <= 8 && y >= 9 && y <= 16;

function cellTaken(s: WorldLike, x: number, y: number) {
  return (
    s.blocked.has(cellKey(x, y)) ||
    s.patrol.has(cellKey(x, y)) ||
    (s.portal !== null &&
      ((s.portal.a.x === x && s.portal.a.y === y) || (s.portal.b.x === x && s.portal.b.y === y))) ||
    s.enemies.some((e) => !e.dead && e.cells.some((c) => c.x === x && c.y === y)) ||
    s.snake.some((c) => c.x === x && c.y === y)
  );
}

/** ИИ врага: жадно к еде, но смотрит на свободу манёвра */
function aiChoose(s: WorldLike, e: Enemy): Vec | null {
  const opts = DIRS.filter((d) => e.cells.length < 2 || !(d.x === -e.dir.x && d.y === -e.dir.y));
  let best: Vec | null = null;
  let bestScore = -Infinity;
  for (const d of opts) {
    let nx = e.cells[0].x + d.x;
    let ny = e.cells[0].y + d.y;
    const tp = portalTarget(s, nx, ny);
    if (tp) {
      nx = tp.x;
      ny = tp.y;
    }
    let score: number;
    const deadly =
      nx < 0 ||
      ny < 0 ||
      nx >= COLS ||
      ny >= ROWS ||
      s.blocked.has(cellKey(nx, ny)) ||
      moverAt(s, nx, ny) ||
      s.enemies.some((o) => o !== e && !o.dead && o.cells.some((c) => c.x === nx && c.y === ny)) ||
      e.cells.some((c) => c.x === nx && c.y === ny) ||
      s.snake.some((c) => c.x === nx && c.y === ny);
    if (deadly) {
      score = -1e6 + Math.random();
    } else {
      const dist = Math.abs(nx - s.food.x) + Math.abs(ny - s.food.y);
      let open = 0;
      for (const d2 of DIRS) {
        const x2 = nx + d2.x;
        const y2 = ny + d2.y;
        if (x2 < 0 || y2 < 0 || x2 >= COLS || y2 >= ROWS) continue;
        if (s.blocked.has(cellKey(x2, y2)) || moverAt(s, x2, y2)) continue;
        open++;
      }
      score =
        -dist * 2 +
        open * 2.6 +
        (d.x === e.dir.x && d.y === e.dir.y ? 1.3 : 0) +
        Math.random() * 1.8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return bestScore < -1e5 ? null : best;
}

/** ищет свободный горизонтальный коридор ≥5 клеток вдали от игрока */
function findEnemyRun(s: WorldLike): Vec[] | null {
  const head = s.snake[0] ?? { x: 5, y: 10 };
  const candidates: Vec[][] = [];
  for (let y = 0; y < ROWS; y++) {
    let run: Vec[] = [];
    for (let x = 0; x <= COLS; x++) {
      const free = x < COLS && !cellTaken(s, x, y);
      if (free) run.push({ x, y });
      if (!free || x === COLS) {
        if (run.length >= 6) {
          const start = run[0];
          const dist = Math.abs(start.x + 2 - head.x) + Math.abs(start.y - head.y);
          if (dist >= 8) candidates.push(run);
        }
        run = [];
      }
    }
  }
  if (!candidates.length) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function spawnEnemyAt(s: WorldLike, e: Enemy): boolean {
  const run = findEnemyRun(s);
  if (!run) return false;
  const cells = run.slice(0, 4).map((p) => ({ ...p }));
  e.cells = cells;
  e.path = cells.map((p) => ({ ...p }));
  e.dir = { x: 1, y: 0 };
  e.dead = false;
  return true;
}

function burstInto(s: { particles: Particle[] }, cx: number, cy: number, colors: string[], count: number, power: number) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = (0.4 + Math.random() * 0.9) * power;
    s.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: 1,
      max: 0.5 + Math.random() * 0.5,
      size: 2 + Math.random() * 3.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function loadBest(key: DifficultyKey): number {
  try {
    return Number(localStorage.getItem(`snake.best.${key}`)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key: DifficultyKey, v: number) {
  try {
    localStorage.setItem(`snake.best.${key}`, String(v));
  } catch {
    /* приватный режим — не страшно */
  }
}

function loadSoundPref(): boolean {
  try {
    return localStorage.getItem("snake.sound") !== "0";
  } catch {
    return true;
  }
}

export function useSnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);

  const g = useRef<Engine>({
    snake: [],
    path: [],
    dir: { x: 1, y: 0 },
    queue: [],
    food: { x: 15, y: 10 },
    acc: 0,
    tick: 120,
    status: "idle",
    score: 0,
    eaten: 0,
    particles: [],
    floats: [],
    rings: [],
    shake: 0,
    flash: 0,
    pw: 0,
    dpr: 1,
    bonuses: [],
    effects: [],
    uiAcc: 0,
    blocked: new Set(),
    blockedCells: [],
    obstacleStyle: null,
    patrol: new Set(),
    movers: [],
    portal: null,
    enemies: [],
  });

  /* ---------- настройки мира (препятствия, враги, порталы) ---------- */

  const [worldCfg, setWorldCfgState] = useState<WorldConfig>(() => {
    try {
      const raw = localStorage.getItem("snake.world");
      if (raw) {
        const p = JSON.parse(raw) as Partial<WorldConfig>;
        return {
          obstacleMode:
            p.obstacleMode && ["none", "stones", "maze", "movers"].includes(p.obstacleMode)
              ? (p.obstacleMode as ObstacleMode)
              : "none",
          enemiesOn: p.enemiesOn === true,
          portalsOn: p.portalsOn === true,
        };
      }
    } catch { /* noop */ }
    return { obstacleMode: "none", enemiesOn: false, portalsOn: false };
  });
  const worldCfgRef = useRef(worldCfg);

  const applyWorldCfg = useCallback((patch: Partial<WorldConfig>) => {
    const next = { ...worldCfgRef.current, ...patch };
    worldCfgRef.current = next;
    setWorldCfgState(next);
    try {
      localStorage.setItem("snake.world", JSON.stringify(next));
    } catch { /* noop */ }
    if (g.current.status === "idle") resetFieldRef.current();
  }, []);

  const resetFieldRef = useRef<() => void>(() => undefined);

  const [difficultyKey, setDifficultyKey] = useState<DifficultyKey>(() => {
    try {
      const k = localStorage.getItem("snake.difficulty") as DifficultyKey | null;
      if (k && ["easy", "medium", "hard"].includes(k)) return k;
    } catch { /* noop */ }
    return "medium";
  });
  const diffRef = useRef<Difficulty>(difficultyOf(difficultyKey));

  const [status, setStatus] = useState<Status>("idle");
  const [score, setScore] = useState(0);
  const [eaten, setEaten] = useState(0);
  const [len, setLen] = useState(3);
  const [best, setBest] = useState(() => loadBest(difficultyKey));
  const bestRef = useRef(best);
  const [bests, setBests] = useState<Record<DifficultyKey, number>>(() => ({
    easy: loadBest("easy"),
    medium: loadBest("medium"),
    hard: loadBest("hard"),
  }));
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [soundOn, setSoundOn] = useState(loadSoundPref);
  const [effectsUi, setEffectsUi] = useState<{ kind: EffectKind; ttl: number; total: number }[]>([]);
  const lastEffectsKeyRef = useRef("");

  /* ---------- режимы: кастом и кампания ---------- */

  const [mode, setMode] = useState<GameMode>("custom");
  const [campaignLevel, setCampaignLevel] = useState<CampaignLevel | null>(null);
  const [campaignProgress, setCampaignProgress] = useState<CampaignProgress>(loadCampaignProgress);
  const modeRef = useRef<GameMode>("custom");
  const levelRef = useRef<CampaignLevel | null>(null);

  // множитель очков: в кампании он всегда ×1 (цели уровней уже откалиброваны)
  const activeMult = useCallback(
    () => (modeRef.current === "campaign" ? 1 : diffRef.current.mult),
    []
  );

  /* ---------- интеграция с игровой платформой ---------- */

  const [sdkOn, setSdkOn] = useState(false);
  const [reviveAvailable, setReviveAvailable] = useState(false);
  const [reviveBusy, setReviveBusy] = useState(false);
  const bestsRef = useRef(bests);
  const completedRef = useRef(0); // счётчик завершённых забегов для полноэкранной рекламы

  useEffect(() => {
    sfx.setEnabled(soundOn);
    try {
      localStorage.setItem("snake.sound", soundOn ? "1" : "0");
    } catch { /* noop */ }
  }, [soundOn]);

  useEffect(() => {
    bestsRef.current = bests;
  }, [bests]);

  // Инициализация SDK, сигнал «игра готова», слияние облачного сохранения
  useEffect(() => {
    let alive = true;
    void initYaSdk().then((ok) => {
      if (!alive) return;
      setSdkOn(ok);
      if (!ok) return;
      loadingReady();
      void cloudGet().then((cloud) => {
        if (!alive || !cloud) return;
        // рекорды кастома
        if (cloud.bests) {
          const merged = { ...bestsRef.current };
          (Object.keys(merged) as DifficultyKey[]).forEach((k) => {
            merged[k] = Math.max(merged[k], Number(cloud.bests![k]) || 0);
            saveBest(k, merged[k]);
          });
          bestsRef.current = merged;
          setBests(merged);
          bestRef.current = merged[diffRef.current.key];
          setBest(bestRef.current);
        }
        // прогресс кампании
        if (cloud.campaign) {
          const local = loadCampaignProgress();
          const cm = { ...local };
          cm.unlocked = Math.max(cm.unlocked, Number(cloud.campaign.unlocked) || 1);
          const cloudBest = cloud.campaign.best ?? {};
          for (const [k, v] of Object.entries(cloudBest)) {
            const id = Number(k);
            if (Number.isFinite(id)) {
              cm.best[id] = Math.max(cm.best[id] ?? 0, Number(v) || 0);
            }
          }
          saveCampaignProgress(cm);
          setCampaignProgress(cm);
        }
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  // Сигналы начала/конца геймплея (платформа не показывает рекламу поверх игры)
  useEffect(() => {
    if (status === "running") gameplayStart();
    else gameplayStop();
  }, [status]);

  useEffect(() => () => gameplayStop(), []);

  /* ---------- helpers ---------- */

  const placeFood = useCallback(() => {
    const s = g.current;
    const free: Vec[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (!cellTaken(s, x, y)) free.push({ x, y });
    s.food = free.length
      ? free[Math.floor(Math.random() * free.length)]
      : { x: 0, y: 0 };
  }, []);

  /** собирает мир по настройкам: препятствия, порталы, враги */
  const buildWorld = useCallback((cfg: WorldConfig, enemyCount?: number) => {
    const s = g.current;
    s.blocked = new Set();
    s.blockedCells = [];
    s.obstacleStyle = null;
    s.patrol = new Set();
    s.movers = [];
    s.portal = null;
    s.enemies = [];
    const addBlock = (x: number, y: number) => {
      const k = cellKey(x, y);
      if (!s.blocked.has(k)) {
        s.blocked.add(k);
        s.blockedCells.push({ x, y });
      }
    };
    if (cfg.obstacleMode === "stones") {
      s.obstacleStyle = "stone";
      let placed = 0;
      let tries = 0;
      while (placed < 16 && tries < 800) {
        tries++;
        const x = 1 + Math.floor(Math.random() * (COLS - 2));
        const y = 1 + Math.floor(Math.random() * (ROWS - 2));
        if (inSpawnBox(x, y)) continue;
        if (s.blocked.has(cellKey(x, y))) continue;
        if (s.blockedCells.some((c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1)) continue;
        addBlock(x, y);
        placed++;
      }
    } else if (cfg.obstacleMode === "maze") {
      s.obstacleStyle = "maze";
      for (const c of mazeCells()) addBlock(c.x, c.y);
    } else if (cfg.obstacleMode === "movers") {
      moverDefs().forEach((cells, idx) => {
        for (const c of cells) s.patrol.add(cellKey(c.x, c.y));
        s.movers.push({
          cells,
          i: idx === 1 ? Math.floor(cells.length / 2) : 0,
          d: idx === 2 ? -1 : 1,
        });
      });
    }
    // порталы — пара далёких друг от друга норок с чистыми выходами
    if (cfg.portalsOn) {
      const cand: Vec[] = [];
      for (let y = 1; y < ROWS - 1; y++)
        for (let x = 1; x < COLS - 1; x++) {
          if (s.blocked.has(cellKey(x, y)) || s.patrol.has(cellKey(x, y)) || inSpawnBox(x, y)) continue;
          const ok = DIRS.every((d) => {
            const nx = x + d.x;
            const ny = y + d.y;
            return (
              nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS &&
              !s.blocked.has(cellKey(nx, ny)) && !s.patrol.has(cellKey(nx, ny))
            );
          });
          if (ok) cand.push({ x, y });
        }
      for (let i = cand.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cand[i], cand[j]] = [cand[j], cand[i]];
      }
      let done = false;
      for (const a of cand) {
        if (done) break;
        for (const b of cand) {
          if (a === b) continue;
          if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= 16) {
            s.portal = { a, b };
            done = true;
            break;
          }
        }
      }
    }
    // враги — ИИ-змейки: в кампании число задаёт уровень, в кастоме — сложность
    const count = enemyCount ?? (cfg.enemiesOn ? diffRef.current.enemies : 0);
    for (let i = 0; i < count; i++) {
      const e: Enemy = { cells: [], path: [], dir: { x: 1, y: 0 }, dead: false, respawnIn: 0 };
      if (!spawnEnemyAt(s, e)) break;
      s.enemies.push(e);
    }
  }, []);

  const killEnemy = useCallback((s: Engine, e: Enemy) => {
    e.dead = true;
    e.respawnIn = 3500;
    const h = e.cells[0];
    burstInto(s, h.x + 0.5, h.y + 0.5, ["#ff7a45", "#ffab85", "#ffd166"], 22, 3.6);
    s.rings.push({ x: h.x + 0.5, y: h.y + 0.5, t: 0 });
    const pts = 30 * activeMult();
    s.score += pts;
    setScore(s.score);
    s.floats.push({ x: h.x + 0.5, y: h.y + 0.2, life: 1, max: 0.9, text: `+${pts}`, color: "#ffab85" });
    sfx.bonus("crystal");
  }, []);

  // уровень кампании пройден: фанфары, прогресс, открывается следующий
  const winLevel = useCallback(() => {
    const s = g.current;
    const lvl = levelRef.current;
    if (!lvl || s.status !== "running") return;
    s.status = "won";
    setStatus("won");
    const h = s.snake[0] ?? { x: 10, y: 10 };
    burstInto(s, h.x + 0.5, h.y + 0.5, ["#fbbf24", "#ffe9a3", "#b8f34e", "#ff9f43"], 42, 4.6);
    s.rings.push({ x: h.x + 0.5, y: h.y + 0.5, t: 0 });
    sfx.win();
    setCampaignProgress((p) => {
      const next: CampaignProgress = {
        unlocked: Math.max(p.unlocked, Math.min(CAMPAIGN_LEVELS.length, lvl.id + 1)),
        best: { ...p.best, [lvl.id]: Math.max(p.best[lvl.id] ?? 0, s.score) },
      };
      saveCampaignProgress(next);
      // прогресс кампании — тоже в облачный профиль игрока
      void cloudSave({ campaign: { unlocked: next.unlocked, best: next.best } });
      return next;
    });
  }, []);

  const resetField = useCallback(() => {
    const s = g.current;
    const cy = Math.floor(ROWS / 2);
    s.snake = [
      { x: 5, y: cy },
      { x: 4, y: cy },
      { x: 3, y: cy },
    ];
    s.path = s.snake.map((p) => ({ ...p }));
    s.dir = { x: 1, y: 0 };
    s.queue = [];
    s.score = 0;
    s.eaten = 0;
    s.acc = 0;
    const lvl = modeRef.current === "campaign" ? levelRef.current : null;
    s.tick = lvl ? lvl.interval : diffRef.current.interval;
    s.particles = [];
    s.floats = [];
    s.rings = [];
    s.shake = 0;
    s.flash = 0;
    s.bonuses = [];
    s.effects = [];
    s.uiAcc = 0;
    setEffectsUi([]);
    buildWorld(
      lvl
        ? { obstacleMode: lvl.obstacleMode, enemiesOn: lvl.enemies > 0, portalsOn: lvl.portalsOn }
        : worldCfgRef.current,
      lvl ? lvl.enemies : undefined
    );
    placeFood();
    setScore(0);
    setEaten(0);
    setLen(3);
  }, [placeFood, buildWorld]);

  const burst = useCallback((cx: number, cy: number, colors: string[], count: number, power: number) => {
    const s = g.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.9) * power;
      s.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 1,
        max: 0.5 + Math.random() * 0.5,
        size: 2 + Math.random() * 3.4,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }, []);

  /* ---------- game step ---------- */

  const die = useCallback(() => {
    const s = g.current;
    s.status = "over";
    setStatus("over");
    s.shake = 1;
    s.flash = 1;
    const head = s.snake[0] ?? { x: 10, y: 10 };
    burst(head.x + 0.5, head.y + 0.5, DIE_COLORS, 30, 4.6);
    sfx.die();
    s.bonuses = [];
    s.effects = [];
    setEffectsUi([]);
    const d = diffRef.current;
    // рекорды и лидерборд — только для кастом-режима; кампания живёт своим прогрессом
    if (modeRef.current === "custom" && s.score > bestRef.current) {
      saveBest(d.key, s.score);
      bestRef.current = s.score;
      setBest(s.score);
      const nextBests = { ...bestsRef.current, [d.key]: s.score };
      bestsRef.current = nextBests;
      setBests(nextBests);
      void cloudSave({ bests: nextBests }); // облачное сохранение в профиле игрока
      setIsNewRecord(true);
      setTimeout(() => sfx.record(), 380);
    } else {
      setIsNewRecord(false);
    }
    if (modeRef.current === "custom" && s.score > 0) void submitScore(s.score); // онлайн-лидерборд
    completedRef.current += 1;
    setReviveAvailable(true); // предложить продолжить за просмотр ролика
  }, [burst]);

  resetFieldRef.current = resetField;

  // розыгрыш бонуса после обычного яблока (один бонус на поле)
  const maybeSpawnBonus = useCallback(() => {
    const s = g.current;
    if (s.bonuses.length || Math.random() > BONUS_DROP_CHANCE) return;
    const free: Vec[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (!cellTaken(s, x, y) && !(s.food.x === x && s.food.y === y))
          free.push({ x, y });
    if (!free.length) return;
    const avail = Object.values(BONUS_DEFS).filter(
      (d) => !d.minLen || s.snake.length >= d.minLen
    );
    if (!avail.length) return;
    const totalW = avail.reduce((sum, d) => sum + d.weight, 0);
    let r = Math.random() * totalW;
    let def = avail[0];
    for (const d of avail) {
      r -= d.weight;
      if (r <= 0) {
        def = d;
        break;
      }
    }
    const cell = free[Math.floor(Math.random() * free.length)];
    s.bonuses.push({ kind: def.kind, x: cell.x, y: cell.y, ttl: def.life, total: def.life });
  }, []);

  const step = useCallback(() => {
    const s = g.current;
    // движущиеся блоки: патрулируют маршрут и давят всех на своём пути
    for (const m of s.movers) {
      let ni = m.i + m.d;
      if (ni < 0 || ni >= m.cells.length) {
        m.d = (m.d * -1) as 1 | -1;
        ni = m.i + m.d;
      }
      m.i = ni;
      const c = m.cells[m.i];
      if (!hasShield(s.effects) && s.snake[0].x === c.x && s.snake[0].y === c.y) return die();
      for (const e of s.enemies) {
        if (!e.dead && e.cells[0].x === c.x && e.cells[0].y === c.y) killEnemy(s, e);
      }
    }
    while (s.queue.length) {
      const d = s.queue.shift()!;
      if (d.x !== -s.dir.x || d.y !== -s.dir.y) {
        s.dir = d;
        break;
      }
    }
    const head = s.snake[0];
    let nx = head.x + s.dir.x;
    let ny = head.y + s.dir.y;
    const shielded = hasShield(s.effects);
    if (shielded) {
      // щит: проходим сквозь стены — перенос на противоположный край
      nx = (nx + COLS) % COLS;
      ny = (ny + ROWS) % ROWS;
    } else if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
      return die();
    }
    // портал: влетели в одну норку — вылетели из другой
    const tp = portalTarget(s, nx, ny);
    if (tp) {
      nx = tp.x;
      ny = tp.y;
    }
    if (!shielded && s.blocked.has(cellKey(nx, ny))) return die();
    if (!shielded && moverAt(s, nx, ny)) return die();
    if (!shielded && s.enemies.some((e) => !e.dead && e.cells.some((c) => c.x === nx && c.y === ny)))
      return die();
    const willEat = nx === s.food.x && ny === s.food.y;
    const bonusIdx = s.bonuses.findIndex((b) => b.x === nx && b.y === ny);
    const bonus = bonusIdx >= 0 ? s.bonuses[bonusIdx] : null;
    const bonusDef = bonus ? BONUS_DEFS[bonus.kind] : null;
    const growBy = (willEat ? 1 : 0) + (bonusDef ? bonusDef.growth : 0);
    const limit = growBy > 0 ? s.snake.length : s.snake.length - 1;
    if (!shielded) {
      for (let i = 0; i < limit; i++) {
        if (s.snake[i].x === nx && s.snake[i].y === ny) return die();
      }
    }
    s.snake.unshift({ x: nx, y: ny });
    s.path.unshift({ x: nx, y: ny });
    // общий учёт роста/укорачивания (хвост не короче 3 звеньев)
    let pops = 1 - growBy;
    while (pops > 0 && s.snake.length > 3) {
      s.snake.pop();
      pops--;
    }
    // хвосту нужна история длиной с тело (+ запас на интерполяцию)
    if (s.path.length > s.snake.length + 2) s.path.length = s.snake.length + 2;
    if (willEat) {
      s.eaten++;
      const pts = BASE_POINTS * activeMult();
      s.score += pts;
      setScore(s.score);
      setEaten(s.eaten);
      setLen(s.snake.length);
      burst(nx + 0.5, ny + 0.5, EAT_COLORS, 16, 3.4);
      s.rings.push({ x: nx + 0.5, y: ny + 0.5, t: 0 });
      s.floats.push({
        x: nx + 0.5,
        y: ny + 0.2,
        life: 1,
        max: 0.9,
        text: `+${pts}`,
        color: "#ffd166",
      });
      sfx.eat();
      placeFood();
      const lvlNow = modeRef.current === "campaign" ? levelRef.current : null;
      s.tick = tickFor(
        lvlNow ? { ...diffRef.current, interval: lvlNow.interval } : diffRef.current,
        s.eaten
      );
      maybeSpawnBonus();
    }
    if (bonus && bonusDef) {
      const pts = bonusDef.points * activeMult();
      s.score += pts;
      setScore(s.score);
      setLen(s.snake.length);
      s.bonuses.splice(bonusIdx, 1);
      burst(nx + 0.5, ny + 0.5, [bonusDef.color, "#ffffff", "#ffd166"], 20, 3.8);
      s.rings.push({ x: nx + 0.5, y: ny + 0.5, t: 0 });
      s.floats.push({
        x: nx + 0.5,
        y: ny + 0.15,
        life: 1,
        max: 0.95,
        text: `+${pts}`,
        color: bonusDef.color,
      });
      if (bonusDef.growth < 0) {
        s.floats.push({
          x: nx + 0.5,
          y: ny - 0.35,
          life: 1,
          max: 0.95,
          text: `−${Math.abs(bonusDef.growth)} звена`,
          color: bonusDef.color,
        });
      }
      if (bonusDef.effect) {
        s.effects = s.effects.filter((e) => e.kind !== bonusDef.effect!.kind);
        s.effects.push({
          kind: bonusDef.effect.kind,
          ttl: bonusDef.effect.duration,
          total: bonusDef.effect.duration,
        });
        const label =
          bonusDef.effect.kind === "speed" ? "Турбо!" : bonusDef.effect.kind === "slow" ? "Замедление!" : "Щит!";
        s.floats.push({
          x: nx + 0.5,
          y: ny - (bonusDef.growth < 0 ? 0.9 : 0.4),
          life: 1,
          max: 1,
          text: label,
          color: bonusDef.color,
        });
      }
      sfx.bonus(bonusDef.kind);
    }
    // враги: выбирают ход, едят, гибнут и освобождают место
    for (const e of s.enemies) {
      if (e.dead) continue;
      const d = aiChoose(s, e);
      if (!d) {
        killEnemy(s, e);
        continue;
      }
      e.dir = d;
      let ex = e.cells[0].x + d.x;
      let ey = e.cells[0].y + d.y;
      const etp = portalTarget(s, ex, ey);
      if (etp) {
        ex = etp.x;
        ey = etp.y;
      }
      // мир изменился после хода игрока — страховочная проверка
      const deadly =
        ex < 0 || ey < 0 || ex >= COLS || ey >= ROWS ||
        s.blocked.has(cellKey(ex, ey)) ||
        moverAt(s, ex, ey) ||
        s.snake.some((c) => c.x === ex && c.y === ey) ||
        s.enemies.some((o) => o !== e && !o.dead && o.cells.some((c) => c.x === ex && c.y === ey));
      if (deadly) {
        killEnemy(s, e);
        continue;
      }
      e.cells.unshift({ x: ex, y: ey });
      e.path.unshift({ x: ex, y: ey });
      e.cells.pop();
      if (e.path.length > e.cells.length + 2) e.path.length = e.cells.length + 2;
      if (ex === s.food.x && ey === s.food.y) placeFood();
    }
    // цель кампании достигнута — уровень пройден
    const targetLvl = modeRef.current === "campaign" ? levelRef.current : null;
    if (targetLvl && s.status === "running" && s.score >= targetLvl.target) winLevel();
  }, [burst, die, placeFood, maybeSpawnBonus, killEnemy, winLevel, activeMult]);

  /* ---------- rendering ---------- */

  const render = useCallback((now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = g.current;
    const W = s.pw;
    if (!W) return;
    const cell = W / COLS;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);

    let ox = 0;
    let oy = 0;
    if (s.shake > 0.01) {
      ox = (Math.random() - 0.5) * s.shake * 12;
      oy = (Math.random() - 0.5) * s.shake * 12;
    }
    ctx.save();
    ctx.translate(ox, oy);

    // фон поля
    const bg = ctx.createLinearGradient(0, 0, W, W);
    bg.addColorStop(0, "#0d251b");
    bg.addColorStop(1, "#08180f");
    ctx.fillStyle = bg;
    ctx.fillRect(-14, -14, W + 28, W + 28);

    // шахматная подложка
    ctx.fillStyle = "rgba(184, 243, 78, 0.018)";
    for (let y = 0; y < ROWS; y++)
      for (let x = (y % 2); x < COLS; x += 2)
        ctx.fillRect(x * cell, y * cell, cell, cell);

    // сетка
    ctx.strokeStyle = "rgba(148, 233, 180, 0.055)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < COLS; i++) {
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, W);
      ctx.moveTo(0, i * cell);
      ctx.lineTo(W, i * cell);
    }
    ctx.stroke();

    // парные порталы — вращающиеся воронки
    if (s.portal) {
      const t = now / 1000;
      for (const end of [s.portal.a, s.portal.b]) {
        const cx = (end.x + 0.5) * cell;
        const cyy = (end.y + 0.5) * cell;
        const pg = ctx.createRadialGradient(cx, cyy, 0, cx, cyy, cell * 1.7);
        pg.addColorStop(0, "rgba(167,139,250,0.3)");
        pg.addColorStop(1, "rgba(167,139,250,0)");
        ctx.fillStyle = pg;
        ctx.fillRect(cx - cell * 1.7, cyy - cell * 1.7, cell * 3.4, cell * 3.4);
        ctx.fillStyle = "#070a18";
        ctx.beginPath();
        ctx.arc(cx, cyy, cell * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, cell * 0.07);
        ctx.lineCap = "round";
        ctx.strokeStyle = "#22d3ee";
        ctx.beginPath();
        ctx.arc(cx, cyy, cell * 0.38, t * 2.4, t * 2.4 + 4.1);
        ctx.stroke();
        ctx.strokeStyle = "#a78bfa";
        ctx.beginPath();
        ctx.arc(cx, cyy, cell * 0.27, -t * 3, -t * 3 + 3.4);
        ctx.stroke();
      }
    }

    // мягкое свечение вокруг еды
    const fgx = (s.food.x + 0.5) * cell;
    const fgy = (s.food.y + 0.5) * cell;
    const halo = ctx.createRadialGradient(fgx, fgy, 0, fgx, fgy, cell * 3.2);
    halo.addColorStop(0, "rgba(255, 93, 93, 0.16)");
    halo.addColorStop(1, "rgba(255, 93, 93, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(fgx - cell * 3.2, fgy - cell * 3.2, cell * 6.4, cell * 6.4);

    // яблоко
    const pulse = 1 + Math.sin(now / 220) * 0.08;
    const bob = Math.sin(now / 480) * cell * 0.05;
    const r = cell * 0.32 * pulse;
    ctx.save();
    ctx.shadowColor = "rgba(255, 93, 93, 0.65)";
    ctx.shadowBlur = cell * 0.55;
    const ag = ctx.createRadialGradient(fgx - r * 0.35, fgy + bob - r * 0.4, r * 0.15, fgx, fgy + bob, r);
    ag.addColorStop(0, "#ff9d8a");
    ag.addColorStop(0.45, "#f1503f");
    ag.addColorStop(1, "#b3122e");
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(fgx, fgy + bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // блик, черенок и листик
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(fgx - r * 0.34, fgy + bob - r * 0.38, r * 0.18, r * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7a4a21";
    ctx.lineWidth = Math.max(1.4, cell * 0.06);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fgx, fgy + bob - r * 0.9);
    ctx.lineTo(fgx + r * 0.14, fgy + bob - r * 1.28);
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(fgx + r * 0.42, fgy + bob - r * 1.18, r * 0.3, r * 0.15, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // бонусные предметы: своя форма у каждого, мигают перед исчезновением
    for (const b of s.bonuses) {
      const def = BONUS_DEFS[b.kind];
      const bx = (b.x + 0.5) * cell;
      const by = (b.y + 0.5) * cell;
      const blink = b.ttl < 1800 ? 0.35 + 0.65 * Math.abs(Math.sin(now / 85)) : 1;
      const haloB = ctx.createRadialGradient(bx, by, 0, bx, by, cell * 2.1);
      haloB.addColorStop(0, `${def.color}2b`);
      haloB.addColorStop(1, `${def.color}00`);
      ctx.fillStyle = haloB;
      ctx.fillRect(bx - cell * 2.1, by - cell * 2.1, cell * 4.2, cell * 4.2);
      ctx.save();
      ctx.globalAlpha = blink;
      const k = cell;
      ctx.translate(bx, by + Math.sin(now / 420 + b.x * 1.7) * k * 0.05);
      ctx.shadowColor = def.color;
      ctx.shadowBlur = k * 0.4;
      if (b.kind === "gold") {
        const rr = k * 0.3 * (1 + Math.sin(now / 180) * 0.06);
        const gg = ctx.createRadialGradient(-rr * 0.35, -rr * 0.4, rr * 0.15, 0, 0, rr);
        gg.addColorStop(0, "#ffe9a3");
        gg.addColorStop(0.5, "#fbbf24");
        gg.addColorStop(1, "#b47b12");
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#7a4a21";
        ctx.lineWidth = Math.max(1.2, k * 0.05);
        ctx.beginPath();
        ctx.moveTo(0, -rr * 0.85);
        ctx.lineTo(rr * 0.16, -rr * 1.25);
        ctx.stroke();
        ctx.fillStyle = "#fff8dc";
        const sc = k * 0.06;
        const sx = k * 0.24;
        const sy = -k * 0.28;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sc * 2);
        ctx.lineTo(sx + sc * 0.6, sy - sc * 0.6);
        ctx.lineTo(sx + sc * 2, sy);
        ctx.lineTo(sx + sc * 0.6, sy + sc * 0.6);
        ctx.lineTo(sx, sy + sc * 2);
        ctx.lineTo(sx - sc * 0.6, sy + sc * 0.6);
        ctx.lineTo(sx - sc * 2, sy);
        ctx.lineTo(sx - sc * 0.6, sy - sc * 0.6);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === "bolt") {
        ctx.fillStyle = "rgba(255,225,77,0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, k * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe14d";
        ctx.beginPath();
        ctx.moveTo(k * 0.1, -k * 0.32);
        ctx.lineTo(-k * 0.16, k * 0.05);
        ctx.lineTo(-k * 0.01, k * 0.05);
        ctx.lineTo(-k * 0.1, k * 0.32);
        ctx.lineTo(k * 0.17, -k * 0.06);
        ctx.lineTo(k * 0.02, -k * 0.06);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === "clock") {
        ctx.strokeStyle = "#5eead4";
        ctx.lineWidth = Math.max(1.5, k * 0.07);
        ctx.beginPath();
        ctx.arc(0, 0, k * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        const ang = ((now % 1200) / 1200) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.sin(ang) * k * 0.22, -Math.cos(ang) * k * 0.22);
        ctx.moveTo(0, 0);
        ctx.lineTo(k * 0.13, k * 0.09);
        ctx.stroke();
        ctx.fillStyle = "#5eead4";
        ctx.beginPath();
        ctx.arc(0, 0, k * 0.05, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === "crystal") {
        ctx.fillStyle = "#c084fc";
        ctx.beginPath();
        ctx.moveTo(0, -k * 0.38);
        ctx.lineTo(k * 0.27, -k * 0.07);
        ctx.lineTo(0, k * 0.4);
        ctx.lineTo(-k * 0.27, -k * 0.07);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#e3c7ff";
        ctx.beginPath();
        ctx.moveTo(0, -k * 0.38);
        ctx.lineTo(k * 0.27, -k * 0.07);
        ctx.lineTo(-k * 0.27, -k * 0.07);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = Math.max(1, k * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, -k * 0.38);
        ctx.lineTo(0, k * 0.4);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#60a5fa";
        ctx.beginPath();
        ctx.moveTo(0, -k * 0.36);
        ctx.lineTo(k * 0.3, -k * 0.22);
        ctx.lineTo(k * 0.3, k * 0.04);
        ctx.quadraticCurveTo(k * 0.3, k * 0.26, 0, k * 0.38);
        ctx.quadraticCurveTo(-k * 0.3, k * 0.26, -k * 0.3, k * 0.04);
        ctx.lineTo(-k * 0.3, -k * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(234,244,255,0.9)";
        ctx.lineWidth = Math.max(1.2, k * 0.06);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-k * 0.12, 0);
        ctx.lineTo(-k * 0.02, k * 0.1);
        ctx.lineTo(k * 0.15, -k * 0.11);
        ctx.stroke();
      }
      ctx.restore();
    }

    // змейка скользит по собственному следу: каждое звено повторяет маршрут
    // головы с запаздыванием, поэтому на поворотах нет «ломающихся» стыков
    const effTick = s.tick / speedFactor(s.effects);
    const a = s.status === "running" ? Math.min(1, s.acc / effTick) : 1;
    const n = s.snake.length;
    const pathLen = s.path.length;
    const pathPoint = (u: number) => {
      const i0 = Math.min(Math.floor(u), pathLen - 1);
      const f = u - Math.floor(u);
      const pa = s.path[Math.min(i0, pathLen - 1)];
      const pb = s.path[Math.min(i0 + 1, pathLen - 1)];
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      // шаг «сквозь стену» под щитом — это тоже одна клетка
      if (Math.abs(dx) === COLS - 1) dx -= Math.sign(dx) * COLS;
      if (Math.abs(dy) === ROWS - 1) dy -= Math.sign(dy) * ROWS;
      // портал — мгновенный прыжок, без протяжки через всё поле
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1)
        return { x: (pb.x + 0.5) * cell, y: (pb.y + 0.5) * cell };
      return {
        x: (pa.x + dx * f + 0.5) * cell,
        y: (pa.y + dy * f + 0.5) * cell,
      };
    };
    const pts: { x: number; y: number }[] = [];
    if (pathLen >= 2 && n >= 2) {
      const u0 = 1 - a; // голова сейчас между path[1] и path[0]
      const samples = Math.max(4, Math.ceil(n * 2.5));
      for (let i = 0; i <= samples; i++) pts.push(pathPoint(u0 + ((n - 1) * i) / samples));
    } else {
      // страховка до первого тика
      pts.push(...s.snake.map((p) => ({ x: (p.x + 0.5) * cell, y: (p.y + 0.5) * cell })));
    }

    const dead = s.status === "over";

    // контур тела; разрывы — там, где змейка проходит сквозь край поля или портал
    const trace = (arr: { x: number; y: number }[]) => {
      ctx.beginPath();
      ctx.moveTo(arr[0].x, arr[0].y);
      let prev = arr[0];
      for (let i = 1; i < arr.length - 1; i++) {
        const p = arr[i];
        const q = arr[i + 1];
        if (Math.hypot(p.x - prev.x, p.y - prev.y) > cell * 1.5) ctx.moveTo(p.x, p.y);
        if (Math.hypot(q.x - p.x, q.y - p.y) > cell * 1.5) {
          ctx.lineTo(p.x, p.y);
          ctx.moveTo(q.x, q.y);
        } else {
          const mx = (p.x + q.x) / 2;
          const my = (p.y + q.y) / 2;
          ctx.quadraticCurveTo(p.x, p.y, mx, my);
        }
        prev = p;
      }
      const lp = arr[arr.length - 1];
      if (Math.hypot(lp.x - prev.x, lp.y - prev.y) > cell * 1.5) ctx.moveTo(lp.x, lp.y);
      ctx.lineTo(lp.x, lp.y);
    };

    // камни и стены лабиринта
    for (const c of s.blockedCells) {
      const x0 = (c.x + 0.07) * cell;
      const y0 = (c.y + 0.07) * cell;
      const w = cell * 0.86;
      const sg = ctx.createLinearGradient(x0, y0, x0 + w, y0 + w);
      sg.addColorStop(0, "#6d8577");
      sg.addColorStop(1, "#38483e");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, w, cell * 0.16);
      ctx.fill();
      ctx.strokeStyle = "rgba(10,20,15,0.8)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.13)";
      ctx.beginPath();
      ctx.moveTo(x0 + cell * 0.16, y0 + cell * 0.1);
      ctx.lineTo(x0 + w - cell * 0.16, y0 + cell * 0.1);
      ctx.stroke();
      ctx.strokeStyle = s.obstacleStyle === "maze" ? "rgba(10,20,15,0.55)" : "rgba(10,20,15,0.4)";
      ctx.beginPath();
      if (s.obstacleStyle === "maze") {
        ctx.moveTo(x0 + w * 0.12, y0 + w * 0.5);
        ctx.lineTo(x0 + w * 0.88, y0 + w * 0.5);
        ctx.moveTo(x0 + w * 0.5, y0 + cell * 0.1);
        ctx.lineTo(x0 + w * 0.5, y0 + w * 0.5);
      } else {
        ctx.moveTo(x0 + w * 0.25, y0 + w * 0.3);
        ctx.lineTo(x0 + w * 0.45, y0 + w * 0.55);
        ctx.lineTo(x0 + w * 0.38, y0 + w * 0.78);
      }
      ctx.stroke();
    }

    // движущиеся блоки: направляющие и сами блоки
    if (s.movers.length) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,159,67,0.09)";
      ctx.lineWidth = cell * 0.55;
      ctx.lineCap = "round";
      for (const m of s.movers) {
        const lc = m.cells[m.cells.length - 1];
        ctx.beginPath();
        ctx.moveTo((m.cells[0].x + 0.5) * cell, (m.cells[0].y + 0.5) * cell);
        ctx.lineTo((lc.x + 0.5) * cell, (lc.y + 0.5) * cell);
        ctx.stroke();
      }
      ctx.restore();
      for (const m of s.movers) {
        const cur = m.cells[m.i];
        const nxt = m.cells[m.i + m.d] ?? cur;
        const px = (cur.x + (nxt.x - cur.x) * a + 0.5) * cell;
        const py = (cur.y + (nxt.y - cur.y) * a + 0.5) * cell;
        const w2 = cell * 0.78 * (1 + Math.sin(now / 170 + m.i) * 0.04);
        ctx.save();
        ctx.shadowColor = "rgba(255,140,50,0.55)";
        ctx.shadowBlur = cell * 0.4;
        const mg = ctx.createLinearGradient(px - w2 / 2, py - w2 / 2, px + w2 / 2, py + w2 / 2);
        mg.addColorStop(0, "#ffb45e");
        mg.addColorStop(1, "#d94f16");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.roundRect(px - w2 / 2, py - w2 / 2, w2, w2, cell * 0.16);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,209,102,0.75)";
        ctx.lineWidth = Math.max(1.2, cell * 0.05);
        ctx.stroke();
        ctx.clip();
        ctx.strokeStyle = "rgba(90,30,5,0.4)";
        ctx.lineWidth = cell * 0.11;
        ctx.beginPath();
        ctx.moveTo(px - w2, py + w2 * 0.6);
        ctx.lineTo(px + w2 * 0.6, py - w2);
        ctx.moveTo(px - w2 * 0.4, py + w2);
        ctx.lineTo(px + w2, py - w2 * 0.4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // вражеские ИИ-змейки
    for (const e of s.enemies) {
      if (e.dead || e.path.length < 2) continue;
      const eN = e.cells.length;
      const ePathLen = e.path.length;
      const ePoint = (u: number) => {
        const i0 = Math.min(Math.floor(u), ePathLen - 1);
        const f = u - Math.floor(u);
        const pa = e.path[Math.min(i0, ePathLen - 1)];
        const pb = e.path[Math.min(i0 + 1, ePathLen - 1)];
        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        if (Math.abs(dx) === COLS - 1) dx -= Math.sign(dx) * COLS;
        if (Math.abs(dy) === ROWS - 1) dy -= Math.sign(dy) * ROWS;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1)
          return { x: (pb.x + 0.5) * cell, y: (pb.y + 0.5) * cell };
        return { x: (pa.x + dx * f + 0.5) * cell, y: (pa.y + dy * f + 0.5) * cell };
      };
      const ePts: { x: number; y: number }[] = [];
      const u0 = 1 - a;
      const samples = Math.max(4, Math.ceil(eN * 2.5));
      for (let i = 0; i <= samples; i++) ePts.push(ePoint(u0 + ((eN - 1) * i) / samples));
      if (ePts.length > 1) {
        const eg = ctx.createLinearGradient(
          ePts[0].x, ePts[0].y, ePts[ePts.length - 1].x, ePts[ePts.length - 1].y
        );
        eg.addColorStop(0, "#ffab85");
        eg.addColorStop(0.4, "#ff7a45");
        eg.addColorStop(1, "#8a2a10");
        ctx.save();
        ctx.shadowColor = "rgba(255,110,60,0.35)";
        ctx.shadowBlur = cell * 0.35;
        ctx.strokeStyle = eg;
        ctx.lineWidth = cell * 0.62;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        trace(ePts);
        ctx.stroke();
        ctx.restore();
      }
      const eh = ePts[0];
      ctx.fillStyle = "#ffab85";
      ctx.beginPath();
      ctx.arc(eh.x, eh.y, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
      const ed = e.dir;
      const eex = -ed.y;
      const eey = ed.x;
      for (const sgn of [1, -1]) {
        const cxp = eh.x + ed.x * cell * 0.1 + eex * cell * 0.15 * sgn;
        const cyp = eh.y + ed.y * cell * 0.1 + eey * cell * 0.15 * sgn;
        ctx.fillStyle = "#fff5ee";
        ctx.beginPath();
        ctx.arc(cxp, cyp, cell * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7a1f0e";
        ctx.beginPath();
        ctx.arc(cxp + ed.x * cell * 0.04, cyp + ed.y * cell * 0.04, cell * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (pts.length > 1) {
      const shielded = hasShield(s.effects);
      // аура щита — широкий пульсирующий полупрозрачный контур под телом
      if (shielded && !dead) {
        const sh = s.effects.find((e) => e.kind === "shield");
        const fade = sh && sh.ttl < 1500 ? 0.3 + 0.7 * Math.abs(Math.sin(now / 90)) : 1;
        ctx.save();
        ctx.globalAlpha = (0.45 + 0.2 * Math.sin(now / 120)) * fade;
        ctx.strokeStyle = "rgba(96,165,250,0.45)";
        ctx.lineWidth = cell * 1.14;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        trace(pts);
        ctx.stroke();
        ctx.restore();
      }
      const head = pts[0];
      const tail = pts[pts.length - 1];
      const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
      if (dead) {
        grad.addColorStop(0, "#9db4a6");
        grad.addColorStop(1, "#4c6a5b");
      } else {
        grad.addColorStop(0, "#d9ff5e");
        grad.addColorStop(0.35, "#8be448");
        grad.addColorStop(1, "#0f8a56");
      }
      ctx.save();
      if (!dead) {
        ctx.shadowColor = "rgba(163, 255, 80, 0.4)";
        ctx.shadowBlur = cell * 0.42;
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = cell * 0.72;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      trace(pts);
      ctx.stroke();
      ctx.restore();
    }
    // голова + глаза
    if (pts.length) {
      const h = pts[0];
      ctx.save();
      if (!dead) {
        ctx.shadowColor = "rgba(212, 255, 94, 0.7)";
        ctx.shadowBlur = cell * 0.5;
      }
      ctx.fillStyle = dead ? "#a9c2b3" : "#e2ff6b";
      ctx.beginPath();
      ctx.arc(h.x, h.y, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const d = s.dir;
      const ex = -d.y;
      const ey = d.x;
      for (const sgn of [1, -1]) {
        const cxp = h.x + d.x * cell * 0.12 + ex * cell * 0.17 * sgn;
        const cyp = h.y + d.y * cell * 0.12 + ey * cell * 0.17 * sgn;
        if (dead) {
          ctx.strokeStyle = "#1d3a2d";
          ctx.lineWidth = Math.max(1.2, cell * 0.05);
          ctx.lineCap = "round";
          const k = cell * 0.08;
          ctx.beginPath();
          ctx.moveTo(cxp - k, cyp - k);
          ctx.lineTo(cxp + k, cyp + k);
          ctx.moveTo(cxp + k, cyp - k);
          ctx.lineTo(cxp - k, cyp + k);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(cxp, cyp, cell * 0.115, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#123024";
          ctx.beginPath();
          ctx.arc(cxp + d.x * cell * 0.045, cyp + d.y * cell * 0.045, cell * 0.055, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // кольца-волны при поедании
    for (const ring of s.rings) {
      const rr = cell * (0.4 + ring.t * 1.5);
      ctx.strokeStyle = `rgba(255, 209, 102, ${(1 - ring.t) * 0.55})`;
      ctx.lineWidth = Math.max(1.5, cell * 0.06 * (1 - ring.t));
      ctx.beginPath();
      ctx.arc(ring.x * cell, ring.y * cell, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // частицы
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * cell, p.y * cell, p.size * (cell / 26), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // всплывающие очки
    for (const f of s.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.color;
      ctx.font = `800 ${Math.round(cell * 0.52)}px Manrope, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x * cell, f.y * cell);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // красная вспышка при гибели
    if (s.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 60, 60, ${s.flash * 0.28})`;
      ctx.fillRect(0, 0, W, W);
    }
    // виньетка
    const vg = ctx.createRadialGradient(W / 2, W / 2, W * 0.36, W / 2, W / 2, W * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, W);
  }, []);

  /* ---------- главный цикл ---------- */

  useEffect(() => {
    resetField();
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const s = g.current;
      if (s.status === "running") {
        s.acc += dt;
        let guard = 0;
        while (guard < 4) {
          const eff = s.tick / speedFactor(s.effects);
          if (s.acc < eff) break;
          s.acc -= eff;
          step();
          guard++;
          if (s.status !== "running") break;
        }
        // жизнь бонусов и эффектов тикает только во время игры
        for (const b of s.bonuses) b.ttl -= dt;
        s.bonuses = s.bonuses.filter((b) => b.ttl > 0);
        for (const e of s.effects) e.ttl -= dt;
        const hadEffects = s.effects.length > 0;
        s.effects = s.effects.filter((e) => e.ttl > 0);
        if (hadEffects || s.effects.length) {
          s.uiAcc += dt;
          if (s.uiAcc >= 120) {
            s.uiAcc = 0;
            const key = s.effects.map((e) => `${e.kind}:${Math.ceil(e.ttl / 250)}`).join("|");
            if (key !== lastEffectsKeyRef.current) {
              lastEffectsKeyRef.current = key;
              setEffectsUi(s.effects.map((e) => ({ kind: e.kind, ttl: e.ttl, total: e.total })));
            }
          }
        } else if (lastEffectsKeyRef.current !== "") {
          lastEffectsKeyRef.current = "";
          setEffectsUi([]);
        }
        // погибшие враги возвращаются через несколько секунд
        for (const e of s.enemies) {
          if (!e.dead) continue;
          e.respawnIn -= dt;
          if (e.respawnIn <= 0 && !spawnEnemyAt(s, e)) e.respawnIn = 1500;
        }
      }
      // затухания
      s.shake = Math.max(0, s.shake - dt / 420);
      s.flash = Math.max(0, s.flash - dt / 520);
      for (const ring of s.rings) ring.t += dt / 460;
      s.rings = s.rings.filter((r) => r.t < 1);
      for (const p of s.particles) {
        p.life -= dt / 1000;
        p.x += (p.vx * dt) / 1000;
        p.y += (p.vy * dt) / 1000;
        p.vx *= 0.985;
        p.vy *= 0.985;
      }
      s.particles = s.particles.filter((p) => p.life > 0);
      for (const f of s.floats) {
        f.life -= dt / 1000;
        f.y -= dt / 1400;
      }
      s.floats = s.floats.filter((f) => f.life > 0);
      render(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [resetField, step, render]);

  /* ---------- размер канваса ---------- */

  useEffect(() => {
    const wrap = boardWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const apply = () => {
      const rect = wrap.getBoundingClientRect();
      const size = Math.floor(Math.min(rect.width, rect.height));
      if (size <= 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      g.current.pw = size;
      g.current.dpr = dpr;
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  /* ---------- действия ---------- */

  const start = useCallback(() => {
    sfx.unlock();
    resetField();
    g.current.status = "running";
    setStatus("running");
    setIsNewRecord(false);
    setReviveAvailable(false);
    setReviveBusy(false);
    sfx.start();
  }, [resetField]);

  const restart = useCallback(() => {
    start();
  }, [start]);

  // вход в кастом-режим из главного меню: сбрасываем кампанию, показываем настройки
  const enterCustom = useCallback(() => {
    modeRef.current = "custom";
    levelRef.current = null;
    setMode("custom");
    setCampaignLevel(null);
    resetField();
    g.current.status = "idle";
    setStatus("idle");
  }, [resetField]);

  /* ---------- кампания ---------- */

  // выбор уровня: показываем интро (status idle, режим campaign)
  const startCampaignLevel = useCallback((id: number) => {
    const lvl = levelById(id);
    if (!lvl) return;
    modeRef.current = "campaign";
    levelRef.current = lvl;
    setMode("campaign");
    setCampaignLevel(lvl);
    resetField();
    g.current.status = "idle";
    setStatus("idle");
    sfx.click();
  }, [resetField]);

  // возврат к выбору уровней кампании
  const toLevelSelect = useCallback(() => {
    g.current.status = "idle";
    setStatus("idle");
    sfx.click();
  }, []);

  // повтор уровня — сразу в бой, без интро
  const retryLevel = useCallback(() => {
    resetField();
    g.current.status = "running";
    setStatus("running");
    sfx.start();
  }, [resetField]);

  // следующий уровень — показываем его интро
  const nextLevel = useCallback(() => {
    const lvl = levelRef.current;
    const next = lvl ? nextLevelOf(lvl.id) : null;
    if (next) startCampaignLevel(next.id);
    else toLevelSelect();
  }, [startCampaignLevel, toLevelSelect]);

  const togglePause = useCallback(() => {
    const s = g.current;
    if (s.status === "running") {
      s.status = "paused";
      setStatus("paused");
      sfx.pause();
    } else if (s.status === "paused") {
      s.status = "running";
      setStatus("running");
      sfx.resume();
    }
  }, []);

  const toMenu = useCallback(() => {
    const s = g.current;
    s.status = "idle";
    setStatus("idle");
    setIsNewRecord(false);
    setReviveAvailable(false);
    setReviveBusy(false);
    modeRef.current = "custom";
    levelRef.current = null;
    setMode("custom");
    setCampaignLevel(null);
    resetField();
    sfx.click();
    // полноэкранная реклама вне геймплея — каждый 3-й завершённый забег
    if (completedRef.current > 0 && completedRef.current % 3 === 0) {
      window.setTimeout(() => showInterstitial(), 400);
    }
  }, [resetField]);

  /* ---------- продолжение игры за rewarded-ролик ---------- */

  const respawnSnake = useCallback((keepLen: number) => {
    const s = g.current;
    const occupied = new Set(s.snake.map((p) => `${p.x},${p.y}`));
    const isFree = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < COLS && y < ROWS && !occupied.has(`${x},${y}`);

    interface Run { x: number; y: number; len: number; horiz: boolean }
    const runs: Run[] = [];
    for (let y = 0; y < ROWS; y++) {
      let start = -1;
      for (let x = 0; x <= COLS; x++) {
        const free = x < COLS && isFree(x, y);
        if (free && start === -1) start = x;
        if (!free && start !== -1) {
          runs.push({ x: start, y, len: x - start, horiz: true });
          start = -1;
        }
      }
    }
    for (let x = 0; x < COLS; x++) {
      let start = -1;
      for (let y = 0; y <= ROWS; y++) {
        const free = y < ROWS && isFree(x, y);
        if (free && start === -1) start = y;
        if (!free && start !== -1) {
          runs.push({ x, y: start, len: y - start, horiz: false });
          start = -1;
        }
      }
    }
    runs.sort((a, b) => b.len - a.len);
    const run = runs[0];
    // если идеального коридора нет — начинаем новую жизнь с коротким хвостом
    const useLen = run ? Math.min(keepLen, Math.max(3, run.len - 1)) : 3;
    const cells: Vec[] = [];
    if (run && run.len >= 4) {
      for (let i = 0; i < useLen; i++) {
        cells.push(
          run.horiz
            ? { x: run.x + i, y: run.y }
            : { x: run.x, y: run.y + i }
        );
      }
      s.dir = run.horiz ? { x: 1, y: 0 } : { x: 0, y: 1 };
    } else {
      const cy = Math.floor(ROWS / 2);
      for (let i = 0; i < 3; i++) cells.push({ x: 5 - i, y: cy });
      s.dir = { x: 1, y: 0 };
    }
    s.snake = cells.reverse(); // голова — последний добавленный сегмент
    s.path = s.snake.map((p) => ({ ...p }));
    s.queue = [];
    s.acc = 0;
    s.effects = [];
    s.bonuses = [];
    setEffectsUi([]);
  }, []);

  const doRevive = useCallback(() => {
    const s = g.current;
    setReviveBusy(false);
    setReviveAvailable(false);
    respawnSnake(s.snake.length);
    placeFood();
    s.rings.push({ x: s.snake[0].x + 0.5, y: s.snake[0].y + 0.5, t: 0 });
    burst(s.snake[0].x + 0.5, s.snake[0].y + 0.5, ["#b8f34e", "#d4ff5e", "#4ade80"], 26, 3.8);
    setLen(s.snake.length);
    s.status = "running";
    setStatus("running");
    sfx.start();
  }, [respawnSnake, placeFood, burst]);

  const requestRevive = useCallback(() => {
    if (g.current.status !== "over" || reviveBusy) return;
    setReviveBusy(true);
    const started = showRewarded({
      onRewarded: () => doRevive(),
      onClose: () => setReviveBusy(false),
      onError: () => setReviveBusy(false),
    });
    if (!started) setReviveBusy(false);
  }, [reviveBusy, doRevive]);

  const steer = useCallback((d: Vec) => {
    const s = g.current;
    if (s.status !== "running") return;
    const lastDir = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
    if (d.x === -lastDir.x && d.y === -lastDir.y) return;
    if (d.x === lastDir.x && d.y === lastDir.y) return;
    if (s.queue.length < 3) s.queue.push({ ...d });
  }, []);

  const setDifficulty = useCallback((key: DifficultyKey) => {
    const d = difficultyOf(key);
    diffRef.current = d;
    setDifficultyKey(key);
    try {
      localStorage.setItem("snake.difficulty", key);
    } catch { /* noop */ }
    setBest(loadBest(key));
    bestRef.current = loadBest(key);
    setIsNewRecord(false);
    const s = g.current;
    s.tick = tickFor(d, s.eaten);
    sfx.click();
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn((v) => !v);
  }, []);

  /* ---------- клавиатура ---------- */

  useEffect(() => {
    const KEYMAP: Record<string, Vec> = {
      ArrowUp: { x: 0, y: -1 },
      KeyW: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      KeyS: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      KeyA: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      KeyD: { x: 1, y: 0 },
    };
    const onKey = (e: KeyboardEvent) => {
      const s = g.current;
      if (e.repeat && e.code !== "ArrowUp" && e.code !== "ArrowDown" && e.code !== "ArrowLeft" && e.code !== "ArrowRight") return;
      const dir = KEYMAP[e.code];
      if (dir) {
        e.preventDefault();
        steer(dir);
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (s.status === "idle" || s.status === "over") start();
        else togglePause();
        return;
      }
      if (e.code === "KeyP") {
        togglePause();
        return;
      }
      if (e.code === "KeyR") {
        if (s.status !== "idle") restart();
        return;
      }
      if (e.code === "Escape" && s.status === "running") {
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steer, start, togglePause, restart]);

  /* ---------- свайпы и тап ---------- */

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    let sx = 0;
    let sy = 0;
    let tracking = false;
    let moved = false;
    let t0 = 0;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      sx = t.clientX;
      sy = t.clientY;
      tracking = true;
      moved = false;
      t0 = performance.now();
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= 26) {
        moved = true;
        steer(
          Math.abs(dx) > Math.abs(dy)
            ? { x: Math.sign(dx), y: 0 }
            : { x: 0, y: Math.sign(dy) }
        );
        sx = t.clientX;
        sy = t.clientY;
      }
    };
    const onEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const s = g.current;
      const target = e.target as HTMLElement | null;
      if (target && target.closest("button, a")) return;
      if (!moved && performance.now() - t0 < 260) {
        if (s.status === "over" || s.status === "idle") start();
        else if (s.status === "paused") togglePause();
      }
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, [steer, start, togglePause]);

  /* ---------- автопауза при уходе со вкладки ---------- */

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && g.current.status === "running") {
        g.current.status = "paused";
        setStatus("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return {
    canvasRef,
    boardWrapRef,
    status,
    score,
    eaten,
    len,
    best,
    bests,
    isNewRecord,
    difficultyKey,
    difficulty: diffRef.current,
    soundOn,
    effectsUi,
    sdkOn,
    reviveAvailable,
    reviveBusy,
    worldCfg,
    applyWorldCfg,
    mode,
    campaignLevel,
    campaignProgress,
    start,
    restart,
    enterCustom,
    togglePause,
    toMenu,
    steer,
    setDifficulty,
    toggleSound,
    requestRevive,
    startCampaignLevel,
    toLevelSelect,
    retryLevel,
    nextLevel,
  };
}
