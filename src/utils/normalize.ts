/**
 * Normaliza texto para búsqueda y fuzzy matching:
 * minúsculas, sin tildes/diacríticos, solo [a-z0-9] y espacios simples.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Rellena el número de coleccionista a 3 dígitos conservando sufijos:
 * '7a' → '007a' (arte alternativo), '229*' → '229*' (firmada).
 */
export function padCollectorNumber(raw: string): string {
  const match = /^(\d+)([a-z]?)(\*?)$/i.exec(raw.trim());
  if (!match) return raw.trim();
  return match[1].padStart(3, '0') + match[2].toLowerCase() + match[3];
}

export function makeCardId(setCode: string, collectorNumber: string): string {
  return `${setCode.toUpperCase()}-${padCollectorNumber(collectorNumber)}`;
}
