import { useCallback, useEffect, useRef, useState } from "react";
import { IconFlag, IconLock, IconMuted, IconSliders, IconSnakeMark, IconSound } from "./Icons";

type ModeId = "custom" | "campaign";

/**
 * Главное меню — стартовый экран игры.
 * Открывается поверх живого игрового поля (оно продолжает отрисовываться
 * позади, слегка затемнённое) и перехватывает клавиатуру, чтобы Enter/Space
 * не запускали забег до выбора режима.
 */
export function MainMenu({
  onCustom,
  soundOn,
  onToggleSound,
}: {
  onCustom: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const [cursor, setCursor] = useState<ModeId>("custom");
  const [locked, setLocked] = useState(false); // «кампания скоро» — лёгкая тряска
  const [notice, setNotice] = useState(false);
  const noticeTimer = useRef<number | undefined>(undefined);

  const trySelect = useCallback(
    (id: ModeId) => {
      if (id === "custom") {
        onCustom();
        return;
      }
      // кампания пока закрыта — даём понятную обратную связь
      setLocked(true);
      setNotice(true);
      window.setTimeout(() => setLocked(false), 450);
      window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setNotice(false), 2200);
    },
    [onCustom]
  );

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  // Перехватываем клавиатуру в фазе capture: пока меню открыто,
  // глобальные обработчики игры (Enter/Space → старт) не срабатывают.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === "ArrowUp" || code === "ArrowDown" || code === "KeyW" || code === "KeyS") {
        e.preventDefault();
        e.stopPropagation();
        setCursor((c) => (c === "custom" ? "campaign" : "custom"));
        return;
      }
      if (code === "Enter" || code === "Space" || code === "NumpadEnter") {
        e.preventDefault();
        e.stopPropagation();
        trySelect(cursor);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [cursor, trySelect]);

  const modes: {
    id: ModeId;
    name: string;
    desc: string;
    icon: React.ReactNode;
    available: boolean;
  }[] = [
    {
      id: "custom",
      name: "Кастом",
      desc: "Свободная игра: сложность, препятствия, враги, порталы и бонусы — всё настраивается",
      icon: <IconSliders className="h-5 w-5" />,
      available: true,
    },
    {
      id: "campaign",
      name: "Кампания",
      desc: "Сюжетные уровни с нарастающей сложностью",
      icon: <IconFlag className="h-5 w-5" />,
      available: false,
    },
  ];

  return (
    <div className="overlay-fade fixed inset-0 z-40 flex items-center justify-center bg-[#050f0a]/82 p-4 backdrop-blur-[5px]">
      <div className="rise-in panel w-full max-w-md rounded-3xl px-6 py-8 sm:px-8">
        {/* шапка */}
        <div className="flex items-center gap-4">
          <div className="logo-wiggle shrink-0">
            <IconSnakeMark className="h-14 w-14" />
          </div>
          <div>
            <h1 className="title-in font-display text-4xl font-black leading-none tracking-tight text-[#eafff1]">
              ЗМЕЙ<span className="text-[#b8f34e]">КА</span>
            </h1>
            <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-[#5f8a75]">
              выбери режим
            </p>
          </div>
          <button
            onClick={onToggleSound}
            aria-label={soundOn ? "Выключить звук" : "Включить звук"}
            className="btn-press ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#23503c] bg-[#0f2b20] text-[#8fb8a3] hover:border-[#3a7a5c] hover:text-[#b8f34e] outline-none focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60"
          >
            {soundOn ? <IconSound className="h-4.5 w-4.5" /> : <IconMuted className="h-4.5 w-4.5" />}
          </button>
        </div>

        {/* режимы */}
        <div className="mt-7 flex flex-col gap-3" role="menu" aria-label="Режимы игры">
          {modes.map((m) => {
            const active = cursor === m.id;
            return (
              <button
                key={m.id}
                role="menuitem"
                aria-disabled={!m.available}
                onMouseEnter={() => setCursor(m.id)}
                onClick={() => trySelect(m.id)}
                className={`group relative flex items-center gap-4 rounded-2xl border px-4 py-4 text-left outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#b8f34e]/60 ${
                  locked && m.id === "campaign" ? "shake-x" : ""
                } ${
                  active
                    ? m.available
                      ? "border-[#b8f34e]/70 bg-[#b8f34e]/8 shadow-[0_10px_36px_-10px_rgba(184,243,78,0.45)]"
                      : "border-[#3a5a4a] bg-[#12301f]/60"
                    : m.available
                      ? "border-[#23503c] bg-[#0c2118]/70 hover:border-[#3a7a5c]"
                      : "border-[#1e3a2e] bg-[#0a1d14]/70"
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    active && m.available
                      ? "border-[#b8f34e]/60 bg-[#b8f34e]/15 text-[#b8f34e]"
                      : m.available
                        ? "border-[#23503c] bg-[#0f2b20] text-[#8fb8a3] group-hover:text-[#b8f34e]"
                        : "border-[#1e3a2e] bg-[#0d2418] text-[#4c6f5c]"
                  }`}
                >
                  {m.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span
                      className={`font-display text-sm font-bold uppercase tracking-wide ${
                        m.available ? "text-[#eafff1]" : "text-[#7a9c88]"
                      }`}
                    >
                      {m.name}
                    </span>
                    {!m.available && (
                      <span className="rounded-md border border-[#fbbf24]/40 bg-[#2b2008]/70 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-[#fbbf24]">
                        скоро
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-[12px] leading-snug text-[#7fa98f]">{m.desc}</span>
                </span>
                <span className="shrink-0">
                  {m.available ? (
                    <svg
                      viewBox="0 0 24 24"
                      className={`h-5 w-5 transition-all duration-150 ${
                        active ? "translate-x-0 text-[#b8f34e] opacity-100" : "-translate-x-1 text-[#4c6f5c] opacity-40"
                      }`}
                      fill="currentColor"
                      aria-hidden
                    >
                      <path d="M8 5.5a1 1 0 0 1 1.53-.85l10 6.5a1 1 0 0 1 0 1.7l-10 6.5A1 1 0 0 1 8 18.5v-13Z" />
                    </svg>
                  ) : (
                    <IconLock className="h-5 w-5 text-[#4c6f5c]" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* уведомление о закрытом режиме */}
        <div aria-live="polite" className="mt-3 min-h-[20px] text-center">
          {notice && (
            <p className="overlay-fade text-[12px] font-semibold text-[#fbbf24]">
              Кампания в разработке — пока играй в «Кастом»
            </p>
          )}
        </div>

        {/* старт */}
        <button
          onClick={() => trySelect("custom")}
          className="play-glow btn-press mt-2 inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#b8f34e] px-6 py-4 font-display text-sm font-bold uppercase tracking-widest text-[#0c2416]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
            <path d="M8 5.5a1 1 0 0 1 1.53-.85l10 6.5a1 1 0 0 1 0 1.7l-10 6.5A1 1 0 0 1 8 18.5v-13Z" />
          </svg>
          Играть
        </button>

        {/* подсказка по клавишам */}
        <p className="mt-5 hidden items-center justify-center gap-2 text-[12px] font-medium text-[#5f8a75] sm:flex">
          <span className="kbd">↑</span>
          <span className="kbd">↓</span>
          <span>выбор</span>
          <span className="mx-1 h-3 w-px bg-[#23503c]" />
          <span className="kbd">Enter</span>
          <span>начать</span>
        </p>
        <p className="blink-soft mt-4 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4c6f5c] sm:hidden">
          нажми «Играть»
        </p>
      </div>
    </div>
  );
}
