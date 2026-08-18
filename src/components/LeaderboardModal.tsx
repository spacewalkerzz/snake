import { useEffect, useState } from "react";
import { fetchTop, isSdkReady, type LeaderRow } from "../game/yandex";
import { IconCrown } from "./Icons";

export function LeaderboardModal({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    if (!isSdkReady()) {
      setLoading(false);
      setError(true);
      return;
    }
    fetchTop(10)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const medal = (rank: number) =>
    rank === 1 ? "bg-[#fbbf24] text-[#3d2b00]" : rank === 2 ? "bg-[#cbd5e1] text-[#293241]" : rank === 3 ? "bg-[#d08a4e] text-[#3a2108]" : "bg-[#1e3f30] text-[#8fb8a3]";

  return (
    <div
      className="overlay-fade fixed inset-0 z-50 flex items-center justify-center bg-[#04100a]/85 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Таблица рекордов"
    >
      <div
        className="rise-in panel w-full max-w-md rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-[0.2em] text-[#eafff1]">
            <IconCrown className="h-4 w-4 text-[#fbbf24]" />
            Топ игроков
          </h2>
          <button
            onClick={onClose}
            className="btn-press rounded-lg border border-[#1e3f30] bg-[#0c2118] px-2.5 py-1 text-xs font-bold text-[#8fb8a3] hover:text-[#eafff1] outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60"
          >
            Закрыть
          </button>
        </div>

        {loading && (
          <div className="flex flex-col items-center gap-3 py-10">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#1e3f30] border-t-[#b8f34e]" />
            <p className="text-xs font-semibold text-[#6f9c86]">Загружаем рекорды…</p>
          </div>
        )}

        {!loading && error && (
          <div className="py-8 text-center">
            <p className="text-sm font-bold text-[#ffd166]">Лидерборд недоступен</p>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[#6f9c86]">
              Таблица рекордов работает в версии игры для Яндекс Игр. Локальные рекорды
              сохраняются на этом устройстве.
            </p>
          </div>
        )}

        {!loading && !error && (
          <div className="scroll-slim max-h-[52vh] overflow-y-auto pr-1">
            {rows && rows.length === 0 && (
              <p className="py-8 text-center text-xs font-semibold text-[#6f9c86]">
                Пока нет результатов — станьте первым!
              </p>
            )}
            <ul className="flex flex-col gap-1.5">
              {rows?.map((r) => (
                <li
                  key={`${r.rank}-${r.name}`}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    r.isMe
                      ? "border-[#b8f34e]/50 bg-[#b8f34e]/10"
                      : "border-[#16352a] bg-[#0c2118]/60"
                  }`}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${medal(r.rank)}`}>
                    {r.rank}
                  </span>
                  {r.avatar ? (
                    <img src={r.avatar} alt="" className="h-7 w-7 shrink-0 rounded-full border border-[#23503c] object-cover" />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#23503c] bg-[#10301f] text-[10px] font-black text-[#8fb8a3]">
                      {r.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#d9efe3]">
                    {r.name}
                    {r.isMe && <span className="ml-2 rounded bg-[#b8f34e] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#0c2416]">вы</span>}
                  </span>
                  <span className="font-display text-sm font-black text-[#fbbf24]">{r.score}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-4 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4f7a64]">
          Яндекс Игры · лидерборд «score»
        </p>
      </div>
    </div>
  );
}
