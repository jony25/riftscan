import { DarkTheme, type Theme } from 'expo-router';

import type { Domain, Rarity } from '@/types/domain';

/**
 * Dark, layered neutrals with one accent. Gold marks what you can act on (primary buttons,
 * the selected tab, links) and progress; amounts are plain text so the accent keeps its meaning.
 */
export const colors = {
  background: '#090C11',
  surface: '#11151C',
  surfaceAlt: '#171C25',
  surfaceRaised: '#1E2430',
  border: '#222936',
  borderStrong: '#323B4A',
  /** 1 px lines on surfaces: lighter than a solid border, reads as an edge. */
  hairline: 'rgba(255, 255, 255, 0.07)',
  text: '#F4F6F9',
  textSecondary: '#AEB6C2',
  textMuted: '#768091',
  primary: '#D6B46C', // Riftbound gold
  primaryMuted: 'rgba(214, 180, 108, 0.14)',
  primaryBorder: 'rgba(214, 180, 108, 0.28)',
  onPrimary: '#14110A',
  /** Prices and other amounts. */
  amount: '#F4F6F9',
  success: '#34D399',
  successMuted: 'rgba(52, 211, 153, 0.14)',
  warning: '#F5B942',
  danger: '#F87171',
  dangerMuted: 'rgba(248, 113, 113, 0.14)',
  overlay: 'rgba(3, 5, 8, 0.72)',
} as const;

/** 4-point grid. Screen gutters are `lg`. */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Nested rounded shapes: inner radius = outer radius − padding between them. */
export const radius = { sm: 6, md: 12, lg: 18, xl: 24, pill: 999 } as const;

/** Inter, bundled with the app (`expo-font` plugin in app.json); `fontWeight` picks the face. */
export const fontFamily = 'Inter';

/**
 * Type scale. Every style sets its line height so rows line up the same on every phone;
 * large sizes get negative tracking, as Inter is drawn for text sizes.
 */
export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.9 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.45 },
  section: { fontSize: 19, lineHeight: 24, fontWeight: '700', letterSpacing: -0.35 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.25 },
  subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.15 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', letterSpacing: -0.1 },
  callout: { fontSize: 14, lineHeight: 20, fontWeight: '500', letterSpacing: -0.05 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  /** Aligned digits (prices, counts). */
  numeric: { fontVariant: ['tabular-nums'] },
} as const;

/** Shadows (`boxShadow`, drawn natively by the new architecture). */
export const shadow = {
  card: { boxShadow: '0 8px 24px rgba(0, 0, 0, 0.40)' },
  /** Under card art, so it reads as a physical card. */
  art: { boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)' },
  button: { boxShadow: '0 6px 18px rgba(214, 180, 108, 0.22)' },
} as const;

/** Background gradients (`backgroundImage`), drawn over the view's background color. */
export const gradients = {
  /** Hero surfaces (collection value): a faint gold light from the top left corner. */
  hero: 'linear-gradient(135deg, rgba(214, 180, 108, 0.16) 0%, rgba(214, 180, 108, 0.04) 45%, rgba(214, 180, 108, 0) 100%)',
  /**
   * Glow behind a card's art, in its domain color (`#RRGGBB`). `closest-side` ends the ellipse
   * at the box's edges, so it fades out completely instead of being cut by them.
   */
  glow: (hex: string) =>
    `radial-gradient(ellipse closest-side at 50% 50%, ${hex}80 0%, ${hex}40 45%, ${hex}14 75%, ${hex}00 100%)`,
} as const;

export { CARD_ASPECT_RATIO, cardCornerRadius } from './dimensions';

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

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
  },
  fonts: {
    regular: { fontFamily, fontWeight: '400' },
    medium: { fontFamily, fontWeight: '500' },
    bold: { fontFamily, fontWeight: '700' },
    heavy: { fontFamily, fontWeight: '800' },
  },
};
