import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectContextualEvents,
  generateAiCareNotification,
  generateDailyWelcomeMessage,
  isWithinQuietHours,
  type AiCareUserContext,
} from './aiCareEngine';
import { DEFAULT_CARE_PROFILE } from '../utils/miracleRules';

function makeContext(overrides: Partial<AiCareUserContext> = {}): AiCareUserContext {
  return {
    userId: 'u-1',
    fullName: 'Maria Silva',
    careProfile: {
      ...DEFAULT_CARE_PROFILE,
      userNickname: 'Maria',
      userBirthday: '1992-06-15',
      city: 'São Paulo',
      region: 'SP',
      country: 'Brasil',
      lovedOnes: [
        {
          id: 'l-1',
          name: 'Júlia',
          nickname: 'Julinha',
          relationship: 'filha',
          birthday: '2018-09-20',
        },
        {
          id: 'l-2',
          name: 'Mel',
          nickname: 'Mel',
          relationship: 'pet',
          note: 'Cachorrinha carinhosa',
        },
      ],
    },
    streak: 3,
    completedTodayCount: 1,
    totalTasksCount: 6,
    nextPendingTaskTitle: 'Silêncio & Respiração',
    recentJournals: [],
    localIsoDate: '2026-03-13', // Sexta-feira 13
    localHHMM: '09:00',
    localDayOfWeek: 5,
    hoursSinceLastActive: 2,
    ...overrides,
  };
}

test('isWithinQuietHours handles ranges crossing midnight and daytime ranges', () => {
  assert.equal(isWithinQuietHours('23:30', '23:00', '05:30'), true);
  assert.equal(isWithinQuietHours('04:15', '23:00', '05:30'), true);
  assert.equal(isWithinQuietHours('07:00', '23:00', '05:30'), false);
  assert.equal(isWithinQuietHours('14:00', '13:00', '15:00'), true);
  assert.equal(isWithinQuietHours('16:00', '13:00', '15:00'), false);
});

test('detectContextualEvents detects Friday the 13th, user birthday, and loved one birthday', () => {
  const fri13 = detectContextualEvents(makeContext({ localIsoDate: '2026-03-13', localDayOfWeek: 5 }));
  assert.equal(fri13.isFriday13, true);

  const userBday = detectContextualEvents(makeContext({ localIsoDate: '2026-06-15', localDayOfWeek: 1 }));
  assert.equal(userBday.isUserBirthday, true);
  assert.equal(userBday.hasBirthday, true);

  const lovedBday = detectContextualEvents(makeContext({ localIsoDate: '2026-09-20', localDayOfWeek: 0 }));
  assert.equal(lovedBday.hasBirthday, true);
  assert.equal(lovedBday.birthdayLovedOne?.nickname, 'Julinha');
});

test('generateAiCareNotification generates contextualized fallback messages for Friday 13, absence, and alarms', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const friMsg = await generateAiCareNotification(makeContext(), 'birthday_or_seasonal');
    assert.match(friMsg.body, /Sexta-feira 13/i);
    assert.match(friMsg.body, /Maria/i);

    const absenceMsg = await generateAiCareNotification(
      makeContext({ localIsoDate: '2026-04-08', localDayOfWeek: 3, hoursSinceLastActive: 36 }),
      'absence_rescue'
    );
    assert.match(absenceMsg.body, /Julinha/i);

    const alarmMsg = await generateAiCareNotification(
      makeContext({
        localIsoDate: '2026-04-08',
        localDayOfWeek: 3,
        alarm: {
          id: 'a-med',
          label: 'Tomar remédio',
          time: '08:00',
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          enabled: true,
          sound: 'pulso_matinal',
          angryPhrase: 'Bora tomar o remédio agora!',
          category: 'medication',
          antiSnoozeEnabled: true,
        },
      }),
      'alarm'
    );
    assert.ok(alarmMsg.angryPhrase && alarmMsg.angryPhrase.includes('Bora tomar o remédio'));
  } finally {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});

test('generateDailyWelcomeMessage ignores stale journals and speaks intimately without exposing astrology/numerology formulas', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const staleJournal = {
      date: '2026-03-01', // 38 dias atrás!
      dominantFeeling: 'Cansaço antigo',
      moodScore: 4,
      energyScore: 4,
      gratitude: 'TEXTO_DIARIO_ANTIGO_NAO_CITAR',
    };

    const horoMsg = await generateDailyWelcomeMessage(
      makeContext({
        localIsoDate: '2026-04-08',
        careProfile: {
          ...DEFAULT_CARE_PROFILE,
          userNickname: 'Julinha',
          userBirthday: '1992-06-15',
          messagePreferences: ['horoscopo_astrologia'],
        },
        recentJournals: [staleJournal],
      })
    );
    assert.ok(horoMsg.message.includes('Julinha'));
    assert.ok(!horoMsg.message.includes('TEXTO_DIARIO_ANTIGO_NAO_CITAR'));
    assert.ok(!/seu signo de/i.test(horoMsg.message));
    assert.ok(!/ontem/i.test(horoMsg.message));

    const numMsg = await generateDailyWelcomeMessage(
      makeContext({
        localIsoDate: '2026-04-08',
        careProfile: {
          ...DEFAULT_CARE_PROFILE,
          userNickname: 'Julinha',
          userBirthday: '1992-06-15',
          messagePreferences: ['numerologia'],
        },
        recentJournals: [staleJournal],
      })
    );
    assert.ok(numMsg.message.includes('Julinha'));
    assert.ok(!/Caminho de Vida|Dia Pessoal|baseado no seu número/i.test(numMsg.message));

    const faithMsg = await generateDailyWelcomeMessage(
      makeContext({
        localIsoDate: '2026-04-08',
        careProfile: {
          ...DEFAULT_CARE_PROFILE,
          userNickname: 'Julinha',
          messagePreferences: ['deus_fe'],
        },
        recentJournals: [staleJournal],
      })
    );
    assert.ok(faithMsg.message.includes('Julinha'));
    assert.ok(!faithMsg.message.includes('TEXTO_DIARIO_ANTIGO_NAO_CITAR'));
  } finally {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});
