import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { t } from '@/i18n';
import { colors, fontFamily, shadow } from '@/theme';
import { selectionHaptic } from '@/utils/haptics';

/** Outlined when idle, filled and gold when selected. */
function tabIcon(name: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon name={name} size={24} color={color} filled={focused} />;
  };
}

/** The scanner is the app's main action: a solid gold button in the middle of the bar. */
function ScanTabIcon({ focused }: { focused: boolean }) {
  return (
    <View style={styles.scanButton}>
      <Icon name="scan" size={22} color={colors.onPrimary} filled={focused} />
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: styles.label,
        tabBarStyle: styles.bar,
        tabBarHideOnKeyboard: Platform.OS === 'android',
      }}
      screenListeners={{ tabPress: selectionHaptic }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="cards" options={{ title: t.tabs.cards, tabBarIcon: tabIcon('catalog') }} />
      <Tabs.Screen name="scan" options={{ title: t.tabs.scan, tabBarIcon: ScanTabIcon }} />
      <Tabs.Screen name="collection" options={{ title: t.tabs.collection, tabBarIcon: tabIcon('collection') }} />
      <Tabs.Screen name="decks" options={{ title: t.tabs.decks, tabBarIcon: tabIcon('deck') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: { fontFamily, fontSize: 11, fontWeight: '600', letterSpacing: 0.1 },
  scanButton: {
    width: 52,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadow.button,
  },
});
