import type { AffirmationItem, GoalLevel10, MorningTask } from '../types/miracle';

export function buildDefaultBookTasks(
  userId: string,
  starterGoalId: string
): Omit<MorningTask, 'id'>[] {
  return [
    {
      userId,
      goalId: null,
      title: 'Silêncio Intencional',
      description:
        'Meditação, respiração profunda (inspire 3s, segure 3s, expire 3s), oração e gratidão fora da cama para acalmar a mente antes do ruído do dia.',
      saverType: 'SILENCE',
      fiee: 'ESPIRITUAL',
      lifeArea: 'ESPIRITUALIDADE',
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:35',
      priority: 'essencial',
      targetMetricLabel: 'minutos',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-sil-1', label: 'Sentar com coluna ereta fora do quarto', done: false },
        { id: 'st-sil-2', label: '3 ciclos de respiração 3-3-3 segundos', done: false },
      ],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: starterGoalId,
      title: 'Afirmações de Identidade',
      description:
        'Leia em voz alta com emoção autêntica quem você está comprometido a ser, o que deseja e as ações diárias que sustentam seu Nível 10.',
      saverType: 'AFFIRMATIONS',
      fiee: 'EMOCIONAL',
      lifeArea: 'MENTALIDADE',
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:40',
      priority: 'essencial',
      targetMetricLabel: 'afirmações',
      targetMetricValue: 2,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-aff-1', label: 'Ler afirmação principal em voz alta', done: false },
        { id: 'st-aff-2', label: 'Alinhar postura e respiração', done: false },
      ],
      sortOrder: 2,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: starterGoalId,
      title: 'Visualização Criativa',
      description:
        'Ensaio mental multissensorial: feche os olhos, veja e sinta a execução fluida das suas metas e do seu dia ideal.',
      saverType: 'VISUALIZATION',
      fiee: 'EMOCIONAL',
      lifeArea: 'CARREIRA',
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:45',
      priority: 'alta',
      targetMetricLabel: 'minutos',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-vis-1', label: 'Visualizar metas Nível 10 realizadas', done: false },
        { id: 'st-vis-2', label: 'Ensaiar execução da tarefa mais difícil do dia', done: false },
      ],
      sortOrder: 3,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: null,
      title: 'Exercícios Matinais',
      description:
        'Acelere seus batimentos cardíacos logo cedo (yoga, polichinelos, corrida ou flexões) para oxigenar o cérebro antes que as desculpas apareçam.',
      saverType: 'EXERCISE',
      fiee: 'FISICA',
      lifeArea: 'SAUDE',
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:50',
      priority: 'essencial',
      targetMetricLabel: 'minutos',
      targetMetricValue: 20,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-exe-1', label: 'Mobilidade articular ou alongamento', done: false },
        { id: 'st-exe-2', label: 'Elevar frequência cardíaca (mín. 10 min)', done: false },
      ],
      sortOrder: 4,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: null,
      title: 'Leitura Estratégica',
      description:
        'Leia pelo menos 10 páginas por dia de um livro de desenvolvimento pessoal ou técnico (3.650 páginas/ano = ~18 livros).',
      saverType: 'READING',
      fiee: 'INTELECTUAL',
      lifeArea: 'MENTALIDADE',
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: '06:10',
      priority: 'alta',
      targetMetricLabel: 'páginas',
      targetMetricValue: 10,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-rea-1', label: 'Definir intenção antes de abrir o livro', done: false },
        { id: 'st-rea-2', label: 'Extrair 1 ideia prática aplicável hoje', done: false },
      ],
      sortOrder: 5,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: null,
      title: 'Escrever no Diário (Gratidão & Foco)',
      description:
        'Tire pensamentos da cabeça: registre gratidão, vitórias, áreas de melhoria e compromissos claros para evitar o foco negativo na lacuna.',
      saverType: 'SCRIBING',
      fiee: 'INTELECTUAL',
      lifeArea: 'MENTALIDADE',
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '06:30',
      priority: 'essencial',
      targetMetricLabel: 'minutos',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: 'st-scr-1', label: 'Listar 3 gratidões e 2 realizações', done: false },
        { id: 'st-scr-2', label: 'Definir compromisso prioritário de hoje', done: false },
      ],
      sortOrder: 6,
      isDefaultBookTask: true,
      active: true,
    },
  ];
}

export function buildDefaultGoal(userId: string): Omit<GoalLevel10, 'id'> {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 30);
  const isoDate = futureDate.toISOString().slice(0, 10);
  return {
    userId,
    title: 'Consolidar o Desafio de 30 Dias e Energia Nível 10',
    lifeArea: 'SAUDE',
    currentScore: 5,
    targetScore: 10,
    deepWhy:
      'Despertar com clareza e vitalidade antes das 8h para liderar meus projetos com foco e presença real.',
    identityCommitment: 'Sou alguém que cumpre o combinado consigo mesmo, mesmo quando não tem vontade.',
    committedAction: 'Completar os 6 Salvadores de Vida diariamente e registrar no diário.',
    frequencyLabel: 'Diário · 05:30 às 06:35',
    targetDate: isoDate,
    progressPct: 15,
    status: 'active',
  };
}

export function buildDefaultAffirmation(userId: string): Omit<AffirmationItem, 'id'> {
  return {
    userId,
    lifeArea: 'MENTALIDADE',
    whatIWant: 'Construir clareza mental, disciplina inabalável e equilíbrio em todas as áreas da vida.',
    whyIWantIt: 'Porque meu mundo exterior sempre reflete quem eu estou me tornando no meu mundo interior.',
    whoICommitToBe: 'Uma pessoa Nível 10 que escolhe fazer o que é certo, e não apenas o que é fácil.',
    whatICommitToDo: 'Levantar ao primeiro toque, hidratar-me e concluir os Salvadores de Vida antes das 8h.',
    inspiringQuote:
      'Onde você está é resultado de quem você era, mas para onde você vai depende inteiramente de quem escolhe ser.',
    active: true,
  };
}
