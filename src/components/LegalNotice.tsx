import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

/** Notice required by Riot's policy for fan projects (kept in English, as Riot words it). */
const LEGAL_NOTICE =
  "RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone " +
  'officially involved in producing or managing Riot Games properties. Riot Games, and all associated ' +
  'properties are trademarks or registered trademarks of Riot Games, Inc.';

export function LegalNotice() {
  return (
    <Text style={styles.legal}>
      {LEGAL_NOTICE}
      {'\n'}
      {t.legal.prices}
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
