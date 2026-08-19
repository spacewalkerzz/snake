import type { ObstacleMode } from "./types";

export interface CampaignLevel {
  id: number;
  name: string;
  tagline: string;
  /** целевой счёт для прохождения */
  target: number;
  /** базовый интервал тика, мс */
  interval: number;
  obstacleMode: ObstacleMode;
  enemies: number;
  portalsOn: boolean;
}

export const CAMPAIGN_LEVELS: CampaignLevel[] = [
  { id: 1,  name: "Первые шаги",     tagline: "Чистое поле. Разомни пальцы.",                    target: 150,  interval: 150, obstacleMode: "none",   enemies: 0, portalsOn: false },
  { id: 2,  name: "Разгон",          tagline: "Темп выше — внимания больше.",                    target: 250,  interval: 140, obstacleMode: "none",   enemies: 0, portalsOn: false },
  { id: 3,  name: "Первые камни",    tagline: "На поле раскиданы валуны.",                       target: 350,  interval: 135, obstacleMode: "stones", enemies: 0, portalsOn: false },
  { id: 4,  name: "Лабиринт",        tagline: "Кирпичные стены. Ищи коридоры.",                  target: 450,  interval: 130, obstacleMode: "maze",   enemies: 0, portalsOn: false },
  { id: 5,  name: "Патруль",         tagline: "Оранжевые блоки патрулируют рельсы.",             target: 550,  interval: 125, obstacleMode: "movers", enemies: 0, portalsOn: false },
  { id: 6,  name: "Норы",            tagline: "Порталы перебрасывают через всё поле.",           target: 650,  interval: 120, obstacleMode: "stones", enemies: 0, portalsOn: true  },
  { id: 7,  name: "Соперник",        tagline: "Первая ИИ-змейка охотится за твоими яблоками.",   target: 800,  interval: 115, obstacleMode: "none",   enemies: 1, portalsOn: false },
  { id: 8,  name: "Двойная угроза",  tagline: "Патруль под щитом порталов и живой соперник.",    target: 950,  interval: 110, obstacleMode: "movers", enemies: 1, portalsOn: true  },
  { id: 9,  name: "Осада",           tagline: "Лабиринт кишит змейками.",                        target: 1100, interval: 105, obstacleMode: "maze",   enemies: 2, portalsOn: false },
  { id: 10, name: "Хаос",            tagline: "Камни, норы и два соперника. Держись.",           target: 1300, interval: 100, obstacleMode: "stones", enemies: 2, portalsOn: true  },
  { id: 11, name: "Логово",          tagline: "Три змейки в лабиринте. Почти финал.",            target: 1500, interval: 95,  obstacleMode: "maze",   enemies: 3, portalsOn: true  },
  { id: 12, name: "Финальный бросок",tagline: "Всё сразу: блоки, порталы и трое соперников.",    target: 1800, interval: 90,  obstacleMode: "movers", enemies: 3, portalsOn: true  },
];

export interface CampaignProgress {
  /** наибольший открытый уровень (1..N) */
  unlocked: number;
  /** лучшие результаты по уровням */
  best: Record<number, number>;
}

const STORAGE_KEY = "snake.campaign";

export function loadCampaignProgress(): CampaignProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CampaignProgress>;
      return {
        unlocked: Math.max(1, Math.min(CAMPAIGN_LEVELS.length, Number(p.unlocked) || 1)),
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

export function levelById(id: number): CampaignLevel | undefined {
  return CAMPAIGN_LEVELS.find((l) => l.id === id);
}

export function nextLevelOf(id: number): CampaignLevel | undefined {
  const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === id);
  return idx >= 0 ? CAMPAIGN_LEVELS[idx + 1] : undefined;
}
