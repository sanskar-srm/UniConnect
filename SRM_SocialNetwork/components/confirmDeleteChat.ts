import { Alert } from 'react-native';
import { haptics } from '../lib/haptics';

/**
 * The one confirmation for deleting a chat, shared by the inbox (long press) and the chat
 * screen. Deleting is for everyone - the server enforces that only a group's owner may delete
 * a group; this just explains it up front instead of failing after the tap.
 */
export function confirmDeleteChat(
  chat: { isGroup: boolean; isOwner: boolean; name: string },
  onDelete: () => void,
) {
  haptics.warning();

  if (chat.isGroup && !chat.isOwner) {
    Alert.alert(
      'Only the owner can delete this group',
      'You can leave it instead from the group info screen.',
      [{ text: 'OK' }],
    );
    return;
  }

  Alert.alert(
    chat.isGroup ? `Delete "${chat.name}"?` : `Delete chat with ${chat.name}?`,
    chat.isGroup
      ? 'The group and all its messages are deleted for every member. This cannot be undone.'
      : 'The chat and all its messages are deleted for both of you. This cannot be undone.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ],
  );
}
