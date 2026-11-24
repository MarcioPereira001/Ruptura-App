import type { AffirmationItem, GoalLevel10, MorningTask } from '../types/miracle';

export function buildDefaultBookTasks(
  userId: string,
  starterGoalId: string
): Omit<MorningTask, 'id'>[] {
  return [
    {
      userId,
      goalId: null,
      title: 'Meditação Matinal',
      description:
        'Posicione-se confortavelmente fora da cama, faça 3 ciclos de respiração guiada (inspire 3s, pause 3s, expire 3s) e acompanhe a Meditação Matinal para centrar sua mente antes do dia.',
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
        { id: 'st-sil-1', label: 'Sentar em posição de meditação fora da cama', done: false },
        { id: 'st-sil-2', label: '3 ciclos de respiração 3-3-3s + vídeo guiado', done: false },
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
        'Declare em voz alta com convicção quem você escolheu se tornar, seus objetivos prioritários e as ações diárias que sustentam sua alta performance.',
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
      title: 'Visualização Estratégica',
      description:
        'Simulação mental multissensorial: feche os olhos, veja e sinta a execução disciplinada das suas Metas de Ápice e do seu dia produtivo.',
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
        { id: 'st-vis-1', label: 'Visualizar Metas de Ápice realizadas', done: false },
        { id: 'st-vis-2', label: 'Simular execução da tarefa prioritária do dia', done: false },
      ],
      sortOrder: 3,
      isDefaultBookTask: true,
      active: true,
    },
    {
      userId,
      goalId: null,
      title: 'Ativação Corporal (Exercícios)',
      description:
        'Eleve sua frequência cardíaca logo cedo (mobilidade, corrida, calistenia ou treino rápido) para liberar neurotransmissores de foco e energia.',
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
      title: 'Leitura de Alta Absorção',
      description:
        'Leia pelo menos 10 páginas por dia de uma obra técnica, filosófica ou de desenvolvimento (3.650 páginas/ano = ~18 livros).',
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
      title: 'Registro no Diário (Clareza & Foco)',
      description:
        'Organize a mente no papel: registre motivos de gratidão, avanços reais, pontos de ajuste e o compromisso inegociável do dia.',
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
    title: 'Consolidar a Jornada de 30 Dias e Performance de Ápice',
    lifeArea: 'SAUDE',
    currentScore: 5,
    targetScore: 10,
    deepWhy:
      'Iniciar o dia com clareza mental e energia física antes das 8h para conduzir meus projetos com foco e presença real.',
    identityCommitment: 'Sou alguém que honra seus compromissos diários, acima das desculpas momentâneas.',
    committedAction: 'Completar o Protocolo de Ativação (Mente e Corpo) diariamente e registrar no diário.',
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
    whatIWant: 'Construir clareza mental, disciplina consistente e alta performance sustentável.',
    whyIWantIt: 'Porque a qualidade da minha primeira hora define a direção, a energia e os resultados do meu dia.',
    whoICommitToBe: 'Uma pessoa comprometida com a excelência que age com intenção, foco e constância.',
    whatICommitToDo: 'Despertar no primeiro alarme, hidratar o corpo e executar meu Protocolo de Ativação antes das 8h.',
    inspiringQuote:
      'A disciplina que você pratica em silêncio pela manhã constrói a liberdade que você vive ao longo do dia.',
    active: true,
  };
}
