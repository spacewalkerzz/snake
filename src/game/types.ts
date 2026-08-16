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
}

export const DIFFICULTIES: Difficulty[] = [
  {
    key: "easy",
    label: "Легко",
    tagline: "Спокойный темп для разминки",
    interval: 170,
    mult: 1,
    dots: 1,
  },
  {
    key: "medium",
    label: "Средне",
    tagline: "Классическая скорость arcade",
    interval: 120,
    mult: 2,
    dots: 2,
  },
  {
    key: "hard",
    label: "Сложно",
    tagline: "Реакция на пределе",
    interval: 80,
    mult: 3,
    dots: 3,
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
