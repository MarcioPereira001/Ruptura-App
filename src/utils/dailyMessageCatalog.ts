import type { DailyMessagePreferenceId } from '../types/miracle';

export const CARE_SETUP_CURRENT_VERSION = 2;

export const DEFAULT_MESSAGE_PREFERENCES: DailyMessagePreferenceId[] = [
  'gratidao',
  'reflexoes_vida',
  'autoajuda_desenvolvimento',
];

export type DailyPreferenceGroupId =
  | 'espiritualidade_fe'
  | 'universo_energia_astros'
  | 'filosofia_mente_gratidao'
  | 'ciencia_livros_performance';

export interface DailyMessagePreferenceOption {
  id: DailyMessagePreferenceId;
  groupId: DailyPreferenceGroupId;
  label: string;
  shortLabel: string;
  emoji: string;
  subtitle: string;
  unifiedTerms?: string;
  aiKnowledgeGuide: string;
}

export const DAILY_MESSAGE_PREFERENCE_GROUPS: Array<{
  id: DailyPreferenceGroupId;
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    id: 'espiritualidade_fe',
    title: 'Fé, Deus, Espiritualidade & Tradições Sagradas',
    subtitle: 'Conexão com o sagrado, amparo espiritual, reforma íntima e paz interior',
    emoji: '🙏',
  },
  {
    id: 'universo_energia_astros',
    title: 'Universo, Energia, Astros & Cocriação',
    subtitle: 'Vibração, signos pela sua data de nascimento, numerologia e colapso quântico',
    emoji: '🌌',
  },
  {
    id: 'filosofia_mente_gratidao',
    title: 'Filosofia, Gratidão, Reflexões & Equilíbrio Mental',
    subtitle: 'Sabedoria estoica, psicologia positiva, presença e clareza emocional',
    emoji: '🏛️',
  },
  {
    id: 'ciencia_livros_performance',
    title: 'Ciência, Livros, Corpo & Alta Performance',
    subtitle: 'Neurociência do hábito, grandes obras, vitalidade física e realização',
    emoji: '🧬',
  },
];

