/* Крошечный WebAudio-синтезатор: никаких ассетов, только осцилляторы. */

type OscType = OscillatorType;

let ctx: AudioContext | null = null;
let enabled = true;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

function tone(
  freq: number,
  dur: number,
  type: OscType = "square",
  vol = 0.045,
  slideTo?: number,
  delay = 0
) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac || ac.state === "suspended") ac?.resume().catch(() => undefined);
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    /* тишина лучше падения */
  }
}

export const sfx = {
  setEnabled(v: boolean) {
    enabled = v;
  },
  isEnabled() {
    return enabled;
  },
  /** вызывать по первому жесту пользователя */
  unlock() {
    const ac = getCtx();
    if (ac && ac.state === "suspended") ac.resume().catch(() => undefined);
  },
  click() {
    tone(740, 0.06, "triangle", 0.03);
  },
  start() {
    tone(330, 0.1, "square", 0.04, 660);
    tone(660, 0.12, "square", 0.035, 990, 0.09);
  },
  pause() {
    tone(520, 0.08, "triangle", 0.035, 340);
  },
  resume() {
    tone(340, 0.08, "triangle", 0.035, 560);
  },
  eat(step: number) {
    const base = 500 + Math.min(step, 12) * 38;
    tone(base, 0.09, "square", 0.045, base * 1.4);
  },
  die() {
    tone(240, 0.42, "sawtooth", 0.06, 46);
    tone(120, 0.5, "square", 0.04, 38, 0.05);
  },
  record() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, 0.16, "triangle", 0.05, undefined, i * 0.09));
  },
};
