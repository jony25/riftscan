import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { loadAsync } from 'expo-font';
import { SymbolView } from 'expo-symbols';
import { Platform, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

/**
 * Icons used by the app: SF Symbols on iOS and Material Symbols on Android. Outlined by default;
 * `filled` draws the solid version (the selected tab), from `iosFilled` on iOS and from the
 * filled Material Symbols font on Android.
 */
const ICONS = {
  home: { ios: 'house', iosFilled: 'house.fill', android: 'home' },
  scan: { ios: 'camera.viewfinder', android: 'center_focus_weak' },
  collection: { ios: 'square.stack.3d.up', iosFilled: 'square.stack.3d.up.fill', android: 'auto_awesome_motion' },
  catalog: { ios: 'book', iosFilled: 'book.fill', android: 'menu_book' },
  arrowUp: { ios: 'arrow.up', android: 'arrow_upward' },
  search: { ios: 'magnifyingglass', android: 'search' },
  close: { ios: 'xmark.circle.fill', android: 'cancel' },
  add: { ios: 'plus', android: 'add' },
  up: { ios: 'arrow.up.right', android: 'trending_up' },
  down: { ios: 'arrow.down.right', android: 'trending_down' },
  value: { ios: 'diamond.fill', android: 'diamond' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  price: { ios: 'tag.fill', android: 'sell' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  grid: { ios: 'square.grid.2x2', android: 'grid_view' },
  list: { ios: 'list.bullet', android: 'view_list' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  filter: { ios: 'line.3.horizontal.decrease.circle', android: 'tune' },
  chart: { ios: 'chart.xyaxis.line', android: 'show_chart' },
  foil: { ios: 'sparkles', android: 'auto_awesome' },
  deck: {
    ios: 'rectangle.portrait.on.rectangle.portrait.angled',
    iosFilled: 'rectangle.portrait.on.rectangle.portrait.angled.fill',
    android: 'style',
  },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  trash: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  backup: { ios: 'externaldrive.fill', android: 'backup' },
  upload: { ios: 'square.and.arrow.up.on.square', android: 'upload' },
  download: { ios: 'square.and.arrow.down.on.square', android: 'download' },
} as const;

export type IconName = keyof typeof ICONS;

const FILLED_FONT = { name: 'MaterialSymbols_400Regular_Filled', font: MaterialSymbols_400Regular_Filled };
const FILLED_WEIGHT = { ios: 'unspecified', android: FILLED_FONT } as const;

// SymbolView loads a weight's font when it mounts, not when its weight changes, so a tab icon
// switching to filled would draw a missing glyph: load the filled font once, up front.
if (Platform.OS === 'android') {
  loadAsync({ [FILLED_FONT.name]: FILLED_FONT.font }).catch((e: unknown) => console.warn('[icon] font', e));
}

interface Props {
  name: IconName;
  size?: number;
  color?: ColorValue;
  /** Solid version (selected tab, empty states). */
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 20, color = colors.text, filled = false, style }: Props) {
  const spec = ICONS[name];
  const ios = filled && 'iosFilled' in spec ? spec.iosFilled : spec.ios;
  return (
    <SymbolView
      name={{ ios, android: spec.android, web: spec.android }}
      size={size}
      tintColor={color}
      weight={filled ? FILLED_WEIGHT : undefined}
      style={style}
    />
  );
}
