/** Author: Codex | Created: 2026-11-25 20:47:01 +08:00 | Deterministic motion primitives shared by Studio and the lab. */
import {spring} from "remotion";

export type MotionTuning = {
  speed?: number; weight?: number; elasticity?: number; damping?: number;
  anticipation?: number; followThrough?: number;
};

/** Bound normalized progress before shaping it. */
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Shape normalized progress with continuous starts and stops unless linear is requested. */
export const easing = (value: number, curve: "smooth" | "out" | "linear" = "smooth") => {
  const t = clamp01(value);
  return curve === "linear" ? t : curve === "out" ? 1 - (1 - t) ** 3 : t ** 3 * (10 + t * (-15 + 6 * t));
};

/** Map seconds to eased progress; positive speed changes the active interval. */
export const phase = (time: number, start: number, duration: number, speed = 1, curve?: Parameters<typeof easing>[1]) => easing((time - start) * speed / Math.max(.001, duration), curve);

/** Offset each successive element by an interval expressed in seconds. */
export const stagger = (start: number, index: number, interval: number) => start + index * interval;

/** Evaluate the spring at an absolute frame, with a short windup and tunable physical response. */
export const springMotion = (frame: number, fps: number, start: number, tune: MotionTuning = {}) => {
  const local = (frame / fps - start) * (tune.speed ?? 1);
  const windup = Math.max(0, tune.anticipation ?? 0);
  if (local < 0) return 0;
  if (local < windup) return -.12 * Math.sin(Math.PI * easing(local / windup));
  return spring({frame: (local - windup) * fps, fps, config: {
    mass: Math.max(.05, tune.weight ?? 1),
    stiffness: Math.max(1, 150 * (tune.elasticity ?? 1)),
    damping: Math.max(1, tune.damping ?? 18),
  }});
};

/** Add a windup and a follow-through bump to an otherwise settled motion. */
export const overshoot = (progress: number, {anticipation = 0, followThrough = 0}: MotionTuning = {}) => {
  const t = clamp01(progress);
  return easing(t) - anticipation * Math.sin(Math.PI * clamp01(t / .27)) ** 2 + followThrough * Math.sin(Math.PI * clamp01((t - .55) / .45)) ** 2;
};

/** Stretch vertically while approximately preserving apparent area. */
export const squashStretch = (compression: number) => {
  const y = Math.max(.55, Math.min(1.45, 1 - compression));
  return {x: 1 / y, y};
};

/** Return weighted shutter samples in seconds for position-based trail blur. */
export const motionBlur = (time: number, fps: number, amount: number, count = 4) =>
  Array.from({length: Math.max(0, count)}, (_, i) => ({time: Math.max(0, time - (i + 1) * amount / (fps * count)), opacity: .16 * (1 - i / count)})).reverse();
