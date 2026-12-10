import { Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DB_NAME, initDatabase } from '@/db/client';
import { t } from '@/i18n';
import { colors, fontFamily, navigationTheme } from '@/theme';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* useSuspense: nothing renders until migrations and the seed have finished. */}
      <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase} useSuspense>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTintColor: colors.text,
              headerTitleStyle: { fontFamily, fontWeight: '700', fontSize: 17 },
              contentStyle: { backgroundColor: colors.background },
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="card/[id]" options={{ title: t.card.title, headerBackTitle: t.common.back }} />
            <Stack.Screen name="deck/[id]" options={{ title: t.decks.deckTitle, headerBackTitle: t.common.back }} />
            <Stack.Screen name="deck-editor" options={{ title: t.decks.editorNew, headerBackTitle: t.common.back }} />
            <Stack.Screen
              name="scan-search"
              options={{ title: t.scanner.searchTitle, headerBackTitle: t.common.back }}
            />
            <Stack.Screen name="scan-history" options={{ title: t.scanner.history, headerBackTitle: t.common.back }} />
          </Stack>
        </ThemeProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
