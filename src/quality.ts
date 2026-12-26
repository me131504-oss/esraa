export interface Tier { main: number; verse: number; name: number; petals: number; dust: number; maxRatio: number; samples: number }

/** Particle budget by device. The full tier totals 150,000 particles. */
export function chooseTier(): Tier {
  const forced = new URLSearchParams(location.search).get('q');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const cores = navigator.hardwareConcurrency || 4;
  const level = forced ?? (coarse && small ? (cores >= 6 ? 'medium' : 'low') : cores >= 6 ? 'high' : 'medium');
  if (level === 'high') return { main: 106000, verse: 26000, name: 9000, petals: 28, dust: 2200, maxRatio: 2, samples: 4 };
  if (level === 'medium') return { main: 72000, verse: 18000, name: 6000, petals: 20, dust: 1400, maxRatio: 2, samples: 4 };
  return { main: 44000, verse: 12000, name: 4500, petals: 13, dust: 800, maxRatio: 1.75, samples: 0 };
}

/**
 * Watches real frame time. If a device struggles it first lowers the pixel
 * ratio, then draws fewer (slightly larger) particles. It never oscillates.
 */
export class Governor {
  ratio: number;
  fraction = 1;
  private acc = 0;
  private frames = 0;
  constructor(private maxRatio: number) { this.ratio = Math.min(devicePixelRatio || 1, maxRatio); }
  resize() { this.ratio = Math.min(this.ratio, devicePixelRatio || 1, this.maxRatio); }
  /** returns true when a setting changed */
  tick(dt: number): boolean {
    if (dt > 0.4) return false; // tab was hidden
    this.acc += dt;
    if (++this.frames < 50) return false;
    const mean = this.acc / this.frames;
    this.acc = this.frames = 0;
    if (mean < 1 / 38) return false;
    if (this.ratio > 1) this.ratio = Math.max(1, this.ratio * 0.8);
    else if (this.fraction > 0.5) this.fraction = Math.max(0.5, this.fraction - 0.17);
    else if (this.ratio > 0.75) this.ratio = 0.75;
    else return false;
    return true;
  }
}
