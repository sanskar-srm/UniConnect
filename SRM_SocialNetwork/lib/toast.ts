import { toast as sonner } from 'sonner-native';
import { haptics } from './haptics';

/**
 * Non-blocking feedback. Use for outcomes the user does not have to act on ("Post deleted");
 * keep Alert for decisions ("Delete this post?"). Rendered by <AppToaster /> in app/_layout.tsx.
 */
export const toast = {
  success: (title: string, description?: string) => {
    haptics.success();
    sonner.success(title, description ? { description } : undefined);
  },
  error: (title: string, description?: string) => {
    haptics.error();
    sonner.error(title, description ? { description } : undefined);
  },
  info: (title: string, description?: string) => {
    sonner(title, description ? { description } : undefined);
  },
};
