'use client';

import { usePushNotifications } from '@/hooks/use-push-notifications';

// Sync already-authorised devices. New permissions need a deliberate tap.
export function PushNotificationManager() {
  usePushNotifications(true);
  return null;
}
