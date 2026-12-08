import { Tabs } from 'expo-router';
import { Platform, StyleSheet, type ColorValue } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { t } from '@/i18n';
import { colors } from '@/theme';

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={24} color={color} />;
  };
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
      }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="scan" options={{ title: t.tabs.scan, tabBarIcon: tabIcon('scan') }} />
      <Tabs.Screen name="collection" options={{ title: t.tabs.collection, tabBarIcon: tabIcon('collection') }} />
      <Tabs.Screen name="decks" options={{ title: t.tabs.decks, tabBarIcon: tabIcon('deck') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 11, fontWeight: '600' },
});