export const DAILY_MESSAGE_PREFERENCES: DailyMessagePreferenceOption[] = [
  // GRUPO 1: FÉ, DEUS & ESPIRITUALIDADE
  {
    id: 'deus_fe',
    groupId: 'espiritualidade_fe',
    label: 'Deus, Fé & Providência Divina',
    shortLabel: 'Deus & Fé',
    emoji: '🙌',
    subtitle: 'Confiança em Deus, graça, salmos, provérbios de sabedoria e propósito sagrado.',
    unifiedTerms: 'Inclui: Fé Cristã, Devocional, Oração, Graça Divina',
    aiKnowledgeGuide:
      'Inspire-se na fé em Deus, na sabedoria bíblica (Salmos, Provérbios, Evangelhos) com tom acolhedor, esperançoso e fortalecedor, lembrando que o usuário não caminha sozinho e que Deus renova suas forças a cada manhã.',
  },
  {
    id: 'espiritismo',
    groupId: 'espiritualidade_fe',
    label: 'Espiritismo & Reforma Íntima',
    shortLabel: 'Espiritismo',
    emoji: '🕊️',
    subtitle: 'Evolução espiritual, sintonia elevada, amparo dos bons espíritos e caridade.',
    unifiedTerms: 'Inclui: Doutrina Espírita, Kardecismo, Evangelho no Lar, Sintonia',
    aiKnowledgeGuide:
      'Use os princípios da Doutrina Espírita (reforma íntima, sintonia vibratória, amparo dos mentores e amigos espirituais, paciência, trabalho no bem e evolução da alma) com serenidade e luz.',
  },
  {
    id: 'budismo_zen',
    groupId: 'espiritualidade_fe',
    label: 'Budismo, Zen & Mindfulness',
    shortLabel: 'Budismo & Zen',
    emoji: '🪷',
    subtitle: 'Atenção plena no agora, compaixão, desapego da ansiedade e serenidade.',
    unifiedTerms: 'Inclui: Meditação Zen, Taoísmo, Presença Plena, Desapego',
    aiKnowledgeGuide:
      'Traga a sabedoria contemplativa do Budismo e do Zen: respiração consciente, impermanência, compaixão consigo mesmo, mente de principiante e paz no momento presente.',
  },
  {
    id: 'matriz_africana_natureza',
    groupId: 'espiritualidade_fe',
    label: 'Sabedoria Ancestral, Umbanda & Natureza',
    shortLabel: 'Ancestralidade & Axé',
    emoji: '🌿',
    subtitle: 'Força dos elementos da natureza, ancestralidade, axé, caminhos abertos e proteção.',
    unifiedTerms: 'Inclui: Umbanda, Candomblé, Xamanismo, Forças da Natureza',
    aiKnowledgeGuide:
      'Honre a sabedoria ancestral e as forças vivas da natureza (águas que limpam, ventos que renovam, terra que firma, fogo que transforma), desejando caminhos abertos, firmeza e proteção espiritual.',
  },
  {
    id: 'judaismo_cabala',
    groupId: 'espiritualidade_fe',
    label: 'Sabedoria Judaica & Cabala',
    shortLabel: 'Judaísmo & Cabala',
    emoji: '🕎',
    subtitle: 'Luz interior, restrição do ego, propósito elevado e bênçãos na ação diária.',
    unifiedTerms: 'Inclui: Cabala, Tikkun Olam, Sabedoria Hebraica',
    aiKnowledgeGuide:
      'Use princípios da sabedoria judaica e cabalística: revelar a Luz através da ação proativa, transformar desafios em vasos de bênção e agir com intenção sagrada (Kavaná).',
  },

  // GRUPO 2: UNIVERSO, ENERGIA, ASTROS & COCRIAÇÃO
  {
    id: 'lei_atracao_cocriacao',
    groupId: 'universo_energia_astros',
    label: 'Lei da Atração & Co-Criação Consciente',
    shortLabel: 'Lei da Atração & Co-Criação',
    emoji: '🧲',
    subtitle: 'Alinhamento de pensamento, sentimento e ação para manifestar seus sonhos.',
    unifiedTerms: 'Unifica: Lei da Atração, Co-Criação, Manifestação, Lei da Suposição, Ho’oponopono',
    aiKnowledgeGuide:
      'Aplique os princípios da Lei da Atração e da Co-Criação Consciente (Neville Goddard, Abraham Hicks): sentir o desejo já realizado no presente, alinhar frequência emocional com ação inspirada e limpar crenças limitantes.',
  },
  {
    id: 'fisica_quantica',
    groupId: 'universo_energia_astros',
    label: 'Física Quântica & Campo Vibracional',
    shortLabel: 'Física Quântica',
    emoji: '⚛️',
    subtitle: 'O efeito do observador consciente, frequência energética e salto de possibilidades.',
    unifiedTerms: 'Unifica: Salto Quântico, Frequência Vibracional, Campo de Potencialidades',
    aiKnowledgeGuide:
      'Conecte metáforas da Física Quântica aplicada à consciência (efeito observador, colapso da função de onda através do foco intencional, coerência cardíaca e cerebral de Joe Dispenza) para inspirar mudança de estado interno.',
  },
  {
    id: 'horoscopo_astrologia',
    groupId: 'universo_energia_astros',
    label: 'Horóscopo & Astrologia Solar',
    shortLabel: 'Horóscopo',
    emoji: '♈',
    subtitle: 'Leitura personalizada pelo seu signo solar (data de nascimento) e energia do céu do dia.',
    unifiedTerms: 'Inclui: Signo Solar, Elementos (Fogo, Terra, Ar, Água), Ciclos Planetários',
    aiKnowledgeGuide:
      'Use o Signo Solar real do usuário (calculado pela data de nascimento dele), seu elemento regente e a energia astrológica do dia da semana para entregar um direcionamento astrológico autêntico, encorajador e prático.',
  },
  {
    id: 'numerologia',
    groupId: 'universo_energia_astros',
    label: 'Numerologia Pitagórica (Destino & Dia Pessoal)',
    shortLabel: 'Numerologia',
    emoji: '🔢',
    subtitle: 'Vibração matemática da sua data de nascimento somada à energia numérica de hoje.',
    unifiedTerms: 'Inclui: Número de Destino, Ano Pessoal, Dia Pessoal, Portais Numéricos',
    aiKnowledgeGuide:
      'Utilize os cálculos reais de Numerologia Pitagórica fornecidos no contexto (Número de Destino / Caminho de Vida do usuário e o Dia Pessoal dele hoje) para explicar exatamente qual vibração numérica rege o dia dele e como aproveitá-la.',
  },

  // GRUPO 3: FILOSOFIA, MENTE, GRATIDÃO & REFLEXÕES
  {
    id: 'gratidao',
    groupId: 'filosofia_mente_gratidao',
    label: 'Gratidão Profunda & Apreciação',
    shortLabel: 'Gratidão',
    emoji: '💛',
    subtitle: 'Reconhecer as dádivas da vida, quem você ama e a riqueza do caminho já percorrido.',
    unifiedTerms: 'Inclui: Diário da Gratidão, Contentamento Ativo, Bênçãos do Dia',
    aiKnowledgeGuide:
      'Desperte um estado genuíno de gratidão profunda pela vida, pela saúde, pelos vínculos que o usuário ama e pelas pequenas vitórias registradas no diário dele.',
  },
  {
    id: 'reflexoes_vida',
    groupId: 'filosofia_mente_gratidao',
    label: 'Reflexões de Vida & Sabedoria Prática',
    shortLabel: 'Reflexões',
    emoji: '🌅',
    subtitle: 'Pensamentos profundos sobre tempo, escolhas, coragem, essência e sentido da vida.',
    unifiedTerms: 'Inclui: Filosofia de Vida, Autoconhecimento, Propósito',
    aiKnowledgeGuide:
      'Proponha uma reflexão existencial luminosa, poética e profunda sobre o valor do hoje, a coragem de ser autêntico e a construção de uma vida com significado.',
  },
  {
    id: 'estoicismo',
    groupId: 'filosofia_mente_gratidao',
    label: 'Estoicismo (Marco Aurélio, Sêneca, Epicteto)',
    shortLabel: 'Estoicismo',
    emoji: '🏛️',
    subtitle: 'Foco no que está sob seu controle, Amor Fati, disciplina serena e fortaleza interior.',
    unifiedTerms: 'Inclui: Filosofia Estoica, Amor Fati, Memento Mori, Virtude',
    aiKnowledgeGuide:
      'Aplique os ensinamentos clássicos do Estoicismo (Meditações de Marco Aurélio, Cartas de Sêneca, Manual de Epicteto): dicotomia do controle, Amor Fati, domínio sobre as próprias reações e ação virtuosa imediata.',
  },
  {
    id: 'psicologia_positiva',
    groupId: 'filosofia_mente_gratidao',
    label: 'Psicologia Positiva & Saúde Emocional',
    shortLabel: 'Psicologia Positiva',
    emoji: '🧠',
    subtitle: 'Autocompaixão, regulação emocional, florescimento humano e diálogo interno saudável.',
    unifiedTerms: 'Inclui: Terapia Cognitiva, Inteligência Emocional, Autocompaixão',
    aiKnowledgeGuide:
      'Use princípios validados da Psicologia Positiva (Martin Seligman, Kristin Neff): autocompaixão, reestruturação gentil de pensamentos autocríticos, foco nas forças de caráter e pequenos passos comportamentais.',
  },

  // GRUPO 4: CIÊNCIA, LIVROS, AUTOAJUDA & ALTA PERFORMANCE
  {
    id: 'ciencia_neurociencia',
    groupId: 'ciencia_livros_performance',
    label: 'Ciência, Neurociência & Biologia do Hábito',
    shortLabel: 'Ciência & Neurociência',
    emoji: '🧬',
    subtitle: 'Como seu cérebro, dopamina, luz solar e neuroplasticidade trabalham a seu favor.',
    unifiedTerms: 'Inclui: Neurociência, Ciclo Circadiano, Dopamina, Psicologia Comportamental',
    aiKnowledgeGuide:
      'Traga uma explicação científica fascinante e prática (neuroplasticidade, regulação de dopamina, cortisol matinal, consolidação sináptica na repetição de hábitos) mostrando como o cérebro do usuário está se fortalecendo.',
  },
  {
    id: 'autoajuda_desenvolvimento',
    groupId: 'ciencia_livros_performance',
    label: 'Autoajuda & Desenvolvimento Pessoal',
    shortLabel: 'Autoajuda',
    emoji: '🚀',
    subtitle: 'Protagonismo, superação da procrastinação, autoconfiança e evolução contínua.',
    unifiedTerms: 'Inclui: Mentalidade de Crescimento (Growth Mindset), Superação, Disciplina',
    aiKnowledgeGuide:
      'Entregue uma mensagem vibrante de desenvolvimento pessoal e protagonismo: vencer a inércia dos primeiros 5 segundos, honrar a palavra dada a si mesmo e celebrar o progresso constante.',
  },
  {
    id: 'livros_sabedoria',
    groupId: 'ciencia_livros_performance',
    label: 'Grandes Livros & Mentores da Humanidade',
    shortLabel: 'Livros & Sabedoria',
    emoji: '📚',
    subtitle: 'Sabedoria de O Milagre da Manhã, Hábitos Atômicos, Viktor Frankl e clássicos.',
    unifiedTerms: 'Inclui: Resumos de Best-Sellers, Literatura de Sabedoria, Grandes Autores',
    aiKnowledgeGuide:
      'Cite ou destile uma grande lição prática de obras consagradas (como O Milagre da Manhã de Hal Elrod, Hábitos Atômicos de James Clear, Em Busca de Sentido de Viktor Frankl, Mindset de Carol Dweck ou O Almanaque de Naval Ravikant).',
  },
  {
    id: 'atividades_fisicas',
    groupId: 'ciencia_livros_performance',
    label: 'Atividades Físicas, Corpo & Vitalidade',
    shortLabel: 'Atividades Físicas',
    emoji: '💪',
    subtitle: 'Movimento como remédio, energia corporal, saúde cardiovascular e disposição.',
    unifiedTerms: 'Inclui: Esporte, Treino, Movimento Matinal, Longevidade Ativa',
    aiKnowledgeGuide:
      'Inspire o usuário a honrar o próprio corpo através do movimento físico, destacando a liberação de endorfinas, miocinas, postura de vitória e a conexão direta entre corpo ativo e mente clara.',
  },
  {
    id: 'lideranca_prosperidade',
    groupId: 'ciencia_livros_performance',
    label: 'Prosperidade, Carreira & Realização',
    shortLabel: 'Prosperidade & Metas',
    emoji: '👑',
    subtitle: 'Mentalidade de abundância, foco em metas de nível 10, execução e colheita.',
    unifiedTerms: 'Inclui: Educação Financeira, Liderança, Alta Performance Profissional',
    aiKnowledgeGuide:
      'Foque em visão de longo prazo, execução disciplinada das metas de nível 10 do usuário, construção de valor real e mentalidade de prosperidade com ética e consistência.',
  },
];

