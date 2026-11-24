import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { SmartAlarm } from '../types/miracle';

export interface NativeAlarmPermissionStatus {
  isNativeApp: boolean;
  isNativeAndroid: boolean;
  isNativeIos: boolean;
  exactAlarm: boolean;
  overlay: boolean;
  batteryOptimizationIgnored: boolean;
  notifications: boolean;
  fullScreenIntent: boolean;
}

export type NativePermissionTarget =
  | 'overlay'
  | 'battery'
  | 'exact_alarm'
  | 'notifications'
  | 'full_screen_intent'
  | 'app_settings';

interface RupturaAlarmPluginContract {
  getPermissionStatus(): Promise<{
    exactAlarm: boolean;
    overlay: boolean;
    batteryOptimizationIgnored: boolean;
    notifications: boolean;
    fullScreenIntent: boolean;
  }>;
  openOverlaySettings(): Promise<{ opened: boolean }>;
  openBatteryOptimizationSettings(): Promise<{ opened: boolean }>;
  openExactAlarmSettings(): Promise<{ opened: boolean }>;
  openNotificationSettings(): Promise<{ opened: boolean }>;
  openFullScreenIntentSettings(): Promise<{ opened: boolean }>;
  openAppSettings(): Promise<{ opened: boolean }>;
  syncAlarms(options: {
    alarms: Array<{
      id: string;
      label: string;
      time: string;
      daysOfWeek: number[];
      enabled: boolean;
      angryPhrase: string;
    }>;
  }): Promise<{ scheduledCount: number }>;
  stopRingingAlarm(): Promise<{ stopped: boolean }>;
  getPendingAlarmLaunch(): Promise<{ alarmId: string | null }>;
  scheduleSnooze(options: {
    alarmId: string;
    label: string;
    angryPhrase: string;
    delayMinutes: number;
  }): Promise<{ scheduled: boolean }>;
  cancelSnooze(): Promise<{ cancelled: boolean }>;
  exitApp(): Promise<{ exiting: boolean }>;
  clearWebViewCache(): Promise<{ cleared: boolean }>;
}

const RupturaAlarmNative = registerPlugin<RupturaAlarmPluginContract>('RupturaAlarm');

export function isNativePlatformApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatformName(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android') return 'android';
    if (p === 'ios') return 'ios';
    return 'web';
  } catch {
    return 'web';
  }
}

export async function getNativeAlarmPermissions(): Promise<NativeAlarmPermissionStatus> {
  const platform = getNativePlatformName();
  const isNativeAndroid = platform === 'android';
  const isNativeIos = platform === 'ios';

  if (isNativeAndroid) {
    try {
      const res = await RupturaAlarmNative.getPermissionStatus();
      return {
        isNativeApp: true,
        isNativeAndroid: true,
        isNativeIos: false,
        exactAlarm: Boolean(res.exactAlarm),
        overlay: Boolean(res.overlay),
        batteryOptimizationIgnored: Boolean(res.batteryOptimizationIgnored),
        notifications: Boolean(res.notifications),
        fullScreenIntent: Boolean(res.fullScreenIntent),
      };
    } catch {
      return {
        isNativeApp: true,
        isNativeAndroid: true,
        isNativeIos: false,
        exactAlarm: false,
        overlay: false,
        batteryOptimizationIgnored: false,
        notifications: false,
        fullScreenIntent: false,
      };
    }
  }

  if (isNativeIos) {
    let notifGranted = false;
    try {
      const perm = await LocalNotifications.checkPermissions();
      notifGranted = perm.display === 'granted';
    } catch {
      notifGranted = false;
    }
    return {
      isNativeApp: true,
      isNativeAndroid: false,
      isNativeIos: true,
      exactAlarm: notifGranted,
      overlay: false,
      batteryOptimizationIgnored: true,
      notifications: notifGranted,
      fullScreenIntent: false,
    };
  }

  const webNotif = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  return {
    isNativeApp: false,
    isNativeAndroid: false,
    isNativeIos: false,
    exactAlarm: false,
    overlay: false,
    batteryOptimizationIgnored: false,
    notifications: webNotif,
    fullScreenIntent: false,
  };
}

export async function openNativePermissionScreen(target: NativePermissionTarget): Promise<boolean> {
  const platform = getNativePlatformName();

  if (platform === 'android') {
    try {
      if (target === 'overlay') {
        const res = await RupturaAlarmNative.openOverlaySettings();
        return Boolean(res?.opened);
      }
      if (target === 'battery') {
        const res = await RupturaAlarmNative.openBatteryOptimizationSettings();
        return Boolean(res?.opened);
      }
      if (target === 'exact_alarm') {
        const res = await RupturaAlarmNative.openExactAlarmSettings();
        return Boolean(res?.opened);
      }
      if (target === 'full_screen_intent') {
        const res = await RupturaAlarmNative.openFullScreenIntentSettings();
        return Boolean(res?.opened);
      }
      if (target === 'notifications') {
        try {
          await LocalNotifications.requestPermissions();
        } catch {
          // fallback to system settings
        }
        const res = await RupturaAlarmNative.openNotificationSettings();
        return Boolean(res?.opened);
      }
      const res = await RupturaAlarmNative.openAppSettings();
      return Boolean(res?.opened);
    } catch {
      return false;
    }
  }

  if (platform === 'ios') {
    if (target === 'notifications' || target === 'exact_alarm') {
      try {
        const res = await LocalNotifications.requestPermissions();
        return res.display === 'granted';
      } catch {
        return false;
      }
    }
    try {
      const res = await RupturaAlarmNative.openAppSettings();
      return Boolean(res?.opened);
    } catch {
      return false;
    }
  }

  return false;
}

