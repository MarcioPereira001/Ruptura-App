import { GoogleGenAI } from '@google/genai';
import type { CareProfile, LovedOne, SmartAlarm } from '../types/miracle';

export type CareNotificationTrigger =
  | 'scheduled_reminder'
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

  // scheduled_reminder
  const anchorText = randomLoved
    ? `Lembre-se de ${randomLoved.nickname || randomLoved.name} e do carinho que merece sentir por si mesmo(a).`
    : `Seu objetivo de acordar às ${ctx.careProfile.wakeUpGoalTime} começa com gentileza às ${ctx.careProfile.wakeUpStartTime}.`;

  return {
    title: `☀️ Bom dia, ${callUser}!`,
    body: ctx.nextPendingTaskTitle
      ? `Comece leve por "${ctx.nextPendingTaskTitle}". ${anchorText}`
      : `Seu Ritual Matinal está pronto para acolher o seu dia. ${anchorText}`,
    source: 'fallback',
    trigger,
    eventTag: 'scheduled-daily',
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

  const journalSummary =
    ctx.recentJournals.length > 0
      ? ctx.recentJournals
          .slice(0, 3)
          .map(
            (j) =>
              `- [${j.date}] sentimento: ${j.dominantFeeling || 'não informado'}, humor: ${j.moodScore ?? '?'}/10, energia: ${j.energyScore ?? '?'}/10, gratidão: "${(j.gratitude || '').slice(0, 120)}"`
          )
          .join('\n')
      : 'Sem entradas recentes no diário.';

  const locationStr = [ctx.careProfile.city, ctx.careProfile.region, ctx.careProfile.country]
    .filter(Boolean)
    .join(', ');

  const systemInstruction = `Você é o motor silencioso de cuidado emocional do aplicativo Ruptura, criado para apoiar pessoas que podem estar enfrentando depressão, desânimo ou dificuldade de manter a rotina.
REGRAS ABSOLUTAS:
1. Escreva sempre em Português do Brasil (pt-BR), com tom humano, caloroso, acolhedor, natural e sem parecer robótico ou clichê.
2. NUNCA dê sermão pesado, NUNCA gere culpa por atrasos ou ausências, e NUNCA faça diagnóstico médico.
3. Use naturalmente os nomes/apelidos reais de quem o usuário ama (filhos, pets, família, amigos), a data sazonal local ou o contexto recente do diário quando fizer sentido — sem forçar tudo de uma vez (escolha 1 gancho emocional forte por mensagem).
4. Mantenha curto para notificação push de celular:
   - "title": máximo 52 caracteres (pode usar 1 emoji suave).
   - "body": máximo 155 caracteres, direto ao coração.
   - Se o gatilho for "alarm", inclua também "angryPhrase": uma frase bem-humorada, firme e carinhosa do avatar bravo impedindo o soneca (máx. 130 caracteres, ex: "Hey Maria, vamos levantar! A Julinha conta com você hoje!" ou "Bora tomar o remédio agora! Cuide de você!").
5. Responda ESTRITAMENTE em JSON válido com as chaves: {"title":"...","body":"...","angryPhrase":"..."} (sem markdown, sem blocos \`\`\`).`;

  const triggerInstructions: Record<CareNotificationTrigger, string> = {
    scheduled_reminder: 'Gere uma notificação acolhedora para o horário de rotina matinal do usuário.',
    alarm: `Gere uma notificação de ALARME para "${ctx.alarm?.label || 'Alarme'}" (categoria: ${ctx.alarm?.category || 'wake'}, frase base: "${ctx.alarm?.angryPhrase || ''}"). Inclua "angryPhrase" personalizada para o avatar bravo anti-soneca.`,
    spontaneous_care:
      'Gere uma notificação ESPONTÂNEA fora de hora para dar um abraço em forma de texto, lembrar alguém/pet que o usuário ama ou celebrar uma data sazonal.',
    absence_rescue: `O usuário está há ~${Math.round(ctx.hoursSinceLastActive)} horas sem entrar no app. Chame-o de volta com carinho genuíno, zero culpa, usando uma âncora emocional (quem ama ou pet).`,
    birthday_or_seasonal:
      'Há um evento especial hoje (aniversário ou data sazonal). Crie uma mensagem marcante, corajosa e afetiva usando esse evento.',
  };

  const userPrompt = `GATILHO: ${trigger}
INSTRUÇÃO: ${triggerInstructions[trigger]}

CONTEXTO DO USUÁRIO:
- Nome/Apelido: ${callUser} (completo: ${ctx.fullName})
- Aniversário do usuário: ${ctx.careProfile.userBirthday || 'não informado'}
- Localização: ${locationStr || 'Brasil'}
- Data e hora local agora: ${ctx.localIsoDate} às ${ctx.localHHMM}
- Horário inicial desejado de acordar: ${ctx.careProfile.wakeUpStartTime} | Objetivo futuro: ${ctx.careProfile.wakeUpGoalTime}
- Progresso hoje: ${ctx.completedTodayCount}/${ctx.totalTasksCount} práticas (próxima pendente: ${ctx.nextPendingTaskTitle || 'nenhuma'})
- Ofensiva atual: ${ctx.streak} dias | Meta ativa: ${ctx.topGoalTitle ? `${ctx.topGoalTitle} (${ctx.topGoalProgressPct ?? 0}%)` : 'nenhuma'}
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