const VALID_PREF_IDS = new Set<DailyMessagePreferenceId>(
  DAILY_MESSAGE_PREFERENCES.map((p) => p.id)
);

export function normalizeDailyMessagePreferences(
  raw?: unknown
): DailyMessagePreferenceId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_MESSAGE_PREFERENCES];
  const valid = Array.from(
    new Set(
      raw.filter(
        (id): id is DailyMessagePreferenceId =>
          typeof id === 'string' && VALID_PREF_IDS.has(id as DailyMessagePreferenceId)
      )
    )
  );
  return valid.length > 0 ? valid : [...DEFAULT_MESSAGE_PREFERENCES];
}

export interface ZodiacProfile {
  sign: string;
  element: 'Fogo' | 'Terra' | 'Ar' | 'Água';
  rulingPlanet: string;
  archetype: string;
}

export function computeZodiacSign(birthday?: string): ZodiacProfile | null {
  if (!birthday) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday.trim()) || /^(\d{2})-(\d{2})$/.exec(birthday.trim());
  if (!match) return null;
  const month = Number(match.length === 4 ? match[2] : match[1]);
  const day = Number(match.length === 4 ? match[3] : match[2]);
  if (!month || !day || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const md = month * 100 + day;
  if (md >= 321 && md <= 419) {
    return { sign: 'Áries', element: 'Fogo', rulingPlanet: 'Marte', archetype: 'coragem pioneira e iniciativa' };
  }
  if (md >= 420 && md <= 520) {
    return { sign: 'Touro', element: 'Terra', rulingPlanet: 'Vênus', archetype: 'constância, realização material e prazer sereno' };
  }
  if (md >= 521 && md <= 620) {
    return { sign: 'Gêmeos', element: 'Ar', rulingPlanet: 'Mercúrio', archetype: 'curiosidade brilhante, comunicação e adaptabilidade' };
  }
  if (md >= 621 && md <= 722) {
    return { sign: 'Câncer', element: 'Água', rulingPlanet: 'Lua', archetype: 'intuição profunda, proteção aos vínculos e memória afetiva' };
  }
  if (md >= 723 && md <= 822) {
    return { sign: 'Leão', element: 'Fogo', rulingPlanet: 'Sol', archetype: 'magnetismo, generosidade real e expressão autêntica' };
  }
  if (md >= 823 && md <= 922) {
    return { sign: 'Virgem', element: 'Terra', rulingPlanet: 'Mercúrio', archetype: 'maestria nos detalhes, aprimoramento diário e clareza' };
  }
  if (md >= 923 && md <= 1022) {
    return { sign: 'Libra', element: 'Ar', rulingPlanet: 'Vênus', archetype: 'harmonia, diplomacia, beleza e justiça' };
  }
  if (md >= 1023 && md <= 1121) {
    return { sign: 'Escorpião', element: 'Água', rulingPlanet: 'Plutão', archetype: 'transmutação profunda, intensidade e renascimento' };
  }
  if (md >= 1122 && md <= 1221) {
    return { sign: 'Sagitário', element: 'Fogo', rulingPlanet: 'Júpiter', archetype: 'expansão de horizontes, fé otimista e sabedoria' };
  }
  if (md >= 1222 || md <= 119) {
    return { sign: 'Capricórnio', element: 'Terra', rulingPlanet: 'Saturno', archetype: 'ambição estruturada, disciplina mestra e legado' };
  }
  if (md >= 120 && md <= 218) {
    return { sign: 'Aquário', element: 'Ar', rulingPlanet: 'Urano', archetype: 'visão de futuro, originalidade e liberdade' };
  }
  return { sign: 'Peixes', element: 'Água', rulingPlanet: 'Netuno', archetype: 'sensibilidade espiritual, imaginação criadora e empatia' };
}

