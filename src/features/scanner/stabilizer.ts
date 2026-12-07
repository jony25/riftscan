export interface StabilizerOptions {
  /** Tamaño de la ventana de lecturas recientes. */
  windowSize: number;
  /** Lecturas iguales necesarias dentro de la ventana para confirmar. */
  required: number;
}

export const DEFAULT_STABILIZER: StabilizerOptions = { windowSize: 5, required: 3 };

/**
 * Evita confirmar con un frame suelto mal leído: confirma un id cuando aparece
 * `required` veces en las últimas `windowSize` lecturas. `null` cuenta como lectura fallida.
 */
export class Stabilizer {
  private readings: (string | null)[] = [];

  constructor(private readonly options: StabilizerOptions = DEFAULT_STABILIZER) {
    if (options.required > options.windowSize || options.required < 1) {
      throw new Error('required debe estar entre 1 y windowSize');
    }
  }

  /** Añade una lectura y devuelve el id confirmado, o `null` si aún no hay consenso. */
  push(id: string | null): string | null {
    this.readings.push(id);
    if (this.readings.length > this.options.windowSize) this.readings.shift();
    if (id === null) return null;
    const count = this.readings.filter((r) => r === id).length;
    return count >= this.options.required ? id : null;
  }

  /** Progreso 0..1 hacia la confirmación del candidato más votado (para la UI). */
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
