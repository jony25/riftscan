import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';

import { fontFamily } from '@/theme';

/**
 * The app's text: Inter, with system font scaling capped so very large accessibility
 * sizes grow the text without breaking rows and tiles. Use it instead of React Native's `Text`.
 */
export function Text({ style, maxFontSizeMultiplier = 1.35, ...props }: TextProps) {
  return <NativeText {...props} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({ base: { fontFamily } });