function reduceToNumerologyNumber(n: number, keepMaster = true): number {
  let curr = Math.abs(Math.floor(n));
  while (curr > 9) {
    if (keepMaster && (curr === 11 || curr === 22 || curr === 33)) {
      return curr;
    }
    curr = String(curr)
      .split('')
      .reduce((acc, d) => acc + Number(d || 0), 0);
  }
  return curr || 1;
}

const NUMEROLOGY_MEANINGS: Record<number, string> = {
  1: 'Iniciativa, liderança, novos começos e independência criativa',
  2: 'Harmonia, parcerias, paciência diplomática e sensibilidade',
  3: 'Expressão, comunicação luminosa, entusiasmo e criatividade',
  4: 'Estrutura sólida, disciplina prática, organização e construção',
  5: 'Movimento, mudança positiva, liberdade e versatilidade',
  6: 'Amor, família, harmonia no lar, cuidado e responsabilidade afetiva',
  7: 'Autoconhecimento profundo, espiritualidade, estudo e intuição',
  8: 'Realização material, colheita justa, poder executivo e prosperidade',
  9: 'Sabedoria humanitária, encerramento de ciclos com gratidão e generosidade',
  11: 'Número Mestre da inspiração elevada, intuição espiritual e visão iluminada',
  22: 'Número Mestre Construtor de grandes sonhos no plano concreto',
  33: 'Número Mestre da compaixão universal, cura e serviço amoroso',
};

