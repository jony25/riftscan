export interface StabilizerOptions {
  /** Size of the window of recent readings. */
  windowSize: number;
  /** Matching readings needed inside the window to confirm. */
  required: number;
}

export const DEFAULT_STABILIZER: StabilizerOptions = { windowSize: 5, required: 3 };

/**
 * Avoids confirming on a single misread frame: confirms an id when it appears
 * `required` times in the last `windowSize` readings. `null` counts as a failed reading.
 */
export class Stabilizer {
  private readings: (string | null)[] = [];

  constructor(private readonly options: StabilizerOptions = DEFAULT_STABILIZER) {
    if (options.required > options.windowSize || options.required < 1) {
      throw new Error('required debe estar entre 1 y windowSize');
    }
  }

  /** Adds a reading and returns the confirmed id, or `null` if there's no consensus yet. */
  push(id: string | null): string | null {
    this.readings.push(id);
    if (this.readings.length > this.options.windowSize) this.readings.shift();
    if (id === null) return null;
    const count = this.readings.filter((r) => r === id).length;
    return count >= this.options.required ? id : null;
  }

  /** Progress 0..1 toward confirming the most voted candidate (for the UI). */
  progress(): number {
    const counts = new Map<string, number>();
    for (const r of this.readings) if (r) counts.set(r, (counts.get(r) ?? 0) + 1);
    const top = Math.max(0, ...counts.values());
    return Math.min(1, top / this.options.required);
  }

  reset(): void {
    this.readings = [];
  }
}
