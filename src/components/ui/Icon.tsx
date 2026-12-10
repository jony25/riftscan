import { SymbolView } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import { colors } from '@/theme';

/** Icons used by the app: SF Symbols on iOS and Material Symbols on Android. */
const ICONS = {
  home: { ios: 'house.fill', android: 'home' },
  scan: { ios: 'camera.viewfinder', android: 'document_scanner' },
  collection: { ios: 'square.stack.3d.up.fill', android: 'collections_bookmark' },
  catalog: { ios: 'square.grid.3x3.fill', android: 'view_module' },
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
  deck: { ios: 'rectangle.stack.fill', android: 'style' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  trash: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  backup: { ios: 'externaldrive.fill', android: 'backup' },
  upload: { ios: 'square.and.arrow.up.on.square', android: 'upload' },
  download: { ios: 'square.and.arrow.down.on.square', android: 'download' },
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 20, color = colors.text, style }: Props) {
  const { ios, android } = ICONS[name];
  return <SymbolView name={{ ios, android, web: android }} size={size} tintColor={color} style={style} />;
}