export interface NumerologyProfile {
  lifePathNumber: number | null;
  lifePathMeaning: string;
  personalDayNumber: number;
  personalDayMeaning: string;
  isPortalDay: boolean;
  isMasterPersonalDay: boolean;
}

function getLocalTodayIsoFallback(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function resolveValidIsoDate(candidate?: string): string {
  if (candidate && /^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    const parsed = Date.parse(`${candidate}T12:00:00Z`);
    if (Number.isFinite(parsed)) {
      const check = new Date(parsed).toISOString().slice(0, 10);
      if (check === candidate) return candidate;
    }
  }
  return getLocalTodayIsoFallback();
}

export function computeNumerologyProfile(
  birthday?: string,
  todayIso?: string
): NumerologyProfile {
  const safeToday = resolveValidIsoDate(todayIso);
  const [tYear, tMonth, tDay] = safeToday.split('-').map(Number);
  const universalSum =
    String(tYear)
      .split('')
      .reduce((a, b) => a + Number(b), 0) +
    tMonth +
    tDay;
  const universalDay = reduceToNumerologyNumber(universalSum, true);
  const isPortalDay = tMonth === tDay;

  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday.trim())) {
    return {
      lifePathNumber: null,
      lifePathMeaning: NUMEROLOGY_MEANINGS[universalDay] || NUMEROLOGY_MEANINGS[1],
      personalDayNumber: universalDay,
      personalDayMeaning: NUMEROLOGY_MEANINGS[universalDay] || NUMEROLOGY_MEANINGS[1],
      isPortalDay,
      isMasterPersonalDay: universalDay === 11 || universalDay === 22 || universalDay === 33,
    };
  }

  const digitsSum = birthday
    .replace(/\D/g, '')
    .split('')
    .reduce((acc, d) => acc + Number(d || 0), 0);
  const lifePathNumber = reduceToNumerologyNumber(digitsSum, true);

  const [, bMonth, bDay] = birthday.trim().split('-').map(Number);
  const personalSum =
    reduceToNumerologyNumber(bMonth, false) +
    reduceToNumerologyNumber(bDay, false) +
    reduceToNumerologyNumber(universalSum, false);
  const personalDayNumber = reduceToNumerologyNumber(personalSum, true);

  return {
    lifePathNumber,
    lifePathMeaning: NUMEROLOGY_MEANINGS[lifePathNumber] || NUMEROLOGY_MEANINGS[1],
    personalDayNumber,
    personalDayMeaning: NUMEROLOGY_MEANINGS[personalDayNumber] || NUMEROLOGY_MEANINGS[1],
    isPortalDay,
    isMasterPersonalDay:
      personalDayNumber === 11 || personalDayNumber === 22 || personalDayNumber === 33,
  };
}

