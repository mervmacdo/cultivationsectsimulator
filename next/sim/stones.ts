// Graded spirit stones. Costs are in low-grade value; payment breaks larger stones as needed.
import { GRADE_VALUE } from './data';
import type { GameState, Grade } from './types';

export function stonesValue(s: GameState): number {
  return s.stones.low + s.stones.mid * GRADE_VALUE.mid + s.stones.high * GRADE_VALUE.high;
}

export function canAfford(s: GameState, low: number): boolean {
  return stonesValue(s) >= low;
}

/** Pays an amount in low-grade value, breaking mid and high stones if needed. Mutates s. */
export function pay(s: GameState, low: number): boolean {
  if (!canAfford(s, low)) return false;
  while (s.stones.low < low) {
    if (s.stones.mid > 0) {
      s.stones.mid--;
      s.stones.low += GRADE_VALUE.mid;
    } else {
      s.stones.high--;
      s.stones.mid += GRADE_VALUE.high / GRADE_VALUE.mid;
    }
  }
  s.stones.low -= low;
  return true;
}

export function gain(s: GameState, grade: Grade, n: number): void {
  s.stones[grade] += n;
}

export function formatStones(low: number): string {
  if (low >= GRADE_VALUE.high && low % GRADE_VALUE.high === 0) return `${low / GRADE_VALUE.high} high`;
  if (low >= GRADE_VALUE.mid * 10) return `${(low / GRADE_VALUE.mid).toFixed(low % GRADE_VALUE.mid ? 1 : 0)} mid`;
  return `${low} low`;
}
