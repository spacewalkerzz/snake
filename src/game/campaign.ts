import type { ObstacleMode } from "./types";

export interface CampaignLevel {
  id: number;
  name: string;
  desc: string;
  /** базовый интервал тика, мс (чем меньше — тем быстрее) */
  interval: number;
  /** очков нужно набрать, чтобы пройти уровень */
  target: number;
  obstacleMode: ObstacleMode;
  portalsOn: boolean;
  enemies: number;
}

export interface CampaignProgress {
  /** самый высокий открытый уровень (1-based) */
  unlocked: number;
  /** лучший счёт по каждому уровню */
  best: Record<number, number>;
}

export const CAMPAIGN_LEVELS: CampaignLevel[] = [
  { id: 1, name: "Разминка", desc: "Чистое поле, медленный темп. Освойся.", interval: 165, target: 60, obstacleMode: "none", portalsOn: false, enemies: 0 },
  { id: 2, name: "Первые камни", desc: "На поле появились валуны. Обходи их.", interval: 155, target: 90, obstacleMode: "stones", portalsOn: false, enemies: 0 },
  { id: 3, name: "Кирпичный двор", desc: "Лабиринт из стен. Ищи коридоры.", interval: 155, target: 110, obstacleMode: "maze", portalsOn: false, enemies: 0 },
  { id: 4, name: "Патруль", desc: "Движущиеся блоки ходят по рельсам.", interval: 150, target: 130, obstacleMode: "movers", portalsOn: false, enemies: 0 },
  { id: 5, name: "Кротовые норы", desc: "Камни и пара порталов. Teleport!", interval: 145, target: 150, obstacleMode: "stones", portalsOn: true, enemies: 0 },
  { id: 6, name: "Охотник", desc: "Первая ИИ-змейка. Не дай подрезать себя.", interval: 140, target: 150, obstacleMode: "none", portalsOn: false, enemies: 1 },
  { id: 7, name: "Двойной патруль", desc: "Блоки и порталы. Рассчитывай маршрут.", interval: 140, target: 180, obstacleMode: "movers", portalsOn: true, enemies: 0 },
  { id: 8, name: "Засада", desc: "Лабиринт и две змейки в засаде.", interval: 135, target: 200, obstacleMode: "maze", portalsOn: false, enemies: 2 },
  { id: 9, name: "Логово", desc: "Камни, норы и два охотника.", interval: 130, target: 230, obstacleMode: "stones", portalsOn: true, enemies: 2 },
  { id: 10, name: "Апокалипсис", desc: "Лабиринт, норы и три змейки. Удачи.", interval: 120, target: 300, obstacleMode: "maze", portalsOn: true, enemies: 3 },
];

const STORAGE_KEY = "snake.campaign";

export function loadCampaignProgress(): CampaignProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CampaignProgress>;
      return {
        unlocked: typeof p.unlocked === "number" ? Math.max(1, p.unlocked) : 1,
        best: p.best && typeof p.best === "object" ? p.best : {},
      };
    }
  } catch { /* noop */ }
  return { unlocked: 1, best: {} };
}

export function saveCampaignProgress(p: CampaignProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch { /* noop */ }
}

export function levelById(id: number): CampaignLevel | null {
  return CAMPAIGN_LEVELS.find((l) => l.id === id) ?? null;
}

export function nextLevelOf(id: number): CampaignLevel | null {
  return levelById(id + 1);
}

/** звёзды за уровень по счёту относительно цели */
export function starsFor(score: number, target: number): 0 | 1 | 2 | 3 {
  if (score >= target * 2) return 3;
  if (score >= target * 1.5) return 2;
  if (score >= target) return 1;
  return 0;
}