export interface SelectedDailyPreferenceResult {
  preference: DailyMessagePreferenceOption;
  selectionReason: string;
  isSpecialPriorityDay: boolean;
  cyclePositionLabel: string;
  zodiac: ZodiacProfile | null;
  numerology: NumerologyProfile;
}

export function selectDailyPreferenceForDate(params: {
  preferences?: DailyMessagePreferenceId[];
  birthday?: string;
  todayIso: string;
  recentMoodScore?: number;
}): SelectedDailyPreferenceResult {
  const activeIds = normalizeDailyMessagePreferences(params.preferences);
  const activeOptions = activeIds
    .map((id) => DAILY_MESSAGE_PREFERENCES.find((p) => p.id === id))
    .filter((p): p is DailyMessagePreferenceOption => Boolean(p));

  const safeToday = resolveValidIsoDate(params.todayIso);

  const zodiac = computeZodiacSign(params.birthday);
  const numerology = computeNumerologyProfile(params.birthday, safeToday);

  const [, monthStr, dayStr] = safeToday.split('-');
  const mmdd = `${monthStr}-${dayStr}`;
  const bdayMmdd =
    params.birthday && /^\d{4}-\d{2}-\d{2}$/.test(params.birthday.trim())
      ? params.birthday.trim().slice(5)
      : null;
  const dayOfWeek = new Date(`${safeToday}T12:00:00Z`).getUTCDay();
  const dayEpochIndex = Math.max(0, Math.floor(Date.parse(`${safeToday}T12:00:00Z`) / 86_400_000));

  // 1) Check if any selected preference has extraordinary strength today
  const findOpt = (id: DailyMessagePreferenceId) => activeOptions.find((o) => o.id === id);

  // 1A) User's Birthday -> Horóscopo / Revolução Solar or Deus / Gratidão
  if (bdayMmdd && bdayMmdd === mmdd) {
    const astro = findOpt('horoscopo_astrologia') || findOpt('deus_fe') || findOpt('gratidao');
    if (astro) {
      return {
        preference: astro,
        selectionReason: 'Prioridade Especial · Seu Aniversário (Revolução Solar & Novo Ciclo)',
        isSpecialPriorityDay: true,
        cyclePositionLabel: 'Destaque Especial do Dia',
        zodiac,
        numerology,
      };
    }
  }

  // 1B) Numerology Portal Day (01/01, 02/02... 11/11, 12/12) or Master Personal Day (11, 22, 33) or Day 1
  if (
    findOpt('numerologia') &&
    (numerology.isPortalDay || numerology.isMasterPersonalDay || Number(dayStr) === 1)
  ) {
    const numOpt = findOpt('numerologia')!;
    return {
      preference: numOpt,
      selectionReason: numerology.isPortalDay
        ? `Prioridade Especial · Portal Numerológico ${dayStr}/${monthStr} (Dia Pessoal ${numerology.personalDayNumber})`
        : numerology.isMasterPersonalDay
          ? `Prioridade Especial · Vibração Mestra na Numerologia (Dia Pessoal ${numerology.personalDayNumber})`
          : `Prioridade Especial · Início de Novo Ciclo Mensal na Numerologia (Dia Pessoal ${numerology.personalDayNumber})`,
      isSpecialPriorityDay: true,
      cyclePositionLabel: 'Força Numerológica do Dia',
      zodiac,
      numerology,
    };
  }

  // 1C) Astrological Solstice / Equinox / Sign Ingress days (~20th/21st of each month)
  const dayNum = Number(dayStr);
  if (findOpt('horoscopo_astrologia') && (dayNum === 20 || dayNum === 21)) {
    const horoOpt = findOpt('horoscopo_astrologia')!;
    return {
      preference: horoOpt,
      selectionReason: `Prioridade Especial · Virada de Ciclo Solar Astrológico${zodiac ? ` (${zodiac.sign})` : ''}`,
      isSpecialPriorityDay: true,
      cyclePositionLabel: 'Trânsito Astrológico Forte',
      zodiac,
      numerology,
    };
  }

  // 1D) Sacred Dates or Sunday (when user has multiple themes and selected Deus/Espiritismo)
  const isSacredDate =
    mmdd === '12-24' ||
    mmdd === '12-25' ||
    mmdd === '01-01' ||
    mmdd === '11-02' ||
    (dayOfWeek === 0 && activeOptions.length > 1 && dayEpochIndex % 2 === 0);
  if (isSacredDate && (findOpt('deus_fe') || findOpt('espiritismo'))) {
    const faithOpt = (findOpt('deus_fe') || findOpt('espiritismo'))!;
    return {
      preference: faithOpt,
      selectionReason: 'Prioridade Especial · Dia Sagrado de Fé, Renovação & Conexão Espiritual',
      isSpecialPriorityDay: true,
      cyclePositionLabel: 'Conexão Sagrada do Dia',
      zodiac,
      numerology,
    };
  }

  // 1E) Emotional care boost if user's latest journal mood was low (<= 4)
  if (
    typeof params.recentMoodScore === 'number' &&
    params.recentMoodScore <= 4 &&
    (findOpt('psicologia_positiva') || findOpt('deus_fe') || findOpt('gratidao'))
  ) {
    const careOpt = (findOpt('psicologia_positiva') || findOpt('deus_fe') || findOpt('gratidao'))!;
    return {
      preference: careOpt,
      selectionReason: 'Prioridade de Acolhimento · Apoio emocional para elevar sua energia hoje',
      isSpecialPriorityDay: true,
      cyclePositionLabel: 'Acolhimento Personalizado',
      zodiac,
      numerology,
    };
  }

  // 2) Standard Fair Looping Rotation: 1 single theme per day, cycling evenly through all selected
  const rotIdx = dayEpochIndex % activeOptions.length;
  const chosen = activeOptions[rotIdx];
  return {
    preference: chosen,
    selectionReason:
      activeOptions.length > 1
        ? `Ciclo Inteligente (${rotIdx + 1} de ${activeOptions.length}) · 1 tema por dia em looping equilibrado`
        : `Tema exclusivo selecionado por você`,
    isSpecialPriorityDay: false,
    cyclePositionLabel: `Tema ${rotIdx + 1}/${activeOptions.length}`,
    zodiac,
    numerology,
  };
}

