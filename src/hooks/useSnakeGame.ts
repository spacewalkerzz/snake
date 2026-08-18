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
  type SessionStats,
  type Status,
  type Vec,
} from "../game/types";
import { sfx } from "../game/sound";
import {
  cloudGetBests,
  cloudSaveBests,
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
  });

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
  const [stats, setStats] = useState<SessionStats>({ games: 0, apples: 0, bestLen: 3 });
  const [effectsUi, setEffectsUi] = useState<{ kind: EffectKind; ttl: number; total: number }[]>([]);
  const lastEffectsKeyRef = useRef("");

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

  // Инициализация SDK, сигнал «игра готова», слияние облачных рекордов
  useEffect(() => {
    let alive = true;
    void initYaSdk().then((ok) => {
      if (!alive) return;
      setSdkOn(ok);
      if (!ok) return;
      loadingReady();
      void cloudGetBests().then((cloud) => {
        if (!alive || !cloud) return;
        const merged = { ...bestsRef.current };
        (Object.keys(merged) as DifficultyKey[]).forEach((k) => {
          merged[k] = Math.max(merged[k], Number(cloud[k]) || 0);
          saveBest(k, merged[k]);
        });
        bestsRef.current = merged;
        setBests(merged);
        bestRef.current = merged[diffRef.current.key];
        setBest(bestRef.current);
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
        if (!s.snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
    s.food = free.length
      ? free[Math.floor(Math.random() * free.length)]
      : { x: 0, y: 0 };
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
    s.tick = diffRef.current.interval;
    s.particles = [];
    s.floats = [];
    s.rings = [];
    s.shake = 0;
    s.flash = 0;
    s.bonuses = [];
    s.effects = [];
    s.uiAcc = 0;
    setEffectsUi([]);
    placeFood();
    setScore(0);
    setEaten(0);
    setLen(3);
  }, [placeFood]);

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
    if (s.score > bestRef.current) {
      saveBest(d.key, s.score);
      bestRef.current = s.score;
      setBest(s.score);
      const nextBests = { ...bestsRef.current, [d.key]: s.score };
      bestsRef.current = nextBests;
      setBests(nextBests);
      void cloudSaveBests(nextBests); // облачное сохранение в профиле игрока
      setIsNewRecord(true);
      setTimeout(() => sfx.record(), 380);
    } else {
      setIsNewRecord(false);
    }
    if (s.score > 0) void submitScore(s.score); // онлайн-лидерборд
    completedRef.current += 1;
    setReviveAvailable(true); // предложить продолжить за просмотр ролика
    setStats((st) => ({
      games: st.games + 1,
      apples: st.apples + s.eaten,
      bestLen: Math.max(st.bestLen, s.snake.length),
    }));
  }, [burst]);

  // розыгрыш бонуса после обычного яблока (один бонус на поле)
  const maybeSpawnBonus = useCallback(() => {
    const s = g.current;
    if (s.bonuses.length || Math.random() > BONUS_DROP_CHANCE) return;
    const free: Vec[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (
          !s.snake.some((p) => p.x === x && p.y === y) &&
          !(s.food.x === x && s.food.y === y)
        )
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
      const pts = BASE_POINTS * diffRef.current.mult;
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
      s.tick = tickFor(diffRef.current, s.eaten);
      maybeSpawnBonus();
    }
    if (bonus && bonusDef) {
      const pts = bonusDef.points * diffRef.current.mult;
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
  }, [burst, die, placeFood, maybeSpawnBonus]);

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
      if (Math.abs(dx) > 1) dx -= Math.sign(dx) * COLS;
      if (Math.abs(dy) > 1) dy -= Math.sign(dy) * ROWS;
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

    // контур тела; разрывы — там, где змейка проходит сквозь край поля
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      let prev = pts[0];
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const q = pts[i + 1];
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
      const lp = pts[pts.length - 1];
      if (Math.hypot(lp.x - prev.x, lp.y - prev.y) > cell * 1.5) ctx.moveTo(lp.x, lp.y);
      ctx.lineTo(lp.x, lp.y);
    };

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
        trace();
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
      trace();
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
    stats,
    effectsUi,
    sdkOn,
    reviveAvailable,
    reviveBusy,
    start,
    restart,
    togglePause,
    toMenu,
    steer,
    setDifficulty,
    toggleSound,
    requestRevive,
  };
}
