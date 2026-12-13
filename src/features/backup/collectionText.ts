import type { CollectionEntry } from '@/types/domain';
import { localToday } from '@/utils/date';
import { stripFinishLabel } from '@/utils/normalize';

/** Name as card sites and TCGplayer write it: 'Akali - Rogue Assassin' → 'Akali, Rogue Assassin'. */
function exportName(name: string): string {
  return stripFinishLabel(name).replace(' - ', ', ');
}

/** CSV field: quoted when it holds a comma, a quote or a line break. */
function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * The collection as a two-column list (CSV in a .txt) that card sites can import:
 *
 *   Quantity,Name
 *   3,Chaos Rune
 *   1,"Akali, Rogue Assassin"
 *
 * One row per card name with the copies of every printing, finish and condition added up
 * (in the given order). Not a backup: it can't be restored.
 */
export function collectionToText(entries: readonly CollectionEntry[]): string {
  const copies = new Map<string, number>();
  for (const e of entries) {
    const name = exportName(e.card.name);
    copies.set(name, (copies.get(name) ?? 0) + e.quantity);
  }
  return ['Quantity,Name\n', ...[...copies].map(([name, quantity]) => `${quantity},${csvField(name)}\n`)].join('');
}

/** `riftscan-collection-2026-12-13.txt`, in local time. */
export function collectionTextFileName(now: Date = new Date()): string {
  return `riftscan-collection-${localToday(now)}.txt`;
}
