import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { parseISO, WarrantyItem } from './warranty';

const REMINDER_DAYS = [30, 7];

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Schedules local reminders 30 and 7 days before the warranty ends (09:00). Best effort. */
export async function scheduleReminders(item: WarrantyItem): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return;
    const end = parseISO(item.endDate);
    if (!end) return;
    await cancelReminders(item.id);
    for (const days of REMINDER_DAYS) {
      const when = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days, 9, 0, 0);
      if (when.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${item.id}-${days}`,
        content: {
          title: `${item.name}: warranty ends in ${days} days`,
          body: 'Tap to review your coverage before it expires.',
          data: { itemId: item.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
      });
    }
  } catch {
    // Reminders are best effort; the in-app reminders drawer still works.
  }
}

export async function cancelReminders(itemId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    for (const days of REMINDER_DAYS) {
      await Notifications.cancelScheduledNotificationAsync(`${itemId}-${days}`);
    }
  } catch {
    // ignore
  }
}
