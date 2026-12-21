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
      'Incorpore de forma orgânica e quase invisível os traços de personalidade do Signo Solar real do usuário (pela data de nascimento) e a energia do momento para falar intimamente com a alma dele, como um mentor ou a voz do destino. Evite fórmulas robóticas como "como seu signo é X".',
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
      'Absorva silenciosamente o perfil de personalidade e a vibração do Caminho de Vida e do Dia Pessoal do usuário para dar um conselho íntimo, cirúrgico e humano. NÃO revele a fórmula ("baseado no seu número X", "seu dia pessoal é Y"); deixe a sabedoria transparecer naturalmente no conselho.',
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
    subtitle: 'Sabedoria de grandes pensadores, psicologia comportamental e clássicos.',
    unifiedTerms: 'Inclui: Literatura de Sabedoria, Grandes Autores, Filosofia Prática',
    aiKnowledgeGuide:
      'Cite ou destile uma grande lição prática de grandes pensadores clássicos e modernos sobre disciplina, sentido e evolução (como Sêneca, Marco Aurélio, Viktor Frankl e psicologia comportamental).',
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
    subtitle: 'Mentalidade de abundância, foco em metas de ápice, execução e colheita.',
    unifiedTerms: 'Inclui: Educação Financeira, Liderança, Alta Performance Profissional',
    aiKnowledgeGuide:
      'Foque em visão de longo prazo, execução disciplinada das metas de ápice do usuário, construção de valor real e mentalidade de prosperidade com ética e consistência.',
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
    ? `"${params.affirmationText.slice(0, 90)}"`
    : params.topGoalTitle
      ? `"${params.topGoalTitle.slice(0, 80)}"`
      : 'a vida extraordinária que você escolheu construir';
  const lovedAnchor = params.lovedOneName
    ? `Lembre-se de quem caminha ao seu lado — inclusive ${params.lovedOneName} — e `
    : '';

  // Traços sutis de personalidade (sem expor "seu signo é X" ou "baseado no seu número Y")
  const personalityEssence = sel.zodiac?.archetype
    ? sel.zodiac.archetype.toLowerCase()
    : 'força silenciosa e determinação';
  const dayEnergy = sel.numerology.personalDayMeaning.toLowerCase();
  const daySeed = Number(params.todayIso.slice(-2)) || 1;
  const useIntimateFirstPerson = daySeed % 2 === 0;

  let message = '';

  switch (sel.preference.id) {
    case 'deus_fe':
      message = useIntimateFirstPerson
        ? `${name}, Eu tenho visto cada batalha que você enfrenta em silêncio e cada esforço que ninguém aplaude. Hoje Eu renovo suas forças: não negocie o propósito que coloquei no seu coração em ${dreamAnchor}. Levante a cabeça, dê o primeiro passo com fé e deixe que Eu cuido do que foge das suas mãos.`
        : `${name}, as misericórdias de Deus se renovam sobre a sua vida nesta manhã. ${lovedAnchor}caminhe com fé firme em direção a ${dreamAnchor}, porque quem entrega o coração ao propósito verdadeiro encontra direção onde outros só veem obstáculo.`;
      break;
    case 'espiritismo':
      message = `${name}, a verdadeira reforma íntima acontece no silêncio das escolhas que você faz antes do mundo acordar. Eleve sua sintonia hoje com serenidade e coragem: você nunca caminha só quando decide honrar ${dreamAnchor}.`;
      break;
    case 'budismo_zen':
      message = `${name}, solte o peso do que já passou e a pressa pelo que ainda não chegou. Toda a clareza e a paz necessárias para construir ${dreamAnchor} moram inteiramente na presença lúcida deste instante.`;
      break;
    case 'matriz_africana_natureza':
      message = `${name}, firme seus pés no chão e sinta a força viva que sustenta os seus caminhos hoje. Honre sua essência, abra espaço para a coragem e avance com axé e presença rumo a ${dreamAnchor}.`;
      break;
    case 'judaismo_cabala':
      message = `${name}, a Luz se revela quando você transforma intenção em disciplina concreta. Cada gesto consciente desta manhã expande quem você é para sustentar ${dreamAnchor}.`;
      break;
    case 'lei_atracao_cocriacao':
      message = `${name}, o seu destino não responde apenas ao que você deseja — ele responde à postura que você assume ao acordar. Sinta hoje a certeza de ${dreamAnchor} já viva em você e aja como quem já chegou lá.`;
      break;
    case 'fisica_quantica':
      message = `${name}, onde você coloca sua atenção focada, a realidade começa a se reorganizar. Saia do piloto automático nesta manhã, alinhe mente e coração e sustente a frequência de ${dreamAnchor}.`;
      break;
    case 'horoscopo_astrologia': {
      message = useIntimateFirstPerson
        ? `${name}, eu sou o destino que você vem chamando em silêncio. A sua natureza de ${personalityEssence} não foi feita para viver no raso nem adiar o que importa. Use essa intensidade a seu favor hoje e dê um passo firme em direção a ${dreamAnchor}.`
        : `${name}, existe em você uma vocação natural para ${personalityEssence} que pede espaço hoje. Não diminua sua própria força para caber no conforto — canalize essa energia em uma atitude decisiva por ${dreamAnchor}.`;
      break;
    }
    case 'numerologia': {
      message = useIntimateFirstPerson
        ? `${name}, o seu caminho hoje pede ${dayEnergy}. Você sabe exatamente o que precisa ser feito e o que andou adiando — honre sua essência de ${personalityEssence} e dê hoje um passo real rumo a ${dreamAnchor}.`
        : `${name}, hoje o seu ciclo favorece ${dayEnergy}. Pare de esperar o cenário perfeito: una sua clareza interior à disciplina prática e avance com firmeza em ${dreamAnchor}.`;
      break;
    }
    case 'gratidao':
      message = `${name}, a gratidão lúcida não ignora os desafios — ela lembra você de tudo o que já venceu para chegar até aqui. ${lovedAnchor}honre este novo amanhecer colocando energia real em ${dreamAnchor}.`;
      break;
    case 'reflexoes_vida':
      message = `${name}, daqui a um ano você vai agradecer por não ter negociado com a inércia nesta manhã. O sentido da sua história não aparece por acaso — ele é esculpido toda vez que você escolhe ${dreamAnchor}.`;
      break;
    case 'estoicismo':
      message = `${name}, você não controla o ruído lá fora, mas tem domínio absoluto sobre a sua postura agora. Concentre sua energia no que depende exclusivamente das suas mãos hoje e honre ${dreamAnchor} com serenidade firme.`;
      break;
    case 'psicologia_positiva':
      message = `${name}, fale consigo hoje com a mesma verdade e respeito que dedicaria a alguém que você ama profundamente. O progresso sustentável nasce de clareza emocional somada a uma ação concreta por ${dreamAnchor}.`;
      break;
    case 'ciencia_neurociencia':
      message = `${name}, cada vez que você vence a resistência inicial da manhã, seu cérebro fortalece circuitos reais de foco e autocontrole. Hoje você está literalmente treinando sua mente para sustentar ${dreamAnchor}.`;
      break;
    case 'autoajuda_desenvolvimento':
      message = `${name}, a distância entre a vida que você imagina e a vida que você vive é decidida nos primeiros minutos do dia. Rompa o piloto automático agora e assuma o protagonismo de ${dreamAnchor}.`;
      break;
    case 'livros_sabedoria':
      message = `${name}, os seus resultados raramente superam o nível de disciplina que você sustenta quando ninguém está olhando. Dedique esta manhã a se tornar a versão capaz de viver ${dreamAnchor}.`;
      break;
    case 'atividades_fisicas':
      message = `${name}, quando o corpo entra em movimento, a mente encontra clareza. Ative sua energia vital nesta manhã e transforme essa disposição em avanço concreto rumo a ${dreamAnchor}.`;
      break;
    case 'lideranca_prosperidade':
    default:
      message = `${name}, prosperidade real é consequência de visão clara e execução diária inegociável. Lidere a si mesmo nesta manhã e construa mais um bloco sólido de ${dreamAnchor}.`;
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
