/**
 * Обёртка над Yandex Games SDK v2.
 * Полностью безопасна: если SDK не загрузился (локальный запуск, офлайн),
 * все функции молча становятся no-op — игра работает как обычно.
 *
 * ВАЖНО для публикации: в консоли платформы создайте лидерборд с именем "score".
 */

export const LEADERBOARD_NAME = "score";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface YaWindow {
  YaGames?: {
    init: (opts?: any) => Promise<any>;
  };
  ysdk?: any;
}

let ysdk: any = null;
let initPromise: Promise<any> | null = null;

function win(): YaWindow {
  return typeof window !== "undefined" ? (window as YaWindow) : {};
}

/** Инициализация SDK. Ждёт до ~4 секунд, затем сообщает, что SDK недоступен. */
export function initYaSdk(): Promise<boolean> {
  const w = win();
  if (ysdk) return Promise.resolve(true);
  if (!w.YaGames) return Promise.resolve(false);
  if (!initPromise) {
    initPromise = Promise.race([
      w.YaGames.init().then((sdk) => {
        ysdk = sdk;
        w.ysdk = sdk;
        return true;
      }),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4000)),
    ]).catch(() => false);
  }
  return initPromise;
}

export function isSdkReady(): boolean {
  return !!ysdk;
}

/* ---------- рекламные модули ---------- */

let adv: any = null;

async function getAdv(): Promise<any | null> {
  if (!ysdk) return null;
  try {
    if (!adv) adv = await ysdk.adv?.();
    return adv ?? null;
  } catch {
    return null;
  }
}

/** Полноэкранная реклама вне геймплея. Никогда не мешает игровому процессу. */
export async function showInterstitial(): Promise<void> {
  const a = await getAdv();
  if (!a?.showFullscreenAdv) return;
  try {
    a.showFullscreenAdv();
  } catch {
    /* реклама — не повод падать */
  }
}

interface RewardedHandlers {
  onRewarded?: () => void;
  onClose?: () => void;
  onError?: () => void;
}

/**
 * Rewarded-видео. Возвращает true, если ролик реально запрошен у платформы,
 * иначе false (локальный режим / SDK недоступен).
 */
export function showRewarded(h: RewardedHandlers): boolean {
  if (!ysdk?.adv?.showRewardedVideo) {
    h.onError?.();
    return false;
  }
  let rewarded = false;
  try {
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onRewarded: () => {
          rewarded = true;
          h.onRewarded?.();
        },
        onClose: () => {
          if (!rewarded) h.onClose?.();
          else h.onClose?.();
        },
        onError: () => h.onError?.(),
      },
    });
  } catch {
    h.onError?.();
    return false;
  }
  return true;
}

/* ---------- сигналы платформы ---------- */

export function gameplayStart() {
  try {
    ysdk?.features?.GameplayAPI?.start();
  } catch { /* noop */ }
}

export function gameplayStop() {
  try {
    ysdk?.features?.GameplayAPI?.stop();
  } catch { /* noop */ }
}

export function loadingReady() {
  try {
    ysdk?.features?.LoadingAPI?.ready();
  } catch { /* noop */ }
}

/* ---------- игрок и облако ---------- */

let playerPromise: Promise<any | null> | null = null;

function getPlayer(): Promise<any | null> {
  if (!ysdk?.getPlayer) return Promise.resolve(null);
  if (!playerPromise) {
    playerPromise = ysdk
      .getPlayer({ scopes: false })
      .catch(() => null);
  }
  return playerPromise ?? Promise.resolve(null);
}

export async function cloudSaveBests(bests: Record<string, number>): Promise<void> {
  const p = await getPlayer();
  if (!p?.setData) return;
  try {
    await p.setData({ snakeBests: bests }, true);
  } catch { /* noop */ }
}

export async function cloudGetBests(): Promise<Record<string, number> | null> {
  const p = await getPlayer();
  if (!p?.getData) return null;
  try {
    const data = await p.getData(["snakeBests"]);
    const b = data?.snakeBests;
    return b && typeof b === "object" ? (b as Record<string, number>) : null;
  } catch {
    return null;
  }
}

/* ---------- лидерборд ---------- */

export async function submitScore(score: number): Promise<void> {
  if (!ysdk?.getLeaderboards || score <= 0) return;
  try {
    const lb = await ysdk.getLeaderboards();
    await lb.setLeaderboardScore?.(LEADERBOARD_NAME, score);
  } catch { /* noop */ }
}

export interface LeaderRow {
  rank: number;
  name: string;
  score: number;
  avatar?: string;
  isMe: boolean;
}

export async function fetchTop(count = 10): Promise<LeaderRow[]> {
  if (!ysdk?.getLeaderboards) throw new Error("no-sdk");
  const lb = await ysdk.getLeaderboards();
  if (!lb.getLeaderboardEntries) throw new Error("no-api");
  const res = await lb.getLeaderboardEntries(LEADERBOARD_NAME, {
    quantityTop: count,
    includeUser: true,
    quantityAround: 3,
  });
  let meId: string | null = null;
  try {
    const p = await getPlayer();
    meId = p?.getUniqueID?.() ?? p?.uniqueID ?? null;
  } catch { /* noop */ }
  return (res.entries ?? []).map((e: any, i: number) => {
    const uid = e.player?.uniqueID ?? e.player?.publicId ?? null;
    return {
      rank: e.rank ?? i + 1,
      name:
        e.player?.publicName ||
        (e.player?.scopePermissions?.public_name === "allow" ? e.player.publicName : "") ||
        "Игрок",
      score: e.score ?? 0,
      avatar: e.player?.getAvatarSrc?.("small") ?? undefined,
      isMe: !!meId && uid === meId,
    };
  });
}

/** Язык пользователя платформы (для будущих переводов). */
export function sdkLang(): string {
  try {
    return ysdk?.environment?.i18n?.lang ?? "ru";
  } catch {
    return "ru";
  }
}
