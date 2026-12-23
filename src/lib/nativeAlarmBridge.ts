import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { SmartAlarm } from '../types/miracle';
import {
  buildMorningGuideReminderSteps,
  NATIVE_MORNING_GUIDE_ID_BASE,
} from '../utils/morningGuideReminders';

export interface NativeAlarmPermissionStatus {
  isNativeApp: boolean;
  isNativeAndroid: boolean;
  isNativeIos: boolean;
  exactAlarm: boolean;
  overlay: boolean;
  batteryOptimizationIgnored: boolean;
  notifications: boolean;
  fullScreenIntent: boolean;
  installPackages: boolean;
}

export type NativePermissionTarget =
  | 'overlay'
  | 'battery'
  | 'exact_alarm'
  | 'notifications'
  | 'full_screen_intent'
  | 'install_packages'
  | 'default_apps'
  | 'app_settings';

interface RupturaAlarmPluginContract {
  getPermissionStatus(): Promise<{
    exactAlarm: boolean;
    overlay: boolean;
    batteryOptimizationIgnored: boolean;
    notifications: boolean;
    fullScreenIntent: boolean;
    installPackages?: boolean;
  }>;
  openOverlaySettings(): Promise<{ opened: boolean }>;
  openBatteryOptimizationSettings(): Promise<{ opened: boolean }>;
  openExactAlarmSettings(): Promise<{ opened: boolean }>;
  openNotificationSettings(): Promise<{ opened: boolean }>;
  openFullScreenIntentSettings(): Promise<{ opened: boolean }>;
  openInstallPackagesSettings(): Promise<{ opened: boolean }>;
  openDefaultAppsSettings(): Promise<{ opened: boolean }>;
  openAppSettings(): Promise<{ opened: boolean }>;
  syncAlarms(options: {
    alarms: Array<{
      id: string;
      label: string;
      time: string;
      sound: string;
      daysOfWeek: number[];
      enabled: boolean;
      angryPhrase: string;
    }>;
  }): Promise<{ scheduledCount: number }>;
  stopRingingAlarm(): Promise<{ stopped: boolean }>;
  getPendingAlarmLaunch(): Promise<{ alarmId: string | null }>;
  getPendingOpenRunner(): Promise<{ openRunner: boolean }>;
  scheduleSnooze(options: {
    alarmId: string;
    label: string;
    angryPhrase: string;
    sound?: string;
    delayMinutes: number;
  }): Promise<{ scheduled: boolean }>;
  cancelSnooze(): Promise<{ cancelled: boolean }>;
  exitApp(): Promise<{ exiting: boolean }>;
  clearWebViewCache(): Promise<{ cleared: boolean }>;
  updateWidgetState(options: {
    streak: number;
    nextAlarm: string;
    userName: string;
  }): Promise<{ updated: boolean }>;
  getSystemAlarmSounds(): Promise<{
    sounds: Array<{ title: string; uri: string; isDefault: boolean }>;
    defaultUri: string;
  }>;
  previewSystemAlarmSound(options: { uri: string }): Promise<{ playing: boolean }>;
  stopPreviewSound(): Promise<{ stopped: boolean }>;
  downloadAndInstallNativeApk(options: { url: string }): Promise<{
    status: 'installer_opened' | 'permission_required' | 'error';
    message?: string;
  }>;
  addListener(
    eventName: 'apkDownloadProgress',
    listenerFunc: (event: { percent: number }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

export interface NativeSystemAlarmSound {
  title: string;
  uri: string;
  isDefault: boolean;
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
        installPackages: res.installPackages === undefined ? true : Boolean(res.installPackages),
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
        installPackages: false,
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
      installPackages: true,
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
    installPackages: true,
  };
}

export function hasMissingCriticalNativePermissions(status: NativeAlarmPermissionStatus | null): boolean {
  if (!status || !status.isNativeApp) return false;
  if (status.isNativeAndroid) {
    return (
      !status.notifications ||
      !status.exactAlarm ||
      !status.overlay ||
      !status.batteryOptimizationIgnored ||
      !status.fullScreenIntent ||
      !status.installPackages
    );
  }
  if (status.isNativeIos) {
    return !status.notifications;
  }
  return false;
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
      if (target === 'install_packages') {
        const res = await RupturaAlarmNative.openInstallPackagesSettings();
        return Boolean(res?.opened);
      }
      if (target === 'default_apps') {
        const res = await RupturaAlarmNative.openDefaultAppsSettings();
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
    // No iOS não existe plugin RupturaAlarmNative; retornar false limpo evita exceção no bridge
    return false;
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
  // Faixa [100_000, 1_900_000] livre de colisões com IDs reservados (72xxx, 8899001, 9900001, 74xxx)
  return (Math.abs(hash) % 1_800_000) + 100_000;
}

function mapIosAlarmSoundFile(soundPreset?: string): string {
  const s = (soundPreset || '').toLowerCase();
  if (s.includes('sirene') || s.includes('urgente') || s.includes('alerta') || s.includes('militar') || s.includes('metal') || s.includes('navio')) {
    return 'alarm_siren.wav';
  }
  if (s.includes('pulso') || s.includes('energia') || s.includes('batida') || s.includes('foco') || s.includes('turbo') || s.includes('laser')) {
    return 'alarm_pulse.wav';
  }
  if (s.includes('zen') || s.includes('brisa') || s.includes('suave') || s.includes('harpa') || s.includes('flauta') || s.includes('cristal')) {
    return 'alarm_zen.wav';
  }
  return 'alarm_aurora.wav';
}

export async function syncAlarmsWithNativeDevice(
  alarms: SmartAlarm[],
  nativeAlarmSoundUri?: string
): Promise<number> {
  const platform = getNativePlatformName();
  if (platform === 'web') return 0;

  const cleanAlarms = (alarms || []).map((a) => ({
    id: a.id,
    label: a.label || 'Alarme Ruptura',
    time: a.time || '06:00',
    sound: a.nativeSoundUri || nativeAlarmSoundUri || a.sound || '',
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

      // Cancela apenas agendamentos regulares de alarmes do Ruptura (preserva soneca 9900001, 8 avisos pós-despertar, lembretes 19h/21h do Diário, update, lembretes de tarefas 870000..879999 e Guia ao vivo 880100)
      const pending = await LocalNotifications.getPending();
      const regularAlarmNotifs = pending.notifications.filter(
        (n) =>
          n.id !== 9900001 &&
          n.id !== 72019 &&
          n.id !== 72021 &&
          n.id !== 72119 &&
          n.id !== 72121 &&
          n.id !== 8899001 &&
          n.id !== 880100 &&
          !(n.id >= 870000 && n.id <= 879999) &&
          !(n.id >= NATIVE_MORNING_GUIDE_ID_BASE && n.id <= NATIVE_MORNING_GUIDE_ID_BASE + 8)
      );
      if (regularAlarmNotifs.length > 0) {
        await LocalNotifications.cancel({
          notifications: regularAlarmNotifs.map((n) => ({ id: n.id })),
        });
      }

      // iOS UNUserNotificationCenter possui teto rígido de 64 notificações locais pendentes.
      // Reservamos 16 slots para pós-despertar/diário/soneca/update + 16 para lembretes de tarefas,
      // limitando alarmes regulares a 32 slots e priorizando sempre os disparos principais sobre os pré-avisos de 12h.
      const IOS_MAX_ALARM_SLOTS = 32;
      const primarySchedules: Array<{
        id: number;
        title: string;
        body: string;
        sound?: string;
        schedule: { on: { weekday: number; hour: number; minute: number }; allowWhileIdle: boolean };
        extra: { alarmId: string; angryPhrase: string };
      }> = [];
      const pre12hSchedules: typeof primarySchedules = [];

      for (const alarm of cleanAlarms) {
        if (!alarm.enabled) continue;
        const [hourStr, minStr] = alarm.time.split(':');
        const hour = Number(hourStr);
        const minute = Number(minStr);
        if (!Number.isFinite(hour) || !Number.isFinite(minute)) continue;
        const iosSound = mapIosAlarmSoundFile(alarm.sound);

        for (const d of alarm.daysOfWeek) {
          // Capacitor LocalNotifications weekday: 1 = Domingo .. 7 = Sábado
          const capWeekday = ((d % 7) + 7) % 7 + 1;
          primarySchedules.push({
            id: hashAlarmNotificationId(alarm.id, d),
            title: `⏰ ${alarm.label}`,
            body: alarm.angryPhrase,
            sound: iosSound,
            schedule: {
              on: { weekday: capWeekday, hour, minute },
              allowWhileIdle: true,
            },
            extra: {
              alarmId: alarm.id,
              angryPhrase: alarm.angryPhrase,
            },
          });

          // Notificação minimalista 12 horas antes no iOS (agendada apenas se houver folga no limite de 48 slots)
          const preTotalMinutes = hour * 60 + minute - 12 * 60;
          const prevDayShift = preTotalMinutes < 0 ? -1 : 0;
          const normMins = ((preTotalMinutes % 1440) + 1440) % 1440;
          const preHour = Math.floor(normMins / 60);
          const preMinute = normMins % 60;
          const preCapWeekday = (((d + prevDayShift) % 7) + 7) % 7 + 1;
          pre12hSchedules.push({
            id: hashAlarmNotificationId(`${alarm.id}:pre12h`, d),
            title: `⏰ Despertador às ${alarm.time}`,
            body: `${alarm.label} · ${prevDayShift === -1 ? 'programado para amanhã' : 'programado para hoje'}`,
            schedule: {
              on: { weekday: preCapWeekday, hour: preHour, minute: preMinute },
              allowWhileIdle: true,
            },
            extra: {
              alarmId: '',
              angryPhrase: '',
            },
          });
        }
      }

      const trimmedPrimary = primarySchedules.slice(0, IOS_MAX_ALARM_SLOTS);
      const remainingSlots = Math.max(0, IOS_MAX_ALARM_SLOTS - trimmedPrimary.length);
      const toSchedule = [...trimmedPrimary, ...pre12hSchedules.slice(0, remainingSlots)];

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

export async function consumePendingNativeOpenRunner(): Promise<boolean> {
  if (getNativePlatformName() !== 'android') return false;
  try {
    const res = await RupturaAlarmNative.getPendingOpenRunner();
    return Boolean(res?.openRunner);
  } catch {
    return false;
  }
}

export async function scheduleNativeSnooze(
  alarm: Pick<SmartAlarm, 'id' | 'label' | 'angryPhrase'> & { sound?: string; nativeSoundUri?: string },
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
        sound: alarm.nativeSoundUri || alarm.sound || 'despertar_suave',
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
            sound: mapIosAlarmSoundFile(alarm.sound),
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

export async function syncNativeWidgetState(payload: {
  streak: number;
  nextAlarm: string;
  userName: string;
}): Promise<boolean> {
  if (getNativePlatformName() === 'android') {
    try {
      const res = await RupturaAlarmNative.updateWidgetState(payload);
      return Boolean(res?.updated);
    } catch {
      return false;
    }
  }
  return false;
}

export function addNativeAlarmNotificationListener(
  onAlarmTriggered: (payload: { alarmId: string; angryPhrase?: string }) => void,
  onOpenMorningGuide?: () => void,
  onOpenJournal?: () => void
): () => void {
  if (!isNativePlatformApp()) return () => {};
  let removed = false;
  let removeHandle: (() => Promise<void>) | null = null;
  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = (event?.notification?.extra || {}) as {
      alarmId?: string;
      angryPhrase?: string;
      openRunner?: boolean;
      openJournal?: boolean;
    };
    if (extra.openJournal || event?.actionId === 'OPEN_JOURNAL') {
      onOpenJournal?.();
      return;
    }
    if (extra.openRunner || event?.actionId === 'OPEN_MORNING_GUIDE') {
      onOpenMorningGuide?.();
      return;
    }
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

export async function scheduleNativeMorningGuideReminders(
  firstName: string,
  wakeAtMs: number
): Promise<number> {
  if (!isNativePlatformApp()) return 0;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return 0;
    }

    await cancelNativeMorningGuideReminders();

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'MORNING_GUIDE_ACTION',
            actions: [
              {
                id: 'OPEN_MORNING_GUIDE',
                title: 'Fazer o Guia Matinal',
                foreground: true,
              },
            ],
          },
        ],
      });
    } catch {
      // ignore action type registration failures on older OS
    }

    const steps = buildMorningGuideReminderSteps(firstName);
    const now = Date.now();
    const notifications = steps
      .map((s) => ({
        step: s,
        fireAtMs: wakeAtMs + s.delayMinutes * 60_000,
      }))
      .filter((item) => item.fireAtMs > now + 2000)
      .map(({ step, fireAtMs }) => ({
        id: NATIVE_MORNING_GUIDE_ID_BASE + step.step,
        title: step.title,
        body: step.body,
        iconColor: step.hexColor,
        actionTypeId: 'MORNING_GUIDE_ACTION',
        schedule: {
          at: new Date(fireAtMs),
          allowWhileIdle: true,
        },
        extra: {
          openRunner: true,
          reminderStep: step.step,
        },
      }));

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return notifications.length;
  } catch {
    return 0;
  }
}

export async function cancelNativeMorningGuideReminders(): Promise<void> {
  if (!isNativePlatformApp()) return;
  try {
    const ids = Array.from({ length: 8 }, (_, idx) => ({
      id: NATIVE_MORNING_GUIDE_ID_BASE + idx + 1,
    }));
    await LocalNotifications.cancel({ notifications: ids });
  } catch {
    // ignore
  }
}

export async function notifyNativeAppUpdate(
  versionTag: string,
  notes?: string
): Promise<boolean> {
  if (!isNativePlatformApp()) return false;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return false;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 8899001,
          title: `🚀 Atualização do Ruptura (${versionTag})`,
          body:
            notes?.trim() ||
            'Nova versão liberada! Abra o app para instalar as novidades automaticamente.',
          iconColor: '#F59E0B',
          schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
          extra: { updateVersionTag: versionTag },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function getNativeSystemAlarmSounds(): Promise<{
  sounds: NativeSystemAlarmSound[];
  defaultUri: string;
}> {
  if (getNativePlatformName() !== 'android') {
    return { sounds: [], defaultUri: '' };
  }
  try {
    const res = await RupturaAlarmNative.getSystemAlarmSounds();
    return {
      sounds: Array.isArray(res?.sounds) ? res.sounds : [],
      defaultUri: typeof res?.defaultUri === 'string' ? res.defaultUri : '',
    };
  } catch {
    return { sounds: [], defaultUri: '' };
  }
}

export async function previewNativeSystemAlarmSound(uri: string): Promise<boolean> {
  if (getNativePlatformName() !== 'android') return false;
  try {
    const res = await RupturaAlarmNative.previewSystemAlarmSound({ uri: uri || '' });
    return Boolean(res?.playing);
  } catch {
    return false;
  }
}

export async function stopNativePreviewSound(): Promise<void> {
  if (getNativePlatformName() !== 'android') return;
  try {
    await RupturaAlarmNative.stopPreviewSound();
  } catch {
    // ignore
  }
}

export async function syncNativeEveningJournalReminders(
  hasCompletedEveningToday: boolean,
  firstName = 'Você',
  cancelAllIncludingTomorrow = false
): Promise<void> {
  if (!isNativePlatformApp()) return;
  const ids = [72019, 72021, 72119, 72121];
  try {
    await LocalNotifications.cancel({
      notifications: ids.map((id) => ({ id })),
    });
  } catch {
    // ignore cancel errors
  }
  if (cancelAllIncludingTomorrow) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const now = new Date();
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date; allowWhileIdle: boolean };
      extra: { openJournal: boolean };
    }> = [];

    const buildSlotsForDayOffset = (dayOffset: 0 | 1) => {
      const id19 = dayOffset === 0 ? 72019 : 72119;
      const id21 = dayOffset === 0 ? 72021 : 72121;
      return [
        {
          id: id19,
          hour: 19,
          dayOffset,
          title: `📓 Ei, ${firstName}, vamos escrever no diário!`,
          body: 'Conte como foi o seu dia para comparar como você começou de manhã e como está finalizando agora.',
        },
        {
          id: id21,
          hour: 21,
          dayOffset,
          title: `🌙 Último lembrete do seu Diário, ${firstName}`,
          body: 'Antes de descansar, registre suas vitórias, sentimentos e fechamento do dia no seu Diário.',
        },
      ];
    };

    const slots = [
      ...(hasCompletedEveningToday ? [] : buildSlotsForDayOffset(0)),
      ...buildSlotsForDayOffset(1),
    ];

    for (const slot of slots) {
      const target = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + slot.dayOffset,
        slot.hour,
        0,
        0,
        0
      );
      if (target.getTime() > now.getTime() + 15_000) {
        notifications.push({
          id: slot.id,
          title: slot.title,
          body: slot.body,
          schedule: { at: target, allowWhileIdle: true },
          extra: { openJournal: true },
        });
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // ignore native scheduling errors
  }
}

export async function downloadAndInstallNativeApk(
  apkUrl: string,
  onProgress?: (percent: number) => void
): Promise<{
  status: 'installer_opened' | 'permission_required' | 'unsupported' | 'error';
  message?: string;
}> {
  if (getNativePlatformName() !== 'android') {
    return { status: 'unsupported' };
  }
  let listenerHandle: { remove: () => Promise<void> } | null = null;
  try {
    if (onProgress && typeof RupturaAlarmNative.addListener === 'function') {
      listenerHandle = await RupturaAlarmNative.addListener('apkDownloadProgress', (ev) => {
        if (typeof ev?.percent === 'number') {
          onProgress(ev.percent);
        }
      });
    }
    const res = await RupturaAlarmNative.downloadAndInstallNativeApk({ url: apkUrl });
    if (!res?.status) {
      return { status: 'unsupported' };
    }
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (/not implemented|UNIMPLEMENTED/i.test(msg)) {
      return { status: 'unsupported' };
    }
    return { status: 'error', message: msg || 'Não foi possível baixar o APK.' };
  } finally {
    if (listenerHandle) {
      void listenerHandle.remove().catch(() => {});
    }
  }
}

export async function enableNativeNotifications(): Promise<{ ok: boolean; message: string }> {
  if (!isNativePlatformApp()) {
    return { ok: false, message: 'Não está em ambiente nativo.' };
  }
  try {
    const req = await LocalNotifications.requestPermissions();
    if (req.display === 'granted') {
      return {
        ok: true,
        message: 'Notificações nativas em segundo plano ativadas no celular!',
      };
    }
    await openNativePermissionScreen('notifications');
    return {
      ok: false,
      message: 'Libere as notificações na tela de configurações do celular que acabou de abrir.',
    };
  } catch {
    await openNativePermissionScreen('notifications');
    return {
      ok: false,
      message: 'Abrindo configurações de notificação do sistema...',
    };
  }
}
