import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Layers,
  ListOrdered,
  Merge,
  Sparkles,
  Trash2,
  Youtube,
  X,
} from 'lucide-react';
import type { LifeArea, RoutineScope, TaskFormat } from '../types/miracle';
import {
  parseSmartBulkText,
  type BulkParseMode,
  type ParsedBulkTask,
} from '../utils/bulkTaskParser';
import { extractYouTubeVideoId } from '../utils/miracleRules';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { LIFE_AREA_LABELS } from '../utils/themes';
import { fetchYouTubeMeta, type BulkTaskDraftPayload } from '../lib/api';

interface BulkTaskWizardModalProps {
  open: boolean;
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
  onClose,
  onSubmitBulk,
}: BulkTaskWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [rawText, setRawText] = useState('');
  const [parseMode, setParseMode] = useState<BulkParseMode>('smart');
  const [parsedPreview, setParsedPreview] = useState<ParsedBulkTask[]>([]);
  const [defaultScope, setDefaultScope] = useState<RoutineScope>('daily');
  const [items, setItems] = useState<WizardDraftItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingYtKey, setLoadingYtKey] = useState<string | null>(null);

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

  useEffect(() => {
    if (!open) {
      setStep(1);
      setRawText('');
      setParseMode('smart');
      setParsedPreview([]);
      setDefaultScope('daily');
      setItems([]);
      setError(null);
      setSaving(false);
    }
  }, [open]);

  useEffect(() => {
    setParsedPreview(parseSmartBulkText(rawText, parseMode, 30));
  }, [rawText, parseMode]);

  if (!open) return null;

  function handleMergePreviewWithAbove(idx: number) {
    if (idx <= 0) return;
    setParsedPreview((prev) => {
      if (idx >= prev.length) return prev;
      const target = prev[idx - 1];
      const current = prev[idx];
      const mergedDesc = [target.description, current.title, current.description]
        .map((s) => s.trim())
        .filter(Boolean)
        .join('\n')
        .slice(0, 600);
      const nextYoutubeUrl = target.youtubeUrl || current.youtubeUrl;
      const nextYoutubeVideoId = target.youtubeVideoId || current.youtubeVideoId;
      const merged: ParsedBulkTask = {
        ...target,
        description: mergedDesc,
        youtubeUrl: nextYoutubeUrl,
        youtubeVideoId: nextYoutubeVideoId,
        taskFormat: nextYoutubeVideoId ? 'video_youtube' : target.taskFormat,
        scheduledTime: target.scheduledTime || current.scheduledTime,
      };
      return [...prev.slice(0, idx - 1), merged, ...prev.slice(idx + 1)];
    });
  }

  function handleRemovePreviewItem(idx: number) {
    setParsedPreview((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handlePasteClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${clip.trim()}` : clip.trim()));
        setError(null);
      }
    } catch {
      setError('Não foi possível ler a área de transferência automaticamente. Cole com Ctrl+V ou toque e segure no campo.');
    }
  }

  function goToStep2() {
    if (parsedPreview.length === 0) {
      setError('Digite ou cole pelo menos 1 tarefa para avançar.');
      return;
    }
    setError(null);
    const nextItems: WizardDraftItem[] = parsedPreview.map((parsed, idx) => {
      const existing = items.find((it) => it.title.toLowerCase() === parsed.title.toLowerCase());
      if (existing) {
        return {
          ...existing,
          title: parsed.title,
          description: existing.description || parsed.description,
        };
      }
      const defaultTime = parsed.scheduledTime || (defaultScope === 'morning' ? '06:30' : '14:00');
      return {
        key: `bulk-${idx}-${Date.now()}`,
        title: parsed.title,
        description: parsed.description,
        routineScope: defaultScope,
        taskFormat: parsed.taskFormat,
        durationMinutes: parsed.durationMinutes,
        youtubeUrl: parsed.youtubeUrl,
        youtubeVideoId: parsed.youtubeVideoId,
        youtubeThumb: parsed.youtubeVideoId
          ? `https://i.ytimg.com/vi/${parsed.youtubeVideoId}/hqdefault.jpg`
          : undefined,
        targetMetricValue: parsed.targetMetricValue,
        targetMetricLabel: parsed.targetMetricLabel,
        lifeArea: parsed.lifeArea,
        priority: defaultScope === 'morning' ? 'essencial' : 'media',
        scheduledTime: defaultTime,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        reminderEnabled: Boolean(parsed.scheduledTime),
        reminderTime: defaultTime,
        createSmartAlarm: false,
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
      }));
      await onSubmitBulk(payload);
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
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-extrabold sm:text-lg">
                Adicionar Tarefas em Massa
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] opacity-70">
              Etapa {step} de 3 ·{' '}
              {step === 1
                ? 'Escreva suas tarefas (1 por linha)'
                : step === 2
                  ? 'Escolha o formato e vídeo/tempo de cada tarefa'
                  : 'Regras, dias, lembretes e alarmes'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border opacity-80 transition hover:opacity-100"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <div
          className="grid grid-cols-3 gap-2 border-b px-4 py-2.5 text-[11px] font-bold sm:px-6"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          {[
            { num: 1, label: '1. Lista Numerada' },
            { num: 2, label: '2. Tipo & Formato' },
            { num: 3, label: '3. Regras & Alarmes' },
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
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
              {error}
            </div>
          )}

          {/* STEP 1: Smart List Input + Live Numbered Preview */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Cole uma lista pronta (WhatsApp, Notas, ChatGPT) ou digite suas tarefas — quebras de linha, descrições, horários e links do YouTube são agrupados automaticamente:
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

              {/* Smart Input Controls + Textarea */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-xl border p-0.5 text-[11px] font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => setParseMode('smart')}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        parseMode === 'smart' ? 'bg-accent-soft text-accent' : 'opacity-65 hover:opacity-100'
                      }`}
                    >
                      ✨ Leitura Inteligente
                    </button>
                    <button
                      type="button"
                      onClick={() => setParseMode('per_line')}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        parseMode === 'per_line' ? 'bg-accent-soft text-accent' : 'opacity-65 hover:opacity-100'
                      }`}
                    >
                      1 por linha
                    </button>
                  </div>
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
                      '1. Yoga matinal guiada (15 min) às 06:30\nAlongamento leve e respiração\nhttps://youtu.be/...\n\n2. Beber 500ml de água com limão\n3. Leitura técnica 20 minutos'
                    }
                    className="w-full resize-y bg-transparent px-3.5 py-3 text-sm leading-relaxed outline-none"
                    style={{ maxHeight: '260px' }}
                  />
                </div>
              </div>

              {/* Live Numbered Preview of Detected Tasks */}
              {parsedPreview.length > 0 ? (
                <div
                  className="space-y-2 rounded-2xl border p-3"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                      <ListOrdered className="h-3.5 w-3.5" />
                      Prévia Numerada ({parsedPreview.length}{' '}
                      {parsedPreview.length === 1 ? 'tarefa identificada' : 'tarefas identificadas'})
                    </p>
                    <span className="text-[10px] opacity-65">
                      Use &quot;Unir&quot; se quiser juntar uma linha na tarefa acima
                    </span>
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {parsedPreview.map((item, idx) => {
                      const fmtInfo = FORMAT_OPTIONS.find((f) => f.id === item.taskFormat);
                      return (
                        <div
                          key={`${idx}-${item.title.slice(0, 20)}`}
                          className="flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2"
                          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-accent-soft font-mono text-[11px] font-extrabold text-accent">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-xs font-bold">{item.title}</p>
                              {item.description && (
                                <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[11px] opacity-70">
                                  {item.description}
                                </p>
                              )}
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
                                    🎥 YouTube detectado
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleMergePreviewWithAbove(idx)}
                                title="Unir esta linha como descrição da tarefa acima"
                                className="inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold opacity-75 transition hover:opacity-100"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                <Merge className="h-3 w-3 text-accent" />
                                Unir
                              </button>
                            )}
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
                  Dica: listas numeradas (1., 2.), com traços (-), bullets (•) ou separadas por linha em branco mantêm descrições e links do YouTube agrupados na mesma tarefa.
                </p>
              )}
            </div>
          )}

          {/* STEP 2: Task Type / Format + YouTube link + Duration */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Defina o tipo de cada tarefa (exercício com tempo, vídeo do YouTube bloqueado, leitura, escrita, etc.):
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

              {items.map((it, idx) => (
                <div
                  key={it.key}
                  className="space-y-3 rounded-2xl border p-3.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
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
                        className="w-full min-w-[160px] rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold outline-none focus:border-[var(--border-strong)]"
                      />
                    </div>
                    <span className="rounded-full border px-2 py-0.5 text-[10px] font-bold opacity-75" style={{ borderColor: 'var(--border-subtle)' }}>
                      {it.routineScope === 'morning' ? '☀️ Guia Matinal' : '📋 Rotina Diária'}
                    </span>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={it.description}
                      onChange={(e) => updateItem(it.key, { description: e.target.value.slice(0, 600) })}
                      placeholder="Descrição / instruções opcionais (preenchido automaticamente ao colar sub-linhas)"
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
              ))}
            </div>
          )}

          {/* STEP 3: Additional Rules, Schedule & Alarms/Reminders */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-80">
                  Configure escopo, dias da semana, horário e se deseja <strong>notificação/alarme</strong> para cada tarefa:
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
                    </div>
                    <div className="flex rounded-lg border p-0.5 text-[11px] font-bold" style={{ borderColor: 'var(--border-strong)' }}>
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
                        Matinal (Ofensiva)
                      </button>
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
                      <span>Ativar lembrete / notificação</span>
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
                          <span>Criar Alarme no Despertador</span>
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
          className="flex items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold opacity-85 transition hover:opacity-100"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2 text-xs font-bold opacity-75 transition hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Cancelar
            </button>
          )}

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
              <span>Regras &amp; Alarmes</span>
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
                <span>Criando tarefas...</span>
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
