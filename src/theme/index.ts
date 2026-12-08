import { DarkTheme, type Theme } from 'expo-router';

import type { Domain, Rarity } from '@/types/domain';

export const colors = {
  background: '#0B0E14',
  surface: '#151A23',
  surfaceAlt: '#1E2530',
  border: '#2A3340',
  text: '#F2F4F7',
  textMuted: '#8B95A5',
  primary: '#C8AA6E', // dorado
  success: '#3DD68C',
  warning: '#F5B942',
  danger: '#F26D6D',
  overlay: 'rgba(0, 0, 0, 0.6)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 } as const;

export const typography = {
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '500' },
} as const;

export { CARD_ASPECT_RATIO } from './dimensions';

export const rarityColors: Record<Rarity, string> = {
  Common: '#9AA4B2',
  Uncommon: '#4FB3BF',
  Rare: '#5B8DEF',
  Epic: '#B36BF0',
  Showcase: '#E8C547',
  Promo: '#E86FA8',
};

export const domainColors: Record<Domain, string> = {
  Fury: '#E5533D',
  Calm: '#3FA7D6',
  Mind: '#7B6CF6',
  Body: '#E08A2E',
  Chaos: '#B04FC4',
  Order: '#D9B44A',
  Colorless: '#8B95A5',
};

/** Textos de UI en español para los enums del dominio (los valores en BD siguen en inglés). */
export const labels = {
  rarity: { Common: 'Común', Uncommon: 'Infrecuente', Rare: 'Rara', Epic: 'Épica', Showcase: 'Showcase', Promo: 'Promo' },
  domain: {
    Fury: 'Furia',
    Calm: 'Calma',
    Mind: 'Mente',
    Body: 'Cuerpo',
    Chaos: 'Caos',
    Order: 'Orden',
    Colorless: 'Incoloro',
  },
  type: { Unit: 'Unidad', Spell: 'Hechizo', Gear: 'Equipo', Rune: 'Runa', Legend: 'Leyenda', Battlefield: 'Campo de batalla' },
  condition: { NM: 'Near Mint', LP: 'Ligeramente jugada', MP: 'Moderadamente jugada', HP: 'Muy jugada', DMG: 'Dañada' },
} as const;

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};
