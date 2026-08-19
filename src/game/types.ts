export interface Vec {
  x: number;
  y: number;
}

export type DifficultyKey = "easy" | "medium" | "hard";

export interface Difficulty {
  key: DifficultyKey;
  label: string;
  tagline: string;
  /** базовый интервал тика, мс */
  interval: number;
  /** множитель очков */
  mult: number;
  dots: number;
  /** крутизна кривой разгона (корень из числа яблок) */
  accel: number;
  /** минимальный интервал = interval × minRatio (предел скорости) */
  minRatio: number;
  /** число ИИ-змейок при включённых врагах */
  enemies: number;
}

export type ObstacleMode = "none" | "stones" | "maze" | "movers";

export const OBSTACLE_MODES: { key: ObstacleMode; label: string }[] = [
  { key: "none", label: "Без" },
  { key: "stones", label: "Камни" },
  { key: "maze", label: "Лабиринт" },
  { key: "movers", label: "Блоки" },
];

export interface WorldConfig {
  obstacleMode: ObstacleMode;
  enemiesOn: boolean;
  portalsOn: boolean;
}

export const DIFFICULTIES: Difficulty[] = [
  {
    key: "easy",
    label: "Легко",
    tagline: "Спокойный темп для разминки",
    interval: 170,
    mult: 1,
    dots: 1,
    accel: 0.05,
    minRatio: 0.72,
    enemies: 1,
  },
  {
    key: "medium",
    label: "Средне",
    tagline: "Классическая скорость arcade",
    interval: 120,
    mult: 2,
    dots: 2,
    accel: 0.055,
    minRatio: 0.73,
    enemies: 2,
  },
  {
    key: "hard",
    label: "Сложно",
    tagline: "Реакция на пределе",
    interval: 80,
    mult: 3,
    dots: 3,
    accel: 0.05,
    minRatio: 0.75,
    enemies: 3,
  },
];

export const COLS = 26;
export const ROWS = 26;
export const BASE_POINTS = 10;

export type Status = "idle" | "running" | "paused" | "over" | "won";

export type GameMode = "custom" | "campaign";

export function difficultyOf(key: DifficultyKey): Difficulty {
  return DIFFICULTIES.find((d) => d.key === key) ?? DIFFICULTIES[1];
}

/* ---------------- бонусы ---------------- */

export type BonusKind = "gold" | "bolt" | "clock" | "crystal" | "shield";
export type EffectKind = "speed" | "slow" | "shield";

export const SPEED_FACTOR = 1.6;
export const SLOW_FACTOR = 0.65;

export interface BonusDef {
  kind: BonusKind;
  label: string;
  hint: string;
  /** базовые очки (до множителя сложности) */
  points: number;
  /** сколько мс бонус лежит на поле */
  life: number;
  /** изменение длины: 1 — рост, 0 — без роста, -4 — укорачивание */
  growth: number;
  effect?: { kind: EffectKind; duration: number };
  weight: number;
  color: string;
  /** минимальная длина змейки, при которой бонус может выпасть */
  minLen?: number;
}

export const BONUS_DEFS: Record<BonusKind, BonusDef> = {
  gold: {
    kind: "gold",
    label: "Золотое яблоко",
    hint: "+50 очков, исчезает через 6 с",
    points: 50,
    life: 6000,
    growth: 1,
    weight: 24,
    color: "#fbbf24",
  },
  bolt: {
    kind: "bolt",
    label: "Турбо-ягода",
    hint: "Скорость ×1,6 на 5 секунд",
    points: 15,
    life: 8000,
    growth: 0,
    effect: { kind: "speed", duration: 5000 },
    weight: 24,
    color: "#ffe14d",
  },
  clock: {
    kind: "clock",
    label: "Замедление",
    hint: "Скорость ×0,65 на 6 секунд",
    points: 15,
    life: 8000,
    growth: 0,
    effect: { kind: "slow", duration: 6000 },
    weight: 24,
    color: "#5eead4",
  },
  crystal: {
    kind: "crystal",
    label: "Кристалл",
    hint: "Съедает 4 звена хвоста",
    points: 20,
    life: 9000,
    growth: -4,
    weight: 16,
    color: "#c084fc",
    minLen: 10,
  },
  shield: {
    kind: "shield",
    label: "Щит",
    hint: "Сквозь стены и хвост 6 секунд",
    points: 25,
    life: 8000,
    growth: 0,
    effect: { kind: "shield", duration: 6000 },
    weight: 12,
    color: "#60a5fa",
  },
};

/** шанс появления бонуса после каждого обычного яблока */
export const BONUS_DROP_CHANCE = 0.42;

/**
 * Текущий интервал тика при съеденных `eaten` яблоках.
 * Мягкая корневая кривая: заметный разгон в начале партии,
 * плавное насыщение и жёсткий предел скорости режима.
 *  - Легко:   170 мс → предел ~122 мс (≈60 яблок)
 *  - Средне:  120 мс → предел ~88 мс  (≈45 яблок, ~900 очков)
 *  - Сложно:  80 мс  → предел ~60 мс  (≈44 яблока, ~1320 очков)
 */
export function tickFor(d: Difficulty, eaten: number): number {
  const curved = d.interval / (1 + d.accel * Math.sqrt(Math.max(0, eaten)));
  return Math.max(d.interval * d.minRatio, curved);
}
