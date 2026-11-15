import type {
  AccentPreset,
  FieeDimension,
  LifeArea,
  SaverType,
  ThemePreset,
  WidgetId,
} from '../types/miracle';

export const THEME_PRESETS: Array<{
  id: ThemePreset;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatchBg: string;
  swatchSurface: string;
}> = [
  {
    id: 'auroral-dark',
    name: 'Aurora Noturna',
    subtitle: 'Escuro profundo com brilho solar suave',
    isDark: true,
    swatchBg: '#0b0e16',
    swatchSurface: '#182032',
  },
  {
    id: 'obsidiana',
    name: 'Obsidiana Foco',
    subtitle: 'Contraste máximo para leitura antes das 6h',
    isDark: true,
    swatchBg: '#07080b',
    swatchSurface: '#161922',
  },
  {
    id: 'alvorada-clara',
    name: 'Alvorada Clara',
    subtitle: 'Papel quente editorial e luz natural',
    isDark: false,
    swatchBg: '#f5f2ea',
    swatchSurface: '#ffffff',
  },
  {
    id: 'sandalo',
    name: 'Sândalo Mineral',
    subtitle: 'Tons terrosos serenos sem fadiga visual',
    isDark: false,
    swatchBg: '#efe8dc',
    swatchSurface: '#faf6ef',
  },
];

export const ACCENT_PRESETS: Array<{
  id: AccentPreset;
  name: string;
  color: string;
}> = [
  { id: 'amber', name: 'Âmbar Solar', color: '#f59e0b' },
  { id: 'emerald', name: 'Esmeralda Vital', color: '#10b981' },
  { id: 'cobalt', name: 'Cobalto Foco', color: '#3b82f6' },
  { id: 'terracotta', name: 'Terracota Brasa', color: '#ea580c' },
];

export const SAVER_LABELS: Record<SaverType, { title: string; letter: string; hint: string }> = {
  SILENCE: {
    title: 'Silêncio',
    letter: 'S',
    hint: 'Meditação, respiração 3-3-3s, oração ou gratidão fora da cama.',
  },
  AFFIRMATIONS: {
    title: 'Afirmações',
    letter: 'A',
    hint: 'Identidade Nível 10 e compromisso lidos em voz alta com convicção.',
  },
  VISUALIZATION: {
    title: 'Visualização',
    letter: 'V',
    hint: 'Ensaio mental do seu futuro ideal e da execução fluida do dia.',
  },
  EXERCISE: {
    title: 'Exercícios',
    letter: 'E',
    hint: 'Movimento cardiovascular ou mobilidade para oxigenar mente e corpo.',
  },
  READING: {
    title: 'Leitura',
    letter: 'R',
    hint: 'Mínimo de 10 páginas diárias para expandir clareza e repertório.',
  },
  SCRIBING: {
    title: 'Escrever',
    letter: 'E',
    hint: 'Diário estruturado: gratidão, vitórias, melhorias e compromissos.',
  },
  CUSTOM: {
    title: 'Personalizada',
    letter: '+',
    hint: 'Hábito estratégico complementar à sua rotina matinal.',
  },
};

export const FIEE_LABELS: Record<FieeDimension, string> = {
  FISICA: 'Física',
  INTELECTUAL: 'Intelectual',
  EMOCIONAL: 'Emocional',
  ESPIRITUAL: 'Espiritual',
};

export const LIFE_AREA_LABELS: Record<LifeArea, string> = {
  SAUDE: 'Saúde & Vitalidade',
  FINANCAS: 'Finanças & Abundância',
  CARREIRA: 'Carreira & Missão',
  RELACIONAMENTOS: 'Relacionamentos',
  MENTALIDADE: 'Mentalidade & Foco',
  ESPIRITUALIDADE: 'Espiritualidade & Propósito',
};

export const WIDGET_CATALOG: Array<{
  id: WidgetId;
  label: string;
  description: string;
}> = [
  {
    id: 'savers_progress',
    label: 'Progresso dos Salvadores',
    description: 'Anel de conclusão diária, modo 6 minutos e checklist interativo.',
  },
  {
    id: 'nma_wake',
    label: 'Despertar Anti-Soneca (NMA)',
    description: 'Medidor 1 a 6 e os 5 passos imediatos ao tocar do alarme.',
  },
  {
    id: 'motivational_coach',
    label: 'Guia Motivacional Adaptativo',
    description: 'Lembretes dinâmicos ligados ao que você acabou de concluir + notificação.',
  },
  {
    id: 'challenge_30d',
    label: 'Desafio de 30 Dias (3 Fases)',
    description: 'Acompanhe sua travessia: Insuportável, Desconfortável e Irrefreável.',
  },
  {
    id: 'weekly_consistency',
    label: 'Consistência de 14 Dias',
    description: 'Gráfico visual de dias concluídos, parciais e não realizados.',
  },
  {
    id: 'reading_pace',
    label: 'Ritmo de Leitura & Diário',
    description: 'Projeção anual (10 pág/dia = 3.650/ano) e metas Nível 10 ativas.',
  },
];

export function isDarkTheme(theme: ThemePreset): boolean {
  return theme === 'auroral-dark' || theme === 'obsidiana';
}
