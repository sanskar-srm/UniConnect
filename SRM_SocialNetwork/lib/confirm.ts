import { Alert, Platform } from 'react-native';
import { haptics } from './haptics';

/**
 * A yes / no decision. Native shows the system alert; react-native-web's Alert.alert does
 * nothing at all, so the web build falls back to the browser's confirm dialog.
 */
export function confirmAction(
  options: { title: string; message: string; confirmLabel: string; destructive?: boolean },
  onConfirm: () => void,
) {
  haptics.warning();
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${options.title}\n\n${options.message}`)) onConfirm();
    return;
  }
  Alert.alert(options.title, options.message, [
    { text: 'Cancel', style: 'cancel' },
    { text: options.confirmLabel, style: options.destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
