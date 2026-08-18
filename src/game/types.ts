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
  },
];

export const COLS = 21;
export const ROWS = 21;
export const BASE_POINTS = 10;

export type Status = "idle" | "running" | "paused" | "over";

export interface SessionStats {
  games: number;
  apples: number;
  bestLen: number;
}

export function difficultyOf(key: DifficultyKey): Difficulty {
  return DIFFICULTIES.find((d) => d.key === key) ?? DIFFICULTIES[1];
}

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
