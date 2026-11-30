import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CalendarHeart,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Heart,
  Info,
  MapPin,
  Pause,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AlarmSoundPreset,
  CareProfile,
  DailyMessagePreferenceId,
  GoalLevel10,
  LifeArea,
  LovedOne,
  LovedOneRelationship,
  MorningTask,
  NotificationSoundPreset,
  SmartAlarm,
  SmartAlarmCategory,
  UserPreferences,
} from '../types/miracle';
import { apiFetch } from '../lib/api';
import { getActivePushSubscription, subscribeToWebPush } from '../lib/pushClient';
import {
  enableNativeNotifications,
  getNativeAlarmPermissions,
  getNativePlatformName,
  getNativeSystemAlarmSounds,
  isNativePlatformApp,
  previewNativeSystemAlarmSound,
  stopNativePreviewSound,
  type NativeSystemAlarmSound,
} from '../lib/nativeAlarmBridge';
import { isMorningGuideTriggerAlarm } from '../utils/morningGuideReminders';
import { NativeAlarmPermissionsCard } from './NativeAlarmPermissionsCard';
import {
  CARE_SETUP_CURRENT_VERSION,
  DAILY_MESSAGE_PREFERENCE_GROUPS,
  DAILY_MESSAGE_PREFERENCES,
  DEFAULT_MESSAGE_PREFERENCES,
  computeNumerologyProfile,
  computeZodiacSign,
  selectDailyPreferenceForDate,
} from '../utils/dailyMessageCatalog';
import { normalizeCareProfile } from '../utils/miracleRules';
import {
  ALARM_SOUND_CATALOG,
  NOTIFICATION_SOUND_CATALOG,
  playNotificationSound,
  startAlarmLoop,
  stopActiveAlarmSound,
  stopNotificationSound,
} from '../utils/soundEngine';

interface CareAndAlarmsPanelProps {
  preferences: UserPreferences;
  userFullName: string;
  onboardingMode?: boolean;
  tasks?: MorningTask[];
  goals?: GoalLevel10[];
  onCreateTask?: (payload: Partial<MorningTask>) => Promise<void>;
  onUpdateTask?: (id: string, payload: Partial<MorningTask>) => Promise<void>;
  onCreateGoal?: (payload: Partial<GoalLevel10>) => Promise<void>;
  onSavePreferences: (prefs: UserPreferences) => Promise<void>;
  onTestAlarm: (alarm: SmartAlarm, startAngry?: boolean) => void;
  onOpenPermissionsGuide?: () => void;
  onSkipOnboarding?: () => Promise<void>;
}

const RELATIONSHIP_OPTIONS: Array<{ value: LovedOneRelationship; label: string; emoji: string }> = [
  { value: 'filha', label: 'Filha', emoji: '👧' },
  { value: 'filho', label: 'Filho', emoji: '👦' },
  { value: 'pet', label: 'Pet', emoji: '🐾' },
  { value: 'mae', label: 'Mãe', emoji: '💐' },
  { value: 'pai', label: 'Pai', emoji: '🌟' },
  { value: 'parceiro', label: 'Parceiro(a)', emoji: '❤️' },
  { value: 'irmao', label: 'Irmão/Irmã', emoji: '🤝' },
  { value: 'amigo', label: 'Amigo(a)', emoji: '✨' },
  { value: 'outro', label: 'Outro', emoji: '💛' },
];

const ALARM_CATEGORIES: Array<{ value: SmartAlarmCategory; label: string; defaultPhrase: string }> = [
  {
    value: 'wake',
    label: 'Acordar / Levantar',
    defaultPhrase: 'Hey, vamos levantar! Nada de soneca hoje — um passo de cada vez!',
  },
  {
    value: 'medication',
    label: 'Tomar Remédio',
    defaultPhrase: 'Bora tomar o remédio agora! Cuidar de você é prioridade!',
  },
  {
    value: 'routine',
    label: 'Ritual / Hábito',
    defaultPhrase: 'Hora da sua rotina! Nem precisa ser perfeito, só começa!',
  },
  {
    value: 'hydration',
    label: 'Água / Sol / Pausa',
    defaultPhrase: 'Bora beber água e respirar fundo! Seu corpo precisa desse cuidado!',
  },
  {
    value: 'custom',
    label: 'Personalizado',
    defaultPhrase: 'Hey! Você marcou esse compromisso consigo mesmo(a). Vamos lá!',
  },
];

const DAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function CareAndAlarmsPanel({
  preferences,
  userFullName,
  onboardingMode = false,
  tasks = [],
  goals = [],
  onCreateTask,
  onUpdateTask,
  onCreateGoal,
  onSavePreferences,
  onTestAlarm,
  onOpenPermissionsGuide,
  onSkipOnboarding,
}: CareAndAlarmsPanelProps) {
  const [care, setCareState] = useState<CareProfile>(() => normalizeCareProfile(preferences.careProfile));
  const setCare = (updater: CareProfile | ((prev: CareProfile) => CareProfile)) => {
    setCareState(updater);
    setHasUnsavedChanges(true);
  };
  const [reminderEnabled, setReminderEnabledState] = useState(preferences.reminderEnabled);
  const setReminderEnabled = (val: boolean | ((prev: boolean) => boolean)) => {
    setReminderEnabledState(val);
    setHasUnsavedChanges(true);
  };
  const [reminderTime, setReminderTimeState] = useState(preferences.reminderTime || '07:00');
  const setReminderTime = (val: string | ((prev: string) => string)) => {
    setReminderTimeState(val);
    setHasUnsavedChanges(true);
  };
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [geminiActive, setGeminiActive] = useState<boolean | null>(null);

  // Push Notifications status inside Care / Onboarding
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);

  // New Loved One form state (collapsed behind button by default)
  const [showNewLovedOne, setShowNewLovedOne] = useState(false);
  const [lovedName, setLovedName] = useState('');
  const [lovedNick, setLovedNick] = useState('');
  const [lovedRel, setLovedRel] = useState<LovedOneRelationship>('filha');
  const [lovedBday, setLovedBday] = useState('');
  const [lovedNote, setLovedNote] = useState('');
  const [lovedIsPublic, setLovedIsPublic] = useState(false);

  // Onboarding Step 5: Quick Task & Goal creation (collapsed behind buttons by default)
  const [showQuickTask, setShowQuickTask] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskTime, setQuickTaskTime] = useState('06:30');
  const [quickTaskDuration, setQuickTaskDuration] = useState(10);
  const [savingQuickTask, setSavingQuickTask] = useState(false);

  const [showQuickGoal, setShowQuickGoal] = useState(false);
  const [quickGoalTitle, setQuickGoalTitle] = useState('');
  const [quickGoalArea, setQuickGoalArea] = useState<LifeArea>('SAUDE');
  const [quickGoalWhy, setQuickGoalWhy] = useState('');
  const [savingQuickGoal, setSavingQuickGoal] = useState(false);

  // New Alarm form state
  const [showNewAlarm, setShowNewAlarm] = useState(false);
  const [newAlarmLabel, setNewAlarmLabel] = useState('');
  const [newAlarmTime, setNewAlarmTime] = useState('08:00');
  const [newAlarmCat, setNewAlarmCat] = useState<SmartAlarmCategory>('medication');
  const [newAlarmSound, setNewAlarmSound] = useState<AlarmSoundPreset>(care.alarmSound);
  const [newAlarmPhrase, setNewAlarmPhrase] = useState(ALARM_CATEGORIES[1].defaultPhrase);
  const [newAlarmDays, setNewAlarmDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  // AI Preview state
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState<{
    title: string;
    body: string;
    source: string;
  } | null>(null);

  const [playingNotifId, setPlayingNotifId] = useState<NotificationSoundPreset | null>(null);
  const [playingAlarmId, setPlayingAlarmId] = useState<AlarmSoundPreset | null>(null);
  const [showAiInfoModal, setShowAiInfoModal] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<
    'alarms' | 'about' | 'preferences' | 'permissions'
  >('alarms');
  const [unsavedLeaveModalOpen, setUnsavedLeaveModalOpen] = useState(false);
  const [savingBeforeLeave, setSavingBeforeLeave] = useState(false);
  const pendingLeaveActionRef = useRef<(() => void) | null>(null);
  const isNativeAndroid = getNativePlatformName() === 'android';
  const [nativeSystemSounds, setNativeSystemSounds] = useState<NativeSystemAlarmSound[]>([]);
  const [loadingNativeSounds, setLoadingNativeSounds] = useState(false);
  const [playingNativeUri, setPlayingNativeUri] = useState<string | null>(null);
  const [newAlarmNativeUri, setNewAlarmNativeUri] = useState('');
  const [newAlarmNativeTitle, setNewAlarmNativeTitle] = useState('');
  const [newAlarmTriggersGuide, setNewAlarmTriggersGuide] = useState(false);

  useEffect(() => {
    const onBeforeLeaveCare = (ev: Event) => {
      if (!hasUnsavedRef.current) return;
      ev.preventDefault();
      const detail = (ev as CustomEvent<{ proceed?: () => void }>).detail;
      pendingLeaveActionRef.current = detail?.proceed ?? null;
      setUnsavedLeaveModalOpen(true);
    };
    window.addEventListener('ruptura:before-leave-care', onBeforeLeaveCare);
    return () => window.removeEventListener('ruptura:before-leave-care', onBeforeLeaveCare);
  }, []);

  useEffect(() => {
    if (!isNativeAndroid) return;
    let active = true;
    setLoadingNativeSounds(true);
    void getNativeSystemAlarmSounds()
      .then((res) => {
        if (!active) return;
        setNativeSystemSounds(res.sounds);
      })
      .finally(() => {
        if (active) setLoadingNativeSounds(false);
      });
    return () => {
      active = false;
      void stopNativePreviewSound();
    };
  }, [isNativeAndroid]);

  function togglePlayNativeSystemSound(uri: string) {
    stopActiveAlarmSound();
    setPlayingAlarmId(null);
    stopNotificationSound();
    setPlayingNotifId(null);
    if (playingNativeUri === uri) {
      void stopNativePreviewSound();
      setPlayingNativeUri(null);
      return;
    }
    setPlayingNativeUri(uri);
    void previewNativeSystemAlarmSound(uri);
  }

  useEffect(() => {
    if (!showAiInfoModal && !unsavedLeaveModalOpen) return;
    const onCloseTopModal = (ev: Event) => {
      ev.preventDefault();
      if (unsavedLeaveModalOpen) {
        setUnsavedLeaveModalOpen(false);
        pendingLeaveActionRef.current = null;
      } else if (showAiInfoModal) {
        setShowAiInfoModal(false);
      }
    };
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
  }, [showAiInfoModal, unsavedLeaveModalOpen]);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hasUnsavedRef = useRef(false);
  hasUnsavedRef.current = hasUnsavedChanges;

  useEffect(() => {
    return () => {
      stopNotificationSound();
      stopActiveAlarmSound();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function stopAllAudioPreviews() {
    stopNotificationSound();
    stopActiveAlarmSound();
    void stopNativePreviewSound();
    setPlayingNotifId(null);
    setPlayingAlarmId(null);
    setPlayingNativeUri(null);
  }

  function togglePlayNotification(id: NotificationSoundPreset) {
    stopActiveAlarmSound();
    void stopNativePreviewSound();
    setPlayingAlarmId(null);
    setPlayingNativeUri(null);
    if (playingNotifId === id) {
      stopNotificationSound();
      setPlayingNotifId(null);
      return;
    }
    setPlayingNotifId(id);
    playNotificationSound(id, () => {
      setPlayingNotifId((cur) => (cur === id ? null : cur));
    });
  }

  function togglePlayAlarm(id: AlarmSoundPreset) {
    stopNotificationSound();
    void stopNativePreviewSound();
    setPlayingNotifId(null);
    setPlayingNativeUri(null);
    if (playingAlarmId === id) {
      stopActiveAlarmSound();
      setPlayingAlarmId(null);
      return;
    }
    setPlayingAlarmId(id);
    startAlarmLoop(id);
  }

  function startPlayAlarmDirect(id: AlarmSoundPreset) {
    stopNotificationSound();
    void stopNativePreviewSound();
    setPlayingNotifId(null);
    setPlayingNativeUri(null);
    setPlayingAlarmId(id);
    startAlarmLoop(id);
  }

  function handleExportAlarmsIcs() {
    const enabledAlarms = care.alarms.filter((a) => a.enabled);
    if (enabledAlarms.length === 0) return;
    const icsDays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const escapeIcs = (text: string) =>
      text
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dtStamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

    const events = enabledAlarms
      .map((a) => {
        const [hh = '06', mm = '00'] = (a.time || '06:00').split(':');
        const validDays = a.daysOfWeek?.length ? a.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
        const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        for (let offset = 0; offset < 7; offset += 1) {
          if (validDays.includes(startDate.getDay())) break;
          startDate.setDate(startDate.getDate() + 1);
        }
        const sy = startDate.getFullYear();
        const sm = String(startDate.getMonth() + 1).padStart(2, '0');
        const sd = String(startDate.getDate()).padStart(2, '0');
        const byDay = validDays.map((idx) => icsDays[idx] || 'MO').join(',');
        const summary = escapeIcs(`⏰ Ruptura: ${a.label}`);
        const desc = escapeIcs(a.angryPhrase || 'Sem soneca! Abra o Ruptura agora.');
        return [
          'BEGIN:VEVENT',
          `UID:ruptura-alarm-${a.id}@ruptura.app`,
          `DTSTAMP:${dtStamp}`,
          `DTSTART:${sy}${sm}${sd}T${hh}${mm}00`,
          'DURATION:PT15M',
          `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
          `SUMMARY:${summary}`,
          `DESCRIPTION:${desc}`,
          'BEGIN:VALARM',
          'TRIGGER:-PT0M',
          'ACTION:DISPLAY',
          `DESCRIPTION:${summary}`,
          'END:VALARM',
          'END:VEVENT',
        ].join('\r\n');
      })
      .join('\r\n');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Ruptura App//Despertador Anti-Sabotagem//PT-BR',
      'CALSCALE:GREGORIAN',
      events,
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ruptura-alarmes.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  useEffect(() => {
    if (hasUnsavedRef.current) return;
    setCareState(normalizeCareProfile(preferences.careProfile));
    setReminderEnabledState(preferences.reminderEnabled);
    setReminderTimeState(preferences.reminderTime || '07:00');
  }, [preferences]);

  useEffect(() => {
    let mounted = true;
    apiFetch<{ geminiConfigured: boolean }>('/api/care/status')
      .then((res) => {
        if (mounted) setGeminiActive(Boolean(res.geminiConfigured));
      })
      .catch(() => {});
    if (!isNativePlatformApp()) {
      void getActivePushSubscription().then((sub) => {
        if (mounted) setPushSubscribed(Boolean(sub));
      });
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isNativePlatformApp()) return;
    let active = true;
    const refreshNativePerm = () => {
      void getNativeAlarmPermissions().then((perm) => {
        if (active) {
          setPushSubscribed(Boolean(perm.notifications));
        }
      });
    };
    refreshNativePerm();
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshNativePerm();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', refreshNativePerm);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', refreshNativePerm);
    };
  }, []);

  async function handleActivatePushInCare() {
    setPushBusy(true);
    setPushStatusMsg(null);
    try {
      if (isNativePlatformApp()) {
        const nativeRes = await enableNativeNotifications();
        setPushSubscribed(nativeRes.ok);
        setPushStatusMsg(nativeRes.message);
        if (nativeRes.ok) {
          setReminderEnabled(true);
          setHasUnsavedChanges(true);
        }
        return;
      }
      const res = await subscribeToWebPush();
      setPushSubscribed(res.ok);
      setPushStatusMsg(res.message);
      if (res.ok) {
        setReminderEnabled(true);
        setHasUnsavedChanges(true);
      }
    } catch (err) {
      setPushStatusMsg(err instanceof Error ? err.message : 'Erro ao ativar notificações.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleQuickAddTask() {
    if (!onCreateTask || !quickTaskTitle.trim()) return;
    setSavingQuickTask(true);
    try {
      await onCreateTask({
        title: quickTaskTitle.trim(),
        scheduledTime: quickTaskTime,
        durationMinutes: quickTaskDuration,
        saverType: 'CUSTOM',
        fiee: 'INTELECTUAL',
        lifeArea: 'MENTALIDADE',
        priority: 'alta',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      });
      setQuickTaskTitle('');
      setShowQuickTask(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao criar tarefa rápida.');
    } finally {
      setSavingQuickTask(false);
    }
  }

  async function handleQuickAddGoal() {
    if (!onCreateGoal || !quickGoalTitle.trim()) return;
    setSavingQuickGoal(true);
    try {
      const dt = new Date();
      dt.setDate(dt.getDate() + 30);
      const localDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      await onCreateGoal({
        title: quickGoalTitle.trim(),
        lifeArea: quickGoalArea,
        deepWhy: quickGoalWhy.trim(),
        currentScore: 5,
        targetScore: 10,
        targetDate: localDate,
        progressPct: 10,
      });
      setQuickGoalTitle('');
      setQuickGoalWhy('');
      setShowQuickGoal(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao criar meta rápida.');
    } finally {
      setSavingQuickGoal(false);
    }
  }

  function addLovedOne() {
    if (!lovedName.trim()) return;
    const item: LovedOne = {
      id: `loved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: lovedName.trim().slice(0, 80),
      nickname: (lovedNick.trim() || lovedName.trim()).slice(0, 60),
      relationship: lovedRel,
      birthday: lovedBday.trim() || undefined,
      note: lovedNote.trim().slice(0, 200) || undefined,
      isPublic: lovedIsPublic,
    };
    setCare((prev) => ({ ...prev, lovedOnes: [...prev.lovedOnes.slice(0, 19), item] }));
    setHasUnsavedChanges(true);
    setLovedName('');
    setLovedNick('');
    setLovedBday('');
    setLovedNote('');
    setLovedIsPublic(false);
    setShowNewLovedOne(false);
  }

  function toggleLovedOnePublic(id: string) {
    setCare((prev) => ({
      ...prev,
      lovedOnes: prev.lovedOnes.map((l) =>
        l.id === id ? { ...l, isPublic: !l.isPublic } : l
      ),
    }));
    setHasUnsavedChanges(true);
  }

  function removeLovedOne(id: string) {
    setCare((prev) => ({
      ...prev,
      lovedOnes: prev.lovedOnes.filter((l) => l.id !== id),
    }));
    setHasUnsavedChanges(true);
  }

  function addSmartAlarm() {
    if (!newAlarmLabel.trim()) return;
    const safeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(newAlarmTime) ? newAlarmTime : '07:00';
    const alarm: SmartAlarm = {
      id: `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: newAlarmLabel.trim().slice(0, 80),
      time: safeTime,
      daysOfWeek: newAlarmDays.length > 0 ? newAlarmDays : [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      sound: newAlarmSound,
      nativeSoundUri: newAlarmNativeUri || care.nativeAlarmSoundUri || undefined,
      nativeSoundTitle:
        newAlarmNativeTitle ||
        (newAlarmNativeUri ? undefined : care.nativeAlarmSoundTitle) ||
        undefined,
      triggersMorningGuide:
        newAlarmCat === 'medication'
          ? false
          : newAlarmTriggersGuide
            ? true
            : newAlarmCat === 'wake'
              ? undefined
              : false,
      angryPhrase: (newAlarmPhrase.trim() || 'Hey, vamos cumprir esse combinado agora!').slice(0, 160),
      category: newAlarmCat,
      antiSnoozeEnabled: true,
    };
    setCare((prev) => ({ ...prev, alarms: [...prev.alarms.slice(0, 14), alarm] }));
    setHasUnsavedChanges(true);
    setNewAlarmLabel('');
    setNewAlarmNativeUri('');
    setNewAlarmNativeTitle('');
    setNewAlarmTriggersGuide(false);
    setShowNewAlarm(false);
  }

  function toggleAlarm(id: string) {
    setCare((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
    }));
    setHasUnsavedChanges(true);
  }

  function updateAlarmField<K extends keyof SmartAlarm>(id: string, key: K, value: SmartAlarm[K]) {
    setCare((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === id ? { ...a, [key]: value } : a)),
    }));
    setHasUnsavedChanges(true);
  }

  function removeAlarm(id: string) {
    setCare((prev) => ({
      ...prev,
      alarms: prev.alarms.filter((a) => a.id !== id),
    }));
    setHasUnsavedChanges(true);
  }

  async function persistAll(markSetupDone = true): Promise<boolean> {
    setSaving(true);
    setSaveError(null);
    try {
      const nextCare: CareProfile = {
        ...care,
        careSetupDone: markSetupDone ? true : care.careSetupDone,
        careSetupVersion: markSetupDone ? CARE_SETUP_CURRENT_VERSION : care.careSetupVersion,
        messagePreferences:
          care.messagePreferences && care.messagePreferences.length > 0
            ? care.messagePreferences
            : [...DEFAULT_MESSAGE_PREFERENCES],
        lastActiveAt: new Date().toISOString(),
      };
      const nextPrefs: UserPreferences = {
        ...preferences,
        wakeUpTarget: nextCare.wakeUpGoalTime || preferences.wakeUpTarget,
        reminderEnabled,
        reminderTime,
        careProfile: nextCare,
      };
      await onSavePreferences(nextPrefs);
      setHasUnsavedChanges(false);
      setSavedToast('Configurações de acolhimento e alarmes salvas!');
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        setSavedToast(null);
      }, 3200);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao salvar configurações. Tente novamente.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleTestAiNudge() {
    setPreviewLoading(true);
    try {
      // Save latest loved ones / settings first so AI sees them immediately without closing onboarding
      const savedOk = await persistAll(!onboardingMode);
      if (!savedOk) return;
      const res = await apiFetch<{ title: string; body: string; source: string }>(
        '/api/care/preview-nudge',
        {
          method: 'POST',
          body: JSON.stringify({
            trigger: 'spontaneous_care',
            timezoneOffsetMinutes: new Date().getTimezoneOffset(),
          }),
        }
      );
      setPreviewResult(res);
      playNotificationSound(care.notificationSound);
    } catch {
      setPreviewResult({
        title: '💛 Um lembrete gentil',
        body: 'Não foi possível gerar agora, mas suas configurações já estão salvas.',
        source: 'fallback',
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  const firstName = userFullName.split(' ')[0] || 'você';

  const todayIsoLocal = (() => {
    const dt = new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  })();

  const selectedMessagePrefs: DailyMessagePreferenceId[] =
    care.messagePreferences && care.messagePreferences.length > 0
      ? care.messagePreferences
      : [...DEFAULT_MESSAGE_PREFERENCES];

  const liveZodiac = computeZodiacSign(care.userBirthday);
  const liveNumerology = computeNumerologyProfile(care.userBirthday, todayIsoLocal);
  const liveDailySelection = selectDailyPreferenceForDate({
    preferences: selectedMessagePrefs,
    todayIso: todayIsoLocal,
    birthday: care.userBirthday,
  });

  function toggleMessagePreference(id: DailyMessagePreferenceId) {
    const current: DailyMessagePreferenceId[] =
      care.messagePreferences && care.messagePreferences.length > 0
        ? care.messagePreferences
        : [...DEFAULT_MESSAGE_PREFERENCES];
    const exists = current.includes(id);
    if (exists && current.length <= 1) {
      return;
    }
    const next: DailyMessagePreferenceId[] = exists
      ? current.filter((item) => item !== id)
      : [...current, id];
    setCare((prev) => ({ ...prev, messagePreferences: next }));
  }

  function selectAllMessagePreferences() {
    setCare((prev) => ({
      ...prev,
      messagePreferences: DAILY_MESSAGE_PREFERENCES.map((p) => p.id),
    }));
  }

  function resetDefaultMessagePreferences() {
    setCare((prev) => ({
      ...prev,
      messagePreferences: [...DEFAULT_MESSAGE_PREFERENCES],
    }));
  }

  const aiPersonalizationInfoModal = showAiInfoModal ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-info-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-5"
      onClick={() => setShowAiInfoModal(false)}
    >
      <div
        className="surface-card max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-4 shadow-2xl sm:p-6"
        style={{ borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <Info className="h-5 w-5" />
            </span>
            <div>
              <h3 id="ai-info-modal-title" className="font-display text-base font-extrabold sm:text-lg">
                Como funcionam as Mensagens Personalizadas do Dia
              </h3>
              <p className="text-[11px] opacity-75">
                Entenda por que preencher seus dados e como o Ruptura cruza suas preferências para falar com você
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAiInfoModal(false)}
            className="rounded-xl p-1.5 opacity-75 transition hover:bg-white/10 hover:opacity-100"
            aria-label="Fechar explicação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed">
          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-bold text-amber-300">
              ✨ Por que preencher suas preferências, aniversário, afirmações e diário?
            </p>
            <p className="mt-1 opacity-85">
              O Ruptura não envia frases genéricas da internet. Todos os dias o sistema constrói uma
              <strong> mensagem inédita feita exclusivamente para o seu momento de vida</strong>, cruzando
              6 fontes reais do seu perfil:
            </p>
            <ul className="mt-2.5 space-y-1.5 pl-1 opacity-90">
              <li>
                <strong>1. Suas Preferências do Dia ({selectedMessagePrefs.length} escolhidas):</strong>{' '}
                Deus, Horóscopo, Numerologia, Ciência, Gratidão, Reflexões, Estoicismo, Física Quântica,
                Lei da Atração &amp; Co-Criação, Espiritismo, Autoajuda, Livros, Atividades Físicas e suas outras crenças.
              </li>
              <li>
                <strong>2. Sua Data de Nascimento:</strong> calcula automaticamente seu{' '}
                <strong>Signo Solar e Elemento</strong> (para Horóscopo/Trânsitos), seu{' '}
                <strong>Número de Destino (Caminho de Vida)</strong> e a vibração do seu{' '}
                <strong>Dia Pessoal Numerológico de hoje</strong>, além do seu aniversário.
              </li>
              <li>
                <strong>3. Seu Nome / Apelido &amp; Vínculos (Quem Você Ama):</strong> chama você pelo nome
                que você mais gosta e lembra com carinho das pessoas e pets importantes na sua jornada.
              </li>
              <li>
                <strong>4. Suas Afirmações Pessoais &amp; Metas de Ápice:</strong> lê o que você escreveu nas
                suas afirmações e objetivos para alinhar a mensagem com o futuro que você está co-criando.
              </li>
              <li>
                <strong>5. Seu Diário Pessoal &amp; Gratidão Recente:</strong> identifica suas anotações,
                vitórias, desabafos e nível de humor no diário para acolher ou impulsionar você na medida certa.
              </li>
              <li>
                <strong>6. Sua Ofensiva &amp; Hábitos Matinais:</strong> reconhece sua constância na escalada
                e o horário do seu despertar.
              </li>
            </ul>
          </div>

          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-bold text-emerald-300">
              🔄 Looping Inteligente (1 tema por dia sem misturar) + Prioridade de Força do Dia
            </p>
            <p className="mt-1 opacity-85">
              Se você escolher várias (ou todas) as preferências, o sistema <strong>não mistura assuntos diferentes
              na mesma mensagem</strong> para nunca ficar confuso:
            </p>
            <ul className="mt-2 space-y-1.5 pl-1 opacity-90">
              <li>
                • <strong>Rotação em Looping Justo:</strong> cada dia você recebe uma mensagem 100% aprofundada
                em <strong>uma única preferência da sua lista</strong>, avançando dia após dia até completar todas
                e retornando à primeira em looping contínuo.
              </li>
              <li>
                • <strong>Prioridade de Força do Dia:</strong> quando uma das suas preferências
                tem uma força especial hoje — por exemplo, <em>Numerologia</em> em um Dia Pessoal Mestre (11, 22)
                ou portal numérico (11/11, 07/07), <em>Horóscopo</em> no seu aniversário ou virada de ciclo solar,
                <em> Deus / Espiritualidade</em> no domingo ou data sagrada, ou <em>Reflexões / Gratidão</em> quando
                seu humor no diário precisar de acolhimento — o Ruptura prioriza esse tema no dia!
              </li>
            </ul>
          </div>

          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-bold text-sky-300">
              ⏰ Quando e onde você recebe sua Mensagem do Dia?
            </p>
            <ul className="mt-1.5 space-y-1.5 pl-1 opacity-90">
              <li>
                • <strong>Antes de Tocar o Alarme:</strong> todos os dias, minutos antes do seu alarme matinal
                tocar, você recebe uma notificação com a mensagem nova do dia para preparar sua mente ao despertar.
              </li>
              <li>
                • <strong>Ao Iniciar o Aplicativo (1ª vez no dia):</strong> assim que você abre o app pela primeira
                vez no dia, a mensagem aparece em uma <strong>tela limpa de jogo (sem menus), escrita entre
                aspas &ldquo;...&rdquo;</strong> com o botão <strong>&ldquo;Iniciar meu dia&rdquo;</strong>,
                seguindo depois para sua Ofensiva e seu Quadro dos Sonhos.
              </li>
              <li>
                • <strong>Notificações Silenciosas no Dia:</strong> lembretes pontuais de acolhimento baseados
                nas suas preferências e nos seus vínculos.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setShowAiInfoModal(false)}
            className="accent-glow-btn rounded-2xl px-5 py-2.5 text-xs font-extrabold"
          >
            Entendi, vamos personalizar!
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const sectionDailyMessagePreferences = (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="w-full min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 font-display text-base font-bold leading-snug sm:text-lg">
              <Sparkles className="h-4.5 w-4.5 shrink-0 text-amber-400 sm:h-5 sm:w-5" />
              <span>Preferências de Mensagens do Dia &amp; Crenças</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAiInfoModal(true)}
              title="Entenda por que preencher e como suas mensagens personalizadas são geradas"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 font-serif text-[11px] font-black text-slate-950">
                i
              </span>
              <span>Como funciona</span>
            </button>
          </div>
          <p className="mt-1.5 w-full text-xs leading-relaxed opacity-80">
            Escolha uma, várias ou todas as sabedorias abaixo. Você receberá notificações (inclusive antes do seu
            alarme tocar) e uma mensagem entre &ldquo;aspas&rdquo; ao abrir o app no dia, rotacionando em looping
            1 tema por dia ou priorizando o tema com mais força na data.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center sm:gap-1.5">
          <button
            type="button"
            onClick={selectAllMessagePreferences}
            className="flex min-h-[38px] items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-center text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-95 sm:whitespace-nowrap sm:px-3"
          >
            Selecionar Todas ({DAILY_MESSAGE_PREFERENCES.length})
          </button>
          <button
            type="button"
            onClick={resetDefaultMessagePreferences}
            className="flex min-h-[38px] items-center justify-center rounded-xl border px-2.5 py-1.5 text-center text-[11px] font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100 sm:whitespace-nowrap"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Padrão Essencial
          </button>
        </div>
      </div>

      {/* Live Personalization Status Bar (Signo + Numerologia + Tema de Hoje) */}
      <div
        className="grid grid-cols-1 gap-2.5 rounded-2xl border p-3 sm:grid-cols-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-base">
            {liveDailySelection.preference.emoji}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase opacity-65">
              Tema em Foco Hoje ({selectedMessagePrefs.length} no looping)
            </p>
            <p className="truncate text-xs font-extrabold text-amber-300">
              {liveDailySelection.preference.label}
              {liveDailySelection.isSpecialPriorityDay ? ' · ★ Força do Dia' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-500/15 text-base">
            ♈
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase opacity-65">
              Horóscopo (Pelo Aniversário)
            </p>
            <p className="truncate text-xs font-bold">
              {liveZodiac
                ? `${liveZodiac.sign} (${liveZodiac.element} · ${liveZodiac.rulingPlanet})`
                : 'Preencha seu aniversário em Sobre Você'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-base">
            🔢
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wider uppercase opacity-65">
              Numerologia Hoje
            </p>
            <p className="truncate text-xs font-bold">
              {liveNumerology.lifePathNumber
                ? `Destino ${liveNumerology.lifePathNumber} · Dia Pessoal ${liveNumerology.personalDayNumber}`
                : `Dia Universal ${liveNumerology.personalDayNumber} (adicione aniversário)`}
            </p>
          </div>
        </div>
      </div>

      {/* Organized Thematic Pillars */}
      <div className="space-y-4">
        {DAILY_MESSAGE_PREFERENCE_GROUPS.map((group) => {
          const groupItems = DAILY_MESSAGE_PREFERENCES.filter((item) => item.groupId === group.id);
          return (
            <div key={group.id} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-1">
                <h4 className="text-xs font-extrabold tracking-wide text-accent uppercase">
                  {group.emoji} {group.title}
                </h4>
                <span className="text-[11px] opacity-65">{group.subtitle}</span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {groupItems.map((pref) => {
                  const isSelected = selectedMessagePrefs.includes(pref.id);
                  return (
                    <button
                      key={pref.id}
                      type="button"
                      onClick={() => toggleMessagePreference(pref.id)}
                      aria-pressed={isSelected}
                      className={`group flex items-start justify-between gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                        isSelected
                          ? 'border-amber-400/60 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.12)]'
                          : 'opacity-80 hover:bg-white/5 hover:opacity-100'
                      }`}
                      style={!isSelected ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 text-lg leading-none">{pref.emoji}</span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold">{pref.label}</p>
                          <p className="mt-0.5 text-[11px] leading-snug opacity-75">{pref.subtitle}</p>
                          {pref.unifiedTerms && (
                            <p className="mt-1 text-[10px] font-semibold text-amber-300/90">
                              {pref.unifiedTerms}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold transition ${
                          isSelected
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-white/20 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Religion / Belief / Mentor / Book Field */}
      <div
        className="rounded-2xl border p-3.5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-amber-300">
            🕊️ Outra religião, crença, filosofia, livro ou mentor específico (opcional)
          </span>
          <p className="text-[11px] opacity-75">
            Se você segue alguma tradição específica, vertente espiritual, autor ou livro favorito, escreva abaixo
            para incorporarmos esse conhecimento nas suas mensagens:
          </p>
          <input
            type="text"
            value={care.customBeliefTopic || ''}
            onChange={(e) => setCare((p) => ({ ...p, customBeliefTopic: e.target.value }))}
            placeholder="Ex.: Cristianismo Bíblico, Umbanda, Taoísmo, Napoleão Hill, Sêneca, Neville Goddard..."
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          />
        </label>
      </div>
    </div>
  );

  const sectionAboutYou = (
    <div className="space-y-4">
      <div>
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <CalendarHeart className="h-5 w-5 text-accent" />
          Sobre você & sua localização
        </h3>
        <p className="mt-1 text-xs opacity-75">
          Usamos seu apelido, aniversário e cidade para que as mensagens silenciosas do dia cheguem
          com acolhimento real e datas especiais da sua região (como feriados e seu aniversário).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-xs font-semibold">
          <span>Como prefere ser chamado(a)?</span>
          <input
            type="text"
            value={care.userNickname || ''}
            onChange={(e) => setCare((p) => ({ ...p, userNickname: e.target.value }))}
            placeholder={`Ex.: ${firstName}`}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <label className="block space-y-1 text-xs font-semibold">
          <span>Seu aniversário</span>
          <input
            type="date"
            value={care.userBirthday || ''}
            onChange={(e) => setCare((p) => ({ ...p, userBirthday: e.target.value }))}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <label className="block space-y-1 text-xs font-semibold">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-accent" /> Cidade
          </span>
          <input
            type="text"
            value={care.city || ''}
            onChange={(e) => setCare((p) => ({ ...p, city: e.target.value }))}
            placeholder="Ex.: São Paulo"
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <label className="block space-y-1 text-xs font-semibold">
          <span>Estado / País</span>
          <input
            type="text"
            value={care.region || ''}
            onChange={(e) => setCare((p) => ({ ...p, region: e.target.value }))}
            placeholder="Ex.: SP, Brasil"
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>
      </div>

      {/* Privacidade granular do Perfil Público (Privado por padrão) */}
      <div
        className="space-y-2 rounded-2xl border p-3.5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="text-xs font-bold text-accent">
          🔒 Privacidade no seu Perfil Público (você escolhe o que aparece)
        </p>
        <p className="text-[11px] opacity-75">
          Por padrão seus dados pessoais ficam <strong>100% privados</strong>. Marque apenas o que quiser exibir no seu perfil na Comunidade:
        </p>
        <div className="space-y-2 pt-1">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs">
            <input
              type="checkbox"
              checked={Boolean(care.showBirthdayPublic)}
              onChange={(e) => setCare((p) => ({ ...p, showBirthdayPublic: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Exibir minha <strong>data de aniversário</strong> no perfil público</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs">
            <input
              type="checkbox"
              checked={Boolean(care.showCityPublic)}
              onChange={(e) => setCare((p) => ({ ...p, showCityPublic: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Exibir minha <strong>cidade / estado</strong> no perfil público</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs">
            <input
              type="checkbox"
              checked={care.showPublicGroups !== false}
              onChange={(e) => setCare((p) => ({ ...p, showPublicGroups: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Exibir minhas <strong>comunidades e grupos públicos</strong> no perfil (grupos privados nunca aparecem)</span>
          </label>
        </div>
      </div>
    </div>
  );

  const sectionLovedOnes = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold">
            <Heart className="h-5 w-5 text-rose-400" />
            Quem você ama (Pessoas &amp; Pets)
          </h3>
          <p className="mt-1 text-xs opacity-75">
            Nos dias em que a energia estiver baixa, usamos esses vínculos com carinho para te lembrar
            por quem e pelo que vale a pena dar um passo — ex.: “Volte pra sua rotina, a Julinha agradece” ou
            “Se você está bem, a Mel também!”.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewLovedOne((v) => !v)}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 active:scale-95"
        >
          {showNewLovedOne ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showNewLovedOne ? 'Fechar' : 'Adicionar Pessoa / Pet'}
        </button>
      </div>

      {/* Add form (collapsed by default behind button) */}
      {showNewLovedOne && (
        <div
          className="space-y-3 rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={lovedName}
              onChange={(e) => setLovedName(e.target.value)}
              placeholder="Nome (ex.: Júlia, Mel)"
              className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              type="text"
              value={lovedNick}
              onChange={(e) => setLovedNick(e.target.value)}
              placeholder="Apelido carinhoso (ex.: Julinha)"
              className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <select
              value={lovedRel}
              onChange={(e) => setLovedRel(e.target.value as LovedOneRelationship)}
              className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              {RELATIONSHIP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.emoji} {opt.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={lovedBday}
              onChange={(e) => setLovedBday(e.target.value)}
              title="Data de aniversário (opcional)"
              className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={lovedNote}
              onChange={(e) => setLovedNote(e.target.value)}
              placeholder="Nota opcional (ex.: Minha cachorrinha que adora passear)"
              className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="button"
              onClick={addLovedOne}
              disabled={!lovedName.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" /> Salvar Vínculo
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs opacity-85">
            <input
              type="checkbox"
              checked={lovedIsPublic}
              onChange={(e) => setLovedIsPublic(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              Tornar este vínculo <strong>público no meu perfil</strong> (desmarcado = 100% privado só para você)
            </span>
          </label>
        </div>
      )}

      {/* List */}
      {care.lovedOnes.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-center text-xs opacity-65" style={{ borderColor: 'var(--border-subtle)' }}>
          Nenhuma pessoa ou pet cadastrado ainda. Adicione acima quem aquece o seu coração.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {care.lovedOnes.map((item) => {
            const relInfo = RELATIONSHIP_OPTIONS.find((r) => r.value === item.relationship);
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2 rounded-2xl border p-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <span>{relInfo?.emoji || '💛'}</span>
                    <span className="truncate">{item.nickname || item.name}</span>
                    {item.nickname && item.nickname !== item.name && (
                      <span className="text-xs font-normal opacity-60">({item.name})</span>
                    )}
                  </div>
                  <p className="text-[11px] opacity-70">
                    {relInfo?.label}
                    {item.birthday ? ` · 🎂 ${item.birthday.split('-').reverse().join('/')}` : ''}
                  </p>
                  {item.note && <p className="mt-1 text-[11px] italic opacity-75">“{item.note}”</p>}
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => toggleLovedOnePublic(item.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                        item.isPublic
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      style={!item.isPublic ? { borderColor: 'var(--border-subtle)' } : undefined}
                      title="Clique para alternar visibilidade individual no perfil público"
                    >
                      {item.isPublic ? '🌐 Público no perfil' : '🔒 Privado'}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeLovedOne(item.id)}
                  className="rounded-lg p-1.5 text-rose-400 transition hover:bg-rose-500/15"
                  title="Remover"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const sectionWakeAndAi = (
    <div className="space-y-4">
      <div>
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <Clock className="h-5 w-5 text-accent" />
          Horários de Despertar &amp; Acompanhamento Diário
        </h3>
        <p className="mt-1 text-xs opacity-75">
          Comece no horário possível hoje e caminhe sem culpa até o horário que sonha acordar no futuro.
          Se você se afastar da rotina, o app envia lembretes gentis para te chamar de volta.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-xs font-semibold">
          <span>Horário que quero começar a acordar agora</span>
          <input
            type="time"
            value={care.wakeUpStartTime}
            onChange={(e) => setCare((p) => ({ ...p, wakeUpStartTime: e.target.value }))}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <label className="block space-y-1 text-xs font-semibold">
          <span>Horário objetivo futuro (onde quero chegar)</span>
          <input
            type="time"
            value={care.wakeUpGoalTime}
            onChange={(e) => setCare((p) => ({ ...p, wakeUpGoalTime: e.target.value }))}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <label className="block space-y-1 text-xs font-semibold">
          <span>Lembrete principal da rotina</span>
          <input
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-accent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1 text-xs font-semibold">
            <span>Silêncio início</span>
            <input
              type="time"
              value={care.quietHoursStart || '23:00'}
              onChange={(e) => setCare((p) => ({ ...p, quietHoursStart: e.target.value }))}
              className="w-full rounded-xl border px-2.5 py-2.5 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Silêncio fim</span>
            <input
              type="time"
              value={care.quietHoursEnd || '05:30'}
              onChange={(e) => setCare((p) => ({ ...p, quietHoursEnd: e.target.value }))}
              className="w-full rounded-xl border px-2.5 py-2.5 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            />
          </label>
        </div>
      </div>

      {/* Push Notifications Activation Card */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Bell className="h-4 w-4 text-accent" />
            Notificações Push em Segundo Plano
          </p>
          <p className="mt-0.5 text-[11px] opacity-75">
            {pushSubscribed
              ? 'Ativas neste dispositivo! Você receberá lembretes, alarmes e acolhimentos mesmo com o app fechado.'
              : 'Ative para receber seus alarmes anti-sabotagem e lembretes matinais mesmo com a tela bloqueada.'}
          </p>
          {pushStatusMsg && (
            <p className="mt-1.5 text-[11px] font-semibold text-accent">{pushStatusMsg}</p>
          )}
        </div>
        <button
          type="button"
          disabled={pushBusy || pushSubscribed}
          onClick={() => void handleActivatePushInCare()}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95 ${
            pushSubscribed
              ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
              : 'accent-glow-btn'
          }`}
        >
          {pushSubscribed ? (
            <>
              <Check className="h-4 w-4" /> Push Ativo
            </>
          ) : pushBusy ? (
            'Ativando...'
          ) : (
            <>
              <Bell className="h-4 w-4" /> Ativar Notificações
            </>
          )}
        </button>
      </div>

      {/* AI Nudge Controls */}
      <div
        className="space-y-3 rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-accent" />
              Lembretes Personalizados (Dentro e Fora da Rotina)
            </p>
            <p className="mt-0.5 text-[11px] opacity-75">
              Envia mensagens personalizadas de acordo com suas preferências, diários, vínculos e datas especiais para manter seu ritmo em dia.
            </p>
          </div>
          <input
            type="checkbox"
            checked={care.aiNudgesEnabled}
            onChange={(e) => {
              setCare((p) => ({ ...p, aiNudgesEnabled: e.target.checked }));
              if (e.target.checked) setReminderEnabled(true);
            }}
            className="h-5 w-5 accent-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold opacity-75">Frequência das mensagens silenciosas:</span>
          {(['suave', 'equilibrado', 'ativo'] as const).map((freq) => (
            <button
              key={freq}
              type="button"
              onClick={() => setCare((p) => ({ ...p, aiCheckInFrequency: freq }))}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold capitalize transition ${
                care.aiCheckInFrequency === freq ? 'bg-accent text-slate-950' : 'opacity-75 hover:opacity-100'
              }`}
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {freq === 'suave' ? 'Suave (~8h)' : freq === 'equilibrado' ? 'Equilibrado (~5h)' : 'Ativo (~3h)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <span className="text-[11px] opacity-75">
            Mensagens personalizadas:{' '}
            <strong className={geminiActive ? 'text-emerald-400' : 'text-amber-400'}>
              {geminiActive === null
                ? 'verificando...'
                : geminiActive
                  ? 'Conectado e Ativo'
                  : 'Modo Local'}
            </strong>
          </span>
          <button
            type="button"
            disabled={previewLoading}
            onClick={() => void handleTestAiNudge()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:border-accent"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Bell className="h-3.5 w-3.5 text-accent" />
            {previewLoading ? 'Gerando...' : 'Testar Mensagem Silenciosa'}
          </button>
        </div>

        {previewResult && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs">
            <p className="font-bold text-amber-300">{previewResult.title}</p>
            <p className="mt-1 opacity-90">{previewResult.body}</p>
          </div>
        )}
      </div>
    </div>
  );

  const sectionNotificationSounds = (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <Volume2 className="h-5 w-5 text-accent" />
          Som Suave das Notificações
        </h3>
        {playingNotifId && (
          <button
            type="button"
            onClick={() => {
              stopNotificationSound();
              setPlayingNotifId(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300"
          >
            <Pause className="h-3 w-3" /> Pausar prévia
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {NOTIFICATION_SOUND_CATALOG.map((sound) => {
          const active = care.notificationSound === sound.id;
          const isPlaying = playingNotifId === sound.id;
          return (
            <div
              key={sound.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setCare((p) => ({ ...p, notificationSound: sound.id as NotificationSoundPreset }));
                setHasUnsavedChanges(true);
                togglePlayNotification(sound.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setCare((p) => ({ ...p, notificationSound: sound.id as NotificationSoundPreset }));
                  setHasUnsavedChanges(true);
                  togglePlayNotification(sound.id);
                }
              }}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                active ? 'ring-2 ring-amber-400/70' : 'opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold">{sound.label}</p>
                  {isPlaying && (
                    <span className="inline-flex h-3.5 items-end gap-0.5" aria-label="Tocando">
                      <span className="w-0.5 animate-bounce rounded-full bg-amber-400" style={{ height: '65%', animationDuration: '450ms' }} />
                      <span className="w-0.5 animate-bounce rounded-full bg-amber-300" style={{ height: '100%', animationDuration: '580ms', animationDelay: '90ms' }} />
                      <span className="w-0.5 animate-bounce rounded-full bg-amber-400" style={{ height: '50%', animationDuration: '420ms', animationDelay: '180ms' }} />
                      <span className="w-0.5 animate-bounce rounded-full bg-amber-300" style={{ height: '85%', animationDuration: '520ms', animationDelay: '60ms' }} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] opacity-65">{sound.description}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlayNotification(sound.id);
                }}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                  isPlaying
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'hover:border-accent'
                }`}
                style={!isPlaying ? { borderColor: 'var(--border-subtle)' } : undefined}
                title={isPlaying ? 'Pausar som' : 'Ouvir som'}
                aria-label={isPlaying ? `Pausar ${sound.label}` : `Ouvir ${sound.label}`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-3.5 w-3.5 text-accent" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const activeAlarmsCount = care.alarms.filter((a) => a.enabled).length;

  const sectionAlarmsAndSounds = (
    <div className="space-y-5">
      {/* 1. Alarmes Atuais (Ativos e Inativos) + Botão Novo Alarme + Som por Alarme */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold">
              <AlarmClock className="h-5 w-5 text-rose-400" />
              Meus Alarmes ({activeAlarmsCount} ativo{activeAlarmsCount === 1 ? '' : 's'} de {care.alarms.length})
            </h3>
            <p className="mt-0.5 text-xs opacity-75">
              O primeiro alarme do dia é automaticamente o padrão que inicia os 8 avisos do <strong>Guia Matinal</strong> após acordar. Alarmes de remédio ou lembretes não disparam essa cobrança.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewAlarm((v) => !v)}
            className="accent-glow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            <Plus className="h-4 w-4" /> {showNewAlarm ? 'Fechar Formulário' : 'Novo Alarme'}
          </button>
        </div>

        {showNewAlarm && (
          <div
            className="space-y-3 rounded-2xl border border-amber-400/40 p-4"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            <p className="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
              Criar Novo Alarme Personalizado
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={newAlarmLabel}
                onChange={(e) => setNewAlarmLabel(e.target.value)}
                placeholder="Motivo / Nome (ex.: Tomar remédio, Treino)"
                className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="time"
                value={newAlarmTime}
                onChange={(e) => setNewAlarmTime(e.target.value)}
                className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={newAlarmCat}
                onChange={(e) => {
                  const cat = e.target.value as SmartAlarmCategory;
                  setNewAlarmCat(cat);
                  const found = ALARM_CATEGORIES.find((c) => c.value === cat);
                  if (found) setNewAlarmPhrase(found.defaultPhrase);
                }}
                className="rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                {ALARM_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Recado / Frase do Avatar Bravo (se tentar soneca)</span>
                <input
                  type="text"
                  value={newAlarmPhrase}
                  onChange={(e) => setNewAlarmPhrase(e.target.value)}
                  placeholder="Ex.: Bora tomar o remédio agora!"
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>{isNativeAndroid ? 'Toque Nativo do Celular' : 'Toque do Alarme'}</span>
                <div className="flex gap-2">
                  {isNativeAndroid && nativeSystemSounds.length > 0 ? (
                    <>
                      <select
                        value={newAlarmNativeUri || care.nativeAlarmSoundUri || ''}
                        onChange={(e) => {
                          const uri = e.target.value;
                          const found = nativeSystemSounds.find((s) => s.uri === uri);
                          setNewAlarmNativeUri(uri);
                          setNewAlarmNativeTitle(found?.title || '');
                        }}
                        className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                      >
                        <option value="">Toque padrão do celular</option>
                        {nativeSystemSounds.map((s) => (
                          <option key={s.uri} value={s.uri}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          togglePlayNativeSystemSound(newAlarmNativeUri || care.nativeAlarmSoundUri || '')
                        }
                        className="rounded-xl border px-3 py-2 text-xs font-bold hover:border-accent"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {playingNativeUri === (newAlarmNativeUri || care.nativeAlarmSoundUri || '') ? (
                          <Pause className="h-4 w-4 text-rose-400" />
                        ) : (
                          <Play className="h-4 w-4 text-accent" />
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <select
                        value={newAlarmSound}
                        onChange={(e) => setNewAlarmSound(e.target.value as AlarmSoundPreset)}
                        className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                      >
                        {ALARM_SOUND_CATALOG.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => togglePlayAlarm(newAlarmSound)}
                        className="rounded-xl border px-3 py-2 text-xs font-bold hover:border-accent"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {playingAlarmId === newAlarmSound ? (
                          <Pause className="h-4 w-4 text-rose-400" />
                        ) : (
                          <Play className="h-4 w-4 text-accent" />
                        )}
                      </button>
                    </>
                  )}
                </div>
              </label>
            </div>

            {newAlarmCat !== 'medication' && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold opacity-90">
                <input
                  type="checkbox"
                  checked={newAlarmTriggersGuide}
                  onChange={(e) => setNewAlarmTriggersGuide(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Cobrar o Guia Matinal (8 avisos de 5 em 5 min) após acordar neste alarme</span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {DAY_LABELS.map((dLabel, idx) => {
                  const selected = newAlarmDays.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setNewAlarmDays((prev) =>
                          prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx].sort()
                        )
                      }
                      className={`h-7 w-7 rounded-full text-xs font-bold transition ${
                        selected ? 'bg-accent text-slate-950' : 'border opacity-60'
                      }`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {dLabel}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={addSmartAlarm}
                disabled={!newAlarmLabel.trim()}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"
              >
                Adicionar Alarme
              </button>
            </div>
          </div>
        )}

        {/* Existing Alarms */}
        <div className="space-y-2.5">
          {care.alarms.map((alarm) => {
            const isGuideAlarm = isMorningGuideTriggerAlarm(alarm, care.alarms);
            return (
            <div
              key={alarm.id}
              className={`space-y-2.5 rounded-2xl border p-3.5 transition ${
                alarm.enabled ? '' : 'opacity-65'
              }`}
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5 sm:flex-nowrap sm:gap-3">
                  <input
                    type="time"
                    value={alarm.time}
                    onChange={(e) => updateAlarmField(alarm.id, 'time', e.target.value)}
                    className="shrink-0 rounded-xl border px-2.5 py-1.5 font-mono text-lg font-extrabold"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={alarm.label}
                        maxLength={80}
                        aria-label="Nome do alarme"
                        onChange={(e) => updateAlarmField(alarm.id, 'label', e.target.value)}
                        className="min-w-[120px] flex-1 rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold outline-none transition focus:border-[var(--border-strong)] focus:bg-[var(--bg-card)]"
                      />
                      {isGuideAlarm && (
                        <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                          🌅 Guia Matinal
                        </span>
                      )}
                      {!alarm.enabled && (
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold opacity-70">
                          Desativado
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {DAY_LABELS.map((dLabel, idx) => {
                        const activeDays = Array.isArray(alarm.daysOfWeek) ? alarm.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
                        const selected = activeDays.includes(idx);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const nextDays = selected
                                ? activeDays.filter((x) => x !== idx)
                                : [...activeDays, idx].sort();
                              if (nextDays.length > 0) {
                                updateAlarmField(alarm.id, 'daysOfWeek', nextDays);
                              }
                            }}
                            aria-label={`Alternar dia ${dLabel} no alarme ${alarm.label}`}
                            className={`h-6 w-6 rounded-full text-[10px] font-bold transition ${
                              selected ? 'bg-accent text-slate-950' : 'border opacity-55 hover:opacity-90'
                            }`}
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            {dLabel}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5">
                      {isNativeAndroid && nativeSystemSounds.length > 0 ? (
                        <>
                          <select
                            value={alarm.nativeSoundUri ?? ''}
                            onChange={(e) => {
                              const uri = e.target.value;
                              const found = nativeSystemSounds.find((s) => s.uri === uri);
                              updateAlarmField(alarm.id, 'nativeSoundUri', uri || undefined);
                              updateAlarmField(alarm.id, 'nativeSoundTitle', found?.title || undefined);
                              togglePlayNativeSystemSound(uri);
                            }}
                            aria-label={`Selecionar toque nativo do alarme ${alarm.label}`}
                            className="w-full min-w-0 max-w-[220px] rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none focus:border-accent"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                          >
                            <option value="">Toque padrão do celular</option>
                            {nativeSystemSounds.map((s) => (
                              <option key={s.uri} value={s.uri}>
                                {s.title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => togglePlayNativeSystemSound(alarm.nativeSoundUri ?? '')}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border hover:border-rose-400"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title="Ouvir / Pausar toque nativo"
                          >
                            {playingNativeUri === (alarm.nativeSoundUri ?? '') ? (
                              <Pause className="h-3.5 w-3.5 text-rose-400" />
                            ) : (
                              <Play className="h-3 w-3 text-accent" />
                            )}
                          </button>
                        </>
                      ) : (
                        <>
                          <select
                            value={alarm.sound}
                            onChange={(e) => {
                              const nextSound = e.target.value as AlarmSoundPreset;
                              updateAlarmField(alarm.id, 'sound', nextSound);
                              startPlayAlarmDirect(nextSound);
                            }}
                            aria-label={`Selecionar som do alarme ${alarm.label}`}
                            className="w-full min-w-0 max-w-[200px] rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none focus:border-accent"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                          >
                            {ALARM_SOUND_CATALOG.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label} {s.intensity === 'extremo' ? '🔊' : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => togglePlayAlarm(alarm.sound)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border hover:border-rose-400"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title={playingAlarmId === alarm.sound ? 'Pausar toque' : 'Ouvir toque'}
                            aria-label={playingAlarmId === alarm.sound ? 'Pausar toque' : 'Ouvir toque'}
                          >
                            {playingAlarmId === alarm.sound ? (
                              <Pause className="h-3.5 w-3.5 text-rose-400" />
                            ) : (
                              <Play className="h-3 w-3 text-accent" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudioPreviews();
                      onTestAlarm(alarm, false);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-400/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <Play className="h-3 w-3" /> Testar Alarme
                  </button>
                  <input
                    type="checkbox"
                    checked={alarm.enabled}
                    onChange={() => toggleAlarm(alarm.id)}
                    className="h-5 w-5 accent-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => removeAlarm(alarm.id)}
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                    title="Excluir alarme"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={alarm.angryPhrase}
                onChange={(e) => updateAlarmField(alarm.id, 'angryPhrase', e.target.value)}
                placeholder="Frase do avatar bravo..."
                className="w-full rounded-xl border px-3 py-1.5 text-xs outline-none focus:border-accent"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            );
          })}
        </div>

        {/* Mobile System Alarm Integration Card (Android & iOS) */}
        <div
          className="space-y-3 rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h4 className="flex items-center gap-2 text-sm font-bold">
                <Smartphone className="h-4 w-4 text-accent" />
                Alarme de Alta Prioridade no Celular (Android &amp; iOS)
              </h4>
              <p className="mt-1 text-xs leading-relaxed opacity-80">
                Para garantir que o Ruptura acorde você com máxima confiabilidade mesmo com a tela bloqueada,
                instale o app na Tela de Início (PWA), ative as notificações na guia <strong>Permissões</strong> e exporte seus alarmes para o
                calendário/despertador nativo do aparelho.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenPermissionsGuide && (
                <button
                  type="button"
                  onClick={onOpenPermissionsGuide}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:border-accent hover:bg-white/5"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Smartphone className="h-3.5 w-3.5 text-accent" />
                  Permissões do Celular
                </button>
              )}
              <button
                type="button"
                disabled={care.alarms.filter((a) => a.enabled).length === 0}
                onClick={handleExportAlarmsIcs}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-accent/50 bg-accent/15 px-3.5 py-2 text-xs font-bold text-accent transition hover:bg-accent/25 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Sincronizar no Celular (.ics)
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-2">
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold text-emerald-400">Android (Prioridade Máxima)</p>
              <p className="mt-1 opacity-80">
                1) Instale o PWA · 2) Em <em>Configurações → Apps → Ruptura → Bateria</em> selecione{' '}
                <strong>Sem restrições</strong> · 3) Em <em>Notificações</em> habilite{' '}
                <strong>Sobrepor Não Perturbe</strong> e som alto.
              </p>
            </div>
            <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold text-sky-400">iPhone / iOS (Safari PWA)</p>
              <p className="mt-1 opacity-80">
                1) Toque em <em>Compartilhar → Adicionar à Tela de Início</em> · 2) Abra pelo ícone e ative
                Push · 3) Em <em>Ajustes → Notificações → Ruptura</em> escolha estilo{' '}
                <strong>Persistente</strong> e adicione o app nas exceções do modo Foco/Sono.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const sectionHabitsAndGoals = (
    <div className="space-y-5">
      <div>
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <Target className="h-5 w-5 text-accent" />
          Seus Hábitos, Tarefas &amp; Metas Iniciais
        </h3>
        <p className="mt-1 text-xs opacity-75">
          Ajuste seu Protocolo de Ativação matinal e adicione suas primeiras metas ou hábitos personalizados.
          Você poderá editar ou criar mais a qualquer momento na aba Rotina &amp; Metas.
        </p>
      </div>

      {/* Tasks quick review + collapsible creator */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-bold">
            <CheckSquare className="h-4 w-4 text-accent" />
            Hábitos &amp; Tarefas Matinais ({tasks.filter((t) => t.active).length} ativas)
          </h4>
          {onCreateTask && (
            <button
              type="button"
              onClick={() => setShowQuickTask((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {showQuickTask ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-accent" />}
              {showQuickTask ? 'Fechar' : 'Nova Tarefa'}
            </button>
          )}
        </div>

        {showQuickTask && onCreateTask && (
          <div
            className="space-y-2.5 rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <input
              type="text"
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder="Ex.: Beber 500ml de água ao acordar"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[11px] font-semibold">
                <span>Horário</span>
                <input
                  type="time"
                  value={quickTaskTime}
                  onChange={(e) => setQuickTaskTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                />
              </label>
              <label className="block text-[11px] font-semibold">
                <span>Duração (min)</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={quickTaskDuration}
                  onChange={(e) => setQuickTaskDuration(Math.max(1, Number(e.target.value) || 5))}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                />
              </label>
            </div>
            <button
              type="button"
              disabled={savingQuickTask || !quickTaskTitle.trim()}
              onClick={() => void handleQuickAddTask()}
              className="accent-glow-btn w-full rounded-xl py-2 text-xs font-bold disabled:opacity-50"
            >
              {savingQuickTask ? 'Adicionando...' : 'Salvar Nova Tarefa'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {tasks.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition ${!t.active ? 'opacity-50' : ''}`}
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{t.title}</p>
                <p className="font-mono-tabular text-[11px] opacity-65">
                  {t.scheduledTime} · {t.durationMinutes} min
                </p>
              </div>
              {onUpdateTask && (
                <button
                  type="button"
                  onClick={() => void onUpdateTask(t.id, { active: !t.active })}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    t.active ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : 'opacity-75'
                  }`}
                  style={!t.active ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  {t.active ? 'Ativa' : 'Pausada'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Goals quick review + collapsible creator */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-sm font-bold">
            <Target className="h-4 w-4 text-accent" />
            Metas de Ápice ({goals.length})
          </h4>
          {onCreateGoal && (
            <button
              type="button"
              onClick={() => setShowQuickGoal((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {showQuickGoal ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-accent" />}
              {showQuickGoal ? 'Fechar' : 'Nova Meta'}
            </button>
          )}
        </div>

        {showQuickGoal && onCreateGoal && (
          <div
            className="space-y-2.5 rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <input
              type="text"
              value={quickGoalTitle}
              onChange={(e) => setQuickGoalTitle(e.target.value)}
              placeholder="Ex.: Correr 5km sem parar ou Ler 1 livro por mês"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <select
              value={quickGoalArea}
              onChange={(e) => setQuickGoalArea(e.target.value as LifeArea)}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <option value="SAUDE">Saúde &amp; Energia</option>
              <option value="CARREIRA">Carreira &amp; Negócios</option>
              <option value="FINANCAS">Finanças</option>
              <option value="MENTALIDADE">Mentalidade &amp; Foco</option>
              <option value="RELACIONAMENTOS">Relacionamentos</option>
              <option value="ESPIRITUALIDADE">Espiritualidade</option>
            </select>
            <input
              type="text"
              value={quickGoalWhy}
              onChange={(e) => setQuickGoalWhy(e.target.value)}
              placeholder="Por que essa meta importa para você? (opcional)"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-accent"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="button"
              disabled={savingQuickGoal || !quickGoalTitle.trim()}
              onClick={() => void handleQuickAddGoal()}
              className="accent-glow-btn w-full rounded-xl py-2 text-xs font-bold disabled:opacity-50"
            >
              {savingQuickGoal ? 'Criando...' : 'Salvar Nova Meta'}
            </button>
          </div>
        )}

        <div className="space-y-2">
          {goals.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border p-3"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-xs font-bold">{g.title}</p>
              <p className="mt-0.5 text-[11px] opacity-70">
                {g.lifeArea} · Progresso: {g.progressPct}%
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (onboardingMode) {
    const isExistingUserUpdating = Boolean(care.careSetupDone) && (care.careSetupVersion ?? 0) < CARE_SETUP_CURRENT_VERSION;
    const steps = [
      { title: 'Mensagens & Crenças', content: sectionDailyMessagePreferences },
      { title: 'Sobre Você', content: sectionAboutYou },
      { title: 'Quem Ama', content: sectionLovedOnes },
      { title: 'Horários & Push', content: sectionWakeAndAi },
      { title: 'Alarmes & Sons', content: sectionAlarmsAndSounds },
      { title: 'Hábitos & Metas', content: sectionHabitsAndGoals },
    ];

    return (
      <div className="safe-x-pad mx-auto max-w-3xl py-5 sm:py-10">
        {aiPersonalizationInfoModal}
        <div className="surface-card w-full min-w-0 rounded-3xl p-4 sm:p-7">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="w-full min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-300">
                <Heart className="h-3.5 w-3.5 shrink-0" />{' '}
                {isExistingUserUpdating
                  ? `Nova Atualização · Passo ${step + 1} de ${steps.length}`
                  : `Configuração Inicial · Passo ${step + 1} de ${steps.length}`}
              </span>
              <h2 className="mt-2 font-display text-lg font-extrabold leading-tight tracking-tight sm:text-2xl">
                {isExistingUserUpdating
                  ? 'Atualize suas Preferências de Mensagens do Dia'
                  : 'Personalize seu Ruptura antes de começar'}
              </h2>
              <p className="mt-1.5 w-full text-xs leading-relaxed opacity-80">
                {isExistingUserUpdating
                  ? 'Escolha os temas das suas mensagens personalizadas do dia (Deus, Horóscopo, Numerologia, Ciência, Estoicismo, Física Quântica, Lei da Atração e mais) e revise seus dados.'
                  : 'Configure suas preferências de mensagens do dia, vínculos, notificações, horários, alarmes, hábitos e metas para liberar todas as funções do app.'}
              </p>
            </div>
            {(isExistingUserUpdating || onSkipOnboarding) && (
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
                {isExistingUserUpdating && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void persistAll(true)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50 sm:flex-none"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {saving ? 'Salvando...' : 'Salvar & Iniciar Meu Dia'}
                  </button>
                )}
                {onSkipOnboarding && (
                  <button
                    type="button"
                    onClick={() => void onSkipOnboarding()}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-semibold opacity-70 transition hover:bg-white/5 hover:opacity-100"
                  >
                    Configurar depois
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Responsive Progress pills */}
          <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
            {steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                className={`min-h-[40px] rounded-xl px-2.5 py-2 text-center text-[11px] font-bold transition active:scale-95 ${
                  idx === step
                    ? 'accent-glow-btn'
                    : idx < step
                      ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                      : 'border opacity-60 hover:opacity-90'
                }`}
                style={idx > step ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                {idx + 1}. {s.title}
              </button>
            ))}
          </div>

          <div className="min-h-[260px] sm:min-h-[290px]">{steps[step].content}</div>

          {saveError && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
              {saveError}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition hover:bg-white/5 active:scale-95 disabled:opacity-35 sm:px-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <ChevronLeft className="h-4 w-4" /> Anterior
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {step < steps.length - 1 ? (
                <>
                  {step === 0 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void persistAll(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-500/25 active:scale-95 disabled:opacity-50 sm:px-3.5"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {saving ? 'Salvando...' : 'Salvar'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                    className="accent-glow-btn inline-flex min-h-[42px] items-center gap-1 rounded-xl px-5 py-2 text-xs font-extrabold transition active:scale-95"
                  >
                    Próximo <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistAll(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50 sm:text-sm"
                >
                  <Check className="h-4 w-4" />
                  {saving ? 'Salvando...' : 'Concluir & Entrar no App'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full Management Panel — Responsive Bento Architecture (Mobile 1-col -> Desktop 12-col)
  return (
    <div className="space-y-5">
      {aiPersonalizationInfoModal}
      {/* Header + Save Action + Quick Status KPIs */}
      <div className="surface-card rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight sm:text-2xl">
              <Heart className="h-5 w-5 shrink-0 text-rose-400 sm:h-6 sm:w-6" />
              <span>Alarmes, Preferências &amp; Cuidado</span>
            </h2>
            <p className="mt-1 text-xs leading-relaxed opacity-75 sm:text-sm">
              Sua central de alarmes anti-sabotagem, vínculos afetivos, preferências pessoais e notificações do celular.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void persistAll(true)}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50 sm:w-auto sm:text-sm"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>

        {savedToast && (
          <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-300">
            ✓ {savedToast}
          </div>
        )}
        {saveError && (
          <div className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
            {saveError}
          </div>
        )}
        {hasUnsavedChanges && !saving && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200">
            <span>Você tem alterações pendentes em alarmes ou vínculos.</span>
            <button
              type="button"
              onClick={() => void persistAll(true)}
              className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
            >
              Salvar agora
            </button>
          </div>
        )}

        {/* 4 Responsive Status Tiles */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <div className="surface-interactive rounded-2xl p-3 sm:p-3.5">
            <p className="text-[11px] font-semibold opacity-65">Alarmes Ativos</p>
            <p className="font-mono-tabular mt-1 text-lg font-extrabold text-rose-400 sm:text-xl">
              {activeAlarmsCount} <span className="text-xs font-medium opacity-60">/ {care.alarms.length}</span>
            </p>
          </div>
          <div className="surface-interactive rounded-2xl p-3 sm:p-3.5">
            <p className="text-[11px] font-semibold opacity-65">Quem Você Ama</p>
            <p className="font-mono-tabular mt-1 text-lg font-extrabold text-amber-400 sm:text-xl">
              {care.lovedOnes.length} <span className="text-xs font-medium opacity-60">vínculo(s)</span>
            </p>
          </div>
          <div className="surface-interactive rounded-2xl p-3 sm:p-3.5">
            <p className="text-[11px] font-semibold opacity-65">Meta de Despertar</p>
            <p className="font-mono-tabular mt-1 text-sm font-extrabold sm:text-base">
              {care.wakeUpStartTime} <span className="text-accent">→</span> {care.wakeUpGoalTime}
            </p>
          </div>
          <div className="surface-interactive rounded-2xl p-3 sm:p-3.5">
            <p className="text-[11px] font-semibold opacity-65">Notificações</p>
            <p className={`mt-1 text-xs font-extrabold sm:text-sm ${pushSubscribed ? 'text-emerald-400' : 'text-amber-400'}`}>
              {pushSubscribed ? 'Ativas no Celular' : 'Configurar'}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Guias Responsivas (Todas visíveis na tela sem precisar arrastar) */}
      <div
        role="tablist"
        aria-label="Guias de Alarmes, Sobre você, Preferências e Permissões"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {(
          [
            {
              id: 'alarms',
              label: 'Alarmes',
              Icon: AlarmClock,
              badge: activeAlarmsCount > 0 ? String(activeAlarmsCount) : undefined,
            },
            {
              id: 'about',
              label: 'Sobre você',
              Icon: Heart,
              badge: care.lovedOnes.length > 0 ? String(care.lovedOnes.length) : undefined,
            },
            {
              id: 'preferences',
              label: 'Preferências',
              Icon: Sparkles,
              badge: String((care.messagePreferences ?? []).length),
            },
            {
              id: 'permissions',
              label: 'Permissões e Notificações',
              Icon: Bell,
              badge: undefined,
            },
          ] as const
        ).map(({ id, label, Icon, badge }) => {
          const active = activeSubTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                stopAllAudioPreviews();
                setActiveSubTab(id);
              }}
              className={`inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2 text-center text-xs font-extrabold transition active:scale-[0.98] sm:px-3 sm:text-sm ${
                active
                  ? 'accent-glow-btn border-transparent shadow-md'
                  : 'surface-interactive opacity-85 hover:opacity-100'
              }`}
              style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
              {badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-black ${
                    active ? 'bg-black/20 text-slate-950' : 'bg-white/10 text-amber-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da Guia Selecionada */}
      <section className="surface-card space-y-6 rounded-3xl p-4 sm:p-6">
        {activeSubTab === 'alarms' && sectionAlarmsAndSounds}
        {activeSubTab === 'about' && (
          <div className="space-y-6">
            {sectionLovedOnes}
            <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
              {sectionAboutYou}
            </div>
          </div>
        )}
        {activeSubTab === 'preferences' && sectionDailyMessagePreferences}
        {activeSubTab === 'permissions' && (
          <div className="space-y-6">
            <NativeAlarmPermissionsCard
              compact={onboardingMode}
              onRequestWebPush={async () => {
                await handleActivatePushInCare();
              }}
            />
            <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
              {sectionWakeAndAi}
            </div>
            <div className="border-t pt-6" style={{ borderColor: 'var(--border-subtle)' }}>
              {sectionNotificationSounds}
            </div>
          </div>
        )}
      </section>

      {/* Modal Guiado de Alterações Não Salvas ao Tentar Sair */}
      {unsavedLeaveModalOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Você ainda não salvou as alterações"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingBeforeLeave) {
              setUnsavedLeaveModalOpen(false);
              pendingLeaveActionRef.current = null;
            }
          }}
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="surface-elevated w-full max-w-sm rounded-3xl border border-amber-400/45 p-6 text-center shadow-2xl">
            <h3 className="font-display text-lg font-extrabold">
              Você ainda não salvou as alterações
            </h3>
            <p className="mt-2 text-xs leading-relaxed opacity-80">
              Deseja salvar suas mudanças antes de sair desta página?
            </p>
            {saveError && (
              <p className="mt-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-300">
                {saveError}
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={savingBeforeLeave}
                onClick={async () => {
                  setSavingBeforeLeave(true);
                  try {
                    const ok = await persistAll(true);
                    if (!ok) return;
                    setUnsavedLeaveModalOpen(false);
                    const proceed = pendingLeaveActionRef.current;
                    pendingLeaveActionRef.current = null;
                    proceed?.();
                  } finally {
                    setSavingBeforeLeave(false);
                  }
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                <span>{savingBeforeLeave ? 'Salvando...' : 'Salvar e voltar'}</span>
              </button>
              <button
                type="button"
                disabled={savingBeforeLeave}
                onClick={() => {
                  setHasUnsavedChanges(false);
                  setUnsavedLeaveModalOpen(false);
                  const proceed = pendingLeaveActionRef.current;
                  pendingLeaveActionRef.current = null;
                  proceed?.();
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-2xl border px-4 py-2 text-xs font-bold opacity-85 transition hover:bg-current/5 hover:opacity-100"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                Não salvar
              </button>
              <button
                type="button"
                disabled={savingBeforeLeave}
                onClick={() => {
                  setUnsavedLeaveModalOpen(false);
                  pendingLeaveActionRef.current = null;
                }}
                className="inline-flex min-h-[36px] w-full items-center justify-center rounded-xl px-3 py-1.5 text-[11px] font-semibold opacity-70 transition hover:opacity-100"
              >
                Continuar editando
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
