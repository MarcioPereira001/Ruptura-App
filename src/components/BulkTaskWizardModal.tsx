import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Layers,
  Link2,
  ListOrdered,
  Sparkles,
  Trash2,
  Youtube,
  X,
} from 'lucide-react';
import type { LifeArea, MorningTask, RoutineScope, TaskFormat } from '../types/miracle';
import {
  findSimilarExistingTask,
  parseLineByLineBulkText,
  type ParsedBulkTask,
} from '../utils/bulkTaskParser';
import { extractYouTubeVideoId } from '../utils/miracleRules';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { LIFE_AREA_LABELS } from '../utils/themes';
import { fetchYouTubeMeta, type BulkTaskDraftPayload } from '../lib/api';

interface BulkTaskWizardModalProps {
  open: boolean;
  userId?: string;
  existingTasks: MorningTask[];
  onClose: () => void;
  onSubmitBulk: (items: BulkTaskDraftPayload[]) => Promise<void>;
}

interface WizardDraftItem {
  key: string;
  title: string;
  description: string;
  routineScope: RoutineScope;
  taskFormat: TaskFormat;
  durationMinutes: number;
  youtubeUrl: string;
  youtubeVideoId: string;
  youtubeTitle?: string;
  youtubeThumb?: string;
  targetMetricValue: number;
  targetMetricLabel: string;
  lifeArea: LifeArea;
  priority: 'essencial' | 'alta' | 'media';
  scheduledTime: string;
  daysOfWeek: number[];
  reminderEnabled: boolean;
  reminderTime: string;
  createSmartAlarm: boolean;
  mergeTargetTaskId?: string;
  mergeTargetTitle?: string;
}

interface PersistedBulkDraft {
  step: 1 | 2 | 3;
  rawText: string;
  defaultScope: RoutineScope;
  items: WizardDraftItem[];
  previewOrder?: ParsedBulkTask[];
  mergeMap?: Record<string, string>;
  updatedAt: string;
}

function getBulkDraftKey(userId?: string): string {
  return `ruptura:bulk-task-draft:${userId || 'local'}`;
}

export function hasBulkTaskDraft(userId?: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(getBulkDraftKey(userId));
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<PersistedBulkDraft>;
    return Boolean(
      (typeof parsed.rawText === 'string' && parsed.rawText.trim().length > 0) ||
        (Array.isArray(parsed.items) && parsed.items.length > 0)
    );
  } catch {
    return false;
  }
}

function readBulkDraft(userId?: string): PersistedBulkDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getBulkDraftKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedBulkDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    const hasContent =
      (typeof parsed.rawText === 'string' && parsed.rawText.trim().length > 0) ||
      (Array.isArray(parsed.items) && parsed.items.length > 0);
    if (!hasContent) return null;
    return {
      step: parsed.step === 2 || parsed.step === 3 ? parsed.step : 1,
      rawText: typeof parsed.rawText === 'string' ? parsed.rawText : '',
      defaultScope: parsed.defaultScope === 'morning' ? 'morning' : 'daily',
      items: Array.isArray(parsed.items) ? (parsed.items as WizardDraftItem[]) : [],
      previewOrder: Array.isArray(parsed.previewOrder)
        ? (parsed.previewOrder as ParsedBulkTask[])
        : undefined,
      mergeMap: parsed.mergeMap && typeof parsed.mergeMap === 'object' ? parsed.mergeMap : {},
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function clearBulkDraft(userId?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getBulkDraftKey(userId));
  } catch {
    // noop
  }
}

const FORMAT_OPTIONS: Array<{
  id: TaskFormat;
  label: string;
  hint: string;
  defaultMinutes: number;
  defaultMetricLabel: string;
}> = [
  {
    id: 'timer_exercise',
    label: 'Exercício / Cronômetro',
    hint: 'Cronômetro com tempos de execução e ritmo contínuo',
    defaultMinutes: 15,
    defaultMetricLabel: 'minutos',
  },
  {
    id: 'video_youtube',
    label: 'Vídeo YouTube (Yoga / Meditação)',
    hint: 'Assista dentro do Guia sem distrações (cliques bloqueados)',
    defaultMinutes: 10,
    defaultMetricLabel: 'minutos',
  },
  {
    id: 'reading',
    label: 'Leitura',
    hint: 'Bloco focado de leitura com meta de páginas',
    defaultMinutes: 20,
    defaultMetricLabel: 'páginas',
  },
  {
    id: 'writing',
    label: 'Escrita / Reflexão',
    hint: 'Registro de ideias, planejamento ou diário',
    defaultMinutes: 10,
    defaultMetricLabel: 'minutos',
  },
  {
    id: 'affirmation',
    label: 'Afirmação / Declaração',
    hint: 'Prática de afirmações em voz alta',
    defaultMinutes: 5,
    defaultMetricLabel: 'minutos',
  },
  {
    id: 'checklist',
    label: 'Checklist Rápido',
    hint: 'Tarefa prática do dia (ex.: beber água, vitaminas, organizar mesa)',
    defaultMinutes: 5,
    defaultMetricLabel: 'conclusões',
  },
];

