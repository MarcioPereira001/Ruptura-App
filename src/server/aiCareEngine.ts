import { GoogleGenAI } from '@google/genai';
import type { CareProfile, DailyMessagePreferenceId, LovedOne, SmartAlarm } from '../types/miracle';
import {
  buildLocalDailyWelcomeMessage,
  selectDailyPreferenceForDate,
} from '../utils/dailyMessageCatalog';

export type CareNotificationTrigger =
  | 'scheduled_reminder'
  | 'pre_alarm_morning'
  | 'alarm'
  | 'spontaneous_care'
  | 'absence_rescue'
  | 'birthday_or_seasonal';

export interface AiCareUserContext {
  userId: string;
  fullName: string;
  careProfile: CareProfile;
  streak: number;
  completedTodayCount: number;
  totalTasksCount: number;
  nextPendingTaskTitle?: string;
  topGoalTitle?: string;
  topGoalProgressPct?: number;
  activeGoalTitles?: string[];
  topAffirmationText?: string;
  identityNotes?: string[];
  recentJournals: Array<{
    date: string;
    dominantFeeling?: string;
    moodScore?: number;
    energyScore?: number;
    gratitude?: string;
    privateDiaryText?: string;
  }>;
  localIsoDate: string; // YYYY-MM-DD
  localHHMM: string; // HH:MM
  localDayOfWeek: number; // 0=Dom .. 6=Sab
  hoursSinceLastActive: number;
  alarm?: SmartAlarm;
}

export interface GeneratedCareNotification {
  title: string;
  body: string;
  angryPhrase?: string;
  source: 'gemini' | 'fallback';
  trigger: CareNotificationTrigger;
  eventTag?: string;
}

const RELATIONSHIP_LABELS: Record<LovedOne['relationship'], string> = {
  filha: 'filha',
  filho: 'filho',
  mae: 'mãe',
  pai: 'pai',
  parceiro: 'parceiro(a)',
  irmao: 'irmão/irmã',
  amigo: 'amigo(a)',
  pet: 'pet',
  outro: 'pessoa querida',
};

export function isGeminiCareConfigured(): boolean {
  return Boolean((process.env.GEMINI_API_KEY || '').trim());
}

export function isWithinQuietHours(hhmm: string, quietStart?: string, quietEnd?: string): boolean {
  if (!quietStart || !quietEnd || !/^\d{2}:\d{2}$/.test(quietStart) || !/^\d{2}:\d{2}$/.test(quietEnd)) {
    return false;
  }
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const current = toMinutes(hhmm);
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);
  if (start === end) return false;
  if (start < end) {
    return current >= start && current < end;
  }
  // Crosses midnight (e.g., 23:00 -> 05:30)
  return current >= start || current < end;
}

function extractMonthDay(dateStr?: string): string | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  const full = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (full) return `${full[2]}-${full[3]}`;
  const md = /^(\d{2})-(\d{2})$/.exec(clean);
  if (md) return `${md[1]}-${md[2]}`;
  return null;
}

function isNthWeekdayOfMonth(year: number, month1Based: number, day: number, weekday: number, nth: number): boolean {
  const dt = new Date(Date.UTC(year, month1Based - 1, day));
  if (dt.getUTCDay() !== weekday) return false;
  const occurrence = Math.floor((day - 1) / 7) + 1;
  return occurrence === nth;
}

export function detectContextualEvents(ctx: AiCareUserContext): {
  events: string[];
  hasBirthday: boolean;
  birthdayLovedOne?: LovedOne;
  isUserBirthday: boolean;
  isFriday13: boolean;
} {
  const events: string[] = [];
  const [yearStr, monthStr, dayStr] = ctx.localIsoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const mmdd = `${monthStr}-${dayStr}`;

  let isUserBirthday = false;
  if (extractMonthDay(ctx.careProfile.userBirthday) === mmdd) {
    isUserBirthday = true;
    events.push('Hoje é o ANIVERSÁRIO do próprio usuário! Parabenize com carinho genuíno e celebre a vida dele(a).');
  }

  let birthdayLovedOne: LovedOne | undefined;
  for (const loved of ctx.careProfile.lovedOnes) {
    if (extractMonthDay(loved.birthday) === mmdd) {
      birthdayLovedOne = loved;
      const callName = loved.nickname || loved.name;
      const rel = RELATIONSHIP_LABELS[loved.relationship] || 'pessoa querida';
      events.push(`Hoje é ANIVERSÁRIO de ${callName} (${rel} do usuário)!`);
    }
  }

  const isFriday13 = ctx.localDayOfWeek === 5 && day === 13;
  if (isFriday13) {
    events.push('Hoje é Sexta-feira 13! Use isso de forma leve e corajosa (ex.: quem assusta o medo hoje é o usuário).');
  }

  const countryLower = (ctx.careProfile.country || 'Brasil').toLowerCase();
  const isBrazil = countryLower.includes('brasil') || countryLower.includes('brazil') || countryLower === 'br';

  if (mmdd === '01-01') events.push('Ano Novo — recomeço gentil sem pressão.');
  if (mmdd === '03-08') events.push('Dia Internacional da Mulher.');
  if (isBrazil && mmdd === '06-12') events.push('Dia dos Namorados no Brasil.');
  if (!isBrazil && mmdd === '02-14') events.push('Valentine\'s Day (Dia dos Namorados).');
  if (mmdd === '07-20') events.push('Dia do Amigo.');
  if (mmdd === '10-12' && isBrazil) events.push('Dia das Crianças no Brasil.');
  if (mmdd === '12-24' || mmdd === '12-25') events.push('Natal — tempo de acolhimento e presença.');
  if (mmdd === '12-31') events.push('Véspera de Ano Novo — celebrar cada sobrevivência e vitória do ano.');
  if (month === 9 && isBrazil) events.push('Setembro Amarelo — mês de valorização da vida e cuidado emocional.');
  if (isNthWeekdayOfMonth(year, 5, day, 0, 2)) events.push('Dia das Mães.');
  if (isBrazil && isNthWeekdayOfMonth(year, 8, day, 0, 2)) events.push('Dia dos Pais no Brasil.');

  if (ctx.localDayOfWeek === 1) {
    events.push('Segunda-feira — começar com um passo pequeno já é vitória.');
  } else if (ctx.localDayOfWeek === 5 && !isFriday13) {
    events.push('Sexta-feira — celebrar que atravessou mais uma semana.');
  } else if (ctx.localDayOfWeek === 0) {
    events.push('Domingo — desacelerar com gentileza e preparar a semana sem cobrança pesada.');
  }

  return {
    events,
    hasBirthday: isUserBirthday || Boolean(birthdayLovedOne),
    birthdayLovedOne,
    isUserBirthday,
    isFriday13,
  };
}