function hashAlarmNotificationId(alarmId: string, dayOfWeek: number): number {
  let hash = 2166136261;
  const input = `${alarmId}:${dayOfWeek}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 2000000000) + 1000;
}

export async function syncAlarmsWithNativeDevice(alarms: SmartAlarm[]): Promise<number> {
  const platform = getNativePlatformName();
  if (platform === 'web') return 0;

  const cleanAlarms = (alarms || []).map((a) => ({
    id: a.id,
    label: a.label || 'Alarme Ruptura',
    time: a.time || '06:00',
    daysOfWeek: Array.isArray(a.daysOfWeek) ? a.daysOfWeek : [1, 2, 3, 4, 5],
    enabled: Boolean(a.enabled),
    angryPhrase: a.angryPhrase || 'Levanta agora e vença a sabotagem!',
  }));

  if (platform === 'android') {
    try {
      const res = await RupturaAlarmNative.syncAlarms({ alarms: cleanAlarms });
      return Number(res?.scheduledCount ?? 0);
    } catch {
      return 0;
    }
  }

  if (platform === 'ios') {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return 0;

      // Cancela agendamentos locais antigos do Ruptura antes de reagendar os ativos
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }

      const toSchedule: Array<{
        id: number;
        title: string;
        body: string;
        schedule: { on: { weekday: number; hour: number; minute: number }; allowWhileIdle: boolean };
        extra: { alarmId: string; angryPhrase: string };
      }> = [];

      for (const alarm of cleanAlarms) {
        if (!alarm.enabled) continue;
        const [hourStr, minStr] = alarm.time.split(':');
        const hour = Number(hourStr);
        const minute = Number(minStr);
        if (!Number.isFinite(hour) || !Number.isFinite(minute)) continue;

        for (const d of alarm.daysOfWeek) {
          // Capacitor LocalNotifications weekday: 1 = Domingo .. 7 = Sábado
          const capWeekday = ((d % 7) + 7) % 7 + 1;
          toSchedule.push({
            id: hashAlarmNotificationId(alarm.id, d),
            title: `⏰ ${alarm.label}`,
            body: alarm.angryPhrase,
            schedule: {
              on: { weekday: capWeekday, hour, minute },
              allowWhileIdle: true,
            },
            extra: {
              alarmId: alarm.id,
              angryPhrase: alarm.angryPhrase,
            },
          });
        }
      }

      if (toSchedule.length > 0) {
        await LocalNotifications.schedule({ notifications: toSchedule });
      }
      return toSchedule.length;
    } catch {
      return 0;
    }
  }

  return 0;
}

export async function stopNativeAlarmSound(): Promise<void> {
  if (getNativePlatformName() !== 'android') return;
  try {
    await RupturaAlarmNative.stopRingingAlarm();
  } catch {
    // ignore
  }
}

export async function consumePendingNativeAlarmLaunch(): Promise<string | null> {
  if (getNativePlatformName() !== 'android') return null;
  try {
    const res = await RupturaAlarmNative.getPendingAlarmLaunch();
    return res?.alarmId || null;
  } catch {
    return null;
  }
}

export async function scheduleNativeSnooze(
  alarm: Pick<SmartAlarm, 'id' | 'label' | 'angryPhrase'>,
  delayMinutes = 3
): Promise<boolean> {
  const platform = getNativePlatformName();
  const safeDelay = Math.max(1, Math.min(60, Math.round(delayMinutes)));
  if (platform === 'android') {
    try {
      const res = await RupturaAlarmNative.scheduleSnooze({
        alarmId: alarm.id,
        label: alarm.label || 'Alarme Ruptura',
        angryPhrase: alarm.angryPhrase || 'Levanta agora e vença a sabotagem!',
        delayMinutes: safeDelay,
      });
      return Boolean(res?.scheduled);
    } catch {
      return false;
    }
  }
  if (platform === 'ios') {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      const fireAt = new Date(Date.now() + safeDelay * 60_000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 9900001,
            title: `⏰ Soneca (${safeDelay} min) — ${alarm.label || 'Alarme Ruptura'}`,
            body: alarm.angryPhrase || 'Levanta agora e vença a sabotagem!',
            schedule: { at: fireAt, allowWhileIdle: true },
            extra: {
              alarmId: alarm.id,
              angryPhrase: alarm.angryPhrase || '',
            },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function cancelNativeSnooze(): Promise<void> {
  const platform = getNativePlatformName();
  if (platform === 'android') {
    try {
      await RupturaAlarmNative.cancelSnooze();
    } catch {
      // ignore
    }
  } else if (platform === 'ios') {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: 9900001 }] });
    } catch {
      // ignore
    }
  }
}

export async function exitNativeApp(): Promise<boolean> {
  if (getNativePlatformName() === 'android') {
    try {
      await RupturaAlarmNative.exitApp();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function clearNativeWebViewCache(): Promise<boolean> {
  if (getNativePlatformName() === 'android') {
    try {
      const res = await RupturaAlarmNative.clearWebViewCache();
      return Boolean(res?.cleared);
    } catch {
      return false;
    }
  }
  return false;
}

export function addNativeAlarmNotificationListener(
  onAlarmTriggered: (payload: { alarmId: string; angryPhrase?: string }) => void
): () => void {
  if (!isNativePlatformApp()) return () => {};
  let removed = false;
  let removeHandle: (() => Promise<void>) | null = null;
  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = (event?.notification?.extra || {}) as {
      alarmId?: string;
      angryPhrase?: string;
    };
    if (extra.alarmId) {
      onAlarmTriggered({
        alarmId: String(extra.alarmId),
        angryPhrase: extra.angryPhrase ? String(extra.angryPhrase) : undefined,
      });
    }
  })
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        removeHandle = () => handle.remove();
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (removeHandle) {
      void removeHandle().catch(() => {});
    }
  };
}
