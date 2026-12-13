import type { CollectionEntry } from '@/types/domain';
import { localToday } from '@/utils/date';

/**
 * The collection as a plain-text list: `3 Chaos Rune`, one line per card name with the copies
 * of every printing, finish and condition added up (in the given order). Not a backup: it
 * can't be restored.
 */
export function collectionToText(entries: readonly CollectionEntry[]): string {
  const copies = new Map<string, number>();
  for (const e of entries) copies.set(e.card.name, (copies.get(e.card.name) ?? 0) + e.quantity);
  return [...copies].map(([name, quantity]) => `${quantity} ${name}\n`).join('');
}

/** `riftscan-collection-2026-12-13.txt`, in local time. */
export function collectionTextFileName(now: Date = new Date()): string {
  return `riftscan-collection-${localToday(now)}.txt`;
}