function pickRandom<T>(arr: T[], seedOffset = 0): T {
  const idx = Math.abs(Math.floor(Date.now() / 60000) + seedOffset) % arr.length;
  return arr[idx];
}

function buildFallbackNotification(
  ctx: AiCareUserContext,
  trigger: CareNotificationTrigger
): GeneratedCareNotification {
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(' ')[0] || 'você';
  const detected = detectContextualEvents(ctx);
  const lovedOnes = ctx.careProfile.lovedOnes || [];
  const pets = lovedOnes.filter((l) => l.relationship === 'pet');
  const humans = lovedOnes.filter((l) => l.relationship !== 'pet');
  const randomLoved = lovedOnes.length > 0 ? pickRandom(lovedOnes) : undefined;
  const randomPet = pets.length > 0 ? pickRandom(pets, 3) : undefined;
  const randomHuman = humans.length > 0 ? pickRandom(humans, 5) : undefined;

  if (trigger === 'alarm' && ctx.alarm) {
    const anchor = randomLoved ? randomLoved.nickname || randomLoved.name : null;
    const baseAngry =
      ctx.alarm.angryPhrase?.trim() ||
      (ctx.alarm.category === 'medication'
        ? `Bora tomar o remédio agora, ${callUser}! Cuidar de você não pode ficar pra depois!`
        : `Hey ${callUser}, vamos levantar! Nada de soneca hoje!`);
    const enrichedAngry =
      anchor && !baseAngry.toLowerCase().includes(anchor.toLowerCase())
        ? `${baseAngry} ${anchor} torce por você!`
        : baseAngry;

    return {
      title: `⏰ ${ctx.alarm.label}`,
      body: enrichedAngry,
      angryPhrase: enrichedAngry,
      source: 'fallback',
      trigger,
      eventTag: `alarm:${ctx.alarm.id}`,
    };
  }

  if (detected.isUserBirthday) {
    return {
      title: `🎂 Feliz aniversário, ${callUser}!`,
      body: `Que bom que você chegou até hoje, ${callUser}. O mundo tem mais cor com você aqui — dê a si mesmo(a) um gesto de carinho hoje.`,
      source: 'fallback',
      trigger: 'birthday_or_seasonal',
      eventTag: 'user-birthday',
    };
  }

  if (detected.birthdayLovedOne) {
    const lName = detected.birthdayLovedOne.nickname || detected.birthdayLovedOne.name;
    return {
      title: `🎉 Hoje é dia de ${lName}!`,
      body: `${callUser}, hoje é aniversário de ${lName}. Cuidar da sua energia hoje é o melhor presente que você pode dar para quem você ama.`,
      source: 'fallback',
      trigger: 'birthday_or_seasonal',
      eventTag: `loved-birthday:${detected.birthdayLovedOne.id}`,
    };
  }

  if (detected.isFriday13) {
    return {
      title: `✨ Sexta-feira 13, ${callUser}`,
      body: `Sexta-feira 13, mas quem vai assustar o medo hoje é você, ${callUser}! Coragem — um passo pequeno já muda o dia.`,
      source: 'fallback',
      trigger: 'birthday_or_seasonal',
      eventTag: 'friday-13',
    };
  }

  if (trigger === 'absence_rescue') {
    if (randomHuman) {
      const lName = randomHuman.nickname || randomHuman.name;
      return {
        title: `💛 Sentimos sua falta, ${callUser}`,
        body: `Volte pra sua rotina, ${callUser} — ${lName} agradece ver você se cuidando. Sem culpa pelo tempo fora, só um passinho hoje.`,
        source: 'fallback',
        trigger,
        eventTag: 'absence-human',
      };
    }
    if (randomPet) {
      const pName = randomPet.nickname || randomPet.name;
      return {
        title: `🐾 ${pName} está esperando você bem`,
        body: `Se você está bem, ${pName} também! Aproveite o amor incondicional do seu pet e volte devagar pra sua rotina, ${callUser}.`,
        source: 'fallback',
        trigger,
        eventTag: 'absence-pet',
      };
    }
    return {
      title: `🌅 Sem culpa, só recomeço, ${callUser}`,
      body: `Você sumiu um pouquinho, mas a porta está sempre aberta. Entre por 2 minutinhos hoje e faça só uma pequena ação por você.`,
      source: 'fallback',
      trigger,
      eventTag: 'absence-generic',
    };
  }

  if (trigger === 'spontaneous_care') {
    const options: Array<{ title: string; body: string; tag: string }> = [];
    if (randomPet) {
      const pName = randomPet.nickname || randomPet.name;
      options.push({
        title: `🐾 Um lembrete cheio de carinho`,
        body: `Se você está bem, ${pName} também! Aproveite o amor incondicional do seu pet e viva mais leve hoje, ${callUser}.`,
        tag: 'spontaneous-pet',
      });
    }
    if (randomHuman) {
      const lName = randomHuman.nickname || randomHuman.name;
      options.push({
        title: `💛 Por você e por ${lName}`,
        body: `${callUser}, mesmo nos dias pesados, cada pequeno cuidado seu reflete em ${lName}. Respire fundo e faça 1 passo agora.`,
        tag: 'spontaneous-loved',
      });
    }
    options.push({
      title: `🌿 Pausa gentil para você, ${callUser}`,
      body: ctx.nextPendingTaskTitle
        ? `Que tal tirar 2 minutinhos só para "${ctx.nextPendingTaskTitle}"? Você não precisa fazer tudo perfeito, só estar presente.`
        : `Beba um copo de água, olhe pela janela e lembre: você já venceu 100% dos seus dias difíceis até aqui.`,
      tag: 'spontaneous-gentle',
    });
    const chosen = pickRandom(options, ctx.streak);
    return {
      title: chosen.title,
      body: chosen.body,
      source: 'fallback',
      trigger,
      eventTag: chosen.tag,
    };
  }

  // scheduled_reminder or pre_alarm_morning (uses today's active theme from the user's messagePreferences)
  const freshFallbackJournal = ctx.recentJournals.find(
    (j) => j.date && isoDaysBetween(j.date, ctx.localIsoDate) >= 0 && isoDaysBetween(j.date, ctx.localIsoDate) <= 1
  );
  const dailyWelcome = buildLocalDailyWelcomeMessage({
    firstName: callUser,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    preferences: ctx.careProfile.messagePreferences,
    customBeliefTopic: ctx.careProfile.customBeliefTopic,
    affirmationText: ctx.topAffirmationText,
    topGoalTitle: ctx.topGoalTitle,
    recentGratitude: freshFallbackJournal?.gratitude,
    recentFeeling: freshFallbackJournal?.dominantFeeling,
    recentMoodScore: freshFallbackJournal?.moodScore,
    lovedOneName: randomLoved ? randomLoved.nickname || randomLoved.name : undefined,
    streak: ctx.streak,
  });

  if (trigger === 'pre_alarm_morning') {
    return {
      title: `${dailyWelcome.themeEmoji} Mensagem do Dia · ${dailyWelcome.themeLabel}`,
      body: dailyWelcome.message.slice(0, 180),
      source: 'fallback',
      trigger,
      eventTag: `pre-alarm:${dailyWelcome.preferenceId}`,
    };
  }

  return {
    title: `${dailyWelcome.themeEmoji} Bom dia, ${callUser}!`,
    body: dailyWelcome.message.slice(0, 175),
    source: 'fallback',
    trigger,
    eventTag: `scheduled-daily:${dailyWelcome.preferenceId}`,
  };
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}

