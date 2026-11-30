import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Feather,
  Heart,
  Lock,
  Save,
  Sparkles,
} from 'lucide-react';
import type { DailyLog, JournalEntry, MorningJournalCheckIn, MorningTask } from '../types/miracle';
import {
  buildConsistencySeries,
  getLocalIsoDate,
  getMonthRangeIso,
  getRecentDates,
} from '../utils/miracleRules';
import { triggerHaptic } from '../utils/haptics';

interface JournalCalendarViewProps {
  userId?: string;
  logs: DailyLog[];
  tasks: MorningTask[];
  journals: JournalEntry[];
  shareEnabled: boolean;
  initialDate?: string;
  onRequestHistoryRange?: (start: string, end: string) => Promise<void>;
  onSaveJournal: (payload: {
    date: string;
    gratitude: string;
    accomplishments: string;
    improvements: string;
    commitments: string;
    dailySynopsis: string;
    dominantFeeling: string;
    whatIDid: string;
    likedMost: string;
    dislikedMost: string;
    feelingsNotes: string;
    privateDiaryText: string;
    moodScore: number;
    energyScore: number;
    pagesRead: number;
    bookTitle: string;
    readingInsights?: string;
    morningCheckIn?: MorningJournalCheckIn;
    sharedToFeed: boolean;
  }) => Promise<void>;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const FEELING_PRESETS = [
  'Gratidão',
  'Calma',
  'Entusiasmo',
  'Foco',
  'Orgulho',
  'Esperança',
  'Cansaço',
  'Ansiedade',
  'Frustração',
];

export function JournalCalendarView({
  userId,
  logs,
  tasks,
  journals,
  shareEnabled,
  initialDate,
  onRequestHistoryRange,
  onSaveJournal,
}: JournalCalendarViewProps) {
  const todayIso = getLocalIsoDate();
  const [selectedDate, setSelectedDate] = useState(initialDate || todayIso);
  const [chartDays, setChartDays] = useState<21 | 30 | 90>(21);
  const fetchedRangesRef = useRef<Set<string>>(new Set());
  const calendarSectionRef = useRef<HTMLDivElement | null>(null);
  const [monthCursor, setMonthCursor] = useState(() => {
    const base = initialDate ? new Date(`${initialDate}T12:00:00`) : new Date();
    const dt = Number.isNaN(base.getTime()) ? new Date() : base;
    return new Date(dt.getFullYear(), dt.getMonth(), 1);
  });

  useEffect(() => {
    if (!initialDate) return;
    setSelectedDate(initialDate);
    const parsed = new Date(`${initialDate}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      setMonthCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [initialDate]);

  useEffect(() => {
    fetchedRangesRef.current.clear();
  }, [userId]);

  useEffect(() => {
    if (!onRequestHistoryRange) return;
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const key = `${userId}:month:${year}-${String(month + 1).padStart(2, '0')}`;
    if (fetchedRangesRef.current.has(key)) return;
    fetchedRangesRef.current.add(key);
    const { start, end } = getMonthRangeIso(year, month);
    void onRequestHistoryRange(start, end).catch(() => {
      fetchedRangesRef.current.delete(key);
    });
  }, [monthCursor, onRequestHistoryRange, userId]);

  // Guided Morning Book fields + Personal Intimate Diary fields
  const [dominantFeeling, setDominantFeeling] = useState('Gratidão');
  const [moodScore, setMoodScore] = useState(8);
  const [energyScore, setEnergyScore] = useState(8);
  const [gratitude, setGratitude] = useState('');
  const [accomplishments, setAccomplishments] = useState('');
  const [improvements, setImprovements] = useState('');
  const [commitments, setCommitments] = useState('');
  const [whatIDid, setWhatIDid] = useState('');
  const [likedMost, setLikedMost] = useState('');
  const [dislikedMost, setDislikedMost] = useState('');
  const [feelingsNotes, setFeelingsNotes] = useState('');
  const [privateDiaryText, setPrivateDiaryText] = useState('');
  const [dailySynopsis, setDailySynopsis] = useState('');
  const [pagesRead, setPagesRead] = useState(0);
  const [bookTitle, setBookTitle] = useState('');
  const [readingInsights, setReadingInsights] = useState('');
  const [sharedToFeed, setSharedToFeed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expressMode, setExpressMode] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const lastLoadedDateRef = useRef<string | null>(null);
  const lastLoadedUpdatedAtRef = useRef<string | null>(null);
  const hydratingDraftRef = useRef(true);

  const getDraftKey = (isoDate: string) => `ruptura_journal_draft:${userId || 'anon'}:${isoDate}`;

  useEffect(() => {
    const existing = journals.find((j) => j.date === selectedDate);
    const sameDate = lastLoadedDateRef.current === selectedDate;
    const sameRevision = (existing?.updatedAt ?? null) === lastLoadedUpdatedAtRef.current;
    // Evita sobrescrever texto em digitação quando `journals` atualiza em background
    if (sameDate && sameRevision) {
      return;
    }

    hydratingDraftRef.current = true;
    lastLoadedDateRef.current = selectedDate;
    lastLoadedUpdatedAtRef.current = existing?.updatedAt ?? null;

    // Se existir rascunho não salvo localmente para esta data (ex: após reload inesperado), restaura sem perder nada
    // — mas se o servidor/Guia Matinal salvou uma revisão mais recente (`existing.updatedAt > draft.draftUpdatedAt`),
    // prioriza os dados mais novos do servidor para não sobrescrever Leitura Ativa ou Diário da Manhã.
    let draft: Record<string, unknown> | null = null;
    try {
      const raw = window.localStorage.getItem(getDraftKey(selectedDate));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          const draftTs = typeof parsed.draftUpdatedAt === 'number' ? parsed.draftUpdatedAt : 0;
          const serverTs = existing?.updatedAt ? Date.parse(existing.updatedAt) : 0;
          if (!serverTs || draftTs >= serverTs) {
            draft = parsed;
          } else {
            window.localStorage.removeItem(getDraftKey(selectedDate));
          }
        }
      }
    } catch {
      draft = null;
    }

    if (draft) {
      setDominantFeeling(typeof draft.dominantFeeling === 'string' ? draft.dominantFeeling : existing?.dominantFeeling || 'Gratidão');
      setMoodScore(typeof draft.moodScore === 'number' ? draft.moodScore : existing?.moodScore ?? 8);
      setEnergyScore(typeof draft.energyScore === 'number' ? draft.energyScore : existing?.energyScore ?? 8);
      setGratitude(typeof draft.gratitude === 'string' ? draft.gratitude : existing?.gratitude || '');
      setAccomplishments(typeof draft.accomplishments === 'string' ? draft.accomplishments : existing?.accomplishments || '');
      setImprovements(typeof draft.improvements === 'string' ? draft.improvements : existing?.improvements || '');
      setCommitments(typeof draft.commitments === 'string' ? draft.commitments : existing?.commitments || '');
      setWhatIDid(typeof draft.whatIDid === 'string' ? draft.whatIDid : existing?.whatIDid || '');
      setLikedMost(typeof draft.likedMost === 'string' ? draft.likedMost : existing?.likedMost || '');
      setDislikedMost(typeof draft.dislikedMost === 'string' ? draft.dislikedMost : existing?.dislikedMost || '');
      setFeelingsNotes(typeof draft.feelingsNotes === 'string' ? draft.feelingsNotes : existing?.feelingsNotes || '');
      setPrivateDiaryText(existing?.privateDiaryText || '');
      setDailySynopsis(typeof draft.dailySynopsis === 'string' ? draft.dailySynopsis : existing?.dailySynopsis || '');
      setPagesRead(typeof draft.pagesRead === 'number' ? draft.pagesRead : existing?.pagesRead ?? 0);
      setBookTitle(typeof draft.bookTitle === 'string' ? draft.bookTitle : existing?.bookTitle || '');
      setReadingInsights(typeof draft.readingInsights === 'string' ? draft.readingInsights : existing?.readingInsights || '');
      setSharedToFeed(typeof draft.sharedToFeed === 'boolean' ? draft.sharedToFeed : existing?.sharedToFeed ?? false);
    } else if (existing) {
      setDominantFeeling(existing.dominantFeeling || 'Gratidão');
      setMoodScore(existing.moodScore);
      setEnergyScore(existing.energyScore);
      setGratitude(existing.gratitude);
      setAccomplishments(existing.accomplishments);
      setImprovements(existing.improvements);
      setCommitments(existing.commitments);
      setWhatIDid(existing.whatIDid || '');
      setLikedMost(existing.likedMost || '');
      setDislikedMost(existing.dislikedMost || '');
      setFeelingsNotes(existing.feelingsNotes || '');
      setPrivateDiaryText(existing.privateDiaryText || '');
      setDailySynopsis(existing.dailySynopsis);
      setPagesRead(existing.pagesRead);
      setBookTitle(existing.bookTitle || '');
      setReadingInsights(existing.readingInsights || '');
      setSharedToFeed(existing.sharedToFeed);
    } else {
      setDominantFeeling('Gratidão');
      setMoodScore(8);
      setEnergyScore(8);
      setGratitude('');
      setAccomplishments('');
      setImprovements('');
      setCommitments('');
      setWhatIDid('');
      setLikedMost('');
      setDislikedMost('');
      setFeelingsNotes('');
      setPrivateDiaryText('');
      setDailySynopsis('');
      setPagesRead(0);
      setBookTitle('');
      setReadingInsights('');
      setSharedToFeed(false);
    }
    if (!sameDate) {
      setSavedMsg(null);
      setSaveError(null);
    }
    const hydrateTimer = window.setTimeout(() => {
      hydratingDraftRef.current = false;
    }, 0);
    return () => {
      window.clearTimeout(hydrateTimer);
    };
  }, [selectedDate, journals, userId]);

  // Auto-save contínuo de rascunho enquanto o usuário digita (nunca perde texto em sincronizações ou reloads)
  useEffect(() => {
    if (hydratingDraftRef.current) return;
    const hasAnyContent = Boolean(
      gratitude.trim() ||
        accomplishments.trim() ||
        improvements.trim() ||
        commitments.trim() ||
        whatIDid.trim() ||
        likedMost.trim() ||
        dislikedMost.trim() ||
        feelingsNotes.trim() ||
        privateDiaryText.trim() ||
        dailySynopsis.trim() ||
        readingInsights.trim()
    );
    try {
      if (hasAnyContent) {
        window.localStorage.setItem(
          getDraftKey(selectedDate),
          JSON.stringify({
            draftUpdatedAt: Date.now(),
            dominantFeeling,
            moodScore,
            energyScore,
            gratitude,
            accomplishments,
            improvements,
            commitments,
            whatIDid,
            likedMost,
            dislikedMost,
            feelingsNotes,
            // Segurança: privateDiaryText nunca é salvo em texto plano no localStorage
            dailySynopsis,
            pagesRead,
            bookTitle,
            readingInsights,
            sharedToFeed,
          })
        );
      } else {
        window.localStorage.removeItem(getDraftKey(selectedDate));
      }
    } catch {
      // ignore storage quota errors
    }
  }, [
    selectedDate,
    dominantFeeling,
    moodScore,
    energyScore,
    gratitude,
    accomplishments,
    improvements,
    commitments,
    whatIDid,
    likedMost,
    dislikedMost,
    feelingsNotes,
    privateDiaryText,
    dailySynopsis,
    pagesRead,
    bookTitle,
    readingInsights,
    sharedToFeed,
  ]);

  const calendarCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const dateList: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      dateList.push(`${year}-${mStr}-${dStr}`);
    }
    const series = buildConsistencySeries(logs, tasks, dateList);
    const seriesMap = new Map(series.map((s) => [s.date, s]));
    const journalSet = new Set(journals.map((j) => j.date));

    const cells: Array<{
      empty?: boolean;
      dayNum?: number;
      iso?: string;
      status?: 'completed' | 'partial' | 'missed';
      hasJournal?: boolean;
      pct?: number;
    }> = [];

    for (let i = 0; i < firstWeekday; i++) cells.push({ empty: true });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = dateList[d - 1];
      const info = seriesMap.get(iso);
      cells.push({
        dayNum: d,
        iso,
        status: iso > todayIso ? 'missed' : info?.status ?? 'missed',
        pct: info?.pct ?? 0,
        hasJournal: journalSet.has(iso),
      });
    }
    return cells;
  }, [monthCursor, logs, tasks, journals, todayIso]);

  const recentChartDates = useMemo(() => getRecentDates(chartDays), [chartDays, todayIso]);
  const chartSeries = useMemo(
    () => buildConsistencySeries(logs, tasks, recentChartDates),
    [logs, tasks, recentChartDates]
  );
  const completedInWindow = chartSeries.filter((d) => d.status === 'completed').length;
  const partialInWindow = chartSeries.filter((d) => d.status === 'partial').length;
  const missedInWindow = chartSeries.filter((d) => d.status === 'missed').length;
  const consistencyPct = Math.round((completedInWindow / Math.max(1, chartSeries.length)) * 100);

  useEffect(() => {
    if (!onRequestHistoryRange || chartDays !== 90 || recentChartDates.length === 0) return;
    const start = recentChartDates[0];
    const end = recentChartDates[recentChartDates.length - 1];
    const key = `chart90:${start}:${end}`;
    if (fetchedRangesRef.current.has(key)) return;
    fetchedRangesRef.current.add(key);
    void onRequestHistoryRange(start, end).catch(() => {
      fetchedRangesRef.current.delete(key);
    });
  }, [chartDays, recentChartDates, onRequestHistoryRange]);

  const selectedJournalEntry = useMemo(
    () => journals.find((j) => j.date === selectedDate) ?? null,
    [journals, selectedDate]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setSaveError(null);
    try {
      if (selectedDate > todayIso) {
        setSaveError('Não é possível registrar diário para datas futuras.');
        return;
      }
      const hasEveningContent = Boolean(
        whatIDid.trim() ||
          likedMost.trim() ||
          dislikedMost.trim() ||
          feelingsNotes.trim() ||
          privateDiaryText.trim() ||
          dailySynopsis.trim() ||
          accomplishments.trim() ||
          (selectedDate === todayIso && new Date().getHours() >= 18)
      );
      const safePagesRead = Number.isFinite(pagesRead)
        ? Math.min(500, Math.max(0, Math.round(pagesRead)))
        : 0;
      await onSaveJournal({
        date: selectedDate,
        gratitude: gratitude.slice(0, 2000),
        accomplishments: accomplishments.slice(0, 2000),
        improvements: improvements.slice(0, 2000),
        commitments: commitments.slice(0, 2000),
        dailySynopsis: dailySynopsis.slice(0, 2000),
        dominantFeeling: dominantFeeling.slice(0, 80),
        whatIDid: whatIDid.slice(0, 3000),
        likedMost: likedMost.slice(0, 2000),
        dislikedMost: dislikedMost.slice(0, 2000),
        feelingsNotes: feelingsNotes.slice(0, 3000),
        privateDiaryText: privateDiaryText.slice(0, 10000),
        moodScore: Math.min(10, Math.max(1, Math.round(moodScore))),
        energyScore: Math.min(10, Math.max(1, Math.round(energyScore))),
        pagesRead: safePagesRead,
        bookTitle: bookTitle.slice(0, 160),
        readingInsights: readingInsights.slice(0, 6000),
        morningCheckIn: {
          ...(selectedJournalEntry?.morningCheckIn || {}),
          eveningCompleted: hasEveningContent || selectedJournalEntry?.morningCheckIn?.eveningCompleted || false,
        },
        sharedToFeed: shareEnabled && sharedToFeed,
      });
      try {
        window.localStorage.removeItem(getDraftKey(selectedDate));
      } catch {
        // ignore
      }
      triggerHaptic('success');
      setSavedMsg('Seu diário pessoal foi salvo com privacidade total.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Erro ao salvar diário. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
        {/* Structured Morning Questions + Personal Intimate Diary (FIRST on mobile & square screens!) */}
        <form
          onSubmit={handleSubmit}
          className="surface-card order-1 min-w-0 space-y-6 rounded-3xl p-4 sm:p-6 xl:order-2 xl:col-span-7"
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <p className="font-mono-tabular flex items-center gap-1.5 text-xs font-semibold text-accent uppercase">
                <Lock className="h-3.5 w-3.5" />
                Diário Pessoal · 100% Privado
              </p>
              <h1 className="font-display flex items-center gap-2 text-2xl font-semibold">
                <Feather className="h-5 w-5 text-accent" />
                Página de {selectedDate.split('-').reverse().join('/')}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5 xl:hidden"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <CalendarIcon className="h-3.5 w-3.5 text-accent" />
                Calendário
              </button>
              {selectedDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(todayIso);
                    const now = new Date();
                    setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  }}
                  className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  Voltar para Hoje
                </button>
              )}
            </div>
          </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex rounded-xl border p-1"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <button
                  type="button"
                  onClick={() => setExpressMode(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    expressMode ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  ⚡ Express (30s)
                </button>
                <button
                  type="button"
                  onClick={() => setExpressMode(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    !expressMode ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  📖 Diário Completo &amp; Íntimo
                </button>
              </div>
              <span className="text-[11px] opacity-70">
                {expressMode
                  ? 'Registro rápido: sentimento, humor, energia e gratidão.'
                  : 'Todos os campos de reflexão, leitura e páginas íntimas.'}
              </span>
            </div>

            {saveError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-400">
              {saveError}
            </div>
          )}

          {/* COMPARATIVO: Como Começou (Manhã no Guia Matinal) x Como Finalizou (Fim do Dia) */}
          {selectedJournalEntry?.morningCheckIn?.completedAt && (() => {
            const mc = selectedJournalEntry.morningCheckIn!;
            const mMood = mc.moodScore ?? 8;
            const mEnergy = mc.energyScore ?? 8;
            const moodDelta = moodScore - mMood;
            const energyDelta = energyScore - mEnergy;
            const sleepLabel =
              mc.sleepQuality === 'otimo'
                ? '😴 Dormiu bem'
                : mc.sleepQuality === 'agitado'
                  ? '😵 Noite agitada'
                  : '🙂 Sono razoável';
            const readyLabel =
              mc.restedAndReady === 'disposto'
                ? 'Disposto(a)'
                : mc.restedAndReady === 'cansado'
                  ? 'Cansado(a)'
                  : 'Mais ou menos';
            return (
              <div
                className="space-y-3 rounded-2xl border border-amber-400/35 bg-amber-500/5 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold tracking-wider text-accent uppercase">
                    🌅 Comparativo do Dia · Como Começou × Como Finalizou
                  </p>
                  <span className="font-mono-tabular text-[11px] font-bold opacity-80">
                    Humor: {moodDelta > 0 ? `+${moodDelta} ↑` : moodDelta < 0 ? `${moodDelta} ↓` : 'estável'} · Energia:{' '}
                    {energyDelta > 0 ? `+${energyDelta} ↑` : energyDelta < 0 ? `${energyDelta} ↓` : 'estável'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div
                    className="space-y-1.5 rounded-xl border p-3 text-xs"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <p className="font-bold text-amber-300">☀️ Manhã (Guia Matinal)</p>
                    <p>
                      <strong>Sentimento:</strong> {mc.dominantFeeling || '—'} ·{' '}
                      <strong>Humor:</strong> {mMood}/10 · <strong>Energia:</strong> {mEnergy}/10
                    </p>
                    <p className="text-[11px] opacity-85">
                      {sleepLabel} · <strong>Estado:</strong> {readyLabel} ·{' '}
                      <strong>Agradeceu ao acordar:</strong> {mc.thankedForWaking ? 'Sim 🙏' : 'Pendente'}
                    </p>
                    <p className="text-[11px] opacity-80">
                      <strong>Algo melhor:</strong> {mc.somethingBetter === 'sim' ? 'Sim' : mc.somethingBetter === 'em_processo' ? 'Melhorando' : 'Difícil'} ·{' '}
                      <strong>Sentimento ruim acalmou:</strong> {mc.badFeelingCalmed === 'sim' ? 'Sim' : mc.badFeelingCalmed === 'parcialmente' ? 'Parcialmente' : 'Ainda não'}
                    </p>
                    {mc.sleepNotes && (
                      <p className="text-[11px] italic opacity-80">Sono: “{mc.sleepNotes}”</p>
                    )}
                    {mc.morningNote && (
                      <p className="text-[11px] opacity-85">Nota da manhã: “{mc.morningNote}”</p>
                    )}
                  </div>
                  <div
                    className="space-y-1.5 rounded-xl border p-3 text-xs"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <p className="font-bold text-sky-300">🌙 Fim do Dia (Encerramento)</p>
                    <p>
                      <strong>Sentimento:</strong> {dominantFeeling || '—'} ·{' '}
                      <strong>Humor:</strong> {moodScore}/10 · <strong>Energia:</strong> {energyScore}/10
                    </p>
                    <p className="text-[11px] opacity-80">
                      {whatIDid.trim()
                        ? `Resumo: “${whatIDid.trim().slice(0, 140)}${whatIDid.trim().length > 140 ? '…' : ''}”`
                        : 'Preencha abaixo como foi o seu dia para concluir o comparativo de hoje.'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* SECTION 1: Perguntas Guiadas (Ritual Matinal) */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-semibold sm:text-lg">
                1. Perguntas Guiadas (Ritual Matinal)
              </h2>
            </div>

            {/* Sentimento predominante do dia */}
            <div className="space-y-2">
              <label htmlFor="j-feeling" className="block text-xs font-medium opacity-85">
                Qual foi o sentimento que você mais sentiu no dia?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FEELING_PRESETS.map((emotion) => {
                  const selected = dominantFeeling.toLowerCase() === emotion.toLowerCase();
                  return (
                    <button
                      key={emotion}
                      type="button"
                      onClick={() => setDominantFeeling(emotion)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'accent-glow-btn border-transparent'
                          : 'opacity-80 hover:bg-white/5 hover:opacity-100'
                      }`}
                      style={!selected ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      {emotion}
                    </button>
                  );
                })}
              </div>
              <input
                id="j-feeling"
                type="text"
                value={dominantFeeling}
                onChange={(e) => setDominantFeeling(e.target.value)}
                placeholder="Ou descreva com suas palavras (ex: paz, realização, saudade...)"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            {/* Mood & Energy Sliders */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <label htmlFor="j-mood" className="mb-1 flex items-center justify-between text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="h-3.5 w-3.5 text-accent" />
                    Humor do Dia
                  </span>
                  <span className="font-mono-tabular font-bold text-accent">{moodScore}/10</span>
                </label>
                <input
                  id="j-mood"
                  type="range"
                  min={1}
                  max={10}
                  value={moodScore}
                  onChange={(e) => setMoodScore(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[var(--accent)]"
                />
              </div>

              <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <label htmlFor="j-energy" className="mb-1 flex items-center justify-between text-xs font-medium">
                  <span>Energia Física & Mental</span>
                  <span className="font-mono-tabular font-bold text-accent">{energyScore}/10</span>
                </label>
                <input
                  id="j-energy"
                  type="range"
                  min={1}
                  max={10}
                  value={energyScore}
                  onChange={(e) => setEnergyScore(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[var(--accent)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="j-gratitude" className="mb-1 block text-xs font-medium opacity-85">
                  Como foi sua Gratidão hoje? (3 motivos reais)
                </label>
                <textarea
                  id="j-gratitude"
                  rows={3}
                  value={gratitude}
                  onChange={(e) => setGratitude(e.target.value)}
                  placeholder="Pelo que sou genuinamente grato hoje..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="j-accomplishments" className="mb-1 block text-xs font-medium opacity-85">
                  Realizações & Vitórias do dia
                </label>
                <textarea
                  id="j-accomplishments"
                  rows={3}
                  value={accomplishments}
                  onChange={(e) => setAccomplishments(e.target.value)}
                  placeholder="O que realizei e me deu orgulho..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            {!expressMode && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="j-improvements" className="mb-1 block text-xs font-medium opacity-85">
                  Onde melhorei ou posso ajustar amanhã?
                </label>
                <textarea
                  id="j-improvements"
                  rows={2}
                  value={improvements}
                  onChange={(e) => setImprovements(e.target.value)}
                  placeholder="Evolução percebida ou ajuste sem autocrítica..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="j-commitments" className="mb-1 block text-xs font-medium opacity-85">
                  Compromisso principal para o dia
                </label>
                <textarea
                  id="j-commitments"
                  rows={2}
                  value={commitments}
                  onChange={(e) => setCommitments(e.target.value)}
                  placeholder="A ação mais importante que faz este dia valer..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>
            )}
          </div>

          {/* SECTION 2: Meu Diário Pessoal Íntimo & Privado */}
          {!expressMode && (
          <div
            className="space-y-4 border-t pt-5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-accent" />
                <h2 className="font-display text-base font-semibold sm:text-lg">
                  2. Meu Diário Pessoal (Relato, Sentimentos & Segredos)
                </h2>
              </div>
              <span className="font-mono-tabular text-[11px] font-semibold text-accent">
                Confidencial · Só você lê
              </span>
            </div>

            <div>
              <label htmlFor="j-what-i-did" className="mb-1 block text-xs font-medium opacity-85">
                Como foi o meu dia? O que eu fiz hoje?
              </label>
              <textarea
                id="j-what-i-did"
                rows={3}
                value={whatIDid}
                onChange={(e) => setWhatIDid(e.target.value)}
                placeholder="Conte como foi seu dia, pessoas com quem conversou, rotina e acontecimentos marcantes..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="j-liked-most" className="mb-1 block text-xs font-medium opacity-85">
                  O que eu mais gostei de fazer hoje
                </label>
                <textarea
                  id="j-liked-most"
                  rows={2}
                  value={likedMost}
                  onChange={(e) => setLikedMost(e.target.value)}
                  placeholder="Momentos leves, conversas boas, conquistas..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="j-disliked-most" className="mb-1 block text-xs font-medium opacity-85">
                  O que eu não gostei ou me incomodou hoje
                </label>
                <textarea
                  id="j-disliked-most"
                  rows={2}
                  value={dislikedMost}
                  onChange={(e) => setDislikedMost(e.target.value)}
                  placeholder="Situações difíceis, distrações ou o que drenou minha energia..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="j-feelings-notes" className="mb-1 block text-xs font-medium opacity-85">
                O que eu senti de verdade hoje
              </label>
              <textarea
                id="j-feelings-notes"
                rows={2}
                value={feelingsNotes}
                onChange={(e) => setFeelingsNotes(e.target.value)}
                placeholder="Como seu coração e mente reagiram ao dia de hoje..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="j-private-diary" className="mb-1 block text-xs font-semibold text-accent">
                Páginas Íntimas, Segredos & Desabafos Particulares
              </label>
              <textarea
                id="j-private-diary"
                rows={5}
                value={privateDiaryText}
                onChange={(e) => setPrivateDiaryText(e.target.value)}
                placeholder="Escreva livremente como em um diário de papel: segredos, sonhos pessoais, desabafos ou memórias que pertencem somente a você..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-3 text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <p className="mt-1 text-[11px] opacity-65">
                Protegido por isolamento individual (RLS) — nenhum texto pessoal é enviado ao Hub da Comunidade.
              </p>
            </div>
          </div>
          )}

          {/* SECTION 3: Reading Log & Optional Public Synopsis */}
          <div
            className="space-y-4 border-t pt-5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {!expressMode && (
              <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="j-book" className="mb-1 block text-xs font-medium opacity-80">
                  <BookOpen className="mr-1 inline h-3.5 w-3.5 text-accent" />
                  Livro em leitura
                </label>
                <input
                  id="j-book"
                  type="text"
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="j-pages" className="mb-1 block text-xs font-medium opacity-80">
                  Páginas lidas hoje
                </label>
                <input
                  id="j-pages"
                  type="number"
                  min={0}
                  max={500}
                  value={pagesRead}
                  onChange={(e) => setPagesRead(Number(e.target.value))}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="j-reading-insights" className="mb-1 block text-xs font-medium opacity-85">
                Bloco de Anotações da Leitura Ativa (insights, ideias e aprendizados do livro)
              </label>
              <textarea
                id="j-reading-insights"
                rows={3}
                value={readingInsights}
                onChange={(e) => setReadingInsights(e.target.value)}
                placeholder="Seus insights, ideias práticas e aprendizados da leitura do dia (sincronizado com o Guia Matinal)..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="j-synopsis" className="mb-1 block text-xs font-medium opacity-85">
                Lição ou insight de leitura (opcional)
              </label>
              <input
                id="j-synopsis"
                type="text"
                value={dailySynopsis}
                onChange={(e) => setDailySynopsis(e.target.value)}
                placeholder="Uma frase ou aprendizado do livro de hoje..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <label className="flex items-center gap-2 text-xs opacity-85">
                <input
                  type="checkbox"
                  disabled={!shareEnabled}
                  checked={shareEnabled && sharedToFeed}
                  onChange={(e) => setSharedToFeed(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                {shareEnabled
                  ? 'Compartilhar apenas o marco de leitura/sinopse acima no Hub (seus segredos e relatos continuam privados)'
                  : 'Compartilhamento desativado nas configurações do seu perfil'}
              </label>

              <button
                type="submit"
                disabled={saving}
                className="accent-glow-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold sm:min-h-0 sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar Diário Pessoal'}
              </button>
            </div>

            {savedMsg && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-accent">
                <CheckCircle2 className="h-4 w-4" />
                {savedMsg}
              </p>
            )}
          </div>
        </form>

        {/* Calendar + 21-day Consistency Chart (SECOND on mobile/square, left rail on wide desktop) */}
        <div
          ref={calendarSectionRef}
          className="order-2 min-w-0 space-y-4 sm:space-y-6 xl:order-1 xl:col-span-5"
        >
          <section className="surface-card rounded-3xl p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-accent" />
                <h2 className="font-display text-lg font-semibold">
                  {MONTH_NAMES[monthCursor.getMonth()]} {monthCursor.getFullYear()}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() =>
                    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                  }
                  className="rounded-lg border p-1.5 hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() =>
                    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                  }
                  className="rounded-lg border p-1.5 hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold opacity-65">
              <span>D</span>
              <span>S</span>
              <span>T</span>
              <span>Q</span>
              <span>Q</span>
              <span>S</span>
              <span>S</span>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (cell.empty || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-10" />;
                }
                const isSelected = cell.iso === selectedDate;
                const isFuture = cell.iso > todayIso;
                const bgStyle =
                  cell.status === 'completed'
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-bold'
                    : cell.status === 'partial'
                      ? 'bg-sky-500/25 border-sky-400/50'
                      : isFuture
                        ? 'opacity-40'
                        : 'bg-white/[0.03]';

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isFuture}
                    onClick={() => !isFuture && setSelectedDate(cell.iso!)}
                    aria-label={`Selecionar dia ${cell.iso}`}
                    className={`relative flex h-11 flex-col items-center justify-center rounded-xl border text-xs transition disabled:cursor-not-allowed sm:h-10 ${bgStyle} ${
                      isSelected
                        ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-canvas)]'
                        : ''
                    }`}
                    style={!isSelected ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <span className="font-mono-tabular">{cell.dayNum}</span>
                    {cell.hasJournal && (
                      <span
                        className="mt-0.5 h-1 w-1 rounded-full"
                        style={{
                          backgroundColor:
                            cell.status === 'completed' ? 'var(--accent-contrast)' : 'var(--accent)',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div
              className="mt-4 flex flex-wrap items-center gap-4 border-t pt-3 text-xs opacity-75"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" /> Tudo realizado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/45" /> Parcial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-white/10" /> Não realizado
              </span>
            </div>
          </section>

          <section className="surface-card rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Painel de Dias Realizados ({chartDays} dias)
                </h2>
                <p className="text-[11px] opacity-70">
                  Taxa de conclusão completa: <strong className="text-accent">{consistencyPct}%</strong>
                </p>
              </div>
              <div
                className="flex items-center gap-1 rounded-xl border p-1"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {([21, 30, 90] as const).map((daysOpt) => (
                  <button
                    key={daysOpt}
                    type="button"
                    onClick={() => setChartDays(daysOpt)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      chartDays === daysOpt ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {daysOpt}d
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="font-mono-tabular text-2xl font-bold text-accent">{completedInWindow}</p>
                <p className="text-[11px] opacity-75">Completos</p>
              </div>
              <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="font-mono-tabular text-2xl font-bold text-sky-400">{partialInWindow}</p>
                <p className="text-[11px] opacity-75">Parciais</p>
              </div>
              <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="font-mono-tabular text-2xl font-bold opacity-70">{missedInWindow}</p>
                <p className="text-[11px] opacity-75">Ausentes</p>
              </div>
            </div>

            <svg
              viewBox="0 0 420 100"
              className="mt-4 h-24 w-full"
              role="img"
              aria-label={`Gráfico de dias realizados nos últimos ${chartDays} dias`}
            >
              {chartSeries.map((d, i) => {
                const step = 420 / Math.max(1, chartSeries.length);
                const w = Math.max(2.6, step * 0.68);
                const x = i * step + (step - w) / 2;
                const h = d.status === 'missed' ? 6 : Math.max(14, Math.round((d.pct / 100) * 76));
                const y = 84 - h;
                const color =
                  d.status === 'completed'
                    ? 'var(--accent)'
                    : d.status === 'partial'
                      ? 'rgba(56,189,248,0.8)'
                      : 'rgba(148,163,184,0.22)';
                return (
                  <rect
                    key={d.date}
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={chartDays === 90 ? 1.3 : 3.5}
                    fill={color}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedDate(d.date);
                      const [yy, mm] = d.date.split('-').map(Number);
                      if (yy && mm) {
                        setMonthCursor(new Date(yy, mm - 1, 1));
                      }
                    }}
                  >
                    <title>{`${d.label}: ${d.pct}% (${d.completedCount}/${d.totalCount})`}</title>
                  </rect>
                );
              })}
            </svg>
          </section>
        </div>
      </div>
    </div>
  );
}