export function buildLocalDailyWelcomeMessage(params: {
  firstName: string;
  birthday?: string;
  todayIso: string;
  preferences?: DailyMessagePreferenceId[];
  customBeliefTopic?: string;
  affirmationText?: string;
  topGoalTitle?: string;
  recentGratitude?: string;
  recentFeeling?: string;
  recentMoodScore?: number;
  lovedOneName?: string;
  streak?: number;
}): {
  message: string;
  themeLabel: string;
  themeEmoji: string;
  selectionReason: string;
  preferenceId: DailyMessagePreferenceId;
} {
  const sel = selectDailyPreferenceForDate({
    preferences: params.preferences,
    birthday: params.birthday,
    todayIso: params.todayIso,
    recentMoodScore: params.recentMoodScore,
  });

  const name = params.firstName || 'Praticante';
  const dreamAnchor = params.affirmationText
    ? `seu compromisso com "${params.affirmationText.slice(0, 90)}"`
    : params.topGoalTitle
      ? `sua meta "${params.topGoalTitle.slice(0, 80)}"`
      : 'a vida extraordinária que você escolheu construir';
  const gratitudeAnchor = params.recentGratitude
    ? `Lembre-se da gratidão que você registrou por "${params.recentGratitude.slice(0, 75)}" e `
    : params.lovedOneName
      ? `Com o carinho de quem ama ${params.lovedOneName}, `
      : '';

  let message = '';

  switch (sel.preference.id) {
    case 'deus_fe':
      message = `${name}, as misericórdias de Deus se renovam sobre a sua vida nesta manhã. ${gratitudeAnchor}caminhe com fé firme em ${dreamAnchor}, pois quem coloca o coração no propósito divino encontra força onde o mundo só vê obstáculo.`;
      break;
    case 'espiritismo':
      message = `${name}, a verdadeira reforma íntima acontece no silêncio das pequenas escolhas de hoje. Eleve sua sintonia vibratória: os bons espíritos amparam cada passo seu em direção a ${dreamAnchor}.`;
      break;
    case 'budismo_zen':
      message = `${name}, respire fundo e solte o peso do ontem e a pressa do amanhã. A paz e o poder para realizar ${dreamAnchor} moram inteiramente na presença plena deste único instante.`;
      break;
    case 'matriz_africana_natureza':
      message = `${name}, que a força viva da natureza e a sabedoria dos seus caminhos abram suas portas hoje. Firme seus pés na terra, honre sua jornada e avance com axé e coragem rumo a ${dreamAnchor}.`;
      break;
    case 'judaismo_cabala':
      message = `${name}, a Luz criadora se revela quando você transforma intenção em ação consciente. Cada esforço disciplinado de hoje expande o seu vaso para receber as bênçãos de ${dreamAnchor}.`;
      break;
    case 'lei_atracao_cocriacao':
      message = `${name}, você não atrai o que apenas deseja — você co-cria aquilo que assume como verdade na sua frequência emocional. Sinta hoje a alegria de ${dreamAnchor} já viva em cada célula e aja na direção dessa certeza.`;
      break;
    case 'fisica_quantica':
      message = `${name}, no campo quântico de infinitas possibilidades, a sua atenção focada é o observador que colapsa o potencial em realidade. Alinhe mente e coração hoje na frequência de ${dreamAnchor}.`;
      break;
    case 'horoscopo_astrologia': {
      const signText = sel.zodiac
        ? `a força do seu signo de ${sel.zodiac.sign} (elemento ${sel.zodiac.element}, regido por ${sel.zodiac.rulingPlanet}) desperta hoje sua ${sel.zodiac.archetype}`
        : 'o alinhamento solar de hoje favorece decisões corajosas e clareza de propósito';
      message = `${name}, ${signText}. Use essa corrente celeste a seu favor nesta manhã para dar um passo decisivo em ${dreamAnchor}.`;
      break;
    }
    case 'numerologia': {
      const destText = sel.numerology.lifePathNumber
        ? `seu Caminho de Vida ${sel.numerology.lifePathNumber} encontra hoje a vibração do Dia Pessoal ${sel.numerology.personalDayNumber} (${sel.numerology.personalDayMeaning.toLowerCase()})`
        : `a vibração numerológica do dia é ${sel.numerology.personalDayNumber} (${sel.numerology.personalDayMeaning.toLowerCase()})`;
      message = `${name}, ${destText}. Canalize essa frequência matemática exata hoje para avançar em ${dreamAnchor}.`;
      break;
    }
    case 'gratidao':
      message = `${name}, a gratidão transforma o que temos em suficiente e abre espaço para o extraordinário. ${gratitudeAnchor}agradeça pela oportunidade deste novo amanhecer e honre ${dreamAnchor}.`;
      break;
    case 'reflexoes_vida':
      message = `${name}, daqui a um ano você agradecerá por não ter negociado com a inércia nesta manhã. O sentido da vida não é encontrado por acaso — ele é esculpido a cada vez que você escolhe ${dreamAnchor}.`;
      break;
    case 'estoicismo':
      message = `${name}, como ensinava Marco Aurélio: você tem poder sobre a sua mente, não sobre os eventos externos. Concentre 100% da sua energia no que depende da sua ação agora e honre ${dreamAnchor} com serenidade inabalável.`;
      break;
    case 'psicologia_positiva':
      message = `${name}, trate-se hoje com a mesma gentileza e encorajamento que daria a quem você mais ama. O progresso real nasce da autocompaixão somada a um pequeno passo consistente em ${dreamAnchor}.`;
      break;
    case 'ciencia_neurociencia':
      message = `${name}, cada vez que você vence a resistência matinal, seu cérebro mieliniza circuitos de foco no córtex pré-frontal e libera dopamina sustentável. Hoje você está literalmente reprogramando sua biologia para ${dreamAnchor}.`;
      break;
    case 'autoajuda_desenvolvimento':
      message = `${name}, a diferença entre quem sonha e quem realiza está nos primeiros minutos do dia. Rompa o piloto automático agora e assuma o protagonismo de ${dreamAnchor}.`;
      break;
    case 'livros_sabedoria':
      message = `${name}, como lembra a sabedoria de O Milagre da Manhã e Hábitos Atômicos: o seu nível de sucesso raramente excede o seu nível de desenvolvimento pessoal. Dedique esta manhã a elevar quem você é para conquistar ${dreamAnchor}.`;
      break;
    case 'atividades_fisicas':
      message = `${name}, o movimento do corpo desperta a clareza da mente. Oxigene suas células, ative sua energia vital nesta manhã e use essa disposição física para impulsionar ${dreamAnchor}.`;
      break;
    case 'lideranca_prosperidade':
    default:
      message = `${name}, a verdadeira prosperidade é fruto de visão clara e execução diária inegociável. Lidere a si mesmo nesta manhã e construa mais um bloco sólido de ${dreamAnchor}.`;
      break;
  }

  if (params.customBeliefTopic && params.customBeliefTopic.trim()) {
    message = `${message} (${params.customBeliefTopic.trim()})`;
  }

  return {
    message,
    themeLabel: sel.preference.label,
    themeEmoji: sel.preference.emoji,
    selectionReason: sel.selectionReason,
    preferenceId: sel.preference.id,
  };
}
