import { useEffect, useRef, useState } from 'react';

/** Default length of a count-up tween. Interaction effects stay at or under ~600 ms. */
export const COUNT_UP_DEFAULT_MS = 600;
/** Number of visible steps, so the number ticks like an arcade score instead of gliding. */
export const COUNT_UP_STEPS = 12;

/**
 * The value shown at progress `t` (0 to 1) of a stepped, ease-out count from `from` to `to`.
 * Always an integer between the two, and exactly `to` once `t` reaches 1.
 */
export function countUpValue(from: number, to: number, t: number, steps = COUNT_UP_STEPS): number {
  if (t >= 1) return to;
  const clamped = Math.max(0, t);
  const stepped = Math.floor(clamped * steps) / steps;
  const eased = 1 - (1 - stepped) ** 3;
  return Math.round(from + (to - from) * eased);
}

/**
 * Tweens from the previously shown value to `target`. The first render and every change while motion
 * is off jump straight to the target. Fire-and-forget: a new target restarts from the current value.
 */
export function useCountUp(target: number, motion: boolean, durationMs = COUNT_UP_DEFAULT_MS): number {
  const [value, setValue] = useState(target);
  const shown = useRef(target);
  useEffect(() => {
    if (!motion || shown.current === target) {
      shown.current = target;
      setValue(target);
      return undefined;
    }
    const from = shown.current;
    const start = performance.now();
    let raf = 0;
    const frame = (): void => {
      const t = (performance.now() - start) / durationMs;
      shown.current = countUpValue(from, target, t);
      setValue(shown.current);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target, motion, durationMs]);
  return value;
}
