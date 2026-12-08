import { StyleSheet, Text } from 'react-native';

import { colors, spacing } from '@/theme';

/** Aviso exigido por la política de Riot para proyectos de fans. */
const LEGAL_NOTICE =
  "RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone " +
  'officially involved in producing or managing Riot Games properties. Riot Games, and all associated ' +
  'properties are trademarks or registered trademarks of Riot Games, Inc.';

export function LegalNotice() {
  return (
    <Text style={styles.legal}>
      {LEGAL_NOTICE}
      {'\n'}Precios orientativos de TCGplayer en USD (vía TCGCSV).
    </Text>
  );
}

const styles = StyleSheet.create({
  legal: {
    fontSize: 10,
    lineHeight: 14,
    color: colors.textMuted,
    opacity: 0.7,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    textAlign: 'center',
  },
});
