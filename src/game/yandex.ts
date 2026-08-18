/**
 * Обёртка над Yandex Games SDK v2.
 * Полностью безопасна: если SDK не загрузился (локальный запуск, офлайн),
 * все функции становятся no-op, а игра продолжает работать.
 *
 * ВАЖНО для публикации: в консоли Яндекс Игр создайте лидерборд с именем "score".
 */

export const LEADERBOARD_NAME = "score";

interface RewardedCallbacks {
  onOpen?: () => void;
  onRewarded?: () => void;
  onClose?: () => void;
  onError?: (e: unknown) => void;
}

interface YPlayer {
  getUniqueID?: () => string;
  name?: string;
  getData?: (keys?: string[]) => Promise<Record<string, unknown>>;
  setData?: (data: Record<string, unknown>, flush?: boolean) => Promise<void>;
}

interface YLeaderEntry {
  score: number;
  rank: number;
  player: {
    uniqueID?: string;
    publicName?: string;
    name?: string;
    getAvatarSrc?: (size: string) => string;
  };
}

interface YLeaderboards {
  setLeaderboardScore?: (name: string, score: number) => Promise<void>;
  getLeaderboardEntries?: (
    name: string,
    opts?: { quantityTop?: number; includeUser?: boolean; quantityAround?: number }
  ) => Promise<{ entries: YLeaderEntry[] }>;
}

interface YSDK {
  adv: {
    showFullscreenAdv?: (opts?: { callbacks?: Record<string, () => void> }) => void;
    showRewardedVideo?: (opts: { callbacks: RewardedCallbacks }) => void;
  };
  features?: {
    LoadingAPI?: { ready?: () => void };
    GameplayAPI?: { start?: () => void; stop?: () => void };
  };
  environment?: { i18n?: { lang?: string; tld?: string } };
  getPlayer?: (opts?: { scopes?: boolean }) => Promise<YPlayer>;
  getLeaderboards?: () => Promise<YLeaderboards>;
}

type YaGamesStatic = { init: (opts?: Record<string, unknown>) => Promise<YSDK> };

declare global {
  interface Window {
    YaGames?: YaGamesStatic;
  }
}

let ysdk: YSDK | null = null;
let initDone = false;
const waiters: Array<(ok: boolean) => void> = [];

/** Ждём появления window.YaGames (скрипт в index.html), максимум ~4 секунды. */
export function initYaSdk(timeoutMs = 4000): Promise<boolean> {
  if (initDone) return Promise.resolve(ysdk !== null);
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (window.YaGames) {
        window.clearInterval(timer);
        window.YaGames.init()
          .then((sdk) => {
            ysdk = sdk;
            initDone = true;
            waiters.splice(0).forEach((fn) => fn(true));
            resolve(true);
          })
          .catch(() => {
            initDone = true;
            waiters.splice(0).forEach((fn) => fn(false));
            resolve(false);
          });
      } else if (Date.now() - started > timeoutMs) {
        window.clearInterval(timer);
        initDone = true;
        waiters.splice(0).forEach((fn) => fn(false));
        resolve(false);
      }
    }, 120);
  });
}

export function isSdkReady(): boolean {
  return ysdk !== null;
}

export function sdkLang(): string {
  return ysdk?.environment?.i18n?.lang ?? "ru";
}

/** Сигнал платформе: игра загрузилась и готова к показу рекламы. */
export function loadingReady() {
  try {
    ysdk?.features?.LoadingAPI?.ready?.();
  } catch { /* noop */ }
}

/** Сигналы начала/конца геймплея — без них SDK может показать рекламу поверх игры. */
export function gameplayStart() {
  try {
    ysdk?.features?.GameplayAPI?.start?.();
  } catch { /* noop */ }
}

export function gameplayStop() {
  try {
    ysdk?.features?.GameplayAPI?.stop?.();
  } catch { /* noop */ }
}

/** Полноэкранная реклама (interstitial) — вызываем только вне геймплея. */
export function showInterstitial(): void {
  if (!ysdk?.adv?.showFullscreenAdv) return;
  try {
    gameplayStop();
    ysdk.adv.showFullscreenAdv({
      callbacks: {
        onClose: () => undefined,
        onError: () => undefined,
      },
    });
  } catch { /* noop */ }
}

/** Rewarded-видео: награда выдаётся только в onRewarded. */
export function showRewarded(cb: RewardedCallbacks): boolean {
  if (!ysdk?.adv?.showRewardedVideo) {
    cb.onError?.(new Error("no-sdk"));
    return false;
  }
  try {
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => cb.onOpen?.(),
        onRewarded: () => cb.onRewarded?.(),
        onClose: () => cb.onClose?.(),
        onError: (e) => cb.onError?.(e),
      },
    });
    return true;
  } catch (e) {
    cb.onError?.(e);
    return false;
  }
}

/* ---------- облачные сохранения рекордов ---------- */

export async function cloudGetBests(): Promise<Record<string, number> | null> {
  try {
    if (!ysdk?.getPlayer) return null;
    const player = await ysdk.getPlayer({ scopes: false });
    const data = (await player.getData?.(["snakeBests"])) as
      | { snakeBests?: Record<string, number> }
      | undefined;
    return data?.snakeBests ?? null;
  } catch {
    return null;
  }
}

export async function cloudSaveBests(bests: Record<string, number>): Promise<void> {
  try {
    if (!ysdk?.getPlayer) return;
    const player = await ysdk.getPlayer({ scopes: false });
    await player.setData?.({ snakeBests: bests }, true);
  } catch { /* noop */ }
}

/* ---------- лидерборд ---------- */

export async function submitScore(score: number): Promise<void> {
  try {
    if (!ysdk?.getLeaderboards || score <= 0) return;
    const lb = await ysdk.getLeaderboards();
    await lb.setLeaderboardScore?.(LEADERBOARD_NAME, score);
  } catch { /* noop */ }
}

export interface LeaderRow {
  rank: number;
  name: string;
  score: number;
  isMe: boolean;
  avatar?: string;
}

export async function fetchTop(count = 10): Promise<LeaderRow[]> {
  if (!ysdk?.getLeaderboards) throw new Error("no-sdk");
  const lb = await ysdk.getLeaderboards();
  if (!lb.getLeaderboardEntries) throw new Error("no-api");
  const res = await lb.getLeaderboardEntries(LEADERBOARD_NAME, {
    quantityTop: count,
    includeUser: true,
    quantityAround: 2,
  });
  let myId: string | undefined;
  try {
    const player = await ysdk.getPlayer?.({ scopes: false });
    myId = player?.getUniqueID?.();
  } catch { /* аноним */ }
  return (res.entries ?? []).map((e) => ({
    rank: e.rank,
    name: e.player?.publicName || e.player?.name || "Аноним",
    score: e.score,
    isMe: !!myId && e.player?.uniqueID === myId,
    avatar: (() => {
      try {
        return e.player?.getAvatarSrc?.("small");
      } catch {
        return undefined;
      }
    })(),
  }));
}
