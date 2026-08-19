interface IconProps {
  className?: string;
  strokeWidth?: number;
}

const base = (className?: string) => className ?? "w-5 h-5";

export function IconPlay({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={base(className)} aria-hidden>
      <path d="M8 5.5a1 1 0 0 1 1.53-.85l10 6.5a1 1 0 0 1 0 1.7l-10 6.5A1 1 0 0 1 8 18.5v-13Z" />
    </svg>
  );
}

export function IconPause({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={base(className)} aria-hidden>
      <rect x="6" y="4.5" width="4" height="15" rx="1.4" />
      <rect x="14" y="4.5" width="4" height="15" rx="1.4" />
    </svg>
  );
}

export function IconRestart({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <path d="M3 12a9 9 0 1 0 3.4-7.05" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

export function IconCrown({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={base(className)} aria-hidden>
      <path d="M3 8.6a1 1 0 0 1 1.6-.76l3.9 3.1 3.65-5.5a1 1 0 0 1 1.7 0l3.65 5.5 3.9-3.1A1 1 0 0 1 23 8.6l-1.7 8.6a1 1 0 0 1-1 .8H5.7a1 1 0 0 1-1-.8L3 8.6Z" />
      <rect x="4" y="19" width="16" height="2.2" rx="1.1" />
    </svg>
  );
}

export function IconSound({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 6a9 9 0 0 1 0 12" />
    </svg>
  );
}

export function IconMuted({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      <path d="m16 9 5 6" />
      <path d="m21 9-5 6" />
    </svg>
  );
}

export function IconLock({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSliders({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" className={base(className)} aria-hidden>
      <path d="M4 7h9M19.5 7H20M4 12h2.5M12 12h8M4 17h11M20.5 17H20" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="9" cy="12" r="2.2" />
      <circle cx="17.5" cy="17" r="2.2" />
    </svg>
  );
}

export function IconFlag({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path d="M6 2.8v18.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6.5 4h11l-2.7 4 2.7 4h-11z" fill="currentColor" />
    </svg>
  );
}

export function IconStar({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={base(className)} aria-hidden>
      <path d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.8Z" />
    </svg>
  );
}

export function IconChevron({ className, direction = "up" }: IconProps & { direction?: "up" | "down" | "left" | "right" }) {
  const rot = { up: 0, right: 90, down: 180, left: 270 }[direction];
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className={base(className)} style={{ transform: `rotate(${rot}deg)` }} aria-hidden>
      <path d="m5 15 7-7 7 7" />
    </svg>
  );
}

export function IconApple({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path d="M12 6.5c-.4-1.6.5-3.3 2.2-3.8" fill="none" stroke="#7a4a21" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.4 4.6c1.9-.3 3 .7 3.2 2-1.6.5-2.9-.3-3.2-2Z" fill="#4ade80" />
      <path
        d="M12 8.2c-1-.9-2.4-1.3-3.8-.9C5.4 8 3.6 10.6 4.2 14c.6 3.4 3 6.4 5.4 6.4 1 0 1.7-.5 2.4-.5s1.4.5 2.4.5c2.4 0 4.8-3 5.4-6.4.6-3.4-1.2-6-4-6.7-1.4-.4-2.8 0-3.8.9Z"
        fill="#f1503f"
      />
      <ellipse cx="9" cy="11.4" rx="1.3" ry="0.9" fill="rgba(255,255,255,0.55)" transform="rotate(-24 9 11.4)" />
    </svg>
  );
}

export function IconSnakeMark({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" className={base(className)} aria-hidden>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="#103023" stroke="#2b5a44" strokeWidth="2" />
      <path
        d="M14 31c0-4 3.2-6 7-6h6c3 0 5-1.6 5-4s-2-4-5-4h-8"
        fill="none"
        stroke="#8be448"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
      <circle cx="34.5" cy="31" r="5" fill="#d9ff5e" />
      <circle cx="33" cy="29.6" r="1.15" fill="#123024" />
      <circle cx="36.4" cy="29.6" r="1.15" fill="#123024" />
      <circle cx="12.5" cy="17" r="3.4" fill="#f1503f" />
      <path d="M12.5 13.2c.8-1.4 2.4-1.6 3.4-1" fill="none" stroke="#4ade80" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function IconBolt({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={base(className)} aria-hidden>
      <path d="M13.4 2 5 13.5h5.2L10 22l8.6-11.7h-5.4L13.4 2Z" />
    </svg>
  );
}

export function IconRuler({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <path d="M21 8 8 21l-5-5L16 3l5 5Z" />
      <path d="m7.5 10.5 2 2" />
      <path d="m10.5 7.5 2 2" />
      <path d="m13.5 4.5 2 2" />
    </svg>
  );
}

export function IconHand({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <path d="M9 11V4.8a1.8 1.8 0 0 1 3.6 0V10" />
      <path d="M12.6 10V3.9a1.8 1.8 0 0 1 3.6 0V10" />
      <path d="M16.2 10V5.4a1.8 1.8 0 0 1 3.6 0V13c0 4.8-3.2 8-8 8-3.8 0-5.7-2-7.6-5.8L3 12.7a1.9 1.9 0 0 1 3.2-2L9 13.6" />
    </svg>
  );
}

export function IconKeyboard({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <rect x="2" y="6" width="20" height="12" rx="2.5" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6" />
    </svg>
  );
}

export function IconGoldApple({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path d="M12 6.5c-.4-1.6.5-3.3 2.2-3.8" fill="none" stroke="#7a4a21" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.4 4.6c1.9-.3 3 .7 3.2 2-1.6.5-2.9-.3-3.2-2Z" fill="#4ade80" />
      <path
        d="M12 8.2c-1-.9-2.4-1.3-3.8-.9C5.4 8 3.6 10.6 4.2 14c.6 3.4 3 6.4 5.4 6.4 1 0 1.7-.5 2.4-.5s1.4.5 2.4.5c2.4 0 4.8-3 5.4-6.4.6-3.4-1.2-6-4-6.7-1.4-.4-2.8 0-3.8.9Z"
        fill="#fbbf24"
      />
      <ellipse cx="9" cy="11.4" rx="1.3" ry="0.9" fill="rgba(255,255,255,0.6)" transform="rotate(-24 9 11.4)" />
      <path d="m16.2 10.2.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z" fill="#fff3c4" />
    </svg>
  );
}

export function IconClock({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={base(className)} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 1.8" />
    </svg>
  );
}

export function IconCrystal({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path d="M12 2.5 19 9l-7 12.5L5 9l7-6.5Z" fill="#c084fc" />
      <path d="M12 2.5 19 9H5l7-6.5Z" fill="#e3c7ff" />
      <path d="M12 2.5 14.6 9 12 21.5 9.4 9 12 2.5Z" fill="#a855f7" opacity="0.55" />
    </svg>
  );
}

export function IconWall({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <rect x="2.5" y="4" width="19" height="16" rx="2" fill="#5b6f63" />
      <path d="M2.5 9.3h19M2.5 14.6h19M8 4v5.3M15 4v5.3M5 9.3v5.3M12 9.3v5.3M19 9.3v5.3M8 14.6V20M15 14.6V20" stroke="#2f3d35" strokeWidth="1.4" />
      <rect x="2.5" y="4" width="19" height="3" rx="2" fill="#748c7d" />
    </svg>
  );
}

export function IconMover({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path d="M3 12h18" stroke="#e2571b" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 3.4" />
      <path d="m5.5 9.5-3 2.5 3 2.5" fill="none" stroke="#ff9f43" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m18.5 9.5 3 2.5-3 2.5" fill="none" stroke="#ff9f43" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="8" y="8" width="8" height="8" rx="1.8" fill="#ff9f43" />
      <path d="m9.6 14.4 4.8-4.8M9.6 11.2l1.6-1.6M12.8 14.4l1.6-1.6" stroke="#7a2f0e" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconPortal({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <circle cx="8" cy="12" r="5.2" fill="none" stroke="#22d3ee" strokeWidth="1.8" strokeDasharray="6 3" strokeLinecap="round" />
      <circle cx="8" cy="12" r="2.2" fill="#062a33" stroke="#67e8f9" strokeWidth="1" />
      <circle cx="17" cy="12" r="4.2" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeDasharray="5 3" strokeLinecap="round" />
      <circle cx="17" cy="12" r="1.7" fill="#201533" stroke="#c4b5fd" strokeWidth="1" />
      <path d="M10.6 10.4c1.2-.9 2.6-1 3.9-.3" fill="none" stroke="#8be9f9" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M13.5 14.2c-1 .5-2.1.5-3 .1" fill="none" stroke="#c4b5fd" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function IconFoe({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path
        d="M5 17.5c0-3.2 2.6-4.6 5.7-4.6h3.6c2.4 0 4-1.2 4-3s-1.6-3-4-3H9"
        fill="none"
        stroke="#ff7a45"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <circle cx="18.6" cy="17.5" r="4" fill="#ffab85" />
      <circle cx="17.3" cy="16.4" r="0.95" fill="#7a1f0e" />
      <circle cx="20.1" cy="16.4" r="0.95" fill="#7a1f0e" />
      <path d="m17 14.6 1.3.9M20.4 14.6l-1.3.9" stroke="#7a1f0e" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function IconShield({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={base(className)} aria-hidden>
      <path
        d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6l8-3Z"
        fill="#60a5fa"
      />
      <path d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10V2.5Z" fill="#3b82f6" />
      <path d="m8.6 11.6 2.3 2.3 4.5-4.6" fill="none" stroke="#eaf4ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
