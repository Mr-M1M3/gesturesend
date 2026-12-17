import { prefersReducedMotion } from "svelte/motion";
import { cubicOut } from "svelte/easing";

/** Duration in ms, collapsed to 0 when the user prefers reduced motion. */
export function dur(ms: number): number {
  return prefersReducedMotion.current ? 0 : ms;
}

/** Stagger delay for grid items, capped so long or growing lists never lag. */
export function stagger(index: number, step = 40, cap = 6): number {
  return dur(Math.min(index, cap) * step);
}

export const ease = cubicOut;
