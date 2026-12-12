export type SpellEventType =
  | 'surge'
  | 'supernova'
  | 'clap'
  | 'orb_blast'
  | 'mode_switch'
  | 'fusion';

export interface ComboState {
  count: number;
  multiplier: number;
  timerRatio: number; // 0..1 remaining time before combo decays
  rankLabel: string;
  lastEvent: SpellEventType | null;
}

const COMBO_WINDOW_SEC = 5.5;

function getRankLabel(count: number): string {
  if (count >= 10) return 'Transcendent';
  if (count >= 7) return 'Mythic Overdrive';
  if (count >= 4) return 'Arcane Chain';
  if (count >= 2) return 'Elemental Combo';
  return '';
}

/**
 * Pure Spell Combo & Energy Multiplier tracker.
 * Chaining surges, claps, supernovas, orb releases, and fusions builds
 * a live energy multiplier (1x -> 2.4x) that scales particle & shockwave power.
 */
export class SpellComboTracker {
  private count = 0;
  private expiresAt = 0;
  private lastEvent: SpellEventType | null = null;
  private lastEventAt = -10;

  register(event: SpellEventType, nowSec: number): { state: ComboState; leveledUp: boolean } {
    // Prevent same-frame duplicate spam
    if (event === this.lastEvent && nowSec - this.lastEventAt < 0.25) {
      return { state: this.peek(nowSec), leveledUp: false };
    }

    if (nowSec > this.expiresAt) {
      this.count = 0;
    }

    const weight =
      event === 'supernova' || event === 'orb_blast' || event === 'clap' ? 2 : 1;
    const prev = this.count;
    this.count = Math.min(20, this.count + weight);
    this.expiresAt = nowSec + COMBO_WINDOW_SEC;
    this.lastEvent = event;
    this.lastEventAt = nowSec;

    return {
      state: this.peek(nowSec),
      leveledUp: this.count >= 2 && this.count > prev,
    };
  }

  peek(nowSec: number): ComboState {
    if (this.count <= 0 || nowSec > this.expiresAt) {
      this.count = 0;
      return {
        count: 0,
        multiplier: 1,
        timerRatio: 0,
        rankLabel: '',
        lastEvent: null,
      };
    }

    const remaining = Math.max(0, this.expiresAt - nowSec);
    const multiplier = Math.min(2.4, 1 + Math.max(0, this.count - 1) * 0.14);
    return {
      count: this.count,
      multiplier,
      timerRatio: Math.min(1, remaining / COMBO_WINDOW_SEC),
      rankLabel: getRankLabel(this.count),
      lastEvent: this.lastEvent,
    };
  }

  reset(): void {
    this.count = 0;
    this.expiresAt = 0;
    this.lastEvent = null;
    this.lastEventAt = -10;
  }
}