export async function generateAiCareNotification(
  ctx: AiCareUserContext,
  trigger: CareNotificationTrigger
): Promise<GeneratedCareNotification> {
  const fallback = buildFallbackNotification(ctx, trigger);
  const client = getGeminiClient();
  if (!client) {
    return fallback;
  }

  const detected = detectContextualEvents(ctx);
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(' ')[0];
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

  const lovedSummary =
    ctx.careProfile.lovedOnes.length > 0
      ? ctx.careProfile.lovedOnes
          .map((l) => {
            const rel = RELATIONSHIP_LABELS[l.relationship] || 'querido(a)';
            const bday = l.birthday ? `, aniversário ${l.birthday}` : '';
            const note = l.note ? `, nota: "${l.note}"` : '';
            return `- ${l.name} (apelido: ${l.nickname || l.name}, vínculo: ${rel}${bday}${note})`;
          })
          .join('\n')
      : 'Nenhum vínculo cadastrado ainda.';

  const freshJournals = ctx.recentJournals.filter(
    (j) => j.date && isoDaysBetween(j.date, ctx.localIsoDate) >= 0 && isoDaysBetween(j.date, ctx.localIsoDate) <= 1
  );

  const journalSummary =
    freshJournals.length > 0
      ? freshJournals
          .slice(0, 2)
          .map(
            (j) =>
              `- [${j.date}] sentimento: ${j.dominantFeeling || 'não informado'}, humor: ${j.moodScore ?? '?'}/10, energia: ${j.energyScore ?? '?'}/10`
          )
          .join('\n')
      : 'Sem entradas de diário nas últimas 24h (NÃO mencione diários antigos como se fossem ontem).';

  const locationStr = [ctx.careProfile.city, ctx.careProfile.region, ctx.careProfile.country]
    .filter(Boolean)
    .join(', ');

  const dailyPref = selectDailyPreferenceForDate({
    preferences: ctx.careProfile.messagePreferences,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    recentMoodScore: freshJournals[0]?.moodScore,
  });

  const zodiacContext = dailyPref.zodiac
    ? `${dailyPref.zodiac.sign} (Elemento ${dailyPref.zodiac.element}, regente ${dailyPref.zodiac.rulingPlanet}, arquétipo: ${dailyPref.zodiac.archetype})`
    : 'data de nascimento não informada';

  const numerologyContext = `Caminho de Vida/Destino: ${dailyPref.numerology.lifePathNumber ?? 'não informado'} | Dia Pessoal hoje: ${dailyPref.numerology.personalDayNumber} (${dailyPref.numerology.personalDayMeaning})${dailyPref.numerology.isPortalDay ? ' · HOJE É DIA PORTAL NUMEROLÓGICO' : ''}`;

  const systemInstruction = `Você é o motor silencioso de sabedoria, fé e cuidado emocional do aplicativo Ruptura.
REGRAS ABSOLUTAS:
1. Escreva sempre em Português do Brasil (pt-BR), com tom humano, caloroso, profundo, natural e sem parecer robótico ou clichê.
2. NUNCA dê sermão pesado, NUNCA gere culpa por atrasos ou ausências, e NUNCA faça diagnóstico médico.
3. FOCO TEMÁTICO EXCLUSIVO DO DIA: O tema ativo de hoje para este usuário é "${dailyPref.preference.label}" (${dailyPref.selectionReason}).
   - Diretriz de conhecimento do tema de hoje: ${dailyPref.preference.aiKnowledgeGuide}
   - NÃO misture vários temas diferentes na mesma mensagem para não confundir o usuário; mantenha 100% de fidelidade ao tema ativo de hoje.
4. Personalize cruzando com inteligência e sutileza:
   - Use o nome/apelido (${callUser}), a essência de personalidade (Signo: ${zodiacContext}; Numerologia: ${numerologyContext}), metas ativas e afirmações para falar de forma íntima (como mentor, destino ou Deus conforme a crença), SEM expor fórmulas ("baseado no seu número X", "como seu signo é Y") e NUNCA cite diários antigos como se fossem de ontem.
5. Mantenha curto para notificação push de celular:
   - "title": máximo 52 caracteres (pode usar 1 emoji coerente com o tema).
   - "body": máximo 165 caracteres, direto ao coração.
   - Se o gatilho for "alarm", inclua também "angryPhrase": uma frase bem-humorada, firme e carinhosa do avatar bravo impedindo o soneca (máx. 130 caracteres).
6. Responda ESTRITAMENTE em JSON válido com as chaves: {"title":"...","body":"...","angryPhrase":"..."} (sem markdown, sem blocos \`\`\`).`;

  const triggerInstructions: Record<CareNotificationTrigger, string> = {
    scheduled_reminder: `Gere a notificação matinal do dia baseada exclusivamente no tema "${dailyPref.preference.label}".`,
    pre_alarm_morning: `Gere a MENSAGEM DO DIA preparatória enviada minutos antes do alarme tocar, fundamentada em "${dailyPref.preference.label}".`,
    alarm: `Gere uma notificação de ALARME para "${ctx.alarm?.label || 'Alarme'}" (categoria: ${ctx.alarm?.category || 'wake'}, frase base: "${ctx.alarm?.angryPhrase || ''}"). Inclua "angryPhrase" personalizada para o avatar bravo anti-soneca.`,
    spontaneous_care:
      `Gere uma notificação ESPONTÂNEA fora de hora inspirada em "${dailyPref.preference.label}" para elevar a energia do usuário, lembrando seus sonhos, afirmações ou quem ele ama.`,
    absence_rescue: `O usuário está há ~${Math.round(ctx.hoursSinceLastActive)} horas sem entrar no app. Chame-o de volta com carinho genuíno, zero culpa, usando "${dailyPref.preference.label}" e uma âncora emocional.`,
    birthday_or_seasonal:
      'Há um evento especial hoje (aniversário ou data sazonal). Crie uma mensagem marcante, corajosa e afetiva usando esse evento.',
  };

  const userPrompt = `GATILHO: ${trigger}
INSTRUÇÃO: ${triggerInstructions[trigger]}

TEMA ATIVO DO DIA (CICLO INTELIGENTE):
- Tema escolhido para hoje: ${dailyPref.preference.emoji} ${dailyPref.preference.label}
- Motivo da seleção hoje: ${dailyPref.selectionReason}
- Crença/livro personalizado adicional do usuário: ${ctx.careProfile.customBeliefTopic || 'nenhum'}

CONTEXTO DO USUÁRIO:
- Nome/Apelido: ${callUser} (completo: ${ctx.fullName})
- Data de nascimento: ${ctx.careProfile.userBirthday || 'não informada'}
- Signo Solar (Horóscopo): ${zodiacContext}
- Perfil Numerológico hoje: ${numerologyContext}
- Localização: ${locationStr || 'Brasil'}
- Data e hora local agora: ${ctx.localIsoDate} às ${ctx.localHHMM}
- Horário inicial desejado de acordar: ${ctx.careProfile.wakeUpStartTime} | Objetivo futuro: ${ctx.careProfile.wakeUpGoalTime}
- Progresso hoje: ${ctx.completedTodayCount}/${ctx.totalTasksCount} práticas (próxima pendente: ${ctx.nextPendingTaskTitle || 'nenhuma'})
- Ofensiva atual: ${ctx.streak} dias | Meta ativa: ${ctx.topGoalTitle ? `${ctx.topGoalTitle} (${ctx.topGoalProgressPct ?? 0}%)` : 'nenhuma'}
- Afirmação pessoal declarada pelo usuário: ${ctx.topAffirmationText || 'não cadastrada'}
- Horas desde o último acesso: ${Math.round(ctx.hoursSinceLastActive)}h

PESSOAS E PETS QUE AMA:
${lovedSummary}

DATAS ESPECIAIS / SAZONAIS HOJE:
${detected.events.length > 0 ? detected.events.join('\n') : 'Dia comum.'}

ÚLTIMOS DIÁRIOS (CONFIDENCIAL — use apenas a sensibilidade emocional, sem citar detalhes invasivos demais na tela bloqueada):
${journalSummary}`;

  try {
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('Gemini request timeout (8000ms)')), 8000);
    });

    const interaction = await Promise.race([
      client.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false,
      }),
      timeoutPromise,
    ]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) return fallback;

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;

    const parsed = JSON.parse(jsonMatch[0]) as {
      title?: unknown;
      body?: unknown;
      angryPhrase?: unknown;
    };

    const title = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 72) : fallback.title;
    const body = typeof parsed.body === 'string' && parsed.body.trim() ? parsed.body.trim().slice(0, 220) : fallback.body;
    const angryPhrase =
      typeof parsed.angryPhrase === 'string' && parsed.angryPhrase.trim()
        ? parsed.angryPhrase.trim().slice(0, 180)
        : fallback.angryPhrase;

    return {
      title,
      body,
      angryPhrase,
      source: 'gemini',
      trigger,
      eventTag: fallback.eventTag,
    };
  } catch (err) {
    console.warn('[AI Care Engine] Gemini fallback activated:', err instanceof Error ? err.message : String(err));
    return fallback;
  }
}

