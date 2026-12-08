import { DarkTheme, type Theme } from 'expo-router';

import type { Domain, Rarity } from '@/types/domain';

export const colors = {
  background: '#090C11',
  surface: '#11151C',
  surfaceAlt: '#181D26',
  surfaceRaised: '#1F2531',
  border: '#252C38',
  borderStrong: '#343D4C',
  text: '#F3F5F8',
  textSecondary: '#B5BDC9',
  textMuted: '#7B8594',
  primary: '#D6B46C', // dorado Riftbound
  primaryMuted: 'rgba(214, 180, 108, 0.14)',
  onPrimary: '#14110A',
  success: '#34D399',
  successMuted: 'rgba(52, 211, 153, 0.14)',
  warning: '#F5B942',
  danger: '#F87171',
  dangerMuted: 'rgba(248, 113, 113, 0.14)',
  overlay: 'rgba(3, 5, 8, 0.72)',
} as const;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 12, lg: 18, xl: 24, pill: 999 } as const;

export const typography = {
  display: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  headline: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  subtitle: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  callout: { fontSize: 14, fontWeight: '500' },
  caption: { fontSize: 12, fontWeight: '500' },
  overline: { fontSize: 11, fontWeight: '700', letterSpacing: 0.9, textTransform: 'uppercase' },
  /** Cifras alineadas (precios). */
  numeric: { fontVariant: ['tabular-nums'] },
} as const;

/** Sombra suave para tarjetas elevadas (Android usa elevation). */
export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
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