const WEEK_DAYS = [
  { id: 0, label: 'D' },
  { id: 1, label: 'S' },
  { id: 2, label: 'T' },
  { id: 3, label: 'Q' },
  { id: 4, label: 'Q' },
  { id: 5, label: 'S' },
  { id: 6, label: 'S' },
];

export function BulkTaskWizardModal({
  open,
  userId,
  existingTasks,
  onClose,
  onSubmitBulk,
}: BulkTaskWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rawText, setRawText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedBulkTask[]>([]);
  const [mergeMap, setMergeMap] = useState<Record<string, string>>({});
  const [defaultScope, setDefaultScope] = useState<RoutineScope>('daily');
  const [items, setItems] = useState<WizardDraftItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingYtKey, setLoadingYtKey] = useState<string | null>(null);
  const [draftRestoredBanner, setDraftRestoredBanner] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const skipNextParseRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const release = acquireBodyScrollLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    const onCloseTop = (ev: Event) => {
      if (!saving) {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ruptura:close-top-modal', onCloseTop);
    return () => {
      release();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ruptura:close-top-modal', onCloseTop);
    };
  }, [open, saving, onClose]);

  // Restaura rascunho automaticamente ao abrir o modal
  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      setDraftRestoredBanner(false);
      setError(null);
      return;
    }
    const saved = readBulkDraft(userId);
    if (saved) {
      skipNextParseRef.current = Boolean(saved.previewOrder && saved.previewOrder.length > 0);
      setStep(saved.step);
      setRawText(saved.rawText);
      setDefaultScope(saved.defaultScope);
      setItems(saved.items);
      setParsedPreview(
        saved.previewOrder && saved.previewOrder.length > 0
          ? saved.previewOrder
          : parseLineByLineBulkText(saved.rawText, 30)
      );
      setMergeMap(saved.mergeMap || {});
      setLastSavedAt(saved.updatedAt);
      setDraftRestoredBanner(true);
    } else {
      setStep(1);
      setRawText('');
      setParsedPreview([]);
      setMergeMap({});
      setDefaultScope('daily');
      setItems([]);
      setLastSavedAt(null);
      setDraftRestoredBanner(false);
    }
    hydratedRef.current = true;
  }, [open, userId]);

  // Atualiza prévia linha-por-linha inteligente sempre que o texto muda
  useEffect(() => {
    if (!open) return;
    if (skipNextParseRef.current) {
      skipNextParseRef.current = false;
      return;
    }
    setParsedPreview(parseLineByLineBulkText(rawText, 30));
  }, [rawText, open]);

  // Salva rascunho em tempo real no localStorage a cada mudança
  useEffect(() => {
    if (!open || !hydratedRef.current) return;
    const hasContent = rawText.trim().length > 0 || items.length > 0 || parsedPreview.length > 0;
    if (!hasContent) {
      clearBulkDraft(userId);
      setLastSavedAt(null);
      return;
    }
    const nowIso = new Date().toISOString();
    const payload: PersistedBulkDraft = {
      step,
      rawText,
      defaultScope,
      items,
      previewOrder: parsedPreview,
      mergeMap,
      updatedAt: nowIso,
    };
    try {
      window.localStorage.setItem(getBulkDraftKey(userId), JSON.stringify(payload));
      setLastSavedAt(nowIso);
    } catch {
      // storage quota exceeded — ignore silently
    }
  }, [open, userId, step, rawText, defaultScope, items, parsedPreview, mergeMap]);

  if (!open) return null;

  function handleDiscardDraft() {
    clearBulkDraft(userId);
    setStep(1);
    setRawText('');
    setParsedPreview([]);
    setMergeMap({});
    setDefaultScope('daily');
    setItems([]);
    setError(null);
    setLastSavedAt(null);
    setDraftRestoredBanner(false);
  }

  function handleMovePreviewItem(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= parsedPreview.length) return;
    setParsedPreview((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function handleRemovePreviewItem(idx: number) {
    setParsedPreview((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleToggleMergeForTitle(title: string, targetTaskId: string) {
    const key = title.toLowerCase();
    setMergeMap((prev) => {
      const next = { ...prev };
      if (next[key] === targetTaskId) {
        delete next[key];
      } else {
        next[key] = targetTaskId;
      }
      return next;
    });
  }

  function handleMoveWizardItem(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  async function handlePasteClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${clip.trim()}` : clip.trim()));
        setError(null);
      }
    } catch {
      setError('Não foi possível ler a área de transferência automaticamente. Cole com Ctrl+V ou toque e segure no campo.');
    }
  }

  function goToStep2() {
    if (parsedPreview.length === 0) {
      setError('Digite ou cole pelo menos 1 tarefa (1 por linha) para avançar.');
      return;
    }
    setError(null);
    const nextItems: WizardDraftItem[] = parsedPreview.map((parsed, idx) => {
      const lowerTitle = parsed.title.toLowerCase();
      const existingDraft = items.find((it) => it.title.toLowerCase() === lowerTitle);
      const chosenMergeId = mergeMap[lowerTitle];
      const mergeTask = chosenMergeId
        ? existingTasks.find((t) => t.id === chosenMergeId)
        : undefined;

      if (existingDraft) {
        return {
          ...existingDraft,
          title: parsed.title,
          description: existingDraft.description || parsed.description,
          mergeTargetTaskId: mergeTask?.id ?? existingDraft.mergeTargetTaskId,
          mergeTargetTitle: mergeTask?.title ?? existingDraft.mergeTargetTitle,
        };
      }

      const defaultTime =
        parsed.scheduledTime ||
        mergeTask?.scheduledTime ||
        (defaultScope === 'morning' ? '06:30' : '14:00');

      return {
        key: `bulk-${idx}-${Date.now()}`,
        title: parsed.title,
        description: parsed.description || mergeTask?.description || '',
        routineScope: mergeTask?.isDefaultBookTask
          ? 'morning'
          : mergeTask?.routineScope || defaultScope,
        taskFormat: parsed.youtubeVideoId
          ? 'video_youtube'
          : mergeTask?.taskFormat || parsed.taskFormat,
        durationMinutes: parsed.durationMinutes || mergeTask?.durationMinutes || 10,
        youtubeUrl: parsed.youtubeUrl || mergeTask?.youtubeUrl || '',
        youtubeVideoId: parsed.youtubeVideoId || mergeTask?.youtubeVideoId || '',
        youtubeThumb:
          parsed.youtubeVideoId || mergeTask?.youtubeVideoId
            ? `https://i.ytimg.com/vi/${parsed.youtubeVideoId || mergeTask?.youtubeVideoId}/hqdefault.jpg`
            : undefined,
        targetMetricValue: parsed.targetMetricValue,
        targetMetricLabel: parsed.targetMetricLabel,
        lifeArea: mergeTask?.lifeArea || parsed.lifeArea,
        priority: mergeTask?.priority || (defaultScope === 'morning' ? 'essencial' : 'media'),
        scheduledTime: defaultTime,
        daysOfWeek:
          mergeTask?.daysOfWeek && mergeTask.daysOfWeek.length > 0
            ? mergeTask.daysOfWeek
            : [0, 1, 2, 3, 4, 5, 6],
        reminderEnabled: Boolean(parsed.scheduledTime || mergeTask?.reminderEnabled),
        reminderTime: mergeTask?.reminderTime || defaultTime,
        createSmartAlarm: false,
        mergeTargetTaskId: mergeTask?.id,
        mergeTargetTitle: mergeTask?.title,
      };
    });
    setItems(nextItems);
    setStep(2);

    // Busca metadados automaticamente para links do YouTube já detectados na colagem
    for (const it of nextItems) {
      if (it.youtubeVideoId && !it.youtubeTitle && it.youtubeUrl) {
        void fetchYouTubeMeta(it.youtubeUrl)
          .then((meta) => {
            updateItem(it.key, {
              youtubeVideoId: meta.videoId,
              youtubeTitle: meta.title || undefined,
              youtubeThumb: meta.thumbnailUrl,
            });
          })
          .catch(() => {});
      }
    }
  }

  function updateItem(key: string, patch: Partial<WizardDraftItem>) {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }

  async function handleYoutubeUrlChange(key: string, rawUrl: string) {
    const vid = extractYouTubeVideoId(rawUrl);
    updateItem(key, {
      youtubeUrl: rawUrl,
      youtubeVideoId: vid,
      youtubeThumb: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : undefined,
      youtubeTitle: undefined,
    });
    if (!vid) return;
    setLoadingYtKey(key);
    try {
      const meta = await fetchYouTubeMeta(rawUrl);
      updateItem(key, {
        youtubeVideoId: meta.videoId,
        youtubeTitle: meta.title || undefined,
        youtubeThumb: meta.thumbnailUrl,
      });
    } catch {
      // mantém thumbnail padrão do ID extraído
    } finally {
      setLoadingYtKey((cur) => (cur === key ? null : cur));
    }
  }

  function goToStep3() {
    for (const it of items) {
      if (it.taskFormat === 'video_youtube' && !it.youtubeVideoId) {
        setError(`Cole um link válido do YouTube para a tarefa "${it.title}".`);
        return;
      }
    }
    setError(null);
    setStep(3);
  }

  async function handleFinish() {
    if (saving || items.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const payload: BulkTaskDraftPayload[] = items.map((it) => ({
        title: it.title,
        description: it.description.trim() || undefined,
        routineScope: it.routineScope,
        taskFormat: it.taskFormat,
        durationMinutes: Math.max(1, Math.min(180, Number(it.durationMinutes) || 10)),
        youtubeUrl: it.taskFormat === 'video_youtube' ? it.youtubeUrl.trim() : '',
        lifeArea: it.lifeArea,
        priority: it.priority,
        scheduledTime: it.scheduledTime,
        daysOfWeek: it.daysOfWeek.length > 0 ? it.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
        targetMetricLabel: it.targetMetricLabel,
        targetMetricValue: Math.max(1, Number(it.targetMetricValue) || it.durationMinutes || 10),
        reminderEnabled: it.reminderEnabled,
        reminderTime: it.reminderEnabled ? it.reminderTime || it.scheduledTime : '',
        createSmartAlarm: it.reminderEnabled && it.createSmartAlarm,
        mergeTargetTaskId: it.mergeTargetTaskId,
      }));
      await onSubmitBulk(payload);
      clearBulkDraft(userId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar tarefas em massa.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar Tarefas em Massa"
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div
        className="surface-elevated flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-extrabold sm:text-lg">
                Adicionar Tarefas em Massa
              </h2>
              {lastSavedAt && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <BookmarkCheck className="h-3 w-3" />
                  Rascunho salvo
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] opacity-70">
              Etapa {step} de 3 ·{' '}
              {step === 1
                ? '1 tarefa por linha (horários, tempos e similares detectados automaticamente)'
                : step === 2
                  ? 'Escolha o formato, ordem e vídeo/tempo de cada tarefa'
                  : 'Regras, dias, lembretes sonoros e alarmes'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {lastSavedAt && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDiscardDraft}
                title="Descartar rascunho atual e começar do zero"
                className="rounded-xl border px-2.5 py-1.5 text-[11px] font-bold text-rose-300 opacity-80 transition hover:opacity-100"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Descartar
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Salvar rascunho e fechar modal"
              title="Fechar (seu rascunho fica salvo automaticamente)"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border opacity-80 transition hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Stepper */}
        <div
          className="grid grid-cols-3 gap-2 border-b px-4 py-2.5 text-[11px] font-bold sm:px-6"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          {[
            { num: 1, label: '1. Lista (1 por linha)' },
            { num: 2, label: '2. Tipo & Ordem' },
            { num: 3, label: '3. Regras & Lembretes' },
          ].map((s) => (
            <div
              key={s.num}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-center transition ${
                step === s.num
                  ? 'bg-accent-soft text-accent'
                  : step > s.num
                    ? 'text-emerald-400'
                    : 'opacity-50'
              }`}
            >
              {step > s.num ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
              <span className="truncate">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {draftRestoredBanner && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span>Rascunho restaurado exatamente de onde você parou.</span>
              <button
                type="button"
                onClick={() => setDraftRestoredBanner(false)}
                className="text-[11px] font-bold underline opacity-80 hover:opacity-100"
              >
                Ok
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
              {error}
            </div>
          )}

          {/* STEP 1: Smart Line-by-Line Input + Live Numbered Preview + Duplicate Merge + Reorder */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Digite ou cole <strong>1 tarefa por linha</strong>. Horários (ex.: <code>07:00 - 07:30</code>), tempos (<code>20 min</code>), YouTube e tarefas parecidas já existentes são detectados automaticamente:
                </p>
                <span className="font-mono-tabular rounded-full border border-accent-glow bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent">
                  {parsedPreview.length} / 30 tarefas
                </span>
              </div>

              {/* Default Scope Selector */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <div className="text-xs">
                  <p className="font-bold">Onde adicionar este lote?</p>
                  <p className="text-[11px] opacity-70">
                    {defaultScope === 'daily'
                      ? 'Rotina Diária: executável no Guia Diário e na escalada "Diária", SEM alterar sua ofensiva.'
                      : 'Guia Matinal: entra junto com os padrões matinais e conta para sua ofensiva diária.'}
                  </p>
                </div>
                <div className="flex rounded-xl border p-0.5" style={{ borderColor: 'var(--border-strong)' }}>
                  <button
                    type="button"
                    onClick={() => setDefaultScope('daily')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      defaultScope === 'daily' ? 'accent-glow-btn' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    Rotina Diária
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultScope('morning')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      defaultScope === 'morning' ? 'accent-glow-btn' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    Guia Matinal
                  </button>
                </div>
              </div>

              {/* Input Controls + Textarea */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold opacity-70">
                    Cada linha = 1 tarefa · Links do YouTube na linha abaixo são anexados automaticamente
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePasteClipboard()}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold opacity-85 transition hover:opacity-100"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <ClipboardPaste className="h-3.5 w-3.5 text-accent" />
                      Colar
                    </button>
                    {rawText.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => setRawText('')}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold text-rose-300 opacity-80 transition hover:opacity-100"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="overflow-hidden rounded-2xl border"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <textarea
                    rows={7}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder={
                      '06:00 - 06:15 Yoga matinal guiada https://youtu.be/...\n06:20 Beber 500ml de água com limão\n07:30 Leitura técnica 20 min\n18:00 Treino funcional 30 minutos'
                    }
                    className="w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-relaxed outline-none"
                    style={{ maxHeight: '260px' }}
                  />
                </div>
              </div>

              {/* Live Numbered Preview with Reorder & Similar Existing Task Merge */}
              {parsedPreview.length > 0 ? (
                <div
                  className="space-y-2 rounded-2xl border p-3"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                      <ListOrdered className="h-3.5 w-3.5" />
                      Ordem &amp; Prévia ({parsedPreview.length}{' '}
                      {parsedPreview.length === 1 ? 'tarefa' : 'tarefas'})
                    </p>
                    <span className="text-[10px] opacity-65">
                      Use ↑ / ↓ para ordenar · Clique em &quot;Unir&quot; para reconfigurar uma tarefa existente
                    </span>
                  </div>
                  <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                    {parsedPreview.map((item, idx) => {
                      const fmtInfo = FORMAT_OPTIONS.find((f) => f.id === item.taskFormat);
                      const similar = findSimilarExistingTask(item.title, existingTasks);
                      const isMerging = Boolean(
                        similar && mergeMap[item.title.toLowerCase()] === similar.task.id
                      );
                      return (
                        <div
                          key={`${idx}-${item.title.slice(0, 20)}`}
                          className="flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2"
                          style={{
                            borderColor: isMerging ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-elevated)',
                          }}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-accent-soft font-mono text-[11px] font-extrabold text-accent">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-xs font-bold">{item.title}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                {fmtInfo && (
                                  <span className="rounded-md bg-white/5 px-1.5 py-0.5 opacity-80">
                                    {fmtInfo.label.split(' ')[0]}
                                  </span>
                                )}
                                <span className="rounded-md bg-white/5 px-1.5 py-0.5 opacity-80">
                                  ⏱️ {item.durationMinutes} min
                                </span>
                                {item.scheduledTime && (
                                  <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                                    ⏰ {item.scheduledTime}
                                  </span>
                                )}
                                {item.youtubeVideoId && (
                                  <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                                    🎥 YouTube
                                  </span>
                                )}
                              </div>

                              {/* Similar Existing Task Detection + Mini Merge Button */}
                              {similar && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] text-amber-300/90">
                                    Parecida com: <strong>{similar.task.title}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleMergeForTitle(item.title, similar.task.id)
                                    }
                                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold transition ${
                                      isMerging
                                        ? 'border-accent bg-accent text-slate-950'
                                        : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                                    }`}
                                  >
                                    <Link2 className="h-2.5 w-2.5" />
                                    {isMerging ? '✓ Unir e reconfigurar' : 'Unir com existente'}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMovePreviewItem(idx, -1)}
                              title="Mover para cima"
                              aria-label="Mover tarefa para cima"
                              className="flex h-6 w-6 items-center justify-center rounded-lg border opacity-75 transition hover:opacity-100 disabled:opacity-25"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === parsedPreview.length - 1}
                              onClick={() => handleMovePreviewItem(idx, 1)}
                              title="Mover para baixo"
                              aria-label="Mover tarefa para baixo"
                              className="flex h-6 w-6 items-center justify-center rounded-lg border opacity-75 transition hover:opacity-100 disabled:opacity-25"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePreviewItem(idx)}
                              title="Remover tarefa"
                              aria-label="Remover tarefa"
                              className="flex h-6 w-6 items-center justify-center rounded-lg border text-rose-300 opacity-70 transition hover:opacity-100"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="flex items-center gap-1.5 text-[11px] opacity-65">
                  <ListOrdered className="h-3.5 w-3.5 text-accent" />
                  Tudo o que você digitar aqui fica salvo em rascunho automaticamente para continuar quando quiser.
                </p>
              )}
            </div>
          )}

          {/* STEP 2: Task Type / Format + YouTube link + Duration + Reorder */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Defina o tipo, tempo, ordem (↑/↓) e link do YouTube de cada tarefa:
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] opacity-65">Aplicar a todas:</span>
                  {(['timer_exercise', 'video_youtube', 'checklist'] as TaskFormat[]).map((fmt) => {
                    const info = FORMAT_OPTIONS.find((f) => f.id === fmt)!;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((it) => ({
                              ...it,
                              taskFormat: fmt,
                              durationMinutes: info.defaultMinutes,
                              targetMetricLabel: info.defaultMetricLabel,
                              targetMetricValue: info.defaultMinutes,
                            }))
                          )
                        }
                        className="rounded-lg border px-2 py-1 text-[10px] font-bold opacity-80 transition hover:opacity-100"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {info.label.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {items.map((it, idx) => {
                const similar = findSimilarExistingTask(it.title, existingTasks);
                const isMerging = Boolean(it.mergeTargetTaskId);
                return (
                  <div
                    key={it.key}
                    className="space-y-3 rounded-2xl border p-3.5"
                    style={{
                      borderColor: isMerging ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent-soft font-mono text-xs font-extrabold text-accent">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={it.title}
                          onChange={(e) => updateItem(it.key, { title: e.target.value.slice(0, 140) })}
                          className="w-full min-w-[150px] rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold outline-none focus:border-[var(--border-strong)]"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveWizardItem(idx, -1)}
                          aria-label="Mover para cima"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border opacity-75 hover:opacity-100 disabled:opacity-25"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => handleMoveWizardItem(idx, 1)}
                          aria-label="Mover para baixo"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border opacity-75 hover:opacity-100 disabled:opacity-25"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-bold opacity-75"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {it.routineScope === 'morning' ? '☀️ Matinal' : '📋 Diária'}
                        </span>
                      </div>
                    </div>

                    {similar && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]">
                        <span className="text-amber-200">
                          {isMerging
                            ? `Reconfigurando tarefa existente: "${it.mergeTargetTitle || similar.task.title}"`
                            : `Tarefa parecida encontrada: "${similar.task.title}"`}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(it.key, {
                              mergeTargetTaskId: isMerging ? undefined : similar.task.id,
                              mergeTargetTitle: isMerging ? undefined : similar.task.title,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                            isMerging
                              ? 'border-accent bg-accent text-slate-950'
                              : 'border-amber-300/60 text-amber-200 hover:bg-amber-400/20'
                          }`}
                        >
                          <Link2 className="h-3 w-3" />
                          {isMerging ? '✓ Unida (clique p/ criar nova)' : 'Unir com existente'}
                        </button>
                      </div>
                    )}

                    <div>
                      <input
                        type="text"
                        value={it.description}
                        onChange={(e) => updateItem(it.key, { description: e.target.value.slice(0, 600) })}
                        placeholder="Descrição / instruções opcionais"
                        className="w-full rounded-xl border bg-transparent px-3 py-1.5 text-[11px] opacity-85 outline-none focus:border-[var(--accent)]"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-7">
                        <label className="mb-1 block text-[11px] font-semibold opacity-75">
                          Formato da Tarefa
                        </label>
                        <select
                          value={it.taskFormat}
                          onChange={(e) => {
                            const nextFmt = e.target.value as TaskFormat;
                            const info = FORMAT_OPTIONS.find((f) => f.id === nextFmt);
                            updateItem(it.key, {
                              taskFormat: nextFmt,
                              durationMinutes: info?.defaultMinutes ?? it.durationMinutes,
                              targetMetricLabel: info?.defaultMetricLabel ?? it.targetMetricLabel,
                              targetMetricValue: info?.defaultMinutes ?? it.targetMetricValue,
                            });
                          }}
                          className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold outline-none"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          {FORMAT_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-[11px] font-semibold opacity-75">
                          {it.taskFormat === 'video_youtube'
                            ? 'Duração do vídeo (min)'
                            : 'Duração da tarefa (min)'}
                        </label>
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-accent" />
                          <input
                            type="number"
                            min={1}
                            max={180}
                            value={it.durationMinutes}
                            onChange={(e) =>
                              updateItem(it.key, {
                                durationMinutes: Math.max(1, Math.min(180, Number(e.target.value) || 1)),
                                targetMetricValue:
                                  it.taskFormat === 'reading'
                                    ? it.targetMetricValue
                                    : Math.max(1, Math.min(180, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs font-bold outline-none"
                            style={{ borderColor: 'var(--border-strong)' }}
                          />
                        </div>
                      </div>
                    </div>

                    {it.taskFormat === 'video_youtube' && (
                      <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-rose-300">
                          <Youtube className="h-3.5 w-3.5" />
                          Link do vídeo do YouTube (ex.: aula de yoga, meditação, treino guiado)
                        </label>
                        <input
                          type="url"
                          value={it.youtubeUrl}
                          onChange={(e) => void handleYoutubeUrlChange(it.key, e.target.value)}
                          placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..."
                          className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                        {it.youtubeVideoId ? (
                          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2">
                            {it.youtubeThumb && (
                              <img
                                src={it.youtubeThumb}
                                alt="Prévia do vídeo"
                                className="h-11 w-20 shrink-0 rounded-lg object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-bold text-emerald-300">
                                ✓ Vídeo validado {loadingYtKey === it.key ? '(carregando título...)' : ''}
                              </p>
                              <p className="truncate text-[10px] opacity-80">
                                {it.youtubeTitle || `ID: ${it.youtubeVideoId}`} · Cliques bloqueados no Guia
                              </p>
                            </div>
                          </div>
                        ) : it.youtubeUrl.trim().length > 0 ? (
                          <p className="text-[11px] text-rose-300">
                            Link não reconhecido. Cole a URL completa do YouTube.
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 3: Additional Rules, Order, Schedule & Sound Reminders/Alarms */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Configure escopo, ordem, dias da semana e <strong>lembretes sonoros / alarmes</strong>:
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((it) => ({ ...it, daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }))
                      )
                    }
                    className="rounded-lg border px-2 py-1 text-[10px] font-bold opacity-80 transition hover:opacity-100"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    Todos os dias
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((it) => ({ ...it, daysOfWeek: [1, 2, 3, 4, 5] }))
                      )
                    }
                    className="rounded-lg border px-2 py-1 text-[10px] font-bold opacity-80 transition hover:opacity-100"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    Seg–Sex
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((it) => ({
                          ...it,
                          reminderEnabled: true,
                          reminderTime: it.reminderTime || it.scheduledTime,
                        }))
                      )
                    }
                    className="rounded-lg border border-accent-glow bg-accent-soft px-2 py-1 text-[10px] font-bold text-accent"
                  >
                    🔔 Lembrete em todas
                  </button>
                </div>
              </div>

              {items.map((it, idx) => (
                <div
                  key={it.key}
                  className="space-y-3 rounded-2xl border p-3.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent-soft font-mono text-xs font-extrabold text-accent">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-bold">{it.title}</span>
                      {it.mergeTargetTaskId && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          Reconfigurar
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveWizardItem(idx, -1)}
                        aria-label="Mover para cima"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border opacity-75 hover:opacity-100 disabled:opacity-25"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => handleMoveWizardItem(idx, 1)}
                        aria-label="Mover para baixo"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border opacity-75 hover:opacity-100 disabled:opacity-25"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <div
                        className="flex rounded-lg border p-0.5 text-[11px] font-bold"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        <button
                          type="button"
                          onClick={() => updateItem(it.key, { routineScope: 'daily' })}
                          className={`rounded-md px-2.5 py-1 transition ${
                            it.routineScope === 'daily' ? 'accent-glow-btn' : 'opacity-65'
                          }`}
                        >
                          Diária
                        </button>
                        <button
                          type="button"
                          onClick={() => updateItem(it.key, { routineScope: 'morning' })}
                          className={`rounded-md px-2.5 py-1 transition ${
                            it.routineScope === 'morning' ? 'accent-glow-btn' : 'opacity-65'
                          }`}
                        >
                          Matinal
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold opacity-75">
                        Horário sugerido
                      </label>
                      <input
                        type="time"
                        value={it.scheduledTime}
                        onChange={(e) =>
                          updateItem(it.key, {
                            scheduledTime: e.target.value,
                            reminderTime: it.reminderTime || e.target.value,
                          })
                        }
                        className="w-full rounded-xl border bg-transparent px-2.5 py-1.5 text-xs font-bold outline-none"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold opacity-75">
                        Área da Vida
                      </label>
                      <select
                        value={it.lifeArea}
                        onChange={(e) => updateItem(it.key, { lifeArea: e.target.value as LifeArea })}
                        className="w-full rounded-xl border bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs outline-none"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-1 block text-[11px] font-semibold opacity-75">
                        Dias da semana
                      </label>
                      <div className="flex items-center gap-1">
                        {WEEK_DAYS.map((d) => {
                          const active = it.daysOfWeek.includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? it.daysOfWeek.filter((x) => x !== d.id)
                                  : [...it.daysOfWeek, d.id].sort();
                                if (next.length > 0) updateItem(it.key, { daysOfWeek: next });
                              }}
                              className={`h-7 w-7 rounded-full text-[10px] font-extrabold transition ${
                                active ? 'bg-accent text-slate-950' : 'border opacity-55'
                              }`}
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              {d.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Reminder & Alarm Rule */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border p-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={it.reminderEnabled}
                        onChange={(e) =>
                          updateItem(it.key, {
                            reminderEnabled: e.target.checked,
                            reminderTime: it.reminderTime || it.scheduledTime,
                          })
                        }
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <Bell className="h-3.5 w-3.5 text-accent" />
                      <span>Ativar lembrete sonoro (notificação + som)</span>
                    </label>

                    {it.reminderEnabled && (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="time"
                          value={it.reminderTime || it.scheduledTime}
                          onChange={(e) => updateItem(it.key, { reminderTime: e.target.value })}
                          className="rounded-lg border bg-transparent px-2 py-1 font-mono text-xs font-bold outline-none"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                          <input
                            type="checkbox"
                            checked={it.createSmartAlarm}
                            onChange={(e) => updateItem(it.key, { createSmartAlarm: e.target.checked })}
                            className="h-3.5 w-3.5 accent-amber-400"
                          />
                          <span>Também criar Alarme</span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold opacity-85 transition hover:opacity-100"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
            ) : null}
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold opacity-80 transition hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <BookmarkCheck className="h-3.5 w-3.5 text-emerald-400" />
              Salvar rascunho
            </button>
          </div>

          {step === 1 && (
            <button
              type="button"
              disabled={parsedPreview.length === 0}
              onClick={goToStep2}
              className="accent-glow-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-45"
            >
              <span>Continuar ({parsedPreview.length})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              onClick={goToStep3}
              className="accent-glow-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold"
            >
              <span>Regras &amp; Lembretes</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="accent-glow-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {saving ? (
                <span>Salvando tarefas...</span>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Salvar {items.length} {items.length === 1 ? 'Tarefa' : 'Tarefas'}</span>
                  <Check className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