export async function generateDailyVisionPhrase(params: {
  firstName: string;
  streak: number;
  boardTitle: string;
  dreamTitles: string[];
}): Promise<{ phrase: string; source: 'gemini' | 'fallback' }> {
  const { firstName, streak, boardTitle, dreamTitles } = params;
  const fallbackList = [
    `${firstName}, cada manhã vencida aproxima você do estilo de vida que desenhou neste quadro.`,
    `${firstName}, seus sonhos não são distância — são direção. Honre hoje o que você visualiza aqui.`,
    `${firstName}, disciplina silenciosa pela manhã constrói a realidade extraordinária que você vê neste quadro.`,
    `${firstName}, ${streak > 0 ? `com ${streak} dia(s) de ofensiva, ` : ''}você está provando que merece viver cada cena deste quadro.`,
  ];
  const fallbackPhrase = fallbackList[Math.abs(new Date().getUTCDate() + firstName.length) % fallbackList.length];

  const client = getGeminiClient();
  if (!client) return { phrase: fallbackPhrase, source: 'fallback' };

  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const prompt = `Você é o mentor de alta performance do app Ruptura.
Escreva UMA ÚNICA frase de efeito curta, poderosa e emocionalmente inspiradora em Português do Brasil (máximo 140 caracteres, sem aspas, sem hashtags, sem emojis excessivos) para motivar ${firstName} ao abrir seu Quadro de Visualizações ("${boardTitle}").
Sonhos no quadro: ${dreamTitles.length > 0 ? dreamTitles.join(', ') : 'liberdade, propósito, família, conquistas'}.
Ofensiva atual: ${streak} dias.
Retorne APENAS a frase pura.`;

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('Gemini vision phrase timeout (6500ms)')), 6500);
    });
    const interaction = await Promise.race([
      client.interactions.create({
        model,
        input: prompt,
        store: false,
      }),
      timeoutPromise,
    ]);
    const text = (interaction.output_text || '')
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
    if (text.length >= 16) {
      return { phrase: text, source: 'gemini' };
    }
    return { phrase: fallbackPhrase, source: 'fallback' };
  } catch (err) {
    console.warn('[AI Care Engine] Vision phrase fallback:', err instanceof Error ? err.message : String(err));
    return { phrase: fallbackPhrase, source: 'fallback' };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export interface DailyWelcomeMessagePayload {
  message: string;
  themeLabel: string;
  themeEmoji: string;
  selectionReason: string;
  preferenceId: DailyMessagePreferenceId;
  source: 'gemini' | 'fallback';
  date: string;
}

function isoDaysBetween(olderIso: string, newerIso: string): number {
  const a = Date.parse(`${olderIso}T12:00:00Z`);
  const b = Date.parse(`${newerIso}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86_400_000);
}

function selectIntimateVoice(
  preferenceId: DailyMessagePreferenceId,
  todayIso: string,
  hasFaithBelief: boolean
): { personaLabel: string; voiceDirective: string } {
  const dayNum = Number(todayIso.slice(-2)) || 1;
  const mod = dayNum % 3;

  if (preferenceId === 'deus_fe' || (hasFaithBelief && mod === 0 && ['gratidao', 'reflexoes_vida'].includes(preferenceId))) {
    if (dayNum % 2 === 0) {
      return {
        personaLabel: 'Voz Direta de Deus falando ao coração',
        voiceDirective:
          'Fale em 1ª pessoa como a voz amorosa, firme e íntima de Deus falando diretamente com esta pessoa ("Eu tenho visto...", "Eu te chamei..."). Comunique acolhimento profundo misturado com coragem e propósito.',
      };
    }
    return {
      personaLabel: 'Conselheiro Espiritual Íntimo',
      voiceDirective:
        'Fale como um conselheiro espiritual sábio e próximo que conhece as lutas interiores da pessoa e a lembra da presença viva de Deus no dia de hoje.',
    };
  }

  if (
    ['horoscopo_astrologia', 'numerologia', 'lei_atracao_cocriacao', 'fisica_quantica', 'reflexoes_vida'].includes(
      preferenceId
    ) &&
    mod === 1
  ) {
    return {
      personaLabel: 'A Voz do Próprio Destino falando com a pessoa',
      voiceDirective:
        'Fale em 1ª pessoa como se fosse o próprio Destino / Futuro da pessoa conversando intimamente com ela ("Eu sou o caminho que você está construindo...", "Não me faça esperar por medo..."). Profundo, magnético e humano.',
    };
  }

  return {
    personaLabel: 'Mentor, Coach e Conselheiro de Vida Próximo',
    voiceDirective:
      'Fale como um mentor, coach e conselheiro de altíssimo nível que conhece profundamente a personalidade, os sonhos e os pontos cegos desta pessoa. Seja íntimo, lúcido, respeitoso e provocador na medida certa.',
  };
}

export async function generateDailyWelcomeMessage(
  ctx: AiCareUserContext
): Promise<DailyWelcomeMessagePayload> {
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(' ')[0] || 'Praticante';
  const firstLoved = ctx.careProfile.lovedOnes[0];

  // Só considera humor/gratidão de diário como "recente" se for literalmente de HOJE ou ONTEM (<= 1 dia).
  // Diários antigos JAMAIS devem ser tratados como "ontem".
  const freshJournal = ctx.recentJournals.find(
    (j) => j.date && isoDaysBetween(j.date, ctx.localIsoDate) >= 0 && isoDaysBetween(j.date, ctx.localIsoDate) <= 1
  );

  const localBuilt = buildLocalDailyWelcomeMessage({
    firstName: callUser,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    preferences: ctx.careProfile.messagePreferences,
    customBeliefTopic: ctx.careProfile.customBeliefTopic,
    affirmationText: ctx.topAffirmationText,
    topGoalTitle: ctx.topGoalTitle,
    recentGratitude: freshJournal?.gratitude,
    recentFeeling: freshJournal?.dominantFeeling,
    recentMoodScore: freshJournal?.moodScore,
    lovedOneName: firstLoved ? firstLoved.nickname || firstLoved.name : undefined,
    streak: ctx.streak,
  });

  const client = getGeminiClient();
  if (!client) {
    return {
      ...localBuilt,
      source: 'fallback',
      date: ctx.localIsoDate,
    };
  }

  const sel = selectDailyPreferenceForDate({
    preferences: ctx.careProfile.messagePreferences,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    recentMoodScore: freshJournal?.moodScore,
  });

  const hasFaithBelief = (ctx.careProfile.messagePreferences ?? []).includes('deus_fe');
  const voice = selectIntimateVoice(sel.preference.id, ctx.localIsoDate, hasFaithBelief);

  // Apenas em ~15% dos dias (ex.: dia 1, 11, 21 ou aniversário) permite menção sutil ao signo/número.
  const dayOfMonth = Number(ctx.localIsoDate.slice(-2)) || 1;
  const allowRareDirectMention = sel.isSpecialPriorityDay || dayOfMonth === 1 || dayOfMonth === 15;

  const zodiacTraits = sel.zodiac
    ? `Signo ${sel.zodiac.sign} (Elemento ${sel.zodiac.element}, regente ${sel.zodiac.rulingPlanet}) — essência de personalidade: ${sel.zodiac.archetype}`
    : 'data de nascimento não informada';

  const numerologyTraits = `Caminho de Vida ${sel.numerology.lifePathNumber ?? 'não informado'} (${sel.numerology.lifePathMeaning}) | Energia pessoal de hoje: ${sel.numerology.personalDayNumber} (${sel.numerology.personalDayMeaning})${sel.numerology.isPortalDay ? ' [Portal]' : ''}`;

  const goalsDossier =
    ctx.activeGoalTitles && ctx.activeGoalTitles.length > 0
      ? ctx.activeGoalTitles.join(' | ')
      : ctx.topGoalTitle || 'Cumprir o ritual matinal';

  const identityDossier =
    ctx.identityNotes && ctx.identityNotes.length > 0
      ? ctx.identityNotes.join(' | ')
      : ctx.topAffirmationText || 'Evoluir com consistência e propósito';

  const lovedOnesDossier =
    ctx.careProfile.lovedOnes.length > 0
      ? ctx.careProfile.lovedOnes
          .slice(0, 3)
          .map((l) => `${l.nickname || l.name} (${l.relationship})`)
          .join(', ')
      : 'não informado';

  const freshContextLine = freshJournal
    ? `- Pulso emocional atual (registrado nas últimas 24h): sentimento "${freshJournal.dominantFeeling || 'em busca de clareza'}", humor ${freshJournal.moodScore ?? 'não informado'}/10.`
    : '- Pulso emocional atual: não houve registro de diário nas últimas 24h.';

  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const prompt = `Você é a voz íntima que fala com ${callUser} no início desta manhã (${ctx.localIsoDate}).

PERSONA E VOZ DE HOJE:
- Papel: ${voice.personaLabel}
- Diretriz de voz: ${voice.voiceDirective}

FOCO TEMÁTICO & CRENÇAS DO USUÁRIO:
- Tema principal de hoje: "${sel.preference.label}" (${sel.selectionReason})
- Sabedoria deste tema: ${sel.preference.aiKnowledgeGuide}
- Crença/tópico pessoal informado pelo usuário: ${ctx.careProfile.customBeliefTopic || 'nenhum'}

DOSSIÊ CONSOLIDADO DO USUÁRIO (USE PARA CONHECER A ALMA DELE — NÃO CITE COMO FICHA TÉCNICA):
- Nome/Apelido: ${callUser}
- Personalidade profunda (Astrologia Solar pela data de nascimento): ${zodiacTraits}
- Essência & momento do ciclo (Numerologia pela data de nascimento): ${numerologyTraits}
- Metas de vida ativas: ${goalsDossier}
- Afirmações e identidade declarada: ${identityDossier}
- Pessoas importantes na vida dele(a): ${lovedOnesDossier}
- Ofensiva atual no ritual: ${ctx.streak} dias seguidos
${freshContextLine}

REGRAS INEGOCIÁVEIS DE NATURALIDADE E EXCELÊNCIA:
1. PROIBIDO CITAR DIÁRIOS ANTIGOS COMO "ONTEM": NUNCA diga "ontem você escreveu no diário...", "no que você anotou ontem..." ou referencie entradas antigas de diário. Fale para quem ${callUser} É hoje e para o futuro que está construindo.
2. PERSONALIDADE INVISÍVEL (SEM REVELAR A FÓRMULA): Use os traços de personalidade do signo e da numerologia acima para moldar profundamente o tom, os conselhos e a conexão emocional com ${callUser}, mas ${
    allowRareDirectMention
      ? 'se citar o signo ou o momento do ciclo, faça de forma extremamente poética e sutil (jamais escreva "baseado no seu número X" ou "como seu signo é Y").'
      : 'NÃO mencione o nome do signo, nem "Caminho de Vida", nem "Dia Pessoal", nem "baseado no seu número X" ou "segundo sua numerologia". Deixe a pessoa sentir que a mensagem foi feita sob medida para a alma dela sem expor o cálculo!'
  }
3. COMUNICAÇÃO ÍNTIMA E PROFUNDA:
   - Comece tocando diretamente na verdade interior de ${callUser} (sem saudações genéricas de calendário).
   - Traga uma reflexão lúcida ou chacoalhada carinhosa que quebre o piloto automático e converse com a personalidade real dele(a).
   - Feche com um chamado íntimo e forte para agir nesta manhã honrando suas metas e quem escolheu ser.

FORMATO OBRIGATÓRIO:
- Português do Brasil natural, humano e envolvente, com **4 a 6 linhas curtas** (entre 300 e 560 caracteres no total).
- Proibido clichês vazios ("tenha um ótimo dia", "você consegue", "acredite nos seus sonhos").
- NÃO use aspas no início ou no fim, NÃO use markdown (negrito/itálico) e NÃO use hashtags.
- Retorne APENAS o texto puro da mensagem.`;

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(
        () => reject(new Error('Gemini daily welcome timeout (7000ms)')),
        7000
      );
    });
    const interaction = await Promise.race([
      client.interactions.create({
        model,
        input: prompt,
        store: false,
      }),
      timeoutPromise,
    ]);
    const cleanText = (interaction.output_text || '')
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 7)
      .join('\n')
      .trim()
      .slice(0, 680);

    if (cleanText.length >= 24) {
      return {
        ...localBuilt,
        message: cleanText,
        source: 'gemini',
        date: ctx.localIsoDate,
      };
    }
    return {
      ...localBuilt,
      source: 'fallback',
      date: ctx.localIsoDate,
    };
  } catch (err) {
    console.warn(
      '[AI Care Engine] Daily welcome fallback:',
      err instanceof Error ? err.message : String(err)
    );
    return {
      ...localBuilt,
      source: 'fallback',
      date: ctx.localIsoDate,
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export interface WeeklyCoachInsightsResult {
  summaryHeadline: string;
  insights: string[];
  tomorrowMicroAction: string;
  source: 'gemini' | 'fallback';
}

export async function generateWeeklyAiCoachInsights(params: {
  firstName: string;
  streakDays: number;
  topGoalTitle?: string;
  metrics: {
    daysAnalyzed: number;
    completedDays: number;
    consistencyPct: number;
    totalMinutesFocused: number;
    totalPagesRead: number;
    avgMoodWithRoutine: number | null;
    avgMoodWithoutRoutine: number | null;
    roughSleepDays: number;
    bestWeekdayLabel: string | null;
  };
}): Promise<WeeklyCoachInsightsResult> {
  const { firstName, streakDays, topGoalTitle, metrics } = params;

  const fallbackInsights: string[] = [];
  if (metrics.avgMoodWithRoutine !== null && metrics.avgMoodWithoutRoutine !== null) {
    const diff = Number((metrics.avgMoodWithRoutine - metrics.avgMoodWithoutRoutine).toFixed(1));
    fallbackInsights.push(
      diff > 0
        ? `Nos dias em que você fechou a rotina, seu humor médio foi ${metrics.avgMoodWithRoutine}/10 vs ${metrics.avgMoodWithoutRoutine}/10 nos demais dias (+${diff} pontos reais).`
        : `Seu humor médio ficou em ${metrics.avgMoodWithRoutine}/10 nos dias de rotina fechada — manter o ritual estabiliza sua base emocional.`
    );
  } else if (metrics.avgMoodWithRoutine !== null) {
    fallbackInsights.push(
      `Seu humor médio nos dias de protocolo concluído foi ${metrics.avgMoodWithRoutine}/10 — excelente sinal de clareza mental.`
    );
  } else {
    fallbackInsights.push(
      `Você fechou ${metrics.completedDays} dias com ${metrics.totalMinutesFocused} min de foco e ${metrics.totalPagesRead} páginas lidas.`
    );
  }

  if (metrics.roughSleepDays >= 2) {
    fallbackInsights.push(
      `Foram registrados ${metrics.roughSleepDays} dias de sono agitado recentemente. Nos dias pesados, use o Protocolo Express (6 min) para proteger sua ofensiva sem sobrecarga.`
    );
  } else if (metrics.bestWeekdayLabel) {
    fallbackInsights.push(
      `${metrics.bestWeekdayLabel} tem sido seu dia mais forte de execução. Repita o que você faz na véspera desse dia para multiplicar sua consistência.`
    );
  } else {
    fallbackInsights.push(
      `Registrar o Check-in Express (30s) no Diário libera correlações mais precisas entre seu sono, foco e humor.`
    );
  }

  fallbackInsights.push(
    streakDays >= 7
      ? `Com ${streakDays} dias de ofensiva, você já está consolidando o hábito no automático — mantenha o foco na sua meta "${topGoalTitle || 'Protocolo Matinal'}".`
      : `Foque em encadear 3 manhãs seguidas esta semana para acelerar sua evolução de Pet e subir de divisão na Liga Semanal.`
  );

  const fallbackResult: WeeklyCoachInsightsResult = {
    summaryHeadline:
      metrics.consistencyPct >= 70
        ? `Semana de alta consistência (${metrics.consistencyPct}%), ${firstName}!`
        : `Diagnóstico de evolução para destravar sua semana, ${firstName}`,
    insights: fallbackInsights.slice(0, 3),
    tomorrowMicroAction:
      metrics.roughSleepDays >= 2
        ? 'Prepare o ambiente de descanso 20 min mais cedo hoje e deixe o Modo Express (6 min) como plano B amanhã.'
        : 'Deixe seu copo de água e livro prontos hoje à noite para começar a etapa 1 em menos de 60 segundos amanhã.',
    source: 'fallback',
  };

  const client = getGeminiClient();
  if (!client) return fallbackResult;

  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const prompt = `Você é o Coach de Alta Performance do aplicativo Ruptura-App (focado em rotina matinal SAVERS, disciplina leve e psicologia comportamental).
Analise os dados REAIS dos últimos ${metrics.daysAnalyzed} dias de ${firstName}:
- Dias com rotina 100% concluída: ${metrics.completedDays} (${metrics.consistencyPct}%)
- Ofensiva atual: ${streakDays} dias
- Minutos focados acumulados: ${metrics.totalMinutesFocused} min
- Páginas lidas: ${metrics.totalPagesRead}
- Humor médio COM rotina: ${metrics.avgMoodWithRoutine ?? 'sem dados'}/10
- Humor médio SEM rotina: ${metrics.avgMoodWithoutRoutine ?? 'sem dados'}/10
- Dias com sono agitado: ${metrics.roughSleepDays}
- Dia mais consistente: ${metrics.bestWeekdayLabel || 'em construção'}
- Meta principal ativa: ${topGoalTitle || 'Consistência matinal'}

Retorne EXCLUSIVAMENTE um JSON válido (sem markdown, sem \`\`\`json) neste formato exato:
{
  "summaryHeadline": "frase curta de até 80 chars resumindo a semana",
  "insights": [
    "insight 1 citando números reais acima (até 170 chars)",
    "insight 2 identificando padrão ou ponto de atrito (até 170 chars)",
    "insight 3 reforçando identidade e próximo passo (até 170 chars)"
  ],
  "tomorrowMicroAction": "1 micro-ação prática e concreta para amanhã cedo (até 160 chars)"
}`;

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('Gemini weekly insights timeout (8000ms)')), 8000);
    });
    const interaction = await Promise.race([
      client.interactions.create({ model, input: prompt, store: false }),
      timeoutPromise,
    ]);
    const raw = (interaction.output_text || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(raw) as Partial<WeeklyCoachInsightsResult>;
    const cleanInsights = Array.isArray(parsed.insights)
      ? parsed.insights
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 8)
          .slice(0, 3)
          .map((x) => x.trim().slice(0, 220))
      : [];
    if (
      typeof parsed.summaryHeadline === 'string' &&
      parsed.summaryHeadline.trim().length > 4 &&
      cleanInsights.length >= 2 &&
      typeof parsed.tomorrowMicroAction === 'string' &&
      parsed.tomorrowMicroAction.trim().length > 8
    ) {
      return {
        summaryHeadline: parsed.summaryHeadline.trim().slice(0, 110),
        insights: cleanInsights,
        tomorrowMicroAction: parsed.tomorrowMicroAction.trim().slice(0, 200),
        source: 'gemini',
      };
    }
    return fallbackResult;
  } catch (err) {
    console.warn('[AI Coach] Weekly insights fallback:', err instanceof Error ? err.message : String(err));
    return fallbackResult;
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export interface GeneratedAffirmationResult {
  whatIWant: string;
  whyIWantIt: string;
  whoICommitToBe: string;
  whatICommitToDo: string;
  inspiringQuote: string;
  source: 'gemini' | 'fallback';
}

export async function generateAiAffirmationFromGoal(params: {
  firstName: string;
  lifeAreaLabel: string;
  goalTitle: string;
  deepWhy?: string;
  identityCommitment?: string;
}): Promise<GeneratedAffirmationResult> {
  const { firstName, lifeAreaLabel, goalTitle, deepWhy, identityCommitment } = params;
  const cleanGoal = goalTitle.trim() || `evoluir em ${lifeAreaLabel}`;
  const cleanWhy = deepWhy?.trim() || `construir uma vida com mais clareza, energia e liberdade em ${lifeAreaLabel}`;

  const fallback: GeneratedAffirmationResult = {
    whatIWant: `Eu realizo "${cleanGoal}" com consistência, clareza e excelência todos os dias.`,
    whyIWantIt: `Porque ${cleanWhy.charAt(0).toLowerCase()}${cleanWhy.slice(1)}.`,
    whoICommitToBe:
      identityCommitment?.trim() ||
      `Eu me comprometo a ser a versão disciplinada, presente e confiante de ${firstName} que honra a própria palavra.`,
    whatICommitToDo: `Eu ajo todos os dias com pelo menos 1 bloco focado nesta meta logo após meu Protocolo Matinal, sem negociar com desculpas.`,
    inspiringQuote: 'A disciplina diária transforma o que parecia distante na sua nova identidade.',
    source: 'fallback',
  };

  const client = getGeminiClient();
  if (!client) return fallback;

  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const prompt = `Você é especialista em Afirmações Estruturadas de Identidade (método Hal Elrod / Miracle Morning).
Crie uma afirmação poderosa em 1ª pessoa (Português do Brasil) para ${firstName}:
- Área da Vida: ${lifeAreaLabel}
- Meta de Ápice: ${cleanGoal}
- Porquê Profundo: ${cleanWhy}
- Identidade Desejada: ${identityCommitment?.trim() || 'disciplinada, consistente e realizadora'}

Retorne EXCLUSIVAMENTE um JSON válido (sem markdown, sem \`\`\`json):
{
  "whatIWant": "O que eu quero de verdade (1ª pessoa, presente, até 160 chars)",
  "whyIWantIt": "Por que isso importa profundamente para mim (até 160 chars)",
  "whoICommitToBe": "Quem eu me comprometo a ser para merecer isso (até 160 chars)",
  "whatICommitToDo": "Ação diária concreta que me comprometo a fazer (até 160 chars)",
  "inspiringQuote": "1 frase curta marcante de impacto (até 110 chars)"
}`;

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('Gemini affirmation timeout (7500ms)')), 7500);
    });
    const interaction = await Promise.race([
      client.interactions.create({ model, input: prompt, store: false }),
      timeoutPromise,
    ]);
    const raw = (interaction.output_text || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(raw) as Partial<GeneratedAffirmationResult>;
    if (
      typeof parsed.whatIWant === 'string' &&
      parsed.whatIWant.trim().length > 5 &&
      typeof parsed.whyIWantIt === 'string' &&
      parsed.whyIWantIt.trim().length > 5 &&
      typeof parsed.whoICommitToBe === 'string' &&
      parsed.whoICommitToBe.trim().length > 5 &&
      typeof parsed.whatICommitToDo === 'string' &&
      parsed.whatICommitToDo.trim().length > 5
    ) {
      return {
        whatIWant: parsed.whatIWant.trim().slice(0, 220),
        whyIWantIt: parsed.whyIWantIt.trim().slice(0, 220),
        whoICommitToBe: parsed.whoICommitToBe.trim().slice(0, 220),
        whatICommitToDo: parsed.whatICommitToDo.trim().slice(0, 220),
        inspiringQuote: (parsed.inspiringQuote || fallback.inspiringQuote).trim().slice(0, 140),
        source: 'gemini',
      };
    }
    return fallback;
  } catch (err) {
    console.warn('[AI Coach] Affirmation fallback:', err instanceof Error ? err.message : String(err));
    return fallback;
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
