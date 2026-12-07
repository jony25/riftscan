const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });

/** Formatea céntimos como EUR. `null` → '—'. */
export function formatCents(cents: number | null | undefined): string {
  if (cents == null) return '—';
  return eur.format(cents / 100);
}
