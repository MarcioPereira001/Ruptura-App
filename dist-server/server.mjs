// server.ts
import "dotenv/config";
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import http from "node:http";
import path2 from "node:path";
import express from "express";
import * as webpush from "web-push";
import { WebSocket, WebSocketServer } from "ws";

// src/utils/dailyMessageCatalog.ts
var CARE_SETUP_CURRENT_VERSION = 2;
var DEFAULT_MESSAGE_PREFERENCES = [
  "gratidao",
  "reflexoes_vida",
  "autoajuda_desenvolvimento"
];
var DAILY_MESSAGE_PREFERENCES = [
  // GRUPO 1: FÉ, DEUS & ESPIRITUALIDADE
  {
    id: "deus_fe",
    groupId: "espiritualidade_fe",
    label: "Deus, F\xE9 & Provid\xEAncia Divina",
    shortLabel: "Deus & F\xE9",
    emoji: "\u{1F64C}",
    subtitle: "Confian\xE7a em Deus, gra\xE7a, salmos, prov\xE9rbios de sabedoria e prop\xF3sito sagrado.",
    unifiedTerms: "Inclui: F\xE9 Crist\xE3, Devocional, Ora\xE7\xE3o, Gra\xE7a Divina",
    aiKnowledgeGuide: "Inspire-se na f\xE9 em Deus, na sabedoria b\xEDblica (Salmos, Prov\xE9rbios, Evangelhos) com tom acolhedor, esperan\xE7oso e fortalecedor, lembrando que o usu\xE1rio n\xE3o caminha sozinho e que Deus renova suas for\xE7as a cada manh\xE3."
  },
  {
    id: "espiritismo",
    groupId: "espiritualidade_fe",
    label: "Espiritismo & Reforma \xCDntima",
    shortLabel: "Espiritismo",
    emoji: "\u{1F54A}\uFE0F",
    subtitle: "Evolu\xE7\xE3o espiritual, sintonia elevada, amparo dos bons esp\xEDritos e caridade.",
    unifiedTerms: "Inclui: Doutrina Esp\xEDrita, Kardecismo, Evangelho no Lar, Sintonia",
    aiKnowledgeGuide: "Use os princ\xEDpios da Doutrina Esp\xEDrita (reforma \xEDntima, sintonia vibrat\xF3ria, amparo dos mentores e amigos espirituais, paci\xEAncia, trabalho no bem e evolu\xE7\xE3o da alma) com serenidade e luz."
  },
  {
    id: "budismo_zen",
    groupId: "espiritualidade_fe",
    label: "Budismo, Zen & Mindfulness",
    shortLabel: "Budismo & Zen",
    emoji: "\u{1FAB7}",
    subtitle: "Aten\xE7\xE3o plena no agora, compaix\xE3o, desapego da ansiedade e serenidade.",
    unifiedTerms: "Inclui: Medita\xE7\xE3o Zen, Tao\xEDsmo, Presen\xE7a Plena, Desapego",
    aiKnowledgeGuide: "Traga a sabedoria contemplativa do Budismo e do Zen: respira\xE7\xE3o consciente, imperman\xEAncia, compaix\xE3o consigo mesmo, mente de principiante e paz no momento presente."
  },
  {
    id: "matriz_africana_natureza",
    groupId: "espiritualidade_fe",
    label: "Sabedoria Ancestral, Umbanda & Natureza",
    shortLabel: "Ancestralidade & Ax\xE9",
    emoji: "\u{1F33F}",
    subtitle: "For\xE7a dos elementos da natureza, ancestralidade, ax\xE9, caminhos abertos e prote\xE7\xE3o.",
    unifiedTerms: "Inclui: Umbanda, Candombl\xE9, Xamanismo, For\xE7as da Natureza",
    aiKnowledgeGuide: "Honre a sabedoria ancestral e as for\xE7as vivas da natureza (\xE1guas que limpam, ventos que renovam, terra que firma, fogo que transforma), desejando caminhos abertos, firmeza e prote\xE7\xE3o espiritual."
  },
  {
    id: "judaismo_cabala",
    groupId: "espiritualidade_fe",
    label: "Sabedoria Judaica & Cabala",
    shortLabel: "Juda\xEDsmo & Cabala",
    emoji: "\u{1F54E}",
    subtitle: "Luz interior, restri\xE7\xE3o do ego, prop\xF3sito elevado e b\xEAn\xE7\xE3os na a\xE7\xE3o di\xE1ria.",
    unifiedTerms: "Inclui: Cabala, Tikkun Olam, Sabedoria Hebraica",
    aiKnowledgeGuide: "Use princ\xEDpios da sabedoria judaica e cabal\xEDstica: revelar a Luz atrav\xE9s da a\xE7\xE3o proativa, transformar desafios em vasos de b\xEAn\xE7\xE3o e agir com inten\xE7\xE3o sagrada (Kavan\xE1)."
  },
  // GRUPO 2: UNIVERSO, ENERGIA, ASTROS & COCRIAÇÃO
  {
    id: "lei_atracao_cocriacao",
    groupId: "universo_energia_astros",
    label: "Lei da Atra\xE7\xE3o & Co-Cria\xE7\xE3o Consciente",
    shortLabel: "Lei da Atra\xE7\xE3o & Co-Cria\xE7\xE3o",
    emoji: "\u{1F9F2}",
    subtitle: "Alinhamento de pensamento, sentimento e a\xE7\xE3o para manifestar seus sonhos.",
    unifiedTerms: "Unifica: Lei da Atra\xE7\xE3o, Co-Cria\xE7\xE3o, Manifesta\xE7\xE3o, Lei da Suposi\xE7\xE3o, Ho\u2019oponopono",
    aiKnowledgeGuide: "Aplique os princ\xEDpios da Lei da Atra\xE7\xE3o e da Co-Cria\xE7\xE3o Consciente (Neville Goddard, Abraham Hicks): sentir o desejo j\xE1 realizado no presente, alinhar frequ\xEAncia emocional com a\xE7\xE3o inspirada e limpar cren\xE7as limitantes."
  },
  {
    id: "fisica_quantica",
    groupId: "universo_energia_astros",
    label: "F\xEDsica Qu\xE2ntica & Campo Vibracional",
    shortLabel: "F\xEDsica Qu\xE2ntica",
    emoji: "\u269B\uFE0F",
    subtitle: "O efeito do observador consciente, frequ\xEAncia energ\xE9tica e salto de possibilidades.",
    unifiedTerms: "Unifica: Salto Qu\xE2ntico, Frequ\xEAncia Vibracional, Campo de Potencialidades",
    aiKnowledgeGuide: "Conecte met\xE1foras da F\xEDsica Qu\xE2ntica aplicada \xE0 consci\xEAncia (efeito observador, colapso da fun\xE7\xE3o de onda atrav\xE9s do foco intencional, coer\xEAncia card\xEDaca e cerebral de Joe Dispenza) para inspirar mudan\xE7a de estado interno."
  },
  {
    id: "horoscopo_astrologia",
    groupId: "universo_energia_astros",
    label: "Hor\xF3scopo & Astrologia Solar",
    shortLabel: "Hor\xF3scopo",
    emoji: "\u2648",
    subtitle: "Leitura personalizada pelo seu signo solar (data de nascimento) e energia do c\xE9u do dia.",
    unifiedTerms: "Inclui: Signo Solar, Elementos (Fogo, Terra, Ar, \xC1gua), Ciclos Planet\xE1rios",
    aiKnowledgeGuide: 'Incorpore de forma org\xE2nica e quase invis\xEDvel os tra\xE7os de personalidade do Signo Solar real do usu\xE1rio (pela data de nascimento) e a energia do momento para falar intimamente com a alma dele, como um mentor ou a voz do destino. Evite f\xF3rmulas rob\xF3ticas como "como seu signo \xE9 X".'
  },
  {
    id: "numerologia",
    groupId: "universo_energia_astros",
    label: "Numerologia Pitag\xF3rica (Destino & Dia Pessoal)",
    shortLabel: "Numerologia",
    emoji: "\u{1F522}",
    subtitle: "Vibra\xE7\xE3o matem\xE1tica da sua data de nascimento somada \xE0 energia num\xE9rica de hoje.",
    unifiedTerms: "Inclui: N\xFAmero de Destino, Ano Pessoal, Dia Pessoal, Portais Num\xE9ricos",
    aiKnowledgeGuide: 'Absorva silenciosamente o perfil de personalidade e a vibra\xE7\xE3o do Caminho de Vida e do Dia Pessoal do usu\xE1rio para dar um conselho \xEDntimo, cir\xFArgico e humano. N\xC3O revele a f\xF3rmula ("baseado no seu n\xFAmero X", "seu dia pessoal \xE9 Y"); deixe a sabedoria transparecer naturalmente no conselho.'
  },
  // GRUPO 3: FILOSOFIA, MENTE, GRATIDÃO & REFLEXÕES
  {
    id: "gratidao",
    groupId: "filosofia_mente_gratidao",
    label: "Gratid\xE3o Profunda & Aprecia\xE7\xE3o",
    shortLabel: "Gratid\xE3o",
    emoji: "\u{1F49B}",
    subtitle: "Reconhecer as d\xE1divas da vida, quem voc\xEA ama e a riqueza do caminho j\xE1 percorrido.",
    unifiedTerms: "Inclui: Di\xE1rio da Gratid\xE3o, Contentamento Ativo, B\xEAn\xE7\xE3os do Dia",
    aiKnowledgeGuide: "Desperte um estado genu\xEDno de gratid\xE3o profunda pela vida, pela sa\xFAde, pelos v\xEDnculos que o usu\xE1rio ama e pelas pequenas vit\xF3rias registradas no di\xE1rio dele."
  },
  {
    id: "reflexoes_vida",
    groupId: "filosofia_mente_gratidao",
    label: "Reflex\xF5es de Vida & Sabedoria Pr\xE1tica",
    shortLabel: "Reflex\xF5es",
    emoji: "\u{1F305}",
    subtitle: "Pensamentos profundos sobre tempo, escolhas, coragem, ess\xEAncia e sentido da vida.",
    unifiedTerms: "Inclui: Filosofia de Vida, Autoconhecimento, Prop\xF3sito",
    aiKnowledgeGuide: "Proponha uma reflex\xE3o existencial luminosa, po\xE9tica e profunda sobre o valor do hoje, a coragem de ser aut\xEAntico e a constru\xE7\xE3o de uma vida com significado."
  },
  {
    id: "estoicismo",
    groupId: "filosofia_mente_gratidao",
    label: "Estoicismo (Marco Aur\xE9lio, S\xEAneca, Epicteto)",
    shortLabel: "Estoicismo",
    emoji: "\u{1F3DB}\uFE0F",
    subtitle: "Foco no que est\xE1 sob seu controle, Amor Fati, disciplina serena e fortaleza interior.",
    unifiedTerms: "Inclui: Filosofia Estoica, Amor Fati, Memento Mori, Virtude",
    aiKnowledgeGuide: "Aplique os ensinamentos cl\xE1ssicos do Estoicismo (Medita\xE7\xF5es de Marco Aur\xE9lio, Cartas de S\xEAneca, Manual de Epicteto): dicotomia do controle, Amor Fati, dom\xEDnio sobre as pr\xF3prias rea\xE7\xF5es e a\xE7\xE3o virtuosa imediata."
  },
  {
    id: "psicologia_positiva",
    groupId: "filosofia_mente_gratidao",
    label: "Psicologia Positiva & Sa\xFAde Emocional",
    shortLabel: "Psicologia Positiva",
    emoji: "\u{1F9E0}",
    subtitle: "Autocompaix\xE3o, regula\xE7\xE3o emocional, florescimento humano e di\xE1logo interno saud\xE1vel.",
    unifiedTerms: "Inclui: Terapia Cognitiva, Intelig\xEAncia Emocional, Autocompaix\xE3o",
    aiKnowledgeGuide: "Use princ\xEDpios validados da Psicologia Positiva (Martin Seligman, Kristin Neff): autocompaix\xE3o, reestrutura\xE7\xE3o gentil de pensamentos autocr\xEDticos, foco nas for\xE7as de car\xE1ter e pequenos passos comportamentais."
  },
  // GRUPO 4: CIÊNCIA, LIVROS, AUTOAJUDA & ALTA PERFORMANCE
  {
    id: "ciencia_neurociencia",
    groupId: "ciencia_livros_performance",
    label: "Ci\xEAncia, Neuroci\xEAncia & Biologia do H\xE1bito",
    shortLabel: "Ci\xEAncia & Neuroci\xEAncia",
    emoji: "\u{1F9EC}",
    subtitle: "Como seu c\xE9rebro, dopamina, luz solar e neuroplasticidade trabalham a seu favor.",
    unifiedTerms: "Inclui: Neuroci\xEAncia, Ciclo Circadiano, Dopamina, Psicologia Comportamental",
    aiKnowledgeGuide: "Traga uma explica\xE7\xE3o cient\xEDfica fascinante e pr\xE1tica (neuroplasticidade, regula\xE7\xE3o de dopamina, cortisol matinal, consolida\xE7\xE3o sin\xE1ptica na repeti\xE7\xE3o de h\xE1bitos) mostrando como o c\xE9rebro do usu\xE1rio est\xE1 se fortalecendo."
  },
  {
    id: "autoajuda_desenvolvimento",
    groupId: "ciencia_livros_performance",
    label: "Autoajuda & Desenvolvimento Pessoal",
    shortLabel: "Autoajuda",
    emoji: "\u{1F680}",
    subtitle: "Protagonismo, supera\xE7\xE3o da procrastina\xE7\xE3o, autoconfian\xE7a e evolu\xE7\xE3o cont\xEDnua.",
    unifiedTerms: "Inclui: Mentalidade de Crescimento (Growth Mindset), Supera\xE7\xE3o, Disciplina",
    aiKnowledgeGuide: "Entregue uma mensagem vibrante de desenvolvimento pessoal e protagonismo: vencer a in\xE9rcia dos primeiros 5 segundos, honrar a palavra dada a si mesmo e celebrar o progresso constante."
  },
  {
    id: "livros_sabedoria",
    groupId: "ciencia_livros_performance",
    label: "Grandes Livros & Mentores da Humanidade",
    shortLabel: "Livros & Sabedoria",
    emoji: "\u{1F4DA}",
    subtitle: "Sabedoria de grandes pensadores, psicologia comportamental e cl\xE1ssicos.",
    unifiedTerms: "Inclui: Literatura de Sabedoria, Grandes Autores, Filosofia Pr\xE1tica",
    aiKnowledgeGuide: "Cite ou destile uma grande li\xE7\xE3o pr\xE1tica de grandes pensadores cl\xE1ssicos e modernos sobre disciplina, sentido e evolu\xE7\xE3o (como S\xEAneca, Marco Aur\xE9lio, Viktor Frankl e psicologia comportamental)."
  },
  {
    id: "atividades_fisicas",
    groupId: "ciencia_livros_performance",
    label: "Atividades F\xEDsicas, Corpo & Vitalidade",
    shortLabel: "Atividades F\xEDsicas",
    emoji: "\u{1F4AA}",
    subtitle: "Movimento como rem\xE9dio, energia corporal, sa\xFAde cardiovascular e disposi\xE7\xE3o.",
    unifiedTerms: "Inclui: Esporte, Treino, Movimento Matinal, Longevidade Ativa",
    aiKnowledgeGuide: "Inspire o usu\xE1rio a honrar o pr\xF3prio corpo atrav\xE9s do movimento f\xEDsico, destacando a libera\xE7\xE3o de endorfinas, miocinas, postura de vit\xF3ria e a conex\xE3o direta entre corpo ativo e mente clara."
  },
  {
    id: "lideranca_prosperidade",
    groupId: "ciencia_livros_performance",
    label: "Prosperidade, Carreira & Realiza\xE7\xE3o",
    shortLabel: "Prosperidade & Metas",
    emoji: "\u{1F451}",
    subtitle: "Mentalidade de abund\xE2ncia, foco em metas de \xE1pice, execu\xE7\xE3o e colheita.",
    unifiedTerms: "Inclui: Educa\xE7\xE3o Financeira, Lideran\xE7a, Alta Performance Profissional",
    aiKnowledgeGuide: "Foque em vis\xE3o de longo prazo, execu\xE7\xE3o disciplinada das metas de \xE1pice do usu\xE1rio, constru\xE7\xE3o de valor real e mentalidade de prosperidade com \xE9tica e consist\xEAncia."
  }
];
var VALID_PREF_IDS = new Set(
  DAILY_MESSAGE_PREFERENCES.map((p) => p.id)
);
function normalizeDailyMessagePreferences(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_MESSAGE_PREFERENCES];
  const valid = Array.from(
    new Set(
      raw.filter(
        (id) => typeof id === "string" && VALID_PREF_IDS.has(id)
      )
    )
  );
  return valid.length > 0 ? valid : [...DEFAULT_MESSAGE_PREFERENCES];
}
function computeZodiacSign(birthday) {
  if (!birthday) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday.trim()) || /^(\d{2})-(\d{2})$/.exec(birthday.trim());
  if (!match) return null;
  const month = Number(match.length === 4 ? match[2] : match[1]);
  const day = Number(match.length === 4 ? match[3] : match[2]);
  if (!month || !day || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const md = month * 100 + day;
  if (md >= 321 && md <= 419) {
    return { sign: "\xC1ries", element: "Fogo", rulingPlanet: "Marte", archetype: "coragem pioneira e iniciativa" };
  }
  if (md >= 420 && md <= 520) {
    return { sign: "Touro", element: "Terra", rulingPlanet: "V\xEAnus", archetype: "const\xE2ncia, realiza\xE7\xE3o material e prazer sereno" };
  }
  if (md >= 521 && md <= 620) {
    return { sign: "G\xEAmeos", element: "Ar", rulingPlanet: "Merc\xFArio", archetype: "curiosidade brilhante, comunica\xE7\xE3o e adaptabilidade" };
  }
  if (md >= 621 && md <= 722) {
    return { sign: "C\xE2ncer", element: "\xC1gua", rulingPlanet: "Lua", archetype: "intui\xE7\xE3o profunda, prote\xE7\xE3o aos v\xEDnculos e mem\xF3ria afetiva" };
  }
  if (md >= 723 && md <= 822) {
    return { sign: "Le\xE3o", element: "Fogo", rulingPlanet: "Sol", archetype: "magnetismo, generosidade real e express\xE3o aut\xEAntica" };
  }
  if (md >= 823 && md <= 922) {
    return { sign: "Virgem", element: "Terra", rulingPlanet: "Merc\xFArio", archetype: "maestria nos detalhes, aprimoramento di\xE1rio e clareza" };
  }
  if (md >= 923 && md <= 1022) {
    return { sign: "Libra", element: "Ar", rulingPlanet: "V\xEAnus", archetype: "harmonia, diplomacia, beleza e justi\xE7a" };
  }
  if (md >= 1023 && md <= 1121) {
    return { sign: "Escorpi\xE3o", element: "\xC1gua", rulingPlanet: "Plut\xE3o", archetype: "transmuta\xE7\xE3o profunda, intensidade e renascimento" };
  }
  if (md >= 1122 && md <= 1221) {
    return { sign: "Sagit\xE1rio", element: "Fogo", rulingPlanet: "J\xFApiter", archetype: "expans\xE3o de horizontes, f\xE9 otimista e sabedoria" };
  }
  if (md >= 1222 || md <= 119) {
    return { sign: "Capric\xF3rnio", element: "Terra", rulingPlanet: "Saturno", archetype: "ambi\xE7\xE3o estruturada, disciplina mestra e legado" };
  }
  if (md >= 120 && md <= 218) {
    return { sign: "Aqu\xE1rio", element: "Ar", rulingPlanet: "Urano", archetype: "vis\xE3o de futuro, originalidade e liberdade" };
  }
  return { sign: "Peixes", element: "\xC1gua", rulingPlanet: "Netuno", archetype: "sensibilidade espiritual, imagina\xE7\xE3o criadora e empatia" };
}
function reduceToNumerologyNumber(n, keepMaster = true) {
  let curr = Math.abs(Math.floor(n));
  while (curr > 9) {
    if (keepMaster && (curr === 11 || curr === 22 || curr === 33)) {
      return curr;
    }
    curr = String(curr).split("").reduce((acc, d) => acc + Number(d || 0), 0);
  }
  return curr || 1;
}
var NUMEROLOGY_MEANINGS = {
  1: "Iniciativa, lideran\xE7a, novos come\xE7os e independ\xEAncia criativa",
  2: "Harmonia, parcerias, paci\xEAncia diplom\xE1tica e sensibilidade",
  3: "Express\xE3o, comunica\xE7\xE3o luminosa, entusiasmo e criatividade",
  4: "Estrutura s\xF3lida, disciplina pr\xE1tica, organiza\xE7\xE3o e constru\xE7\xE3o",
  5: "Movimento, mudan\xE7a positiva, liberdade e versatilidade",
  6: "Amor, fam\xEDlia, harmonia no lar, cuidado e responsabilidade afetiva",
  7: "Autoconhecimento profundo, espiritualidade, estudo e intui\xE7\xE3o",
  8: "Realiza\xE7\xE3o material, colheita justa, poder executivo e prosperidade",
  9: "Sabedoria humanit\xE1ria, encerramento de ciclos com gratid\xE3o e generosidade",
  11: "N\xFAmero Mestre da inspira\xE7\xE3o elevada, intui\xE7\xE3o espiritual e vis\xE3o iluminada",
  22: "N\xFAmero Mestre Construtor de grandes sonhos no plano concreto",
  33: "N\xFAmero Mestre da compaix\xE3o universal, cura e servi\xE7o amoroso"
};
function getLocalTodayIsoFallback() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function resolveValidIsoDate(candidate) {
  if (candidate && /^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    const parsed = Date.parse(`${candidate}T12:00:00Z`);
    if (Number.isFinite(parsed)) {
      const check = new Date(parsed).toISOString().slice(0, 10);
      if (check === candidate) return candidate;
    }
  }
  return getLocalTodayIsoFallback();
}
function computeNumerologyProfile(birthday, todayIso) {
  const safeToday = resolveValidIsoDate(todayIso);
  const [tYear, tMonth, tDay] = safeToday.split("-").map(Number);
  const universalSum = String(tYear).split("").reduce((a, b) => a + Number(b), 0) + tMonth + tDay;
  const universalDay = reduceToNumerologyNumber(universalSum, true);
  const isPortalDay = tMonth === tDay;
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday.trim())) {
    return {
      lifePathNumber: null,
      lifePathMeaning: NUMEROLOGY_MEANINGS[universalDay] || NUMEROLOGY_MEANINGS[1],
      personalDayNumber: universalDay,
      personalDayMeaning: NUMEROLOGY_MEANINGS[universalDay] || NUMEROLOGY_MEANINGS[1],
      isPortalDay,
      isMasterPersonalDay: universalDay === 11 || universalDay === 22 || universalDay === 33
    };
  }
  const digitsSum = birthday.replace(/\D/g, "").split("").reduce((acc, d) => acc + Number(d || 0), 0);
  const lifePathNumber = reduceToNumerologyNumber(digitsSum, true);
  const [, bMonth, bDay] = birthday.trim().split("-").map(Number);
  const personalSum = reduceToNumerologyNumber(bMonth, false) + reduceToNumerologyNumber(bDay, false) + reduceToNumerologyNumber(universalSum, false);
  const personalDayNumber = reduceToNumerologyNumber(personalSum, true);
  return {
    lifePathNumber,
    lifePathMeaning: NUMEROLOGY_MEANINGS[lifePathNumber] || NUMEROLOGY_MEANINGS[1],
    personalDayNumber,
    personalDayMeaning: NUMEROLOGY_MEANINGS[personalDayNumber] || NUMEROLOGY_MEANINGS[1],
    isPortalDay,
    isMasterPersonalDay: personalDayNumber === 11 || personalDayNumber === 22 || personalDayNumber === 33
  };
}
function selectDailyPreferenceForDate(params) {
  const activeIds = normalizeDailyMessagePreferences(params.preferences);
  const activeOptions = activeIds.map((id) => DAILY_MESSAGE_PREFERENCES.find((p) => p.id === id)).filter((p) => Boolean(p));
  const safeToday = resolveValidIsoDate(params.todayIso);
  const zodiac = computeZodiacSign(params.birthday);
  const numerology = computeNumerologyProfile(params.birthday, safeToday);
  const [, monthStr, dayStr] = safeToday.split("-");
  const mmdd = `${monthStr}-${dayStr}`;
  const bdayMmdd = params.birthday && /^\d{4}-\d{2}-\d{2}$/.test(params.birthday.trim()) ? params.birthday.trim().slice(5) : null;
  const dayOfWeek = (/* @__PURE__ */ new Date(`${safeToday}T12:00:00Z`)).getUTCDay();
  const dayEpochIndex = Math.max(0, Math.floor(Date.parse(`${safeToday}T12:00:00Z`) / 864e5));
  const findOpt = (id) => activeOptions.find((o) => o.id === id);
  if (bdayMmdd && bdayMmdd === mmdd) {
    const astro = findOpt("horoscopo_astrologia") || findOpt("deus_fe") || findOpt("gratidao");
    if (astro) {
      return {
        preference: astro,
        selectionReason: "Prioridade Especial \xB7 Seu Anivers\xE1rio (Revolu\xE7\xE3o Solar & Novo Ciclo)",
        isSpecialPriorityDay: true,
        cyclePositionLabel: "Destaque Especial do Dia",
        zodiac,
        numerology
      };
    }
  }
  if (findOpt("numerologia") && (numerology.isPortalDay || numerology.isMasterPersonalDay || Number(dayStr) === 1)) {
    const numOpt = findOpt("numerologia");
    return {
      preference: numOpt,
      selectionReason: numerology.isPortalDay ? `Prioridade Especial \xB7 Portal Numerol\xF3gico ${dayStr}/${monthStr} (Dia Pessoal ${numerology.personalDayNumber})` : numerology.isMasterPersonalDay ? `Prioridade Especial \xB7 Vibra\xE7\xE3o Mestra na Numerologia (Dia Pessoal ${numerology.personalDayNumber})` : `Prioridade Especial \xB7 In\xEDcio de Novo Ciclo Mensal na Numerologia (Dia Pessoal ${numerology.personalDayNumber})`,
      isSpecialPriorityDay: true,
      cyclePositionLabel: "For\xE7a Numerol\xF3gica do Dia",
      zodiac,
      numerology
    };
  }
  const dayNum = Number(dayStr);
  if (findOpt("horoscopo_astrologia") && (dayNum === 20 || dayNum === 21)) {
    const horoOpt = findOpt("horoscopo_astrologia");
    return {
      preference: horoOpt,
      selectionReason: `Prioridade Especial \xB7 Virada de Ciclo Solar Astrol\xF3gico${zodiac ? ` (${zodiac.sign})` : ""}`,
      isSpecialPriorityDay: true,
      cyclePositionLabel: "Tr\xE2nsito Astrol\xF3gico Forte",
      zodiac,
      numerology
    };
  }
  const isSacredDate = mmdd === "12-24" || mmdd === "12-25" || mmdd === "01-01" || mmdd === "11-02" || dayOfWeek === 0 && activeOptions.length > 1 && dayEpochIndex % 2 === 0;
  if (isSacredDate && (findOpt("deus_fe") || findOpt("espiritismo"))) {
    const faithOpt = findOpt("deus_fe") || findOpt("espiritismo");
    return {
      preference: faithOpt,
      selectionReason: "Prioridade Especial \xB7 Dia Sagrado de F\xE9, Renova\xE7\xE3o & Conex\xE3o Espiritual",
      isSpecialPriorityDay: true,
      cyclePositionLabel: "Conex\xE3o Sagrada do Dia",
      zodiac,
      numerology
    };
  }
  if (typeof params.recentMoodScore === "number" && params.recentMoodScore <= 4 && (findOpt("psicologia_positiva") || findOpt("deus_fe") || findOpt("gratidao"))) {
    const careOpt = findOpt("psicologia_positiva") || findOpt("deus_fe") || findOpt("gratidao");
    return {
      preference: careOpt,
      selectionReason: "Prioridade de Acolhimento \xB7 Apoio emocional para elevar sua energia hoje",
      isSpecialPriorityDay: true,
      cyclePositionLabel: "Acolhimento Personalizado",
      zodiac,
      numerology
    };
  }
  const rotIdx = dayEpochIndex % activeOptions.length;
  const chosen = activeOptions[rotIdx];
  return {
    preference: chosen,
    selectionReason: activeOptions.length > 1 ? `Ciclo Inteligente (${rotIdx + 1} de ${activeOptions.length}) \xB7 1 tema por dia em looping equilibrado` : `Tema exclusivo selecionado por voc\xEA`,
    isSpecialPriorityDay: false,
    cyclePositionLabel: `Tema ${rotIdx + 1}/${activeOptions.length}`,
    zodiac,
    numerology
  };
}
function buildLocalDailyWelcomeMessage(params) {
  const sel = selectDailyPreferenceForDate({
    preferences: params.preferences,
    birthday: params.birthday,
    todayIso: params.todayIso,
    recentMoodScore: params.recentMoodScore
  });
  const name = params.firstName || "Praticante";
  const dreamAnchor = params.affirmationText ? `"${params.affirmationText.slice(0, 90)}"` : params.topGoalTitle ? `"${params.topGoalTitle.slice(0, 80)}"` : "a vida extraordin\xE1ria que voc\xEA escolheu construir";
  const lovedAnchor = params.lovedOneName ? `Lembre-se de quem caminha ao seu lado \u2014 inclusive ${params.lovedOneName} \u2014 e ` : "";
  const personalityEssence = sel.zodiac?.archetype ? sel.zodiac.archetype.toLowerCase() : "for\xE7a silenciosa e determina\xE7\xE3o";
  const dayEnergy = sel.numerology.personalDayMeaning.toLowerCase();
  const daySeed = Number(params.todayIso.slice(-2)) || 1;
  const useIntimateFirstPerson = daySeed % 2 === 0;
  let message = "";
  switch (sel.preference.id) {
    case "deus_fe":
      message = useIntimateFirstPerson ? `${name}, Eu tenho visto cada batalha que voc\xEA enfrenta em sil\xEAncio e cada esfor\xE7o que ningu\xE9m aplaude. Hoje Eu renovo suas for\xE7as: n\xE3o negocie o prop\xF3sito que coloquei no seu cora\xE7\xE3o em ${dreamAnchor}. Levante a cabe\xE7a, d\xEA o primeiro passo com f\xE9 e deixe que Eu cuido do que foge das suas m\xE3os.` : `${name}, as miseric\xF3rdias de Deus se renovam sobre a sua vida nesta manh\xE3. ${lovedAnchor}caminhe com f\xE9 firme em dire\xE7\xE3o a ${dreamAnchor}, porque quem entrega o cora\xE7\xE3o ao prop\xF3sito verdadeiro encontra dire\xE7\xE3o onde outros s\xF3 veem obst\xE1culo.`;
      break;
    case "espiritismo":
      message = `${name}, a verdadeira reforma \xEDntima acontece no sil\xEAncio das escolhas que voc\xEA faz antes do mundo acordar. Eleve sua sintonia hoje com serenidade e coragem: voc\xEA nunca caminha s\xF3 quando decide honrar ${dreamAnchor}.`;
      break;
    case "budismo_zen":
      message = `${name}, solte o peso do que j\xE1 passou e a pressa pelo que ainda n\xE3o chegou. Toda a clareza e a paz necess\xE1rias para construir ${dreamAnchor} moram inteiramente na presen\xE7a l\xFAcida deste instante.`;
      break;
    case "matriz_africana_natureza":
      message = `${name}, firme seus p\xE9s no ch\xE3o e sinta a for\xE7a viva que sustenta os seus caminhos hoje. Honre sua ess\xEAncia, abra espa\xE7o para a coragem e avance com ax\xE9 e presen\xE7a rumo a ${dreamAnchor}.`;
      break;
    case "judaismo_cabala":
      message = `${name}, a Luz se revela quando voc\xEA transforma inten\xE7\xE3o em disciplina concreta. Cada gesto consciente desta manh\xE3 expande quem voc\xEA \xE9 para sustentar ${dreamAnchor}.`;
      break;
    case "lei_atracao_cocriacao":
      message = `${name}, o seu destino n\xE3o responde apenas ao que voc\xEA deseja \u2014 ele responde \xE0 postura que voc\xEA assume ao acordar. Sinta hoje a certeza de ${dreamAnchor} j\xE1 viva em voc\xEA e aja como quem j\xE1 chegou l\xE1.`;
      break;
    case "fisica_quantica":
      message = `${name}, onde voc\xEA coloca sua aten\xE7\xE3o focada, a realidade come\xE7a a se reorganizar. Saia do piloto autom\xE1tico nesta manh\xE3, alinhe mente e cora\xE7\xE3o e sustente a frequ\xEAncia de ${dreamAnchor}.`;
      break;
    case "horoscopo_astrologia": {
      message = useIntimateFirstPerson ? `${name}, eu sou o destino que voc\xEA vem chamando em sil\xEAncio. A sua natureza de ${personalityEssence} n\xE3o foi feita para viver no raso nem adiar o que importa. Use essa intensidade a seu favor hoje e d\xEA um passo firme em dire\xE7\xE3o a ${dreamAnchor}.` : `${name}, existe em voc\xEA uma voca\xE7\xE3o natural para ${personalityEssence} que pede espa\xE7o hoje. N\xE3o diminua sua pr\xF3pria for\xE7a para caber no conforto \u2014 canalize essa energia em uma atitude decisiva por ${dreamAnchor}.`;
      break;
    }
    case "numerologia": {
      message = useIntimateFirstPerson ? `${name}, o seu caminho hoje pede ${dayEnergy}. Voc\xEA sabe exatamente o que precisa ser feito e o que andou adiando \u2014 honre sua ess\xEAncia de ${personalityEssence} e d\xEA hoje um passo real rumo a ${dreamAnchor}.` : `${name}, hoje o seu ciclo favorece ${dayEnergy}. Pare de esperar o cen\xE1rio perfeito: una sua clareza interior \xE0 disciplina pr\xE1tica e avance com firmeza em ${dreamAnchor}.`;
      break;
    }
    case "gratidao":
      message = `${name}, a gratid\xE3o l\xFAcida n\xE3o ignora os desafios \u2014 ela lembra voc\xEA de tudo o que j\xE1 venceu para chegar at\xE9 aqui. ${lovedAnchor}honre este novo amanhecer colocando energia real em ${dreamAnchor}.`;
      break;
    case "reflexoes_vida":
      message = `${name}, daqui a um ano voc\xEA vai agradecer por n\xE3o ter negociado com a in\xE9rcia nesta manh\xE3. O sentido da sua hist\xF3ria n\xE3o aparece por acaso \u2014 ele \xE9 esculpido toda vez que voc\xEA escolhe ${dreamAnchor}.`;
      break;
    case "estoicismo":
      message = `${name}, voc\xEA n\xE3o controla o ru\xEDdo l\xE1 fora, mas tem dom\xEDnio absoluto sobre a sua postura agora. Concentre sua energia no que depende exclusivamente das suas m\xE3os hoje e honre ${dreamAnchor} com serenidade firme.`;
      break;
    case "psicologia_positiva":
      message = `${name}, fale consigo hoje com a mesma verdade e respeito que dedicaria a algu\xE9m que voc\xEA ama profundamente. O progresso sustent\xE1vel nasce de clareza emocional somada a uma a\xE7\xE3o concreta por ${dreamAnchor}.`;
      break;
    case "ciencia_neurociencia":
      message = `${name}, cada vez que voc\xEA vence a resist\xEAncia inicial da manh\xE3, seu c\xE9rebro fortalece circuitos reais de foco e autocontrole. Hoje voc\xEA est\xE1 literalmente treinando sua mente para sustentar ${dreamAnchor}.`;
      break;
    case "autoajuda_desenvolvimento":
      message = `${name}, a dist\xE2ncia entre a vida que voc\xEA imagina e a vida que voc\xEA vive \xE9 decidida nos primeiros minutos do dia. Rompa o piloto autom\xE1tico agora e assuma o protagonismo de ${dreamAnchor}.`;
      break;
    case "livros_sabedoria":
      message = `${name}, os seus resultados raramente superam o n\xEDvel de disciplina que voc\xEA sustenta quando ningu\xE9m est\xE1 olhando. Dedique esta manh\xE3 a se tornar a vers\xE3o capaz de viver ${dreamAnchor}.`;
      break;
    case "atividades_fisicas":
      message = `${name}, quando o corpo entra em movimento, a mente encontra clareza. Ative sua energia vital nesta manh\xE3 e transforme essa disposi\xE7\xE3o em avan\xE7o concreto rumo a ${dreamAnchor}.`;
      break;
    case "lideranca_prosperidade":
    default:
      message = `${name}, prosperidade real \xE9 consequ\xEAncia de vis\xE3o clara e execu\xE7\xE3o di\xE1ria inegoci\xE1vel. Lidere a si mesmo nesta manh\xE3 e construa mais um bloco s\xF3lido de ${dreamAnchor}.`;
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
    preferenceId: sel.preference.id
  };
}

// src/server/auth.ts
import crypto2 from "node:crypto";
var DEV_FALLBACK_SECRET = "ruptura-ritual-matinal-dev-secret-change-in-prod";
function resolveAuthSecret() {
  const configured = process.env.AUTH_SECRET?.trim();
  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.length < 16 || configured === DEV_FALLBACK_SECRET) {
      throw new Error(
        "FATAL: AUTH_SECRET deve estar configurado com ao menos 16 caracteres em produ\xE7\xE3o (NODE_ENV=production)."
      );
    }
    return configured;
  }
  return configured || DEV_FALLBACK_SECRET;
}
var AUTH_SECRET = resolveAuthSecret();
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto2.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto2.timingSafeEqual(derived, keyBuf);
}
var MAX_REVOKED_TOKENS = 1e4;
var revokedTokenExpiries = /* @__PURE__ */ new Map();
function hashTokenForRevocation(token) {
  return crypto2.createHash("sha256").update(token).digest("hex");
}
function pruneRevokedTokens(now) {
  if (revokedTokenExpiries.size <= MAX_REVOKED_TOKENS) return;
  for (const [k, exp] of revokedTokenExpiries.entries()) {
    if (exp <= now) {
      revokedTokenExpiries.delete(k);
    }
  }
  if (revokedTokenExpiries.size > MAX_REVOKED_TOKENS) {
    const oldest = revokedTokenExpiries.keys().next().value;
    if (oldest !== void 0) {
      revokedTokenExpiries.delete(oldest);
    }
  }
}
function revokeSessionToken(token) {
  if (!token || typeof token !== "string") return;
  const parsed = verifySessionToken(token);
  const exp = parsed?.exp ?? Date.now() + 1e3 * 60 * 60 * 24 * 30;
  const now = Date.now();
  pruneRevokedTokens(now);
  revokedTokenExpiries.set(hashTokenForRevocation(token), exp);
}
function isSessionTokenRevoked(token) {
  const hash = hashTokenForRevocation(token);
  const exp = revokedTokenExpiries.get(hash);
  if (exp === void 0) return false;
  if (exp <= Date.now()) {
    revokedTokenExpiries.delete(hash);
    return false;
  }
  return true;
}
function signSessionToken(userId, username, tokenVersion = 0) {
  const payload = {
    userId,
    username,
    exp: Date.now() + 1e3 * 60 * 60 * 24 * 30,
    // 30 days
    v: Number.isFinite(tokenVersion) && tokenVersion >= 0 ? Math.floor(tokenVersion) : 0
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", AUTH_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto2.createHmac("sha256", AUTH_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto2.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  if (isSessionTokenRevoked(token)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(";").map((c) => c.trim());
    for (const c of cookies) {
      if (c.startsWith("ruptura_token=")) {
        try {
          return decodeURIComponent(c.slice("ruptura_token=".length));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
function safeStringEqual(a, b) {
  const ha = crypto2.createHash("sha256").update(a).digest();
  const hb = crypto2.createHash("sha256").update(b).digest();
  return crypto2.timingSafeEqual(ha, hb);
}
function isAdminConfigured() {
  const email = (process.env.ADMIN_EMAIL || "").trim();
  const pass = process.env.ADMIN_PASSWORD || "";
  return email.length > 3 && pass.length >= 8;
}
function verifyAdminCredentials(email, password) {
  const targetEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const targetPass = process.env.ADMIN_PASSWORD || "";
  if (!targetEmail || targetPass.length < 8) {
    return false;
  }
  const cleanEmail = (email || "").trim().toLowerCase();
  const emailOk = safeStringEqual(cleanEmail, targetEmail);
  const passOk = safeStringEqual(password || "", targetPass);
  return emailOk && passOk;
}
function signAdminToken(email) {
  const payload = {
    role: "admin",
    email: email.trim().toLowerCase(),
    exp: Date.now() + 1e3 * 60 * 60 * 12
    // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", `${AUTH_SECRET}:admin`).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto2.createHmac("sha256", `${AUTH_SECRET}:admin`).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto2.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (parsed.role !== "admin" || !parsed.email || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function extractAdminTokenFromRequest(req) {
  const headerToken = req.headers["x-admin-token"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(";").map((c) => c.trim());
    for (const c of cookies) {
      if (c.startsWith("ruptura_admin_token=")) {
        try {
          return decodeURIComponent(c.slice("ruptura_admin_token=".length));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

// src/server/db.ts
import Database from "better-sqlite3";
import crypto3 from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// src/utils/socialCompetition.ts
var LEAGUE_TIERS = [
  {
    id: "bronze",
    order: 0,
    name: "Bronze",
    emoji: "\u{1F949}",
    color: "#cd7f32",
    accentBg: "rgba(205, 127, 50, 0.16)",
    promotionRewardGold: 40,
    top1RewardGold: 80
  },
  {
    id: "silver",
    order: 1,
    name: "Prata",
    emoji: "\u{1F948}",
    color: "#cbd5e1",
    accentBg: "rgba(203, 213, 225, 0.16)",
    promotionRewardGold: 55,
    top1RewardGold: 110
  },
  {
    id: "gold",
    order: 2,
    name: "Ouro",
    emoji: "\u{1F947}",
    color: "#f59e0b",
    accentBg: "rgba(245, 158, 11, 0.16)",
    promotionRewardGold: 75,
    top1RewardGold: 150
  },
  {
    id: "sapphire",
    order: 3,
    name: "Safira",
    emoji: "\u{1F48E}",
    color: "#38bdf8",
    accentBg: "rgba(56, 189, 248, 0.16)",
    promotionRewardGold: 95,
    top1RewardGold: 190
  },
  {
    id: "ruby",
    order: 4,
    name: "Rubi",
    emoji: "\u2764\uFE0F\u200D\u{1F525}",
    color: "#f43f5e",
    accentBg: "rgba(244, 63, 94, 0.16)",
    promotionRewardGold: 120,
    top1RewardGold: 240
  },
  {
    id: "emerald",
    order: 5,
    name: "Esmeralda",
    emoji: "\u{1F49A}",
    color: "#10b981",
    accentBg: "rgba(16, 185, 129, 0.16)",
    promotionRewardGold: 150,
    top1RewardGold: 300
  },
  {
    id: "obsidian",
    order: 6,
    name: "Obsidiana",
    emoji: "\u{1F5A4}",
    color: "#a855f7",
    accentBg: "rgba(168, 85, 247, 0.18)",
    promotionRewardGold: 185,
    top1RewardGold: 370
  },
  {
    id: "apex",
    order: 7,
    name: "\xC1pice",
    emoji: "\u{1F451}",
    color: "#facc15",
    accentBg: "rgba(250, 204, 21, 0.18)",
    promotionRewardGold: 220,
    top1RewardGold: 500
  }
];
var LEAGUE_BUCKET_SIZE = 25;
var PACT_MILESTONE_7_GOLD = 100;
var PACT_MILESTONE_7_XP = 60;
function getLeagueTierMeta(tier) {
  const found = LEAGUE_TIERS.find((item) => item.id === tier);
  return found ?? LEAGUE_TIERS[0];
}
function getNextLeagueTier(tier) {
  const current = getLeagueTierMeta(tier);
  const next = LEAGUE_TIERS[current.order + 1];
  return next ? next.id : current.id;
}
function getPreviousLeagueTier(tier) {
  const current = getLeagueTierMeta(tier);
  const prev = LEAGUE_TIERS[current.order - 1];
  return prev ? prev.id : current.id;
}
function getIsoWeekKey(date = /* @__PURE__ */ new Date()) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function getPreviousIsoWeekKey(date = /* @__PURE__ */ new Date()) {
  const prev = new Date(date.getTime() - 7 * 864e5);
  return getIsoWeekKey(prev);
}
function getWeekRemainingMs(now = /* @__PURE__ */ new Date()) {
  const utcDay = now.getUTCDay() || 7;
  const daysUntilSunday = 7 - utcDay;
  const endOfWeek = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + daysUntilSunday,
    23,
    59,
    59,
    999
  );
  return Math.max(0, endOfWeek - now.getTime());
}
function computeLeagueStandings(members, tier, currentUserId) {
  const sorted = [...members].sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    return a.joinedAt.localeCompare(b.joinedAt);
  });
  const total = sorted.length;
  const isTopTier = tier === "apex";
  const isBottomTier = tier === "bronze";
  const promotionCutoff = isTopTier ? Math.min(3, total) : total >= 10 ? 5 : total >= 4 ? 3 : total >= 2 ? 1 : 0;
  const relegationCount = !isBottomTier && total >= 12 ? 5 : 0;
  const relegationStartRank = relegationCount > 0 ? total - relegationCount + 1 : null;
  const ranked = sorted.map((item, idx) => {
    const rank = idx + 1;
    let zone = "safe";
    if (promotionCutoff > 0 && rank <= promotionCutoff) {
      zone = "promotion";
    } else if (relegationStartRank !== null && rank >= relegationStartRank) {
      zone = "relegation";
    }
    return { ...item, rank, zone };
  });
  const me = ranked.find((item) => item.userId === currentUserId) ?? null;
  const myRank = me?.rank ?? null;
  const myZone = me?.zone ?? "safe";
  let xpToPromotion = 0;
  if (me && myZone !== "promotion" && promotionCutoff > 0 && ranked[promotionCutoff - 1]) {
    const targetXp = ranked[promotionCutoff - 1].weeklyXp;
    xpToPromotion = Math.max(1, targetXp - me.weeklyXp + 1);
  }
  let xpToSafety = 0;
  if (me && myZone === "relegation" && relegationStartRank !== null && ranked[relegationStartRank - 2]) {
    const safeXp = ranked[relegationStartRank - 2].weeklyXp;
    xpToSafety = Math.max(1, safeXp - me.weeklyXp + 1);
  }
  return {
    ranked,
    promotionCutoff,
    relegationStartRank,
    myRank,
    myZone,
    xpToPromotion,
    xpToSafety
  };
}
function computeNextWeekTierAndReward(params) {
  const { previousTier, previousRank, previousBucketSize, previousWeeklyXp } = params;
  const meta = getLeagueTierMeta(previousTier);
  if (previousWeeklyXp <= 0) {
    return {
      nextTier: previousTier,
      promoted: false,
      relegated: false,
      rewardGold: 0
    };
  }
  const promotionCutoff = previousTier === "apex" ? Math.min(3, previousBucketSize) : previousBucketSize >= 10 ? 5 : previousBucketSize >= 4 ? 3 : previousBucketSize >= 2 ? 1 : 0;
  const relegationCount = previousTier !== "bronze" && previousBucketSize >= 12 ? 5 : 0;
  const relegationStartRank = relegationCount > 0 ? previousBucketSize - relegationCount + 1 : null;
  if (promotionCutoff > 0 && previousRank <= promotionCutoff) {
    const promoted = previousTier !== "apex";
    const rewardGold = previousRank === 1 ? meta.top1RewardGold : meta.promotionRewardGold;
    return {
      nextTier: promoted ? getNextLeagueTier(previousTier) : previousTier,
      promoted,
      relegated: false,
      rewardGold
    };
  }
  if (relegationStartRank !== null && previousRank >= relegationStartRank) {
    return {
      nextTier: getPreviousLeagueTier(previousTier),
      promoted: false,
      relegated: true,
      rewardGold: 0
    };
  }
  return {
    nextTier: previousTier,
    promoted: false,
    relegated: false,
    rewardGold: 0
  };
}
function computeDuoStreakAdvance(params) {
  const { currentDuoStreak, bestDuoStreak, lastBothCompletedDate, todayIso, yesterdayIso } = params;
  if (lastBothCompletedDate && todayIso <= lastBothCompletedDate) {
    return {
      duoStreak: currentDuoStreak,
      bestDuoStreak,
      lastBothCompletedDate,
      changed: false
    };
  }
  const nextStreak = lastBothCompletedDate === yesterdayIso ? currentDuoStreak + 1 : 1;
  const nextBest = Math.max(bestDuoStreak, nextStreak);
  return {
    duoStreak: nextStreak,
    bestDuoStreak: nextBest,
    lastBothCompletedDate: todayIso,
    changed: true
  };
}

// src/utils/miracleRules.ts
var DEFAULT_AVATAR = {
  gender: "male",
  bodyType: "athletic",
  avatarScale: 1,
  skinTone: "#F5D0B5",
  faceShape: "round",
  eyeStyle: "sparkle",
  eyeColor: "#1E293B",
  eyebrowStyle: "soft",
  noseStyle: "button",
  earStyle: "round",
  mouthStyle: "smile",
  expressionLines: "blush",
  hairStyle: "short",
  hairColor: "#1E293B",
  facialHair: "none",
  expression: "radiant",
  outfit: "executive",
  outfitColor: "#D97706",
  pantsColor: "#1E293B",
  shoeStyle: "sneakers",
  shoeColor: "#D97706",
  accessory: "watch",
  accessoryColor: "#F59E0B",
  accessory2: "none",
  accessory2Color: "#38BDF8",
  aura: "dawn"
};
var DEFAULT_SMART_ALARMS = [
  {
    id: "alarm-wake-default",
    label: "Hora de levantar!",
    time: "07:00",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
    sound: "despertar_suave",
    angryPhrase: "Hey, vamos levantar! Nada de soneca hoje \u2014 voc\xEA merece um dia inteiro pela frente!",
    category: "wake",
    antiSnoozeEnabled: true
  },
  {
    id: "alarm-meds-default",
    label: "Cuidado & Rem\xE9dio",
    time: "08:00",
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: false,
    sound: "pulso_matinal",
    angryPhrase: "Bora tomar o rem\xE9dio agora! Cuidar de voc\xEA n\xE3o \xE9 opcional, \xE9 amor pr\xF3prio!",
    category: "medication",
    antiSnoozeEnabled: true
  }
];
var DEFAULT_CARE_PROFILE = {
  careSetupDone: false,
  careSetupVersion: 0,
  userNickname: "",
  userBirthday: "",
  city: "",
  region: "",
  country: "Brasil",
  lovedOnes: [],
  wakeUpStartTime: "07:00",
  wakeUpGoalTime: "05:30",
  notificationSound: "brisa_suave",
  alarmSound: "despertar_suave",
  aiNudgesEnabled: true,
  aiCheckInFrequency: "equilibrado",
  quietHoursStart: "23:00",
  quietHoursEnd: "05:30",
  alarms: DEFAULT_SMART_ALARMS,
  messagePreferences: [...DEFAULT_MESSAGE_PREFERENCES],
  customBeliefTopic: ""
};
var VALID_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
function isSafeVisionImageUrl(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:")) {
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed) && trimmed.length <= 2e6;
  }
  if (trimmed.length > 2048) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function normalizeCareProfile(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_CARE_PROFILE,
      lovedOnes: [],
      alarms: DEFAULT_SMART_ALARMS.map((a) => ({ ...a, daysOfWeek: [...a.daysOfWeek] }))
    };
  }
  const hasExplicitAlarms = Array.isArray(raw.alarms);
  return {
    careSetupDone: Boolean(raw.careSetupDone),
    careSetupVersion: typeof raw.careSetupVersion === "number" && Number.isFinite(raw.careSetupVersion) ? Math.max(0, Math.floor(raw.careSetupVersion)) : 0,
    userNickname: typeof raw.userNickname === "string" ? raw.userNickname.trim().slice(0, 60) : "",
    userBirthday: typeof raw.userBirthday === "string" ? raw.userBirthday.trim().slice(0, 20) : "",
    city: typeof raw.city === "string" ? raw.city.trim().slice(0, 80) : "",
    region: typeof raw.region === "string" ? raw.region.trim().slice(0, 80) : "",
    country: typeof raw.country === "string" && raw.country.trim() ? raw.country.trim().slice(0, 60) : "Brasil",
    lovedOnes: Array.isArray(raw.lovedOnes) ? raw.lovedOnes.filter((l) => Boolean(l && typeof l === "object")).slice(0, 20).map((l) => ({
      ...l,
      name: typeof l.name === "string" ? l.name.trim().slice(0, 80) : "",
      isPublic: Boolean(l.isPublic)
    })) : [],
    wakeUpStartTime: typeof raw.wakeUpStartTime === "string" && VALID_HHMM_RE.test(raw.wakeUpStartTime) ? raw.wakeUpStartTime : "07:00",
    wakeUpGoalTime: typeof raw.wakeUpGoalTime === "string" && VALID_HHMM_RE.test(raw.wakeUpGoalTime) ? raw.wakeUpGoalTime : "05:30",
    notificationSound: raw.notificationSound || "brisa_suave",
    alarmSound: raw.alarmSound || "despertar_suave",
    nativeAlarmSoundUri: typeof raw.nativeAlarmSoundUri === "string" && raw.nativeAlarmSoundUri.trim() ? raw.nativeAlarmSoundUri.trim().slice(0, 500) : void 0,
    nativeAlarmSoundTitle: typeof raw.nativeAlarmSoundTitle === "string" && raw.nativeAlarmSoundTitle.trim() ? raw.nativeAlarmSoundTitle.trim().slice(0, 120) : void 0,
    aiNudgesEnabled: raw.aiNudgesEnabled !== false,
    aiCheckInFrequency: raw.aiCheckInFrequency || "equilibrado",
    quietHoursStart: typeof raw.quietHoursStart === "string" && VALID_HHMM_RE.test(raw.quietHoursStart) ? raw.quietHoursStart : "23:00",
    quietHoursEnd: typeof raw.quietHoursEnd === "string" && VALID_HHMM_RE.test(raw.quietHoursEnd) ? raw.quietHoursEnd : "05:30",
    alarms: hasExplicitAlarms ? (raw.alarms ?? []).filter((a) => Boolean(a && typeof a === "object")).slice(0, 15).map((a, idx) => ({
      ...a,
      id: typeof a.id === "string" && a.id.trim() ? a.id.trim().slice(0, 64) : `alarm-${idx}`,
      label: typeof a.label === "string" ? a.label.trim().slice(0, 80) : "Alarme",
      time: typeof a.time === "string" && VALID_HHMM_RE.test(a.time) ? a.time : "06:00",
      antiSnoozeEnabled: a.antiSnoozeEnabled !== false,
      nativeSoundUri: typeof a.nativeSoundUri === "string" && a.nativeSoundUri.trim() ? a.nativeSoundUri.trim().slice(0, 500) : void 0,
      nativeSoundTitle: typeof a.nativeSoundTitle === "string" && a.nativeSoundTitle.trim() ? a.nativeSoundTitle.trim().slice(0, 120) : void 0,
      triggersMorningGuide: typeof a.triggersMorningGuide === "boolean" ? a.triggersMorningGuide : void 0,
      daysOfWeek: Array.isArray(a.daysOfWeek) ? a.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [0, 1, 2, 3, 4, 5, 6]
    })) : DEFAULT_SMART_ALARMS.map((a) => ({ ...a, daysOfWeek: [...a.daysOfWeek] })),
    lastActiveAt: raw.lastActiveAt,
    showBirthdayPublic: Boolean(raw.showBirthdayPublic),
    showCityPublic: Boolean(raw.showCityPublic),
    showPublicGroups: raw.showPublicGroups !== false,
    messagePreferences: normalizeDailyMessagePreferences(raw.messagePreferences),
    customBeliefTopic: typeof raw.customBeliefTopic === "string" ? raw.customBeliefTopic.trim().slice(0, 120) : ""
  };
}
function normalizeVisionBoard(raw) {
  if (!raw || typeof raw !== "object") {
    return { configured: false, title: "Meu Quadro dos Sonhos", items: [] };
  }
  const safeItems = Array.isArray(raw.items) ? raw.items.filter((it) => it && typeof it === "object" && isSafeVisionImageUrl(it.url)).slice(0, 10).map((it, idx) => {
    const cleanUrl = it.url.trim();
    const cleanThumb = typeof it.thumbUrl === "string" && isSafeVisionImageUrl(it.thumbUrl) ? it.thumbUrl.trim() : cleanUrl.startsWith("data:") ? "" : cleanUrl;
    const cleanStoragePath = typeof it.storagePath === "string" && it.storagePath.trim() && !it.storagePath.includes("..") && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(it.storagePath.trim()) ? it.storagePath.trim().slice(0, 200) : void 0;
    return {
      id: typeof it.id === "string" && it.id.trim() ? it.id.trim().slice(0, 64) : `vb-item-${idx}`,
      url: cleanUrl,
      thumbUrl: cleanThumb,
      title: typeof it.title === "string" ? it.title.trim().slice(0, 80) : "Sonho",
      category: typeof it.category === "string" ? it.category.trim().slice(0, 40) : "Sonhos",
      caption: typeof it.caption === "string" ? it.caption.trim().slice(0, 120) : "",
      source: it.source === "wikimedia" || it.source === "openverse" || it.source === "upload" ? it.source : "curated",
      ...cleanStoragePath ? { storagePath: cleanStoragePath } : {}
    };
  }) : [];
  return {
    configured: Boolean(raw.configured && safeItems.length > 0),
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 60) : "Meu Quadro dos Sonhos",
    items: safeItems
  };
}
var DEFAULT_PREFERENCES = {
  theme: "auroral-dark",
  accent: "amber",
  widgets: [
    "nma_wake",
    "savers_progress",
    "challenge_30d",
    "motivational_coach",
    "reading_pace",
    "weekly_consistency"
  ],
  routineMode: "full",
  wakeUpTarget: "05:30",
  reminderEnabled: true,
  reminderTime: "05:35",
  shareAchievements: true,
  avatarSetupDone: true,
  careProfile: DEFAULT_CARE_PROFILE
};
var MEDAL_CATALOG = [
  {
    id: "medal-first-dawn",
    code: "FIRST_DAWN",
    title: "Primeira Ruptura",
    description: "Concluiu 100% do Protocolo de Ativa\xE7\xE3o (Mente e Corpo) em um dia.",
    tier: "bronze",
    iconName: "Sunrise"
  },
  {
    id: "medal-no-snooze",
    code: "NO_SNOOZE",
    title: "Igni\xE7\xE3o M\xE1xima",
    description: "Alcan\xE7ou IDA N\xEDvel 6 completando os 5 passos do Protocolo de Igni\xE7\xE3o ao despertar.",
    tier: "bronze",
    iconName: "AlarmClockCheck"
  },
  {
    id: "medal-phase-1",
    code: "PHASE_1_10D",
    title: "In\xE9rcia Rompida",
    description: "Completou 10 dias consistentes vencendo a Fase 1 da Jornada de 30 Dias.",
    tier: "prata",
    iconName: "Flame"
  },
  {
    id: "medal-phase-2",
    code: "PHASE_2_20D",
    title: "Tra\xE7\xE3o Neural",
    description: "Completou 20 dias de consist\xEAncia consolidando a Fase 2.",
    tier: "ouro",
    iconName: "ShieldCheck"
  },
  {
    id: "medal-phase-3",
    code: "UNSTOPPABLE_30D",
    title: "\xC1pice Consolidado",
    description: "Completou os 30 dias da Jornada de Consolida\xE7\xE3o de H\xE1bitos.",
    tier: "platina",
    iconName: "Crown"
  },
  {
    id: "medal-reader-100",
    code: "READER_100P",
    title: "Mente Expansiva",
    description: "Acumulou 100+ p\xE1ginas lidas durante o Ritual Matinal.",
    tier: "prata",
    iconName: "BookOpen"
  },
  {
    id: "medal-scribe-7",
    code: "SCRIBE_7",
    title: "Clareza & Registro",
    description: "Registrou 7 ou mais entradas estruturadas no Di\xE1rio Matinal.",
    tier: "ouro",
    iconName: "Feather"
  },
  {
    id: "medal-tribe-mentor",
    code: "TRIBE_MENTOR",
    title: "Pilar da Comunidade",
    description: "Compartilhou conquistas e participa ativamente de um grupo de evolu\xE7\xE3o.",
    tier: "ouro",
    iconName: "Users"
  }
];
var LEVEL_TITLES = [
  "Despertando",
  "Consistente",
  "Disciplinado",
  "Alinhado",
  "Equil\xEDbrio Vital",
  "Catalisador",
  "Inabal\xE1vel",
  "Alta Performance",
  "Arquiteto do Dia",
  "Mestre do \xC1pice"
];
function computeLevelFromXp(xp) {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const xpPerLevel = 250;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelXp = safeXp % xpPerLevel;
  const nextLevelXp = xpPerLevel;
  const progressPct = Math.min(100, Math.round(currentLevelXp / nextLevelXp * 100));
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return { level, title, currentLevelXp, nextLevelXp, progressPct };
}
function calculateNmaScore(wakeStepsCompleted) {
  const uniqueValid = new Set(
    wakeStepsCompleted.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
  );
  return Math.min(6, 1 + uniqueValid.size);
}
function evaluateContextualReminder(params) {
  const firstName = params.userName.split(" ")[0] || "Praticante";
  const ratio = params.totalCount > 0 ? params.completedCount / params.totalCount : 0;
  if (params.totalCount > 0 && params.completedCount >= params.totalCount) {
    return {
      headline: `Ritual Matinal conclu\xEDdo, ${firstName}.`,
      body: `Voc\xEA completou ${params.completedCount} de ${params.totalCount} pr\xE1ticas e sustenta ${params.streak} dia(s) de ofensiva. Sua prepara\xE7\xE3o matinal j\xE1 elevou sua performance de hoje.`,
      tone: "victory"
    };
  }
  if (params.completedCount === 0) {
    return {
      headline: `Comece pela primeira conquista, ${firstName}.`,
      body: params.nmaScore < 4 ? "Eleve seu IDA com os 5 passos de Igni\xE7\xE3o Matinal (\xE1gua e movimento primeiro) e inicie pelo Sil\xEAncio intencional." : `Seu IDA j\xE1 est\xE1 em ${params.nmaScore}/6. D\xEA o primeiro passo em "${params.nextPendingTitle ?? "Sil\xEAncio"}" \u2014 mesmo o Modo Express de 6 minutos transforma o dia.`,
      tone: "calm"
    };
  }
  const remaining = Math.max(0, params.totalCount - params.completedCount);
  const pct = Math.round(ratio * 100);
  return {
    headline: `${pct}% do ritual conclu\xEDdo \xB7 Faltam ${remaining} etapa(s).`,
    body: `Excelente tra\xE7\xE3o! Pr\xF3xima pr\xE1tica recomendada: "${params.nextPendingTitle ?? "Continuar Protocolo"}". Consist\xEAncia di\xE1ria supera velocidade.`,
    tone: "momentum"
  };
}
function evaluateUnlockedMedals(stats) {
  const unlocked = [];
  if (stats.totalCompletedDays >= 1) unlocked.push("FIRST_DAWN");
  if (stats.maxNmaScore >= 6) unlocked.push("NO_SNOOZE");
  if (stats.bestStreak >= 10 || stats.totalCompletedDays >= 10) unlocked.push("PHASE_1_10D");
  if (stats.bestStreak >= 20 || stats.totalCompletedDays >= 20) unlocked.push("PHASE_2_20D");
  if (stats.bestStreak >= 30 || stats.totalCompletedDays >= 30) unlocked.push("UNSTOPPABLE_30D");
  if (stats.totalPagesRead >= 100) unlocked.push("READER_100P");
  if (stats.totalJournalEntries >= 7) unlocked.push("SCRIBE_7");
  if (stats.hasSharedOrJoinedGroup) unlocked.push("TRIBE_MENTOR");
  return unlocked;
}
function extractYouTubeVideoId(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0] || "";
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "";
    }
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = parsed.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = /\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/.exec(parsed.pathname);
      if (match) return match[1];
    }
  } catch {
    const fallback = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([a-zA-Z0-9_-]{11})/.exec(trimmed);
    if (fallback) return fallback[1];
  }
  return "";
}
function isMorningStreakTask(task) {
  if (task.routineScope === "daily") return false;
  if (task.routineScope === "morning") return true;
  return true;
}
function isTaskScheduledForDate(daysOfWeek, isoDate) {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return true;
  const parsed = /* @__PURE__ */ new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return true;
  return daysOfWeek.includes(parsed.getDay());
}
function getScheduledActiveTasksForDate(tasks, isoDate, scope = "morning") {
  const activeTasks = tasks.filter((t) => {
    if (!t.active) return false;
    if (scope === "morning") return isMorningStreakTask(t);
    if (scope === "daily") return t.routineScope === "daily";
    return true;
  });
  if (activeTasks.length === 0) return [];
  const scheduled = activeTasks.filter((t) => isTaskScheduledForDate(t.daysOfWeek, isoDate));
  return scheduled.length > 0 ? scheduled : activeTasks;
}
function getLocalIsoDate(date = /* @__PURE__ */ new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
var SAVER_SHORT_NAMES = {
  SILENCE: "Medita\xE7\xE3o Matinal",
  AFFIRMATIONS: "Afirma\xE7\xF5es",
  VISUALIZATION: "Visualiza\xE7\xE3o",
  EXERCISE: "Exerc\xEDcios",
  READING: "Leitura",
  SCRIBING: "Escrita",
  CUSTOM: "Pr\xE1tica Personalizada"
};
function fnv1a32(input, seedOffset) {
  let hash = (2166136261 ^ seedOffset) >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}
function deterministicAchievementUuid(userId, key) {
  const raw = `${userId}::${key}`;
  const p1 = fnv1a32(raw, 0).toString(16).padStart(8, "0");
  const p2 = fnv1a32(raw, 2654435769).toString(16).padStart(8, "0");
  const p3 = fnv1a32(raw, 2246822507).toString(16).padStart(8, "0");
  const p4 = fnv1a32(raw, 3266489909).toString(16).padStart(8, "0");
  const hex = `${p1}${p2}${p3}${p4}`;
  const variantNibble = (parseInt(hex[16], 16) & 3 | 8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variantNibble}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
function formatDayMonth(isoDate) {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}
function buildShareableAchievements(params) {
  const refDate = params.referenceDate ?? getLocalIsoDate();
  const currentMonth = refDate.slice(0, 7);
  const lvl = computeLevelFromXp(params.user.xp);
  const toLocalDateStr = (raw) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalIsoDate(parsed);
    }
    return raw.slice(0, 10);
  };
  const userMonthPosts = params.existingFeedPosts.filter(
    (p) => p.userId === params.user.id && toLocalDateStr(p.createdAt).slice(0, 7) === currentMonth
  );
  const sharedIds = new Set(userMonthPosts.map((p) => p.id));
  const sharedTitles = new Set(userMonthPosts.map((p) => p.title));
  const isShared = (key, title, matchTitle = true) => {
    const detId = deterministicAchievementUuid(params.user.id, key);
    return sharedIds.has(detId) || matchTitle && sharedTitles.has(title);
  };
  const items = [];
  for (const m of params.medals) {
    if (!m.unlockedAt) continue;
    const achievedDate = toLocalDateStr(m.unlockedAt);
    if (achievedDate.slice(0, 7) !== currentMonth) continue;
    const key = `medal:${m.code}:${currentMonth}`;
    const title = `Conquistou a medalha ${m.title}`;
    items.push({
      key,
      source: "profile",
      postType: "medal_unlocked",
      title,
      message: `${m.description} (N\xEDvel ${lvl.level} \xB7 ${params.user.xp} XP)`,
      badgeLabel: `Medalha \xB7 ${m.tier.toUpperCase()}`,
      achievedDate,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title),
      medalCode: m.code
    });
  }
  const monthLogs = [...params.logs].filter((l) => l.date.slice(0, 7) === currentMonth).sort((a, b) => b.date.localeCompare(a.date));
  const completedMonthLogs = monthLogs.filter((l) => l.routineCompleted);
  if (params.user.streak >= 1 && completedMonthLogs.length > 0) {
    const latestCompletedDate = completedMonthLogs[0].date;
    const key = `streak:${params.user.streak}:${currentMonth}`;
    const title = `Alcan\xE7ou ${params.user.streak} dia(s) de ofensiva neste m\xEAs`;
    items.push({
      key,
      source: "profile",
      postType: "routine_completed",
      title,
      message: `Consist\xEAncia ativa com ${params.user.totalCompletedDays} manh\xE3(s) completas e ${params.user.xp} XP acumulados.`,
      badgeLabel: `Ofensiva ${params.user.streak}d`,
      achievedDate: latestCompletedDate,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title)
    });
  }
  for (const log of completedMonthLogs.slice(0, 5)) {
    const dm = formatDayMonth(log.date);
    const key = `routine:${log.date}`;
    const title = `Concluiu o Protocolo de Ativa\xE7\xE3o (${dm})`;
    items.push({
      key,
      source: "tasks",
      postType: "routine_completed",
      title,
      message: `Ritual Matinal 100% realizado com ${log.minutesFocused} min de foco e IDA ${log.nmaScore}/6.`,
      badgeLabel: `Ritual 100% \xB7 ${dm}`,
      achievedDate: log.date,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title)
    });
  }
  const taskMap = new Map(params.tasks.map((t) => [t.id, t]));
  const latestTaskDate = /* @__PURE__ */ new Map();
  for (const log of monthLogs) {
    for (const tid of log.completedTaskIds) {
      if (!latestTaskDate.has(tid) && taskMap.has(tid)) {
        latestTaskDate.set(tid, log.date);
      }
    }
  }
  for (const [taskId, date] of latestTaskDate.entries()) {
    const task = taskMap.get(taskId);
    if (!task) continue;
    const dm = formatDayMonth(date);
    const key = `task:${task.id}:${date}`;
    const title = `Concluiu a pr\xE1tica: ${task.title}`;
    const saverName = SAVER_SHORT_NAMES[task.saverType] || "Pr\xE1tica";
    items.push({
      key,
      source: "tasks",
      postType: "custom_win",
      title,
      message: `${saverName} (${task.durationMinutes} min \xB7 Meta ${task.targetMetricValue} ${task.targetMetricLabel}) realizada em ${dm}.`,
      badgeLabel: `Tarefa \xB7 ${dm}`,
      achievedDate: date,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title, false),
      taskId: task.id
    });
  }
  const allUserPosts = params.existingFeedPosts.filter((p) => p.userId === params.user.id);
  const allSharedIds = new Set(allUserPosts.map((p) => p.id));
  const allSharedTitles = new Set(allUserPosts.map((p) => p.title));
  for (const goal of params.goals) {
    if (goal.status !== "achieved") continue;
    const achievedDateStr = goal.achievedAt ? toLocalDateStr(goal.achievedAt) : null;
    if (achievedDateStr) {
      if (achievedDateStr.slice(0, 7) !== currentMonth) continue;
    } else {
      const goalMonth = goal.targetDate ? goal.targetDate.slice(0, 7) : currentMonth;
      if (goalMonth < currentMonth) continue;
    }
    const key = `goal:${goal.id}:${currentMonth}`;
    const permanentKey = `goal:${goal.id}`;
    const title = `Atingiu a Meta de \xC1pice: ${goal.title}`;
    const effectiveAchievedDate = achievedDateStr || (goal.targetDate && goal.targetDate <= refDate ? goal.targetDate : refDate);
    const goalAlreadyShared = isShared(key, title) || allSharedIds.has(deterministicAchievementUuid(params.user.id, permanentKey)) || allSharedTitles.has(title);
    items.push({
      key,
      source: "tasks",
      postType: "goal_achieved",
      title,
      message: `Meta de ${goal.lifeArea} conclu\xEDda em 100%${goal.committedAction ? ` (${goal.committedAction})` : ""}.`,
      badgeLabel: "Meta de \xC1pice",
      achievedDate: effectiveAchievedDate,
      monthKey: currentMonth,
      alreadyShared: goalAlreadyShared,
      goalId: goal.id
    });
  }
  return items.sort((a, b) => {
    if (a.alreadyShared !== b.alreadyShared) return a.alreadyShared ? 1 : -1;
    return b.achievedDate.localeCompare(a.achievedDate);
  });
}
function shouldFireScheduledReminder(params) {
  if (!params.reminderEnabled) return false;
  if (params.routineCompleted) return false;
  if (params.lastFiredDate === params.todayIso) return false;
  const targetMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params.reminderTime.trim());
  const nowMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params.currentTimeHHMM.trim());
  if (!targetMatch || !nowMatch) return false;
  const targetMins = Number(targetMatch[1]) * 60 + Number(targetMatch[2]);
  const nowMins = Number(nowMatch[1]) * 60 + Number(nowMatch[2]);
  return nowMins >= targetMins && nowMins <= targetMins + 360;
}

// src/utils/avatarCatalog.ts
var FACE_SHAPE_OPTIONS = [
  { id: "round", label: "Arredondado" },
  { id: "chubby", label: "Bochechudo Kawaii" },
  { id: "oval", label: "Oval Suave" },
  { id: "heart", label: "Cora\xE7\xE3o Delicado" },
  { id: "square", label: "Marcado Jovem" },
  { id: "diamond", label: "Diamante Fino" },
  { id: "long", label: "Alongado Elegante" },
  { id: "soft_square", label: "Quadrado Suave" },
  { id: "sculpted", label: "Esculpido 3D" },
  { id: "pear", label: "Pera Suave" },
  { id: "triangle", label: "Tri\xE2ngulo Moderno" }
];
var EYE_STYLE_OPTIONS = [
  { id: "sparkle", label: "Brilhantes" },
  { id: "happy", label: "Sorridentes ^_^" },
  { id: "calm", label: "Serenos" },
  { id: "cat", label: "Gatinho Charmoso" },
  { id: "wink", label: "Piscadinha" },
  { id: "sleepy", label: "Relaxado" },
  { id: "starry", label: "Estrelinhas" },
  { id: "almond", label: "Amendoados" },
  { id: "wide", label: "Grandes Expressivos" },
  { id: "focused", label: "Foco Intenso" },
  { id: "fox", label: "Olhar Raposa" },
  { id: "heart_eyes", label: "Apaixonado \u2665" },
  { id: "cyber", label: "Cibern\xE9tico Brilho" }
];
var EYEBROW_STYLE_OPTIONS = [
  { id: "soft", label: "Suaves" },
  { id: "arched", label: "Arqueadas" },
  { id: "thick", label: "Cheias" },
  { id: "straight", label: "Retas Modernas" },
  { id: "cheerful", label: "Alegres" },
  { id: "determined", label: "Determinadas" },
  { id: "flat", label: "Minimal Retas" },
  { id: "high_arch", label: "Arco Alto" },
  { id: "slit", label: "Com Risco Urbano" },
  { id: "feathered", label: "Plumadas Naturais" },
  { id: "bushy", label: "Volumosas" }
];
var NOSE_STYLE_OPTIONS = [
  { id: "button", label: "Bot\xE3ozinho" },
  { id: "round", label: "Arredondado" },
  { id: "upturned", label: "Arrebitado" },
  { id: "pointed", label: "Delicado" },
  { id: "wide", label: "Larguinho" },
  { id: "minimal", label: "Pontinho Minimal" },
  { id: "roman", label: "Romano Cl\xE1ssico" },
  { id: "long", label: "Fino Alongado" },
  { id: "cute_dot", label: "Mini Brilho" },
  { id: "curved", label: "Curvado Suave" },
  { id: "bridge", label: "Ponte Marcada" }
];
var EAR_STYLE_OPTIONS = [
  { id: "round", label: "Redondinha" },
  { id: "small", label: "Pequena" },
  { id: "wide", label: "Expressiva" },
  { id: "pointed", label: "Pontudinha" },
  { id: "elf", label: "Elfo Fantasia" },
  { id: "pierced", label: "Com Piercing" },
  { id: "double_pierced", label: "Piercing Duplo" },
  { id: "gauged", label: "Alargador Estiloso" },
  { id: "rounded_big", label: "Redonda Destaque" },
  { id: "pointed_long", label: "Elfo Longo" },
  { id: "ear_cuff", label: "Com Ear Cuff" }
];
var MOUTH_STYLE_OPTIONS = [
  { id: "smile", label: "Sorriso Doce" },
  { id: "big_grin", label: "Sorridente Aberto" },
  { id: "cat_smile", label: "Boquinha :3" },
  { id: "gentle", label: "Leve Sereno" },
  { id: "open_happy", label: "Alegre D" },
  { id: "smirk", label: "Confiante" },
  { id: "pout", label: "Sutil" },
  { id: "kiss", label: "Beijinho" },
  { id: "whistle", label: "Assobiando" },
  { id: "laugh", label: "Gargalhada Feliz" },
  { id: "cheeky", label: "Linguinha Brincalhona" },
  { id: "lip_gloss", label: "L\xE1bios com Gloss" },
  { id: "fang", label: "Sorriso Presinha" }
];
var EXPRESSION_LINE_OPTIONS = [
  { id: "blush", label: "Bochechas Rosadas" },
  { id: "freckles", label: "Sardinhas" },
  { id: "rosy_freckles", label: "Sardas + Rubor" },
  { id: "dimples", label: "Covinhas" },
  { id: "laugh_lines", label: "Linhas de Sorriso" },
  { id: "anime_shine", label: "Brilho Kawaii" },
  { id: "mole", label: "Pinta Charmosa" },
  { id: "none", label: "Pele Lisa" },
  { id: "scar", label: "Cicatriz Heroica" },
  { id: "star_sticker", label: "Estrelinha Facial" },
  { id: "bandaid", label: "Curativo Estiloso" },
  { id: "vitiligo", label: "Vitiligo Art\xEDstico" },
  { id: "heart_stamp", label: "Cora\xE7\xE3o na Bochecha" }
];
var HAIR_STYLE_OPTIONS = [
  { id: "short", label: "Curto Cl\xE1ssico", genderHint: "male" },
  { id: "fade", label: "Degrad\xEA Topete", genderHint: "male" },
  { id: "pompadour", label: "Topete Cl\xE1ssico 3D", genderHint: "male" },
  { id: "undercut", label: "Undercut Moderno", genderHint: "male" },
  { id: "curtains", label: "Repartido K-Pop", genderHint: "unisex" },
  { id: "buzz", label: "Raspado Navalhado", genderHint: "male" },
  { id: "spiky", label: "Espetado Jovem", genderHint: "male" },
  { id: "side_part", label: "Franja Lateral", genderHint: "unisex" },
  { id: "curly", label: "Cacheado", genderHint: "unisex" },
  { id: "afro", label: "Black Power", genderHint: "unisex" },
  { id: "wavy", label: "Ondulado M\xE9dio", genderHint: "female" },
  { id: "wolf_cut", label: "Wolf Cut Repicado", genderHint: "unisex" },
  { id: "pixie", label: "Pixie Moderno", genderHint: "female" },
  { id: "bob", label: "Channel Cl\xE1ssico", genderHint: "female" },
  { id: "bun", label: "Coque Alto", genderHint: "female" },
  { id: "twin_buns", label: "Dois Coques", genderHint: "female" },
  { id: "ponytail", label: "Rabo de Cavalo", genderHint: "female" },
  { id: "high_ponytail", label: "Rabo Alto Volumoso", genderHint: "female" },
  { id: "pigtails", label: "Maria-Chiquinha", genderHint: "female" },
  { id: "braids", label: "Tran\xE7as Duplas", genderHint: "female" },
  { id: "long", label: "Longo Fluido", genderHint: "female" },
  { id: "bald", label: "Careca Brilhante", genderHint: "unisex" },
  { id: "dreads", label: "Dreads Estilosos", genderHint: "unisex" },
  { id: "french_braid", label: "Tran\xE7a Lateral", genderHint: "female" },
  { id: "mohawk", label: "Moicano Punk", genderHint: "male" },
  { id: "slick_back", label: "Penteado Pra Tr\xE1s", genderHint: "male" },
  { id: "hime_cut", label: "Corte Hime Japon\xEAs", genderHint: "female" }
];
var FACIAL_HAIR_OPTIONS = [
  { id: "none", label: "Rosto Limpo" },
  { id: "stubble", label: "Por Fazer" },
  { id: "mustache", label: "Bigode Cl\xE1ssico" },
  { id: "goatee", label: "Cavanhaque" },
  { id: "anchor", label: "\xC2ncora" },
  { id: "short_boxed", label: "Barba Desenhada" },
  { id: "van_dyke", label: "Van Dyke Estiloso" },
  { id: "beard", label: "Barba Cheia" },
  { id: "full_fluffy", label: "Barba Lenhador" },
  { id: "viking", label: "Barba \xC9pica" },
  { id: "imperial", label: "Bigode Imperial" },
  { id: "soul_patch", label: "Mosquinha" },
  { id: "mutton_chops", label: "Costeletas Fortes" },
  { id: "handlebar", label: "Bigode Cl\xE1ssico" },
  { id: "chin_curtain", label: "Barba Contorno" }
];
var BODY_TYPE_OPTIONS = [
  { id: "petite", label: "Compacto / Leve" },
  { id: "slim", label: "Esguio" },
  { id: "athletic", label: "Atl\xE9tico" },
  { id: "executive", label: "Equilibrado" },
  { id: "curvy", label: "Curvil\xEDneo" },
  { id: "broad", label: "Robusto" }
];
var OUTFIT_STYLE_OPTIONS = [
  { id: "hoodie", label: "Moletom Urbano", genderHint: "unisex" },
  { id: "leather_jacket", label: "Jaqueta de Couro", genderHint: "unisex" },
  { id: "denim_jacket", label: "Jaqueta Jeans", genderHint: "unisex" },
  { id: "cyber_tech", label: "Techwear Neon", genderHint: "unisex" },
  { id: "royal_cape", label: "Manto de \xC1pice", genderHint: "unisex" },
  { id: "sweater", label: "Su\xE9ter Tric\xF4", genderHint: "unisex" },
  { id: "sport_jersey", label: "Camisa Esportiva", genderHint: "unisex" },
  { id: "athlete", label: "Treino Matinal", genderHint: "unisex" },
  { id: "executive", label: "Blazer & Gravata", genderHint: "unisex" },
  { id: "cardigan", label: "Cardig\xE3 Aconchego", genderHint: "unisex" },
  { id: "varsity", label: "Jaqueta College", genderHint: "unisex" },
  { id: "overalls", label: "Jardineira", genderHint: "unisex" },
  { id: "dress", label: "Vestido Casual", genderHint: "female" },
  { id: "zen", label: "T\xFAnica Zen", genderHint: "unisex" },
  { id: "explorer", label: "Explorador", genderHint: "unisex" },
  { id: "kimono", label: "Quimono Leve", genderHint: "unisex" },
  { id: "trench_coat", label: "Sobretudo Detetive", genderHint: "unisex" },
  { id: "astronaut", label: "Traje Astronauta", genderHint: "unisex" },
  { id: "streetwear", label: "Streetwear Oversized", genderHint: "unisex" },
  { id: "polo", label: "Polo Premium", genderHint: "unisex" },
  { id: "samurai", label: "Armadura Samurai", genderHint: "unisex" },
  { id: "diamond_suit", label: "Traje Diamante Hologr\xE1fico \u2728", genderHint: "unisex", shopOnly: true },
  { id: "golden_armor", label: "Armadura Real de Ouro \u{1F451}", genderHint: "unisex", shopOnly: true },
  { id: "neon_overlord", label: "Jaqueta Cyber LED Neon \u26A1", genderHint: "unisex", shopOnly: true },
  { id: "superhero_suit", label: "Fantasia Super-Her\xF3i \u{1F9B8}", genderHint: "unisex", shopOnly: true },
  { id: "wizard_robe", label: "Manto Mago Arcano \u{1F52E}", genderHint: "unisex", shopOnly: true },
  { id: "dragon_king", label: "Armadura Soberano Drag\xE3o \u{1F409}", genderHint: "unisex", shopOnly: true }
];
var SHOE_STYLE_OPTIONS = [
  { id: "sneakers", label: "T\xEAnis Chunky" },
  { id: "high_tops", label: "Cano Alto" },
  { id: "boots", label: "Bota Urbana" },
  { id: "loafers", label: "Mocassim" },
  { id: "mary_jane", label: "Sapatilha Cl\xE1ssica" },
  { id: "sandals", label: "Sand\xE1lia Leve" },
  { id: "barefoot", label: "P\xE9s Descal\xE7os" },
  { id: "combat_boots", label: "Coturno Tratorado" },
  { id: "heels", label: "Salto Elegante" },
  { id: "slip_ons", label: "Slip-On Casual" },
  { id: "running_pro", label: "T\xEAnis Corrida Pro" },
  { id: "oxfords", label: "Sapato Social Oxford" }
];
var ACCESSORY_OPTIONS = [
  { id: "none", label: "Nenhum", genderHint: "unisex" },
  { id: "glasses", label: "\xD3culos Retangular", genderHint: "unisex" },
  { id: "round_glasses", label: "\xD3culos Redondo", genderHint: "unisex" },
  { id: "sunglasses", label: "\xD3culos de Sol", genderHint: "unisex" },
  { id: "headphones", label: "Headphone Foco", genderHint: "unisex" },
  { id: "headband", label: "Faixa Esportiva", genderHint: "unisex" },
  { id: "cap", label: "Bon\xE9 Urbano", genderHint: "male" },
  { id: "beanie", label: "Gorro Quentinho", genderHint: "unisex" },
  { id: "bow", label: "La\xE7o Grande", genderHint: "female" },
  { id: "flower", label: "Flor Delicada", genderHint: "female" },
  { id: "crown", label: "Coroa de \xC1pice", genderHint: "unisex" },
  { id: "cat_ears", label: "Tiara Gatinho", genderHint: "female" },
  { id: "earrings", label: "Brincos Brilho", genderHint: "female" },
  { id: "scarf", label: "Cachecol Cl\xE1ssico", genderHint: "unisex" },
  { id: "watch", label: "Rel\xF3gio Smart", genderHint: "male" },
  { id: "monocle", label: "Mon\xF3culo Dourado", genderHint: "unisex" },
  { id: "visor", label: "Visor Futurista", genderHint: "unisex" },
  { id: "flower_crown", label: "Coroa de Flores", genderHint: "female" },
  { id: "halo_ring", label: "Aur\xE9ola Dourada", genderHint: "unisex" },
  { id: "tiara", label: "Tiara de Cristal", genderHint: "female" },
  { id: "cyber_wings_visor", label: "Visor Laser Hologr\xE1fico \u26A1", genderHint: "unisex", shopOnly: true },
  { id: "golden_laurel", label: "Coroa de Louros Imperador \u{1F451}", genderHint: "unisex", shopOnly: true },
  { id: "floating_crystals", label: "Cristais Orbitais Flutuantes \u{1F48E}", genderHint: "unisex", shopOnly: true },
  { id: "flame_crown", label: "Coroa de Fogo Solar \u{1F525}", genderHint: "unisex", shopOnly: true },
  { id: "neon_halo_headphones", label: "Headset DJ Hologr\xE1fico \u{1F3A7}", genderHint: "unisex", shopOnly: true },
  { id: "king_scepter_badge", label: "Ins\xEDgnia & Ombreiras Reais \u{1F6E1}\uFE0F", genderHint: "unisex", shopOnly: true },
  { id: "ruptura_bracelet", label: 'Pulseira Met\xE1lica "R" Ruptura \u26D3\uFE0F', genderHint: "unisex", shopOnly: true },
  { id: "ruptura_necklace", label: 'Colar Pingente "R" Ruptura \u{1F3C5}', genderHint: "unisex", shopOnly: true }
];
var SECONDARY_ACCESSORY_OPTIONS = [
  { id: "none", label: "Nenhum" },
  { id: "earrings", label: "Brincos" },
  { id: "watch", label: "Rel\xF3gio" },
  { id: "scarf", label: "Cachecol" },
  { id: "bow", label: "La\xE7o" },
  { id: "flower", label: "Flor" },
  { id: "glasses", label: "\xD3culos" },
  { id: "round_glasses", label: "Redondo" },
  { id: "sunglasses", label: "Sol" },
  { id: "headphones", label: "Fones" },
  { id: "monocle", label: "Mon\xF3culo" },
  { id: "visor", label: "Visor" },
  { id: "flower_crown", label: "Coroa Flores" },
  { id: "halo_ring", label: "Aur\xE9ola" },
  { id: "tiara", label: "Tiara" },
  { id: "cyber_wings_visor", label: "Visor Laser \u26A1", shopOnly: true },
  { id: "golden_laurel", label: "Louros Ouro \u{1F451}", shopOnly: true },
  { id: "floating_crystals", label: "Cristais \u{1F48E}", shopOnly: true },
  { id: "flame_crown", label: "Coroa Fogo \u{1F525}", shopOnly: true },
  { id: "neon_halo_headphones", label: "Headset DJ \u{1F3A7}", shopOnly: true },
  { id: "king_scepter_badge", label: "Ombreiras Reais \u{1F6E1}\uFE0F", shopOnly: true },
  { id: "ruptura_bracelet", label: 'Pulseira "R" \u26D3\uFE0F', shopOnly: true },
  { id: "ruptura_necklace", label: 'Colar "R" \u{1F3C5}', shopOnly: true }
];
var AURA_OPTIONS = [
  { id: "none", label: "Sem Aura" },
  { id: "dawn", label: "Alvorada Azul" },
  { id: "vital", label: "Vitalidade Verde" },
  { id: "master", label: "Ouro Supremo" },
  { id: "sakura", label: "P\xE9talas Sakura" },
  { id: "cosmos", label: "Cosmos Violeta" },
  { id: "phoenix", label: "Chama F\xEAnix" },
  { id: "frost", label: "Cristal Glacial" },
  { id: "lightning", label: "Raio El\xE9trico" },
  { id: "rainbow", label: "Prisma Arco-\xCDris" },
  { id: "angel", label: "Halo Celestial" },
  { id: "galaxy", label: "Gal\xE1xia Nebulosa" },
  { id: "emerald_mist", label: "N\xE9voa Esmeralda" },
  { id: "blood_moon", label: "Lua Rubi" },
  { id: "gold_sparks", label: "Fa\xEDscas de Ouro" },
  { id: "neon_cyber", label: "Circuito Neon" },
  { id: "supernova_gold", label: "Supernova de Pepitas de Ouro \u2728", shopOnly: true },
  { id: "dragon_flame", label: "Espiral de Fogo Drac\xF4nico \u{1F525}", shopOnly: true },
  { id: "quantum_portal", label: "Portal Qu\xE2ntico Multidimensional \u{1F300}", shopOnly: true },
  { id: "crystal_prism", label: "Tempestade de Cristais Estelares \u{1F48E}", shopOnly: true },
  { id: "thunder_god", label: "Rel\xE2mpagos & Orbes de Plasma \u26A1", shopOnly: true },
  { id: "celestial_wings", label: "Asas Celestiais & Plumas de Luz \u{1FABD}", shopOnly: true }
];
var VEHICLE_OPTIONS = [
  { id: "none", label: "Sem Ve\xEDculo" },
  { id: "skateboard", label: "Skate Street Pro \u{1F6F9}", shopOnly: true },
  { id: "rollerblades", label: "Patins Inline Neon \u{1F6FC}", shopOnly: true },
  { id: "scooter", label: "Patinete El\xE9trico Turbo \u{1F6F4}", shopOnly: true },
  { id: "surfboard", label: "Prancha de Surf Tropical \u{1F3C4}", shopOnly: true },
  { id: "hoverboard", label: "Prancha Voadora Hoverboard \u26A1", shopOnly: true },
  { id: "skyboard", label: "Skyboard Jato C\xF3smico \u{1F680}", shopOnly: true },
  { id: "flame_board", label: "Prancha de Chamas Solares \u{1F525}", shopOnly: true },
  { id: "golden_cloud", label: "Nuvem Voadora Dourada \u2601\uFE0F", shopOnly: true }
];
var PET_OPTIONS = [
  { id: "none", label: "Sem Pet" },
  { id: "dog_golden", label: "Dog Golden Retriever \u{1F436}", shopOnly: true },
  { id: "cat_mystic", label: "Gatinho M\xEDstico Estelar \u{1F431}", shopOnly: true },
  { id: "dino_rex", label: "Mini Dino T-Rex \u{1F996}", shopOnly: true },
  { id: "bird_phoenix", label: "P\xE1ssaro F\xEAnix Dourado \u{1F985}", shopOnly: true },
  { id: "panda_zen", label: "Mini Panda Zen \u{1F43C}", shopOnly: true },
  { id: "fox_spirit", label: "Raposinha de Fogo \u{1F98A}", shopOnly: true },
  { id: "dragon_baby", label: "Beb\xEA Drag\xE3o Esmeralda \u{1F409}", shopOnly: true },
  { id: "robo_buddy", label: "Rob\xF4zinho Flutuante IA \u{1F916}", shopOnly: true }
];
function clampAvatarScale(scale) {
  if (typeof scale !== "number" || !Number.isFinite(scale)) return 1;
  return Math.min(1.18, Math.max(0.82, Math.round(scale * 100) / 100));
}
function mapExpressionToMouth(expr) {
  if (expr === "radiant") return "big_grin";
  if (expr === "determined") return "smirk";
  if (expr === "focused") return "gentle";
  return "smile";
}
var HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
function validHex(val, fallback) {
  return typeof val === "string" && HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
}
function validEnum(val, allowed, fallback) {
  return typeof val === "string" && allowed.some((item) => item.id === val) ? val : fallback;
}
function normalizeAvatarConfig(raw) {
  const merged = { ...DEFAULT_AVATAR, ...raw || {} };
  const resolvedMouth = raw?.mouthStyle ? validEnum(raw.mouthStyle, MOUTH_STYLE_OPTIONS, DEFAULT_AVATAR.mouthStyle ?? "smile") : raw?.expression ? mapExpressionToMouth(raw.expression) : DEFAULT_AVATAR.mouthStyle ?? "smile";
  const accessory = validEnum(merged.accessory, ACCESSORY_OPTIONS, "none");
  const rawAccessory2 = validEnum(merged.accessory2, SECONDARY_ACCESSORY_OPTIONS, "none");
  return {
    gender: merged.gender === "female" ? "female" : "male",
    bodyType: validEnum(merged.bodyType, BODY_TYPE_OPTIONS, DEFAULT_AVATAR.bodyType),
    hairStyle: validEnum(merged.hairStyle, HAIR_STYLE_OPTIONS, DEFAULT_AVATAR.hairStyle),
    facialHair: validEnum(merged.facialHair, FACIAL_HAIR_OPTIONS, DEFAULT_AVATAR.facialHair),
    outfit: validEnum(merged.outfit, OUTFIT_STYLE_OPTIONS, DEFAULT_AVATAR.outfit),
    aura: validEnum(merged.aura, AURA_OPTIONS, DEFAULT_AVATAR.aura),
    expression: merged.expression === "serene" || merged.expression === "focused" || merged.expression === "radiant" || merged.expression === "determined" ? merged.expression : DEFAULT_AVATAR.expression,
    avatarScale: clampAvatarScale(merged.avatarScale),
    skinTone: validHex(merged.skinTone, DEFAULT_AVATAR.skinTone),
    faceShape: validEnum(merged.faceShape, FACE_SHAPE_OPTIONS, "round"),
    eyeStyle: validEnum(merged.eyeStyle, EYE_STYLE_OPTIONS, "sparkle"),
    eyeColor: validHex(merged.eyeColor, "#1E293B"),
    eyebrowStyle: validEnum(merged.eyebrowStyle, EYEBROW_STYLE_OPTIONS, "soft"),
    noseStyle: validEnum(merged.noseStyle, NOSE_STYLE_OPTIONS, "button"),
    earStyle: validEnum(merged.earStyle, EAR_STYLE_OPTIONS, "round"),
    mouthStyle: resolvedMouth,
    expressionLines: validEnum(merged.expressionLines, EXPRESSION_LINE_OPTIONS, "blush"),
    hairColor: validHex(merged.hairColor, DEFAULT_AVATAR.hairColor),
    outfitColor: validHex(merged.outfitColor, DEFAULT_AVATAR.outfitColor),
    pantsColor: validHex(merged.pantsColor, "#1E293B"),
    shoeStyle: validEnum(merged.shoeStyle, SHOE_STYLE_OPTIONS, "sneakers"),
    shoeColor: validHex(raw?.shoeColor, validHex(raw?.outfitColor, validHex(merged.shoeColor, "#D97706"))),
    accessory,
    accessoryColor: validHex(merged.accessoryColor, "#F59E0B"),
    accessory2: rawAccessory2 === accessory ? "none" : rawAccessory2,
    accessory2Color: validHex(merged.accessory2Color, DEFAULT_AVATAR.accessory2Color ?? "#38BDF8"),
    vehicle: validEnum(merged.vehicle, VEHICLE_OPTIONS, "none"),
    pet: validEnum(merged.pet, PET_OPTIONS, "none")
  };
}

// src/utils/goldShopCatalog.ts
var GOLD_REWARDS = {
  TASK_COMPLETED: 8,
  STREAK_DAY_COMPLETED: 80,
  GOAL_BASE_PER_MONTH: 80,
  WAKE_STEP_COMPLETED: 4,
  JOURNAL_SAVED: 15,
  ALARM_VICTORY: 12,
  COMMUNITY_SHARE: 10,
  CHALLENGE_CONTRIBUTION: 15,
  MEDAL_BRONZE: 40,
  MEDAL_SILVER: 80,
  MEDAL_GOLD: 160,
  MEDAL_PLATINUM: 320
};
var GOLD_SHOP_ITEMS = [
  // 0. ESCUDO DE GELO — CONGELAMENTO DE OFENSIVA (CONSUMÍVEL, ATÉ 3 NO INVENTÁRIO)
  {
    id: "shop-shield-ice-freeze",
    category: "consumables",
    name: "Escudo de Gelo (Congelar Ofensiva)",
    subtitle: "Protege automaticamente sua ofensiva por 1 dia de imprevisto sem zerar sua sequ\xEAncia (estoque m\xE1ximo: 3 escudos).",
    priceGold: 85,
    rarity: "epico",
    badge: "\u2744\uFE0F Protege 1 Dia",
    consumableKind: "streak_freeze",
    maxStack: 3
  },
  // 1. ROUPAS ESTILOSAS, FIGURINOS & FANTASIAS COM BRILHO E EFEITOS
  {
    id: "shop-outfit-neon-overlord",
    category: "outfits",
    name: "Jaqueta Cyber LED Neon",
    subtitle: "Traje futurista com circuitos luminosos pulsantes e gola hologr\xE1fica",
    priceGold: 1950,
    rarity: "epico",
    badge: "Efeito LED Neon",
    outfitId: "neon_overlord",
    defaultOutfitColor: "#0EA5E9"
  },
  {
    id: "shop-outfit-superhero",
    category: "outfits",
    name: "Fantasia Super-Her\xF3i Solar",
    subtitle: "Traje heroico com capa esvoa\xE7ante, emblema de raio dourado e cinto t\xE1tico",
    priceGold: 2850,
    rarity: "epico",
    badge: "Fantasia Heroica",
    outfitId: "superhero_suit",
    defaultOutfitColor: "#DC2626"
  },
  {
    id: "shop-outfit-wizard-robe",
    category: "outfits",
    name: "Manto Mago Arcano Estelar",
    subtitle: "Figurino m\xEDstico bordado com constela\xE7\xF5es douradas e runas brilhantes",
    priceGold: 4100,
    rarity: "lendario",
    badge: "Brilho Astral",
    outfitId: "wizard_robe",
    defaultOutfitColor: "#4C1D95"
  },
  {
    id: "shop-outfit-diamond-suit",
    category: "outfits",
    name: "Traje Diamante Hologr\xE1fico",
    subtitle: "Alfaiataria cristalina com reflexos prism\xE1ticos e lapela cravejada",
    priceGold: 5450,
    rarity: "lendario",
    badge: "Reflexo Cristal",
    outfitId: "diamond_suit",
    defaultOutfitColor: "#38BDF8"
  },
  {
    id: "shop-outfit-golden-armor",
    category: "outfits",
    name: "Armadura Real de Ouro",
    subtitle: "Peitoral forjado em ouro polido com ombreiras imperiais e brilho solar",
    priceGold: 8200,
    rarity: "mitico",
    badge: "Ouro Reluzente",
    outfitId: "golden_armor",
    defaultOutfitColor: "#F59E0B"
  },
  {
    id: "shop-outfit-dragon-king",
    category: "outfits",
    name: "Armadura Soberano Drag\xE3o",
    subtitle: "Fantasia lend\xE1ria com escamas drac\xF4nicas, bras\xE3o de fogo e acabamento real",
    priceGold: 10500,
    rarity: "mitico",
    badge: "Fantasia M\xEDtica",
    outfitId: "dragon_king",
    defaultOutfitColor: "#991B1B"
  },
  // 2. SKATES, PATINS, PRANCHAS & VEÍCULOS VOADORES
  {
    id: "shop-vehicle-skateboard",
    category: "vehicles",
    name: "Skate Street Pro",
    subtitle: "Shape maple com rodas neon de alta rota\xE7\xE3o sob os p\xE9s do Avatar",
    priceGold: 520,
    rarity: "raro",
    badge: "Radical",
    vehicleId: "skateboard"
  },
  {
    id: "shop-vehicle-rollerblades",
    category: "vehicles",
    name: "Patins Inline Neon",
    subtitle: "Rodas luminosas LED acopladas aos p\xE9s com rastro de velocidade",
    priceGold: 760,
    rarity: "raro",
    badge: "Rodas LED",
    vehicleId: "rollerblades"
  },
  {
    id: "shop-vehicle-scooter",
    category: "vehicles",
    name: "Patinete El\xE9trico Turbo",
    subtitle: "Deck met\xE1lico com guid\xE3o esportivo e farol frontal de LED",
    priceGold: 1450,
    rarity: "epico",
    badge: "El\xE9trico",
    vehicleId: "scooter"
  },
  {
    id: "shop-vehicle-surfboard",
    category: "vehicles",
    name: "Prancha de Surf Tropical",
    subtitle: "Prancha aerodin\xE2mica com ondas cristalinas e espuma do mar na base",
    priceGold: 1780,
    rarity: "epico",
    badge: "Onda & Mar",
    vehicleId: "surfboard"
  },
  {
    id: "shop-vehicle-hoverboard",
    category: "vehicles",
    name: "Prancha Voadora Hoverboard",
    subtitle: "Flutua acima do ch\xE3o com propulsores antigravidade e an\xE9is de plasma",
    priceGold: 4350,
    rarity: "lendario",
    badge: "Antigravidade",
    vehicleId: "hoverboard"
  },
  {
    id: "shop-vehicle-skyboard",
    category: "vehicles",
    name: "Skyboard Jato C\xF3smico",
    subtitle: "Asa voadora supers\xF4nica com turbinas duplas e trilha de luz estelar",
    priceGold: 5600,
    rarity: "lendario",
    badge: "Voo Turbo",
    vehicleId: "skyboard"
  },
  {
    id: "shop-vehicle-flame-board",
    category: "vehicles",
    name: "Prancha de Chamas Solares",
    subtitle: "Prancha vulc\xE2nica envolta em labaredas vivas e brasas douradas",
    priceGold: 7400,
    rarity: "mitico",
    badge: "Fogo Vivo",
    vehicleId: "flame_board"
  },
  {
    id: "shop-vehicle-golden-cloud",
    category: "vehicles",
    name: "Nuvem Voadora Dourada",
    subtitle: "Nuvem m\xEDstica reluzente que levita seu Avatar com fa\xEDscas celestiais",
    priceGold: 9500,
    rarity: "mitico",
    badge: "Levita\xE7\xE3o M\xEDtica",
    vehicleId: "golden_cloud"
  },
  // 3. PETS COMPANHEIROS (AO LADO DO AVATAR)
  {
    id: "shop-pet-cat-mystic",
    category: "pets",
    name: "Gatinho M\xEDstico Estelar",
    subtitle: "Gato m\xEDstico com olhos brilhantes e pingente de lua crescente",
    priceGold: 980,
    rarity: "raro",
    badge: "M\xEDstico Lunar",
    petId: "cat_mystic"
  },
  {
    id: "shop-pet-dog-golden",
    category: "pets",
    name: "Dog Golden Retriever",
    subtitle: "C\xE3ozinho fiel sorridente com coleira dourada ao lado do seu Avatar",
    priceGold: 1120,
    rarity: "raro",
    badge: "Melhor Amigo",
    petId: "dog_golden"
  },
  {
    id: "shop-pet-panda-zen",
    category: "pets",
    name: "Mini Panda Zen",
    subtitle: "Ursinho panda carism\xE1tico com bambu da sorte ao lado do Avatar",
    priceGold: 2680,
    rarity: "epico",
    badge: "Mestre Zen",
    petId: "panda_zen"
  },
  {
    id: "shop-pet-dino-rex",
    category: "pets",
    name: "Mini Dino T-Rex",
    subtitle: "Dinossauro baby escamoso super simp\xE1tico e cheio de energia",
    priceGold: 3150,
    rarity: "epico",
    badge: "Jur\xE1ssico",
    petId: "dino_rex"
  },
  {
    id: "shop-pet-fox-spirit",
    category: "pets",
    name: "Raposinha de Fogo",
    subtitle: "Raposa espiritual com cauda flamejante e aura acolhedora",
    priceGold: 4600,
    rarity: "lendario",
    badge: "Esp\xEDrito Solar",
    petId: "fox_spirit"
  },
  {
    id: "shop-pet-robo-buddy",
    category: "pets",
    name: "Rob\xF4zinho Flutuante IA",
    subtitle: "Drone companheiro inteligente que levita ao lado do seu ombro",
    priceGold: 5280,
    rarity: "lendario",
    badge: "Drone IA",
    petId: "robo_buddy"
  },
  {
    id: "shop-pet-bird-phoenix",
    category: "pets",
    name: "P\xE1ssaro F\xEAnix Dourado",
    subtitle: "Ave lend\xE1ria de penas reluzentes voando ao lado do seu Avatar",
    priceGold: 8650,
    rarity: "mitico",
    badge: "Voo Lend\xE1rio",
    petId: "bird_phoenix"
  },
  {
    id: "shop-pet-dragon-baby",
    category: "pets",
    name: "Beb\xEA Drag\xE3o Esmeralda",
    subtitle: "Guardi\xE3o drac\xF4nico alado com chifrinhos dourados e sopro de luz",
    priceGold: 9850,
    rarity: "mitico",
    badge: "Guardi\xE3o M\xEDtico",
    petId: "dragon_baby"
  },
  // 4. AURAS ANIMADAS COM EFEITOS ESPECIAIS
  {
    id: "shop-aura-crystal-prism",
    category: "auras",
    name: "Tempestade de Cristais",
    subtitle: "Fragmentos de diamante e prismas orbitando seu Avatar em 3D",
    priceGold: 2350,
    rarity: "epico",
    badge: "Prisma 3D",
    auraId: "crystal_prism"
  },
  {
    id: "shop-aura-quantum-portal",
    category: "auras",
    name: "Portal Qu\xE2ntico",
    subtitle: "An\xE9is conc\xEAntricos de energia multidimensional e part\xEDculas neon",
    priceGold: 2980,
    rarity: "epico",
    badge: "Multidimensional",
    auraId: "quantum_portal"
  },
  {
    id: "shop-aura-thunder-god",
    category: "auras",
    name: "Rel\xE2mpagos & Orbes de Plasma",
    subtitle: "Arcos voltaicos intensos e esferas de eletricidade pura ao redor do corpo",
    priceGold: 5150,
    rarity: "lendario",
    badge: "Alta Voltagem",
    auraId: "thunder_god"
  },
  {
    id: "shop-aura-dragon-flame",
    category: "auras",
    name: "Espiral de Fogo Drac\xF4nico",
    subtitle: "Chamas ascendentes carmesim e ouro envoltas em energia de batalha",
    priceGold: 5850,
    rarity: "lendario",
    badge: "Chama Suprema",
    auraId: "dragon_flame"
  },
  {
    id: "shop-aura-celestial-wings",
    category: "auras",
    name: "Asas Celestiais & Plumas de Luz",
    subtitle: "Grandes asas luminosas douradas abertas atr\xE1s do seu Avatar",
    priceGold: 9100,
    rarity: "mitico",
    badge: "Asas de Luz",
    auraId: "celestial_wings"
  },
  {
    id: "shop-aura-supernova-gold",
    category: "auras",
    name: "Supernova de Pepitas de Ouro",
    subtitle: "Explos\xE3o cont\xEDnua de pepitas de ouro, raios solares e poeira estelar",
    priceGold: 10200,
    rarity: "mitico",
    badge: "Aura M\xEDtica Gold",
    auraId: "supernova_gold"
  },
  // 5. ACESSÓRIOS ELEVADOS COM DIFERENCIAIS E EFEITOS
  {
    id: "shop-acc-ruptura-bracelet",
    category: "accessories",
    name: 'Pulseira Met\xE1lica Pingente "R"',
    subtitle: 'Pulseira de a\xE7o cromado com medalh\xE3o "R" de Ruptura reluzente no pulso (Marco de 4 dias de Ofensiva)',
    priceGold: 540,
    rarity: "raro",
    badge: "Ins\xEDgnia Ruptura",
    accessoryId: "ruptura_bracelet",
    defaultAccessoryColor: "#F59E0B"
  },
  {
    id: "shop-acc-ruptura-necklace",
    category: "accessories",
    name: 'Colar Met\xE1lico Pingente "R"',
    subtitle: 'Corrente met\xE1lica polida com pingente "R" de Ruptura gravado em ouro (Marco da 2\xAA Semana de Ofensiva)',
    priceGold: 920,
    rarity: "raro",
    badge: "Colar Ruptura",
    accessoryId: "ruptura_necklace",
    defaultAccessoryColor: "#F59E0B"
  },
  {
    id: "shop-acc-cyber-wings-visor",
    category: "accessories",
    name: "Visor Laser Hologr\xE1fico",
    subtitle: "\xD3culos sci-fi transl\xFAcido com HUD luminoso e aletas laterais de energia",
    priceGold: 580,
    rarity: "raro",
    badge: "HUD Laser",
    accessoryId: "cyber_wings_visor",
    defaultAccessoryColor: "#38BDF8"
  },
  {
    id: "shop-acc-neon-halo-headphones",
    category: "accessories",
    name: "Headset DJ Hologr\xE1fico",
    subtitle: "Fones studio com an\xE9is de LED equalizadores e ondas sonoras flutuantes",
    priceGold: 1600,
    rarity: "epico",
    badge: "Ondas de Som",
    accessoryId: "neon_halo_headphones",
    defaultAccessoryColor: "#A855F7"
  },
  {
    id: "shop-acc-golden-laurel",
    category: "accessories",
    name: "Coroa de Louros Imperador",
    subtitle: "Folhas de ouro maci\xE7o entrela\xE7adas com brilho de vit\xF3ria cl\xE1ssica",
    priceGold: 2500,
    rarity: "epico",
    badge: "Imperador",
    accessoryId: "golden_laurel",
    defaultAccessoryColor: "#F59E0B"
  },
  {
    id: "shop-acc-floating-crystals",
    category: "accessories",
    name: "Cristais Orbitais Flutuantes",
    subtitle: "Tr\xEAs gemas de poder que levitam ao redor da cabe\xE7a com brilho pr\xF3prio",
    priceGold: 3750,
    rarity: "lendario",
    badge: "Levita\xE7\xE3o",
    accessoryId: "floating_crystals",
    defaultAccessoryColor: "#06B6D4"
  },
  {
    id: "shop-acc-king-scepter-badge",
    category: "accessories",
    name: "Ins\xEDgnia & Ombreiras Reais",
    subtitle: "Ombreiras douradas de comandante com medalh\xE3o de rubi no peito",
    priceGold: 4980,
    rarity: "lendario",
    badge: "Realeza",
    accessoryId: "king_scepter_badge",
    defaultAccessoryColor: "#F59E0B"
  },
  {
    id: "shop-acc-flame-crown",
    category: "accessories",
    name: "Coroa de Fogo Solar",
    subtitle: "Coroa lend\xE1ria forjada em chamas vivas e rubis incandescentes",
    priceGold: 6900,
    rarity: "mitico",
    badge: "Coroa M\xEDtica",
    accessoryId: "flame_crown",
    defaultAccessoryColor: "#F97316"
  },
  // 6. COMEMORAÇÕES NOVAS APÓS VITÓRIAS
  {
    id: "shop-cel-gold-rain",
    category: "celebrations",
    name: "Chuva de Pepitas de Ouro",
    subtitle: "Substitui o confete comum por pepitas de ouro reluzentes e fa\xEDscas douradas",
    priceGold: 680,
    rarity: "raro",
    badge: "Efeito de Vit\xF3ria",
    celebrationId: "gold_rain"
  },
  {
    id: "shop-cel-fireworks",
    category: "celebrations",
    name: "Show de Fogos de Artif\xEDcio",
    subtitle: "M\xFAltiplas explos\xF5es estelares multicoloridas a cada tarefa e meta vencida",
    priceGold: 2150,
    rarity: "epico",
    badge: "Festival",
    celebrationId: "fireworks_festival"
  },
  {
    id: "shop-cel-lightning-storm",
    category: "celebrations",
    name: "Tempestade El\xE9trica de Poder",
    subtitle: "Raios dourados e azuis com ondas de choque energ\xE9ticas nas suas conquistas",
    priceGold: 3450,
    rarity: "lendario",
    badge: "Impacto El\xE9trico",
    celebrationId: "lightning_storm"
  },
  {
    id: "shop-cel-cosmic-supernova",
    category: "celebrations",
    name: "Supernova Gal\xE1ctica & Cristais",
    subtitle: "Explos\xE3o estelar neon com an\xE9is c\xF3smicos e diamantes flutuantes",
    priceGold: 4850,
    rarity: "lendario",
    badge: "C\xF3smico",
    celebrationId: "cosmic_supernova"
  },
  {
    id: "shop-cel-champion-trophy",
    category: "celebrations",
    name: "Chuva Imperial de Trof\xE9us & Coroas",
    subtitle: "Comemora\xE7\xE3o suprema com estrelas reais, part\xEDculas de ouro e aura de campe\xE3o",
    priceGold: 6400,
    rarity: "mitico",
    badge: "Supremo Campe\xE3o",
    celebrationId: "champion_trophy"
  }
];
var STREAK_CALENDAR_REWARDS = [
  // SEMANA 1 (Dias 1 a 7)
  {
    cycleDay: 1,
    weekNumber: 1,
    dayOfWeekNumber: 1,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 2,
    weekNumber: 1,
    dayOfWeekNumber: 2,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 3,
    weekNumber: 1,
    dayOfWeekNumber: 3,
    goldAmount: 160,
    label: "B\xF4nus Dobrado \xB7 +160 Gold",
    shortBadge: "+160 Gold",
    rarity: "epico"
  },
  {
    cycleDay: 4,
    weekNumber: 1,
    dayOfWeekNumber: 4,
    goldAmount: 80,
    bonusItemId: "shop-acc-ruptura-bracelet",
    bonusItemName: 'Pulseira Met\xE1lica Pingente "R"',
    bonusItemFallbackGold: 160,
    label: 'Pulseira Met\xE1lica com Pingente "R" de Ruptura',
    shortBadge: 'Pulseira "R"',
    rarity: "epico"
  },
  {
    cycleDay: 5,
    weekNumber: 1,
    dayOfWeekNumber: 5,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 6,
    weekNumber: 1,
    dayOfWeekNumber: 6,
    goldAmount: 180,
    label: "Super Ofensiva \xB7 +180 Gold",
    shortBadge: "+180 Gold",
    rarity: "epico"
  },
  {
    cycleDay: 7,
    weekNumber: 1,
    dayOfWeekNumber: 7,
    goldAmount: 80,
    bonusItemId: "shop-cel-gold-rain",
    bonusItemName: "Chuva de Pepitas de Ouro",
    bonusItemFallbackGold: 240,
    label: "Item Raro \xB7 Chuva de Pepitas de Ouro",
    shortBadge: "Chuva Gold",
    rarity: "lendario"
  },
  // SEMANA 2 (Dias 8 a 14)
  {
    cycleDay: 8,
    weekNumber: 2,
    dayOfWeekNumber: 1,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 9,
    weekNumber: 2,
    dayOfWeekNumber: 2,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 10,
    weekNumber: 2,
    dayOfWeekNumber: 3,
    goldAmount: 160,
    label: "B\xF4nus Dobrado \xB7 +160 Gold",
    shortBadge: "+160 Gold",
    rarity: "epico"
  },
  {
    cycleDay: 11,
    weekNumber: 2,
    dayOfWeekNumber: 4,
    goldAmount: 80,
    bonusItemId: "shop-acc-ruptura-necklace",
    bonusItemName: 'Colar Met\xE1lico Pingente "R"',
    bonusItemFallbackGold: 180,
    label: 'Colar Met\xE1lico com Pingente "R" de Ruptura',
    shortBadge: 'Colar "R"',
    rarity: "epico"
  },
  {
    cycleDay: 12,
    weekNumber: 2,
    dayOfWeekNumber: 5,
    goldAmount: 80,
    label: "+80 Gold de Ofensiva",
    shortBadge: "+80 Gold",
    rarity: "raro"
  },
  {
    cycleDay: 13,
    weekNumber: 2,
    dayOfWeekNumber: 6,
    goldAmount: 180,
    label: "Super Ofensiva \xB7 +180 Gold",
    shortBadge: "+180 Gold",
    rarity: "epico"
  },
  {
    cycleDay: 14,
    weekNumber: 2,
    dayOfWeekNumber: 7,
    goldAmount: 80,
    bonusItemId: "shop-pet-dog-golden",
    bonusItemName: "Dog Golden Retriever",
    bonusItemFallbackGold: 320,
    label: "Item Raro \xB7 Pet Golden Retriever",
    shortBadge: "Golden Dog",
    rarity: "mitico"
  }
];
function getStreakCalendarRewardForDay(streakDay) {
  const safeDay = Math.max(1, Math.floor(Number(streakDay) || 1));
  const cycleIndex = (safeDay - 1) % STREAK_CALENDAR_REWARDS.length;
  return STREAK_CALENDAR_REWARDS[cycleIndex];
}
function getStreakCalendarClaimKey(cycleNumber, cycleDay) {
  return `calendar_claim:c${Math.max(1, Math.floor(cycleNumber))}:d${Math.max(1, Math.min(14, Math.floor(cycleDay)))}`;
}
function getStreakCalendarCycleState(params) {
  const streak = Math.max(0, Math.floor(Number(params.streak) || 0));
  const totalDays = Math.max(0, Math.floor(Number(params.totalCompletedDays) || 0));
  const effectiveDays = Math.max(streak, totalDays);
  const latestCycleNumber = effectiveDays > 0 ? Math.floor((effectiveDays - 1) / 14) + 1 : 1;
  const latestCompletedInCycle = effectiveDays > 0 ? (effectiveDays - 1) % 14 + 1 : 0;
  const keySet = new Set(Array.isArray(params.rewardedKeys) ? params.rewardedKeys : []);
  let cycleNumber = latestCycleNumber;
  let completedInCycle = latestCompletedInCycle;
  if (latestCycleNumber > 1) {
    for (let c = 1; c < latestCycleNumber; c += 1) {
      let hasUnclaimedInPrevCycle = false;
      for (let d = 1; d <= 14; d += 1) {
        if (!keySet.has(getStreakCalendarClaimKey(c, d))) {
          hasUnclaimedInPrevCycle = true;
          break;
        }
      }
      if (hasUnclaimedInPrevCycle) {
        cycleNumber = c;
        completedInCycle = 14;
        break;
      }
    }
  }
  const claimedDays = /* @__PURE__ */ new Set();
  const claimableDays = [];
  for (let day = 1; day <= 14; day += 1) {
    const key = getStreakCalendarClaimKey(cycleNumber, day);
    if (keySet.has(key)) {
      claimedDays.add(day);
    } else if (day <= completedInCycle) {
      claimableDays.push(day);
    }
  }
  return {
    effectiveDays,
    cycleNumber,
    completedInCycle,
    claimedDays,
    claimableDays
  };
}
function computeGoalGoldReward(goal, referenceIsoDate) {
  const text = `${goal.title || ""} ${goal.frequencyLabel || ""}`.toLowerCase();
  const yearMatch = /(?:^|\b(?:em|por|durante|para|pr[oó]ximos?|daqui\s+a|meta\s+de|desafio(?:\s+de)?|jornada(?:\s+de)?)\s+)(\d+)\s*anos?\b/.exec(text);
  if (yearMatch) {
    const years = Math.max(1, Math.min(3, Number(yearMatch[1]) || 1));
    const months = years * 12;
    return { gold: months * GOLD_REWARDS.GOAL_BASE_PER_MONTH, months };
  }
  const monthMatch = /(?:^|\b(?:em|por|durante|para|pr[oó]ximos?|daqui\s+a|meta\s+de|desafio(?:\s+de)?|jornada(?:\s+de)?)\s+)(\d+)\s*m[eê]s(?:es)?\b/.exec(text);
  if (monthMatch) {
    const months = Math.max(1, Math.min(24, Number(monthMatch[1]) || 1));
    return { gold: months * GOLD_REWARDS.GOAL_BASE_PER_MONTH, months };
  }
  const dayMatch = /(?:^|\b(?:em|por|durante|para|pr[oó]ximos?|daqui\s+a|meta\s+de|jornada(?:\s+de)?|desafio(?:\s+de)?)\s+)(\d+)\s*dias?\b/.exec(text);
  if (dayMatch) {
    const days = Number(dayMatch[1]) || 30;
    const months = Math.max(1, Math.min(24, Math.round(days / 30)));
    return { gold: months * GOLD_REWARDS.GOAL_BASE_PER_MONTH, months };
  }
  if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) {
    const refMs = referenceIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(referenceIsoDate) ? Date.parse(`${referenceIsoDate}T12:00:00Z`) : Date.now();
    const targetMs = Date.parse(`${goal.targetDate}T12:00:00Z`);
    if (Number.isFinite(targetMs) && Number.isFinite(refMs) && targetMs > refMs) {
      const diffDays = (targetMs - refMs) / (1e3 * 60 * 60 * 24);
      const months = Math.max(1, Math.min(24, Math.round(diffDays / 30) || 1));
      return { gold: months * GOLD_REWARDS.GOAL_BASE_PER_MONTH, months };
    }
  }
  return { gold: GOLD_REWARDS.GOAL_BASE_PER_MONTH, months: 1 };
}
var PERMANENT_REWARD_KEY_PREFIXES = [
  "medal:",
  "goal:",
  "share:",
  "calendar_claim:",
  "streak_item:",
  "pact_milestone_7:",
  "league_reward:",
  "onboarding_ftue"
];
function compactRewardedKeys(keys) {
  const unique = Array.from(new Set(keys.filter((k) => typeof k === "string")));
  const permanent = unique.filter(
    (k) => PERMANENT_REWARD_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))
  );
  const transient = unique.filter((k) => !PERMANENT_REWARD_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))).slice(-2e3);
  return [...permanent, ...transient];
}
function sanitizeAvatarAgainstWallet(candidate, fallback, ownedItemIds) {
  const ownedSet = new Set(ownedItemIds);
  const next = { ...candidate };
  const outfitItem = GOLD_SHOP_ITEMS.find((i) => i.outfitId && i.outfitId === next.outfit);
  if (outfitItem && !ownedSet.has(outfitItem.id)) {
    const fbItem = GOLD_SHOP_ITEMS.find((i) => i.outfitId && i.outfitId === fallback.outfit);
    next.outfit = fbItem && !ownedSet.has(fbItem.id) ? "hoodie" : fallback.outfit;
  }
  const acc1Item = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === next.accessory);
  if (acc1Item && !ownedSet.has(acc1Item.id)) {
    const fbAcc1 = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === fallback.accessory);
    next.accessory = fbAcc1 && !ownedSet.has(fbAcc1.id) ? "none" : fallback.accessory;
  }
  const acc2Item = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === next.accessory2);
  if (acc2Item && !ownedSet.has(acc2Item.id)) {
    const fbAcc2 = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === fallback.accessory2);
    next.accessory2 = fbAcc2 && !ownedSet.has(fbAcc2.id) ? "none" : fallback.accessory2 ?? "none";
  }
  const auraItem = GOLD_SHOP_ITEMS.find((i) => i.auraId && i.auraId === next.aura);
  if (auraItem && !ownedSet.has(auraItem.id)) {
    const fbAura = GOLD_SHOP_ITEMS.find((i) => i.auraId && i.auraId === fallback.aura);
    next.aura = fbAura && !ownedSet.has(fbAura.id) ? "none" : fallback.aura;
  }
  const vehicleItem = GOLD_SHOP_ITEMS.find((i) => i.vehicleId && i.vehicleId === next.vehicle);
  if (vehicleItem && !ownedSet.has(vehicleItem.id)) {
    const fbVeh = GOLD_SHOP_ITEMS.find((i) => i.vehicleId && i.vehicleId === fallback.vehicle);
    next.vehicle = fbVeh && !ownedSet.has(fbVeh.id) ? "none" : fallback.vehicle ?? "none";
  }
  const petItem = GOLD_SHOP_ITEMS.find((i) => i.petId && i.petId === next.pet);
  if (petItem && !ownedSet.has(petItem.id)) {
    const fbPet = GOLD_SHOP_ITEMS.find((i) => i.petId && i.petId === fallback.pet);
    next.pet = fbPet && !ownedSet.has(fbPet.id) ? "none" : fallback.pet ?? "none";
  }
  return next;
}
function mergeGoldWallets(localWallet, remoteWallet, userStats) {
  const normLocal = normalizeGoldWallet(localWallet, userStats);
  const normRemote = normalizeGoldWallet(remoteWallet, userStats);
  if (!localWallet?.initialized && remoteWallet?.initialized) return normRemote;
  if (localWallet?.initialized && !remoteWallet?.initialized) return normLocal;
  const mergedOwned = Array.from(/* @__PURE__ */ new Set([...normLocal.ownedItemIds, ...normRemote.ownedItemIds]));
  const mergedKeys = compactRewardedKeys([...normLocal.rewardedKeys, ...normRemote.rewardedKeys]);
  const mergedFreezeDates = Array.from(
    /* @__PURE__ */ new Set([...normLocal.streakFreezeUsedDates ?? [], ...normRemote.streakFreezeUsedDates ?? []])
  ).slice(-60);
  const localFreezeUsed = normLocal.streakFreezeUsedDates?.length ?? 0;
  const remoteFreezeUsed = normRemote.streakFreezeUsedDates?.length ?? 0;
  let primary;
  let secondary;
  if (remoteFreezeUsed > localFreezeUsed) {
    primary = normRemote;
    secondary = normLocal;
  } else if (localFreezeUsed > remoteFreezeUsed) {
    primary = normLocal;
    secondary = normRemote;
  } else if (normRemote.ownedItemIds.length !== normLocal.ownedItemIds.length) {
    primary = normRemote.ownedItemIds.length > normLocal.ownedItemIds.length ? normRemote : normLocal;
    secondary = primary === normRemote ? normLocal : normRemote;
  } else {
    primary = normLocal.lifetimeEarned > normRemote.lifetimeEarned || normLocal.rewardedKeys.length > normRemote.rewardedKeys.length ? normLocal : normRemote;
    secondary = primary === normLocal ? normRemote : normLocal;
  }
  const primaryOwnedSet = new Set(primary.ownedItemIds);
  const mergedKeysSet = new Set(mergedKeys);
  let extraItemCatalogCost = 0;
  for (const itemId of secondary.ownedItemIds) {
    if (!primaryOwnedSet.has(itemId) && !mergedKeysSet.has(`streak_item:${itemId}`)) {
      const catalogItem = GOLD_SHOP_ITEMS.find((i) => i.id === itemId);
      if (catalogItem && catalogItem.priceGold > 0) {
        extraItemCatalogCost += catalogItem.priceGold;
      }
    }
  }
  const secondaryActualSpent = Math.max(0, secondary.lifetimeEarned - secondary.balance);
  const extraPurchaseCost = Math.min(extraItemCatalogCost, secondaryActualSpent);
  const extraEarned = Math.max(0, secondary.lifetimeEarned - primary.lifetimeEarned);
  const reconciledBalance = Math.max(0, primary.balance + extraEarned - extraPurchaseCost);
  return {
    initialized: true,
    balance: reconciledBalance,
    lifetimeEarned: Math.max(normLocal.lifetimeEarned, normRemote.lifetimeEarned),
    ownedItemIds: mergedOwned,
    rewardedKeys: mergedKeys,
    equippedCelebration: primary.equippedCelebration,
    streakFreezeCount: primary.streakFreezeCount ?? 0,
    streakFreezeUsedDates: mergedFreezeDates
  };
}
function normalizeGoldWallet(raw, userStats) {
  const validCelebrations = [
    "classic",
    "gold_rain",
    "fireworks_festival",
    "lightning_storm",
    "cosmic_supernova",
    "champion_trophy"
  ];
  const ownedItemIds = Array.from(
    new Set(
      Array.isArray(raw?.ownedItemIds) ? raw.ownedItemIds.filter((id) => typeof id === "string") : []
    )
  );
  const rewardedKeys = Array.isArray(raw?.rewardedKeys) ? compactRewardedKeys(raw.rewardedKeys) : [];
  const equippedCelebration = raw?.equippedCelebration && validCelebrations.includes(raw.equippedCelebration) ? raw.equippedCelebration : "classic";
  const streakFreezeCount = Math.max(0, Math.min(3, Math.floor(Number(raw?.streakFreezeCount ?? 0))));
  const streakFreezeUsedDates = Array.isArray(raw?.streakFreezeUsedDates) ? Array.from(
    new Set(
      raw.streakFreezeUsedDates.filter(
        (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
      )
    )
  ).slice(-60) : [];
  if (raw?.initialized) {
    const balance = Math.max(0, Math.floor(Number(raw.balance ?? 0)));
    const lifetimeEarned = Math.max(balance, Math.floor(Number(raw.lifetimeEarned ?? balance)));
    return {
      initialized: true,
      balance,
      lifetimeEarned,
      ownedItemIds,
      rewardedKeys,
      equippedCelebration,
      streakFreezeCount,
      streakFreezeUsedDates
    };
  }
  const completedDays = Math.max(0, Math.floor(Number(userStats?.totalCompletedDays ?? 0)));
  const xp = Math.max(0, Math.floor(Number(userStats?.xp ?? 0)));
  const initialGold = completedDays * GOLD_REWARDS.STREAK_DAY_COMPLETED + Math.floor(xp / 5);
  return {
    initialized: true,
    balance: initialGold,
    lifetimeEarned: initialGold,
    ownedItemIds,
    rewardedKeys,
    equippedCelebration,
    streakFreezeCount,
    streakFreezeUsedDates
  };
}
function awardGoldOnce(wallet, rewardKey, amount) {
  const cleanAmount = Math.max(0, Math.floor(amount));
  if (cleanAmount <= 0 || wallet.rewardedKeys.includes(rewardKey)) {
    return { wallet, awarded: 0 };
  }
  const nextKeys = compactRewardedKeys([...wallet.rewardedKeys, rewardKey]);
  return {
    awarded: cleanAmount,
    wallet: {
      ...wallet,
      initialized: true,
      balance: wallet.balance + cleanAmount,
      lifetimeEarned: wallet.lifetimeEarned + cleanAmount,
      rewardedKeys: nextKeys
    }
  };
}
function unlockStreakMilestoneItemOnce(wallet, rewardKey, itemId, fallbackGold = 160) {
  if (wallet.rewardedKeys.includes(rewardKey)) {
    return { wallet, unlockedItemId: null, bonusGold: 0 };
  }
  const alreadyOwned = wallet.ownedItemIds.includes(itemId);
  const nextKeys = compactRewardedKeys([...wallet.rewardedKeys, rewardKey]);
  if (alreadyOwned) {
    const bonus = Math.max(0, Math.floor(fallbackGold));
    return {
      unlockedItemId: null,
      bonusGold: bonus,
      wallet: {
        ...wallet,
        initialized: true,
        balance: wallet.balance + bonus,
        lifetimeEarned: wallet.lifetimeEarned + bonus,
        rewardedKeys: nextKeys
      }
    };
  }
  return {
    unlockedItemId: itemId,
    bonusGold: 0,
    wallet: {
      ...wallet,
      initialized: true,
      ownedItemIds: Array.from(/* @__PURE__ */ new Set([...wallet.ownedItemIds, itemId])),
      rewardedKeys: nextKeys
    }
  };
}

// src/server/serverUtils.ts
var UUID_V1_TO_V5_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isValidUuid(value) {
  return typeof value === "string" && UUID_V1_TO_V5_REGEX.test(value.trim());
}
function safeJsonParse(raw, fallback) {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === void 0 ? fallback : parsed;
  } catch {
    return fallback;
  }
}
var ALLOWED_PUSH_HOST_EXACT = /* @__PURE__ */ new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com"
]);
var ALLOWED_PUSH_HOST_SUFFIXES = [
  ".push.apple.com",
  ".notify.windows.com",
  ".push.samsungosp.com",
  ".push.services.mozilla.com"
];
function isAllowedPushEndpoint(rawEndpoint) {
  if (!rawEndpoint || typeof rawEndpoint !== "string" || rawEndpoint.length > 2048) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(rawEndpoint.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.includes(":") || // blocks IPv6 literals ([::1], [fc00::], [::ffff:127.0.0.1])
  /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || // blocks raw IPv4 literals
  host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (ALLOWED_PUSH_HOST_EXACT.has(host)) {
    return true;
  }
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length
  );
}
function computeRetryDelayMs(attempt, baseMs = 2e3, maxMs = 3e4) {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(maxMs, baseMs * Math.pow(2, safeAttempt));
}
function createRateLimiter(options) {
  const windowMs = Math.max(1e3, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxEntries = Math.max(100, options.maxEntries ?? 5e3);
  const buckets = /* @__PURE__ */ new Map();
  function pruneExpired(now) {
    if (buckets.size <= maxEntries) return;
    for (const [k, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(k);
      }
    }
    if (buckets.size > maxEntries) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== void 0) {
        buckets.delete(oldestKey);
      }
    }
  }
  return {
    check(key, now = Date.now()) {
      const current = buckets.get(key);
      if (!current || current.resetAt <= now) {
        pruneExpired(now);
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          retryAfterSeconds: 0
        };
      }
      if (current.count >= maxRequests) {
        const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1e3));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds
        };
      }
      current.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - current.count),
        retryAfterSeconds: 0
      };
    },
    reset(key) {
      if (key) {
        buckets.delete(key);
      } else {
        buckets.clear();
      }
    },
    size() {
      return buckets.size;
    }
  };
}
function buildDailyLogSupabasePayload(params) {
  return {
    user_id: params.userId,
    log_date: params.logDate,
    completed_task_ids: params.completedTaskIds,
    wake_steps_completed: params.wakeStepsCompleted,
    nma_score: Math.min(6, Math.max(1, Math.round(params.nmaScore))),
    minutes_focused: Math.max(0, Math.round(params.minutesFocused)),
    pages_read_today: Math.max(0, Math.round(params.pagesReadToday)),
    routine_completed: Boolean(params.routineCompleted),
    updated_at: params.updatedAt ?? (/* @__PURE__ */ new Date()).toISOString()
  };
}
function hasNonUuidKeys(payload, requiredUuidKeys, optionalUuidKeys = []) {
  for (const key of requiredUuidKeys) {
    if (key in payload && !isValidUuid(payload[key])) {
      return true;
    }
  }
  for (const key of optionalUuidKeys) {
    const val = payload[key];
    if (val !== void 0 && val !== null && val !== "" && !isValidUuid(val)) {
      return true;
    }
  }
  return false;
}
function computeLocalTimeAtOffset(now, timezoneOffsetMinutes) {
  const safeOffset = Number.isFinite(timezoneOffsetMinutes) ? Math.max(-840, Math.min(840, Math.round(timezoneOffsetMinutes))) : 180;
  const localMs = now.getTime() - safeOffset * 6e4;
  const local = new Date(localMs);
  const yyyy = local.getUTCFullYear();
  const mm = String(local.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(local.getUTCDate()).padStart(2, "0");
  const hh = String(local.getUTCHours()).padStart(2, "0");
  const min = String(local.getUTCMinutes()).padStart(2, "0");
  return {
    hhmm: `${hh}:${min}`,
    isoDate: `${yyyy}-${mm}-${dd}`,
    dayOfWeek: local.getUTCDay()
  };
}

// src/server/seedDefaults.ts
function buildDefaultBookTasks(userId, starterGoalId) {
  return [
    {
      userId,
      goalId: null,
      title: "Medita\xE7\xE3o Matinal",
      description: "Posicione-se confortavelmente fora da cama, fa\xE7a 3 ciclos de respira\xE7\xE3o guiada (inspire 3s, pause 3s, expire 3s) e acompanhe a Medita\xE7\xE3o Matinal para centrar sua mente antes do dia.",
      saverType: "SILENCE",
      fiee: "ESPIRITUAL",
      lifeArea: "ESPIRITUALIDADE",
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: "05:35",
      priority: "essencial",
      targetMetricLabel: "minutos",
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-sil-1", label: "Sentar em posi\xE7\xE3o de medita\xE7\xE3o fora da cama", done: false },
        { id: "st-sil-2", label: "3 ciclos de respira\xE7\xE3o 3-3-3s + v\xEDdeo guiado", done: false }
      ],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true
    },
    {
      userId,
      goalId: starterGoalId,
      title: "Afirma\xE7\xF5es de Identidade",
      description: "Declare em voz alta com convic\xE7\xE3o quem voc\xEA escolheu se tornar, seus objetivos priorit\xE1rios e as a\xE7\xF5es di\xE1rias que sustentam sua alta performance.",
      saverType: "AFFIRMATIONS",
      fiee: "EMOCIONAL",
      lifeArea: "MENTALIDADE",
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: "05:40",
      priority: "essencial",
      targetMetricLabel: "afirma\xE7\xF5es",
      targetMetricValue: 2,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-aff-1", label: "Ler afirma\xE7\xE3o principal em voz alta", done: false },
        { id: "st-aff-2", label: "Alinhar postura e respira\xE7\xE3o", done: false }
      ],
      sortOrder: 2,
      isDefaultBookTask: true,
      active: true
    },
    {
      userId,
      goalId: starterGoalId,
      title: "Visualiza\xE7\xE3o Estrat\xE9gica",
      description: "Simula\xE7\xE3o mental multissensorial: feche os olhos, veja e sinta a execu\xE7\xE3o disciplinada das suas Metas de \xC1pice e do seu dia produtivo.",
      saverType: "VISUALIZATION",
      fiee: "EMOCIONAL",
      lifeArea: "CARREIRA",
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: "05:45",
      priority: "alta",
      targetMetricLabel: "minutos",
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-vis-1", label: "Visualizar Metas de \xC1pice realizadas", done: false },
        { id: "st-vis-2", label: "Simular execu\xE7\xE3o da tarefa priorit\xE1ria do dia", done: false }
      ],
      sortOrder: 3,
      isDefaultBookTask: true,
      active: true
    },
    {
      userId,
      goalId: null,
      title: "Ativa\xE7\xE3o Corporal (Exerc\xEDcios)",
      description: "Eleve sua frequ\xEAncia card\xEDaca logo cedo (mobilidade, corrida, calistenia ou treino r\xE1pido) para liberar neurotransmissores de foco e energia.",
      saverType: "EXERCISE",
      fiee: "FISICA",
      lifeArea: "SAUDE",
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: "05:50",
      priority: "essencial",
      targetMetricLabel: "minutos",
      targetMetricValue: 20,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-exe-1", label: "Mobilidade articular ou alongamento", done: false },
        { id: "st-exe-2", label: "Elevar frequ\xEAncia card\xEDaca (m\xEDn. 10 min)", done: false }
      ],
      sortOrder: 4,
      isDefaultBookTask: true,
      active: true
    },
    {
      userId,
      goalId: null,
      title: "Leitura de Alta Absor\xE7\xE3o",
      description: "Leia pelo menos 10 p\xE1ginas por dia de uma obra t\xE9cnica, filos\xF3fica ou de desenvolvimento (3.650 p\xE1ginas/ano = ~18 livros).",
      saverType: "READING",
      fiee: "INTELECTUAL",
      lifeArea: "MENTALIDADE",
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: "06:10",
      priority: "alta",
      targetMetricLabel: "p\xE1ginas",
      targetMetricValue: 10,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-rea-1", label: "Definir inten\xE7\xE3o antes de abrir o livro", done: false },
        { id: "st-rea-2", label: "Extrair 1 ideia pr\xE1tica aplic\xE1vel hoje", done: false }
      ],
      sortOrder: 5,
      isDefaultBookTask: true,
      active: true
    },
    {
      userId,
      goalId: null,
      title: "Registro no Di\xE1rio (Clareza & Foco)",
      description: "Organize a mente no papel: registre motivos de gratid\xE3o, avan\xE7os reais, pontos de ajuste e o compromisso inegoci\xE1vel do dia.",
      saverType: "SCRIBING",
      fiee: "INTELECTUAL",
      lifeArea: "MENTALIDADE",
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: "06:30",
      priority: "essencial",
      targetMetricLabel: "minutos",
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [
        { id: "st-scr-1", label: "Listar 3 gratid\xF5es e 2 realiza\xE7\xF5es", done: false },
        { id: "st-scr-2", label: "Definir compromisso priorit\xE1rio de hoje", done: false }
      ],
      sortOrder: 6,
      isDefaultBookTask: true,
      active: true
    }
  ];
}
function buildDefaultGoal(userId) {
  const futureDate = /* @__PURE__ */ new Date();
  futureDate.setDate(futureDate.getDate() + 30);
  const isoDate = futureDate.toISOString().slice(0, 10);
  return {
    userId,
    title: "Consolidar a Jornada de 30 Dias e Performance de \xC1pice",
    lifeArea: "SAUDE",
    currentScore: 5,
    targetScore: 10,
    deepWhy: "Iniciar o dia com clareza mental e energia f\xEDsica antes das 8h para conduzir meus projetos com foco e presen\xE7a real.",
    identityCommitment: "Sou algu\xE9m que honra seus compromissos di\xE1rios, acima das desculpas moment\xE2neas.",
    committedAction: "Completar o Protocolo de Ativa\xE7\xE3o (Mente e Corpo) diariamente e registrar no di\xE1rio.",
    frequencyLabel: "Di\xE1rio \xB7 05:30 \xE0s 06:35",
    targetDate: isoDate,
    progressPct: 15,
    status: "active"
  };
}
function buildDefaultAffirmation(userId) {
  return {
    userId,
    lifeArea: "MENTALIDADE",
    whatIWant: "Construir clareza mental, disciplina consistente e alta performance sustent\xE1vel.",
    whyIWantIt: "Porque a qualidade da minha primeira hora define a dire\xE7\xE3o, a energia e os resultados do meu dia.",
    whoICommitToBe: "Uma pessoa comprometida com a excel\xEAncia que age com inten\xE7\xE3o, foco e const\xE2ncia.",
    whatICommitToDo: "Despertar no primeiro alarme, hidratar o corpo e executar meu Protocolo de Ativa\xE7\xE3o antes das 8h.",
    inspiringQuote: "A disciplina que voc\xEA pratica em sil\xEAncio pela manh\xE3 constr\xF3i a liberdade que voc\xEA vive ao longo do dia.",
    active: true
  };
}

// src/server/db.ts
var DATA_DIR = path.resolve(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
var DB_PATH = path.join(DATA_DIR, "miracle.db");
if (!fs.existsSync(DB_PATH) || fs.statSync(DB_PATH).size === 0) {
  for (const suffix of ["-wal", "-shm"]) {
    const sidecar = `${DB_PATH}${suffix}`;
    if (fs.existsSync(sidecar)) {
      try {
        fs.unlinkSync(sidecar);
      } catch {
      }
    }
  }
}
var db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      xp INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      total_completed_days INTEGER NOT NULL DEFAULT 0,
      total_pages_read INTEGER NOT NULL DEFAULT 0,
      total_journal_entries INTEGER NOT NULL DEFAULT 0,
      avatar_json TEXT NOT NULL,
      preferences_json TEXT NOT NULL,
      token_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals_level10 (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      life_area TEXT NOT NULL,
      current_score INTEGER NOT NULL DEFAULT 5,
      target_score INTEGER NOT NULL DEFAULT 10,
      deep_why TEXT NOT NULL DEFAULT '',
      identity_commitment TEXT NOT NULL DEFAULT '',
      committed_action TEXT NOT NULL DEFAULT '',
      frequency_label TEXT NOT NULL DEFAULT 'Di\xE1rio',
      target_date TEXT NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS morning_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal_id TEXT REFERENCES goals_level10(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      saver_type TEXT NOT NULL,
      fiee TEXT NOT NULL,
      life_area TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 10,
      six_min_duration_seconds INTEGER NOT NULL DEFAULT 60,
      scheduled_time TEXT NOT NULL DEFAULT '05:30',
      priority TEXT NOT NULL DEFAULT 'essencial',
      target_metric_label TEXT NOT NULL DEFAULT 'minutos',
      target_metric_value INTEGER NOT NULL DEFAULT 10,
      days_of_week_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
      subtasks_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_default_book_task INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      routine_scope TEXT NOT NULL DEFAULT 'morning',
      task_format TEXT NOT NULL DEFAULT 'standard',
      youtube_url TEXT NOT NULL DEFAULT '',
      youtube_video_id TEXT NOT NULL DEFAULT '',
      reminder_enabled INTEGER NOT NULL DEFAULT 0,
      reminder_time TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS affirmations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      life_area TEXT NOT NULL,
      what_i_want TEXT NOT NULL,
      why_i_want_it TEXT NOT NULL,
      who_i_commit_to_be TEXT NOT NULL,
      what_i_commit_to_do TEXT NOT NULL,
      inspiring_quote TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      log_date TEXT NOT NULL,
      completed_task_ids_json TEXT NOT NULL DEFAULT '[]',
      wake_steps_json TEXT NOT NULL DEFAULT '[]',
      nma_score INTEGER NOT NULL DEFAULT 1,
      minutes_focused INTEGER NOT NULL DEFAULT 0,
      pages_read_today INTEGER NOT NULL DEFAULT 0,
      routine_completed INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, log_date)
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entry_date TEXT NOT NULL,
      gratitude TEXT NOT NULL DEFAULT '',
      accomplishments TEXT NOT NULL DEFAULT '',
      improvements TEXT NOT NULL DEFAULT '',
      commitments TEXT NOT NULL DEFAULT '',
      daily_synopsis TEXT NOT NULL DEFAULT '',
      dominant_feeling TEXT NOT NULL DEFAULT '',
      what_i_did TEXT NOT NULL DEFAULT '',
      liked_most TEXT NOT NULL DEFAULT '',
      disliked_most TEXT NOT NULL DEFAULT '',
      feelings_notes TEXT NOT NULL DEFAULT '',
      private_diary_text TEXT NOT NULL DEFAULT '',
      mood_score INTEGER NOT NULL DEFAULT 8,
      energy_score INTEGER NOT NULL DEFAULT 8,
      pages_read INTEGER NOT NULL DEFAULT 0,
      book_title TEXT NOT NULL DEFAULT '',
      shared_to_feed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, entry_date)
    );

    CREATE TABLE IF NOT EXISTS user_medals (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      medal_code TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, medal_code)
    );

    CREATE TABLE IF NOT EXISTS community_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      badge_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS accountability_groups (
      id TEXT PRIMARY KEY,
      creator_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      focus_area TEXT NOT NULL,
      description TEXT NOT NULL,
      wake_up_window TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'open',
      invite_code TEXT
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES accountability_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_messages (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES accountability_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_type TEXT NOT NULL DEFAULT 'checkin',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_group_messages_group_created
      ON group_messages(group_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      timezone_offset_minutes INTEGER NOT NULL DEFAULT 180,
      last_sent_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS community_challenges (
      id TEXT PRIMARY KEY,
      creator_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      challenge_type TEXT NOT NULL DEFAULT 'shared_goal',
      life_area TEXT NOT NULL DEFAULT 'MENTALIDADE',
      target_value INTEGER NOT NULL DEFAULT 30,
      metric_label TEXT NOT NULL DEFAULT 'dias',
      target_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenge_participants (
      challenge_id TEXT NOT NULL REFERENCES community_challenges(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contribution_value INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (challenge_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS user_feedbacks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'sugestao',
      rating INTEGER NOT NULL DEFAULT 5,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'novo',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_releases (
      id TEXT PRIMARY KEY,
      version_tag TEXT UNIQUE NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      validated_by TEXT NOT NULL DEFAULT 'admin@ruptura.app',
      is_active INTEGER NOT NULL DEFAULT 1,
      validated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_logs (
      id TEXT PRIMARY KEY,
      level TEXT NOT NULL DEFAULT 'INFO',
      method TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL DEFAULT '',
      status_code INTEGER NOT NULL DEFAULT 200,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      user_id TEXT,
      message TEXT NOT NULL DEFAULT '',
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_care_log (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      event_key TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'fallback',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_care_log_user_event
      ON ai_care_log(user_id, event_key, created_at DESC);

    CREATE TABLE IF NOT EXISTS ai_pregenerated_queue (
      cache_key TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      angry_phrase TEXT,
      source TEXT NOT NULL DEFAULT 'gemini',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_pregen_created
      ON ai_pregenerated_queue(created_at DESC);

    CREATE TABLE IF NOT EXISTS weekly_league_members (
      id TEXT PRIMARY KEY,
      week_key TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'bronze',
      bucket_index INTEGER NOT NULL DEFAULT 0,
      user_id TEXT NOT NULL,
      weekly_xp INTEGER NOT NULL DEFAULT 0,
      promoted INTEGER NOT NULL DEFAULT 0,
      relegated INTEGER NOT NULL DEFAULT 0,
      reward_claimed INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(week_key, user_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_weekly_league_bucket
      ON weekly_league_members(week_key, tier, bucket_index, weekly_xp DESC);

    CREATE INDEX IF NOT EXISTS idx_weekly_league_user
      ON weekly_league_members(user_id, week_key DESC);

    CREATE TABLE IF NOT EXISTS morning_pacts (
      id TEXT PRIMARY KEY,
      invite_code TEXT NOT NULL UNIQUE,
      creator_id TEXT NOT NULL,
      partner_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      duo_streak INTEGER NOT NULL DEFAULT 0,
      best_duo_streak INTEGER NOT NULL DEFAULT 0,
      last_both_completed_date TEXT,
      last_nudge_by TEXT,
      last_nudge_date TEXT,
      milestone_7_claimed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (partner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_morning_pacts_creator
      ON morning_pacts(creator_id, status);

    CREATE INDEX IF NOT EXISTS idx_morning_pacts_partner
      ON morning_pacts(partner_id, status);
  `);
  const challengeCols = db.prepare("PRAGMA table_info(community_challenges)").all().map((c) => c.name);
  if (!challengeCols.includes("group_id")) {
    db.exec("ALTER TABLE community_challenges ADD COLUMN group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE;");
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_community_challenges_group_id ON community_challenges(group_id);");
  const taskCols = new Set(
    db.prepare("PRAGMA table_info(morning_tasks)").all().map((c) => c.name)
  );
  if (!taskCols.has("routine_scope")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN routine_scope TEXT NOT NULL DEFAULT 'morning';");
  }
  if (!taskCols.has("task_format")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN task_format TEXT NOT NULL DEFAULT 'standard';");
  }
  if (!taskCols.has("youtube_url")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';");
  }
  if (!taskCols.has("youtube_video_id")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN youtube_video_id TEXT NOT NULL DEFAULT '';");
  }
  if (!taskCols.has("reminder_enabled")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 0;");
  }
  if (!taskCols.has("reminder_time")) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN reminder_time TEXT NOT NULL DEFAULT '';");
  }
  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_tasks_user_scope_sort ON morning_tasks(user_id, routine_scope, active, sort_order);"
  );
  ensureSeedGenderAndUuidConsistency();
  seedCommunityIfEmpty();
  seedSocialChallengesIfEmpty();
}
function ensureSeedGenderAndUuidConsistency() {
  try {
    const userCols = db.prepare("PRAGMA table_info(users)").all();
    if (!userCols.some((c) => c.name === "token_version")) {
      db.exec("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0");
    }
  } catch {
  }
  try {
    const goalCols = db.prepare("PRAGMA table_info(goals_level10)").all();
    if (!goalCols.some((c) => c.name === "created_at")) {
      db.exec("ALTER TABLE goals_level10 ADD COLUMN created_at TEXT NOT NULL DEFAULT ''");
    }
  } catch {
  }
  const legacyFictionalUserIds = ["seed-marina", "seed-rafael", "seed-camila"];
  const purgeLegacyFictional = db.transaction(() => {
    for (const botId of legacyFictionalUserIds) {
      db.prepare("DELETE FROM post_likes WHERE user_id = ?").run(botId);
      db.prepare("DELETE FROM community_posts WHERE user_id = ?").run(botId);
      db.prepare("DELETE FROM group_members WHERE user_id = ?").run(botId);
      db.prepare("DELETE FROM challenge_participants WHERE user_id = ?").run(botId);
      db.prepare("DELETE FROM user_follows WHERE follower_id = ? OR following_id = ?").run(botId, botId);
      db.prepare("DELETE FROM user_medals WHERE user_id = ?").run(botId);
      db.prepare("DELETE FROM users WHERE id = ?").run(botId);
    }
    for (const postId of ["post-camila-33", "post-marina-24", "post-rafael-14"]) {
      db.prepare("DELETE FROM post_likes WHERE post_id = ?").run(postId);
      db.prepare("DELETE FROM community_posts WHERE id = ?").run(postId);
    }
  });
  purgeLegacyFictional();
  const legacyMap = [
    ["grp-5am-club", "00000000-0000-4000-a000-000000000001"],
    ["grp-30d-challenge", "00000000-0000-4000-a000-000000000002"],
    ["grp-6min-readers", "00000000-0000-4000-a000-000000000003"]
  ];
  const migrateGroups = db.transaction(() => {
    for (const [legacyId, uuidId] of legacyMap) {
      const legacyRow = db.prepare("SELECT name, focus_area, description, wake_up_window FROM accountability_groups WHERE id = ?").get(legacyId);
      if (!legacyRow) continue;
      db.prepare(
        "INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window) VALUES (?, ?, ?, ?, ?)"
      ).run(uuidId, legacyRow.name, legacyRow.focus_area, legacyRow.description, legacyRow.wake_up_window);
      db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) SELECT ?, user_id, joined_at FROM group_members WHERE group_id = ?").run(
        uuidId,
        legacyId
      );
      db.prepare("DELETE FROM group_members WHERE group_id = ?").run(legacyId);
      db.prepare("DELETE FROM accountability_groups WHERE id = ?").run(legacyId);
    }
  });
  migrateGroups();
  const journalCols = new Set(
    db.prepare("PRAGMA table_info(journal_entries)").all().map(
      (c) => c.name
    )
  );
  const newJournalCols = [
    "dominant_feeling",
    "what_i_did",
    "liked_most",
    "disliked_most",
    "feelings_notes",
    "private_diary_text",
    "reading_insights",
    "morning_checkin_json"
  ];
  for (const col of newJournalCols) {
    if (!journalCols.has(col)) {
      db.exec(`ALTER TABLE journal_entries ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
    }
  }
  const groupCols = new Set(
    db.prepare("PRAGMA table_info(accountability_groups)").all().map(
      (c) => c.name
    )
  );
  if (!groupCols.has("creator_id")) {
    db.exec("ALTER TABLE accountability_groups ADD COLUMN creator_id TEXT REFERENCES users(id) ON DELETE SET NULL");
  }
  if (!groupCols.has("visibility")) {
    db.exec("ALTER TABLE accountability_groups ADD COLUMN visibility TEXT NOT NULL DEFAULT 'open'");
  }
  if (!groupCols.has("invite_code")) {
    db.exec("ALTER TABLE accountability_groups ADD COLUMN invite_code TEXT");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_accountability_groups_invite_code ON accountability_groups(UPPER(invite_code)) WHERE invite_code IS NOT NULL"
  );
  const challengeCols = new Set(
    db.prepare("PRAGMA table_info(community_challenges)").all().map(
      (c) => c.name
    )
  );
  if (!challengeCols.has("group_id")) {
    db.exec(
      "ALTER TABLE community_challenges ADD COLUMN group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE"
    );
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_community_challenges_group_id ON community_challenges(group_id)");
  const openStarterGroups = [
    {
      id: "00000000-0000-4000-a000-000000000001",
      name: "Clube das 5h \xB7 Foco & Carreira",
      focusArea: "CARREIRA",
      description: "Parceiros de evolu\xE7\xE3o comprometidos com o Protocolo de Ativa\xE7\xE3o (Mente e Corpo) entre 05:00 e 06:30 antes de abrir e-mails.",
      wakeUpWindow: "05:00 - 06:30"
    },
    {
      id: "00000000-0000-4000-a000-000000000002",
      name: "Jornada 30 Dias \xB7 Alta Performance",
      focusArea: "SAUDE",
      description: "Apoio m\xFAtuo para atravessar as 3 fases (Ruptura de In\xE9rcia, Tra\xE7\xE3o Neural e Identidade Consolidada) sem falhar dois dias seguidos.",
      wakeUpWindow: "05:30 - 07:30"
    },
    {
      id: "00000000-0000-4000-a000-000000000003",
      name: "Leitores & Ritual Express (6 Min)",
      focusArea: "MENTALIDADE",
      description: "Para profissionais com rotinas intensas que mant\xEAm consist\xEAncia inabal\xE1vel de leitura e di\xE1rio estruturado.",
      wakeUpWindow: "06:00 - 08:00"
    }
  ];
  for (const g of openStarterGroups) {
    db.prepare(
      "INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window, visibility) VALUES (?, ?, ?, ?, ?, 'open')"
    ).run(g.id, g.name, g.focusArea, g.description, g.wakeUpWindow);
  }
  deleteUserAccountLocal("seed-demo");
}
function seedSocialChallengesIfEmpty() {
  const challengeCount = db.prepare("SELECT COUNT(*) as c FROM community_challenges").get();
  if (challengeCount.c > 0) return;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const targetDt = /* @__PURE__ */ new Date();
  targetDt.setDate(targetDt.getDate() + 30);
  const targetDateIso = getLocalIsoDate(targetDt);
  const initialChallenges = [
    {
      id: "00000000-0000-4000-b000-000000000001",
      title: "Esquadr\xE3o 30 Dias de Ruptura",
      description: "Somar 30 dias de ofensiva coletiva concluindo o Protocolo de Ativa\xE7\xE3o antes das 07h.",
      challengeType: "streak_squad",
      lifeArea: "SAUDE",
      targetValue: 30,
      metricLabel: "dias de ofensiva",
      targetDate: targetDateIso
    },
    {
      id: "00000000-0000-4000-b000-000000000002",
      title: "Meta Coletiva de \xC1pice \xB7 500 P\xE1ginas",
      description: "Ler 10+ p\xE1ginas por manh\xE3 em equipe para acelerar nossa evolu\xE7\xE3o intelectual.",
      challengeType: "reading_sprint",
      lifeArea: "MENTALIDADE",
      targetValue: 500,
      metricLabel: "p\xE1ginas lidas",
      targetDate: targetDateIso
    },
    {
      id: "00000000-0000-4000-b000-000000000003",
      title: "Pacto Igni\xE7\xE3o M\xE1xima \xB7 IDA 6 em Dupla/Grupo",
      description: "Acumular 50 despertares com protocolo completo entre os parceiros da meta.",
      challengeType: "shared_goal",
      lifeArea: "CARREIRA",
      targetValue: 50,
      metricLabel: "manh\xE3s com igni\xE7\xE3o total",
      targetDate: targetDateIso
    }
  ];
  const tx = db.transaction(() => {
    for (const ch of initialChallenges) {
      db.prepare(`
        INSERT OR IGNORE INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
        VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ch.id, ch.title, ch.description, ch.challengeType, ch.lifeArea, ch.targetValue, ch.metricLabel, ch.targetDate, nowIso);
    }
  });
  tx();
}
function createUserStarterData(userId) {
  const goalId = crypto3.randomUUID();
  const goalBase = buildDefaultGoal(userId);
  const goal = { id: goalId, ...goalBase };
  db.prepare(`
    INSERT INTO goals_level10 (id, user_id, title, life_area, current_score, target_score, deep_why, identity_commitment, committed_action, frequency_label, target_date, progress_pct, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    goal.id,
    goal.userId,
    goal.title,
    goal.lifeArea,
    goal.currentScore,
    goal.targetScore,
    goal.deepWhy,
    goal.identityCommitment,
    goal.committedAction,
    goal.frequencyLabel,
    goal.targetDate,
    goal.progressPct,
    goal.status
  );
  const tasksBase = buildDefaultBookTasks(userId, goalId);
  const tasks = tasksBase.map((t) => ({ id: crypto3.randomUUID(), ...t }));
  const insertTask = db.prepare(`
    INSERT INTO morning_tasks (id, user_id, goal_id, title, description, saver_type, fiee, life_area, duration_minutes, six_min_duration_seconds, scheduled_time, priority, target_metric_label, target_metric_value, days_of_week_json, subtasks_json, sort_order, is_default_book_task, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of tasks) {
    insertTask.run(
      t.id,
      t.userId,
      t.goalId,
      t.title,
      t.description,
      t.saverType,
      t.fiee,
      t.lifeArea,
      t.durationMinutes,
      t.sixMinDurationSeconds,
      t.scheduledTime,
      t.priority,
      t.targetMetricLabel,
      t.targetMetricValue,
      JSON.stringify(t.daysOfWeek),
      JSON.stringify(t.subtasks),
      t.sortOrder,
      t.isDefaultBookTask ? 1 : 0,
      t.active ? 1 : 0
    );
  }
  const affBase = buildDefaultAffirmation(userId);
  const affirmation = { id: crypto3.randomUUID(), ...affBase };
  db.prepare(`
    INSERT INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    affirmation.id,
    affirmation.userId,
    affirmation.lifeArea,
    affirmation.whatIWant,
    affirmation.whyIWantIt,
    affirmation.whoICommitToBe,
    affirmation.whatICommitToDo,
    affirmation.inspiringQuote,
    affirmation.active ? 1 : 0
  );
  return { goal, tasks, affirmation };
}
function seedCommunityIfEmpty() {
  const groups = [
    {
      id: "00000000-0000-4000-a000-000000000001",
      name: "Clube das 5h \xB7 Foco & Carreira",
      focusArea: "CARREIRA",
      description: "Parceiros de evolu\xE7\xE3o comprometidos com o Protocolo de Ativa\xE7\xE3o (Mente e Corpo) entre 05:00 e 06:30 antes de abrir e-mails.",
      wakeUpWindow: "05:00 - 06:30"
    },
    {
      id: "00000000-0000-4000-a000-000000000002",
      name: "Jornada 30 Dias \xB7 Alta Performance",
      focusArea: "SAUDE",
      description: "Apoio m\xFAtuo para atravessar as 3 fases (Ruptura de In\xE9rcia, Tra\xE7\xE3o Neural e Identidade Consolidada) sem falhar dois dias seguidos.",
      wakeUpWindow: "05:30 - 07:30"
    },
    {
      id: "00000000-0000-4000-a000-000000000003",
      name: "Leitores & Ritual Express (6 Min)",
      focusArea: "MENTALIDADE",
      description: "Para profissionais com rotinas intensas que mant\xEAm consist\xEAncia inabal\xE1vel de leitura e di\xE1rio estruturado.",
      wakeUpWindow: "06:00 - 08:00"
    }
  ];
  for (const g of groups) {
    db.prepare(
      "INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window, visibility) VALUES (?, ?, ?, ?, ?, 'open')"
    ).run(g.id, g.name, g.focusArea, g.description, g.wakeUpWindow);
  }
}
function mapUserRow(row) {
  const xp = Number(row.xp ?? 0);
  const streak = Number(row.streak ?? 0);
  const bestStreak = Number(row.best_streak ?? 0);
  const totalCompletedDays = Number(row.total_completed_days ?? 0);
  const rawPrefs = {
    ...DEFAULT_PREFERENCES,
    ...safeJsonParse(row.preferences_json, {})
  };
  const goldWallet = normalizeGoldWallet(rawPrefs.goldWallet, {
    xp,
    totalCompletedDays,
    streak,
    bestStreak
  });
  const preferences = {
    ...rawPrefs,
    goldWallet
  };
  return {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    bio: String(row.bio ?? ""),
    xp,
    gold: goldWallet.balance,
    streak,
    bestStreak,
    totalCompletedDays,
    totalPagesRead: Number(row.total_pages_read ?? 0),
    totalJournalEntries: Number(row.total_journal_entries ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...safeJsonParse(row.avatar_json, {}) },
    preferences,
    createdAt: String(row.created_at)
  };
}
function getUserMedals(userId) {
  const rows = db.prepare("SELECT medal_code, unlocked_at FROM user_medals WHERE user_id = ?").all(userId);
  const map = new Map(rows.map((r) => [r.medal_code, r.unlocked_at]));
  return MEDAL_CATALOG.map((m) => ({
    ...m,
    unlockedAt: map.get(m.code) ?? null
  }));
}
function syncUserMedals(userId) {
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!userRow) return [];
  const user = mapUserRow(userRow);
  const maxNmaRow = db.prepare("SELECT COALESCE(MAX(nma_score), 1) as m FROM daily_logs WHERE user_id = ?").get(userId);
  const groupCountRow = db.prepare("SELECT COUNT(*) as c FROM group_members WHERE user_id = ?").get(userId);
  const postCountRow = db.prepare("SELECT COUNT(*) as c FROM community_posts WHERE user_id = ?").get(userId);
  const shouldHave = evaluateUnlockedMedals({
    totalCompletedDays: user.totalCompletedDays,
    bestStreak: user.bestStreak,
    maxNmaScore: maxNmaRow.m,
    totalPagesRead: user.totalPagesRead,
    totalJournalEntries: user.totalJournalEntries,
    hasSharedOrJoinedGroup: groupCountRow.c > 0 || postCountRow.c > 0
  });
  const existing = new Set(
    db.prepare("SELECT medal_code FROM user_medals WHERE user_id = ?").all(userId).map((r) => r.medal_code)
  );
  const newlyUnlocked = [];
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (const code of shouldHave) {
    if (!existing.has(code)) {
      db.prepare("INSERT INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)").run(
        userId,
        code,
        now
      );
      newlyUnlocked.push(code);
    }
  }
  return newlyUnlocked;
}
function getUserWorkspace(userId) {
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!userRow) return null;
  const user = mapUserRow(userRow);
  const taskRows = db.prepare("SELECT * FROM morning_tasks WHERE user_id = ? ORDER BY sort_order ASC, rowid ASC").all(userId);
  const tasks = taskRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    goalId: r.goal_id ? String(r.goal_id) : null,
    title: String(r.title),
    description: String(r.description),
    saverType: r.saver_type,
    fiee: r.fiee,
    lifeArea: r.life_area,
    durationMinutes: Number(r.duration_minutes),
    sixMinDurationSeconds: Number(r.six_min_duration_seconds),
    scheduledTime: String(r.scheduled_time),
    priority: r.priority,
    targetMetricLabel: String(r.target_metric_label),
    targetMetricValue: Number(r.target_metric_value),
    daysOfWeek: JSON.parse(String(r.days_of_week_json || "[0,1,2,3,4,5,6]")),
    subtasks: JSON.parse(String(r.subtasks_json || "[]")),
    sortOrder: Number(r.sort_order),
    isDefaultBookTask: Boolean(r.is_default_book_task),
    active: Boolean(r.active),
    routineScope: r.routine_scope === "daily" ? "daily" : "morning",
    taskFormat: typeof r.task_format === "string" && r.task_format ? r.task_format : "standard",
    youtubeUrl: String(r.youtube_url ?? ""),
    youtubeVideoId: String(r.youtube_video_id ?? ""),
    reminderEnabled: Boolean(r.reminder_enabled),
    reminderTime: String(r.reminder_time ?? "")
  }));
  const goalRows = db.prepare("SELECT * FROM goals_level10 WHERE user_id = ? ORDER BY rowid DESC").all(userId);
  const goals = goalRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    lifeArea: r.life_area,
    currentScore: Number(r.current_score),
    targetScore: Number(r.target_score),
    deepWhy: String(r.deep_why),
    identityCommitment: String(r.identity_commitment),
    committedAction: String(r.committed_action),
    frequencyLabel: String(r.frequency_label),
    targetDate: String(r.target_date),
    progressPct: Number(r.progress_pct),
    status: r.status
  }));
  const affRows = db.prepare("SELECT * FROM affirmations WHERE user_id = ? ORDER BY rowid DESC").all(userId);
  const affirmations = affRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    lifeArea: r.life_area,
    whatIWant: String(r.what_i_want),
    whyIWantIt: String(r.why_i_want_it),
    whoICommitToBe: String(r.who_i_commit_to_be),
    whatICommitToDo: String(r.what_i_commit_to_do),
    inspiringQuote: String(r.inspiring_quote),
    active: Boolean(r.active)
  }));
  const logRows = db.prepare("SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 365").all(userId);
  const logs = logRows.map((r) => ({
    date: String(r.log_date),
    completedTaskIds: JSON.parse(String(r.completed_task_ids_json || "[]")),
    wakeStepsCompleted: JSON.parse(String(r.wake_steps_json || "[]")),
    nmaScore: Number(r.nma_score ?? 1),
    minutesFocused: Number(r.minutes_focused ?? 0),
    pagesReadToday: Number(r.pages_read_today ?? 0),
    routineCompleted: Boolean(r.routine_completed)
  }));
  const journalRows = db.prepare("SELECT * FROM journal_entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT 365").all(userId);
  const journals = journalRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    date: String(r.entry_date),
    gratitude: String(r.gratitude ?? ""),
    accomplishments: String(r.accomplishments ?? ""),
    improvements: String(r.improvements ?? ""),
    commitments: String(r.commitments ?? ""),
    dailySynopsis: String(r.daily_synopsis ?? ""),
    dominantFeeling: String(r.dominant_feeling ?? ""),
    whatIDid: String(r.what_i_did ?? ""),
    likedMost: String(r.liked_most ?? ""),
    dislikedMost: String(r.disliked_most ?? ""),
    feelingsNotes: String(r.feelings_notes ?? ""),
    privateDiaryText: String(r.private_diary_text ?? ""),
    moodScore: Number(r.mood_score),
    energyScore: Number(r.energy_score),
    pagesRead: Number(r.pages_read),
    bookTitle: String(r.book_title),
    readingInsights: String(r.reading_insights ?? ""),
    morningCheckIn: (() => {
      try {
        const raw = r.morning_checkin_json ? JSON.parse(String(r.morning_checkin_json)) : null;
        return raw && typeof raw === "object" && Object.keys(raw).length > 0 ? raw : void 0;
      } catch {
        return void 0;
      }
    })(),
    sharedToFeed: Boolean(r.shared_to_feed),
    updatedAt: String(r.updated_at)
  }));
  const medals = getUserMedals(userId);
  return { user, tasks, goals, affirmations, logs, journals, medals };
}
function getUserHistoryRange(userId, startDate, endDate) {
  const logRows = db.prepare(
    "SELECT * FROM daily_logs WHERE user_id = ? AND log_date >= ? AND log_date <= ? ORDER BY log_date DESC"
  ).all(userId, startDate, endDate);
  const journalRows = db.prepare(
    "SELECT * FROM journal_entries WHERE user_id = ? AND entry_date >= ? AND entry_date <= ? ORDER BY entry_date DESC"
  ).all(userId, startDate, endDate);
  return {
    logs: logRows.map((r) => ({
      date: String(r.log_date),
      completedTaskIds: JSON.parse(String(r.completed_task_ids_json || "[]")),
      wakeStepsCompleted: JSON.parse(String(r.wake_steps_json || "[]")),
      nmaScore: Number(r.nma_score ?? 1),
      minutesFocused: Number(r.minutes_focused ?? 0),
      pagesReadToday: Number(r.pages_read_today ?? 0),
      routineCompleted: Boolean(r.routine_completed)
    })),
    journals: journalRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      date: String(r.entry_date),
      gratitude: String(r.gratitude ?? ""),
      accomplishments: String(r.accomplishments ?? ""),
      improvements: String(r.improvements ?? ""),
      commitments: String(r.commitments ?? ""),
      dailySynopsis: String(r.daily_synopsis ?? ""),
      dominantFeeling: String(r.dominant_feeling ?? ""),
      whatIDid: String(r.what_i_did ?? ""),
      likedMost: String(r.liked_most ?? ""),
      dislikedMost: String(r.disliked_most ?? ""),
      feelingsNotes: String(r.feelings_notes ?? ""),
      privateDiaryText: String(r.private_diary_text ?? ""),
      moodScore: Number(r.mood_score),
      energyScore: Number(r.energy_score),
      pagesRead: Number(r.pages_read),
      bookTitle: String(r.book_title),
      readingInsights: String(r.reading_insights ?? ""),
      morningCheckIn: (() => {
        try {
          const raw = r.morning_checkin_json ? JSON.parse(String(r.morning_checkin_json)) : null;
          return raw && typeof raw === "object" && Object.keys(raw).length > 0 ? raw : void 0;
        } catch {
          return void 0;
        }
      })(),
      sharedToFeed: Boolean(r.shared_to_feed),
      updatedAt: String(r.updated_at)
    }))
  };
}
function mergeUserHistoryRangeIntoSqlite(userId, logs, journals) {
  const tx = db.transaction(() => {
    for (const l of logs) {
      db.prepare(`
        INSERT OR REPLACE INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed)
        VALUES (
          COALESCE((SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?), ?),
          ?, ?, ?, ?, ?, ?, ?, ?
        )
      `).run(
        userId,
        l.date,
        crypto3.randomUUID(),
        userId,
        l.date,
        JSON.stringify(l.completedTaskIds),
        JSON.stringify(l.wakeStepsCompleted),
        l.nmaScore,
        l.minutesFocused,
        l.pagesReadToday,
        l.routineCompleted ? 1 : 0
      );
    }
    for (const j of journals) {
      db.prepare(`
        INSERT OR REPLACE INTO journal_entries (
          id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
          daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
          feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
          book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        j.id,
        userId,
        j.date,
        j.gratitude,
        j.accomplishments,
        j.improvements,
        j.commitments,
        j.dailySynopsis,
        j.dominantFeeling ?? "",
        j.whatIDid ?? "",
        j.likedMost ?? "",
        j.dislikedMost ?? "",
        j.feelingsNotes ?? "",
        j.privateDiaryText ?? "",
        j.moodScore,
        j.energyScore,
        j.pagesRead,
        j.bookTitle,
        j.readingInsights ?? "",
        j.morningCheckIn ? JSON.stringify(j.morningCheckIn) : "{}",
        j.sharedToFeed ? 1 : 0,
        j.updatedAt
      );
    }
  });
  tx();
}
function userVisibilityClause(viewerUserId, alias = "u") {
  return viewerUserId === "seed-demo" ? `(${alias}.id NOT LIKE 'seed-%' OR ${alias}.id = 'seed-demo')` : `${alias}.id NOT LIKE 'seed-%'`;
}
function generateGroupInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let code = "";
    for (let i = 0; i < 8; i += 1) {
      code += alphabet[crypto3.randomInt(0, alphabet.length)];
    }
    const existing = db.prepare("SELECT id FROM accountability_groups WHERE UPPER(invite_code) = UPPER(?)").get(code);
    if (!existing) return code;
  }
  return crypto3.randomUUID().slice(0, 8).toUpperCase();
}
function getCommunityFeed(viewerUserId, limit = 40, before) {
  const safeLimit = Math.min(60, Math.max(1, limit));
  const visClause = userVisibilityClause(viewerUserId, "u");
  const query = before ? `
      SELECT
        p.id, p.user_id, p.post_type, p.title, p.message, p.badge_label, p.created_at,
        u.full_name, u.username, u.avatar_json, u.xp, u.streak,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) as liked_by_me
      FROM community_posts p
      JOIN users u ON u.id = p.user_id
      WHERE ${visClause} AND p.created_at < ?
      ORDER BY p.created_at DESC
      LIMIT ?
    ` : `
      SELECT
        p.id, p.user_id, p.post_type, p.title, p.message, p.badge_label, p.created_at,
        u.full_name, u.username, u.avatar_json, u.xp, u.streak,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) as liked_by_me
      FROM community_posts p
      JOIN users u ON u.id = p.user_id
      WHERE ${visClause}
      ORDER BY p.created_at DESC
      LIMIT ?
    `;
  const rows = before ? db.prepare(query).all(viewerUserId, before, safeLimit) : db.prepare(query).all(viewerUserId, safeLimit);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    authorName: String(r.full_name),
    authorUsername: String(r.username),
    authorAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
    authorLevel: computeLevelFromXp(Number(r.xp ?? 0)).level,
    authorStreak: Number(r.streak ?? 0),
    postType: r.post_type,
    title: String(r.title),
    message: String(r.message),
    badgeLabel: String(r.badge_label),
    likesCount: Number(r.likes_count ?? 0),
    likedByMe: Number(r.liked_by_me ?? 0) > 0,
    createdAt: String(r.created_at)
  }));
}
function getLeaderboard(limit = 10, viewerUserId) {
  const visClause = userVisibilityClause(viewerUserId, "u");
  const rows = db.prepare(
    `SELECT u.id, u.full_name, u.username, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE ${visClause}
       ORDER BY u.xp DESC
       LIMIT ?`
  ).all(limit);
  return rows.map((r) => ({
    id: String(r.id),
    fullName: String(r.full_name),
    username: String(r.username),
    xp: Number(r.xp ?? 0),
    level: computeLevelFromXp(Number(r.xp ?? 0)).level,
    streak: Number(r.streak ?? 0),
    totalCompletedDays: Number(r.total_completed_days ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) }
  }));
}
function getGroupMembersDetailed(groupId, viewerUserId) {
  const visClause = userVisibilityClause(viewerUserId, "u");
  return db.prepare(`
      SELECT
        u.id, u.full_name, u.username, u.bio, u.xp, u.streak, u.best_streak,
        u.total_completed_days, u.avatar_json, gm.joined_at
      FROM group_members gm
      JOIN users u ON u.id = gm.user_id
      WHERE gm.group_id = ? AND ${visClause}
      ORDER BY u.streak DESC, u.xp DESC
    `).all(groupId);
}
function buildAccountabilityGroupItem(g, viewerUserId) {
  const groupId = String(g.id);
  const creatorId = g.creator_id ? String(g.creator_id) : null;
  const visibility = String(g.visibility || "open") === "private" ? "private" : "open";
  const members = getGroupMembersDetailed(groupId, viewerUserId);
  const joinedByMe = members.some((m) => String(m.id) === viewerUserId);
  const canView = visibility === "open" || creatorId === viewerUserId || joinedByMe;
  const collectiveStreak = members.reduce((sum, m) => sum + Number(m.streak ?? 0), 0);
  return {
    canView,
    group: {
      id: groupId,
      creatorId,
      name: String(g.name),
      focusArea: String(g.focus_area),
      description: String(g.description),
      wakeUpWindow: String(g.wake_up_window),
      visibility,
      inviteCode: visibility === "private" && (joinedByMe || creatorId === viewerUserId) && g.invite_code ? String(g.invite_code) : null,
      memberCount: members.length,
      collectiveStreak,
      joinedByMe,
      membersPreview: members.slice(0, 12).map((m) => ({
        id: String(m.id),
        fullName: String(m.full_name),
        username: String(m.username),
        streak: Number(m.streak ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(m.avatar_json || "{}")) }
      }))
    }
  };
}
function getAccountabilityGroups(viewerUserId) {
  const groupRows = db.prepare("SELECT * FROM accountability_groups ORDER BY rowid ASC").all();
  const visibleGroups = [];
  for (const g of groupRows) {
    const mapped = buildAccountabilityGroupItem(g, viewerUserId);
    if (mapped.canView) {
      visibleGroups.push(mapped.group);
    }
  }
  return visibleGroups;
}
function canAccessAccountabilityGroup(groupId, viewerUserId) {
  const row = db.prepare("SELECT id, creator_id, visibility, invite_code, name FROM accountability_groups WHERE id = ?").get(groupId);
  if (!row) {
    return {
      exists: false,
      visibility: "open",
      creatorId: null,
      isMember: false,
      canView: false,
      inviteCode: null,
      name: ""
    };
  }
  const membership = db.prepare("SELECT 1 as ok FROM group_members WHERE group_id = ? AND user_id = ?").get(groupId, viewerUserId);
  const isMember = Boolean(membership);
  const visibility = row.visibility === "private" ? "private" : "open";
  const creatorId = row.creator_id ?? null;
  return {
    exists: true,
    visibility,
    creatorId,
    isMember,
    canView: visibility === "open" || creatorId === viewerUserId || isMember,
    inviteCode: row.invite_code ?? null,
    name: row.name
  };
}
function getGroupMessages(groupId, viewerUserId, limit = 60) {
  const safeLimit = Math.min(100, Math.max(1, limit));
  const visClause = userVisibilityClause(viewerUserId, "u");
  const rows = db.prepare(`
      SELECT
        gm.id, gm.group_id, gm.user_id, gm.message_type, gm.content, gm.created_at,
        u.full_name, u.username, u.streak, u.avatar_json
      FROM group_messages gm
      JOIN users u ON u.id = gm.user_id
      WHERE gm.group_id = ? AND ${visClause}
      ORDER BY gm.created_at DESC
      LIMIT ?
    `).all(groupId, safeLimit);
  return rows.map((r) => ({
    id: String(r.id),
    groupId: String(r.group_id),
    userId: String(r.user_id),
    fullName: String(r.full_name),
    username: String(r.username),
    streak: Number(r.streak ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
    messageType: String(r.message_type || "checkin"),
    content: String(r.content),
    createdAt: String(r.created_at)
  }));
}
function getGroupBoard(groupId, viewerUserId) {
  const row = db.prepare("SELECT * FROM accountability_groups WHERE id = ?").get(groupId);
  if (!row) return null;
  const built = buildAccountabilityGroupItem(row, viewerUserId);
  if (!built.canView) return null;
  const detailedMembers = getGroupMembersDetailed(groupId, viewerUserId).map((m) => ({
    userId: String(m.id),
    fullName: String(m.full_name),
    username: String(m.username),
    bio: String(m.bio ?? ""),
    xp: Number(m.xp ?? 0),
    level: computeLevelFromXp(Number(m.xp ?? 0)).level,
    streak: Number(m.streak ?? 0),
    bestStreak: Number(m.best_streak ?? 0),
    totalCompletedDays: Number(m.total_completed_days ?? 0),
    joinedAt: String(m.joined_at || (/* @__PURE__ */ new Date()).toISOString()),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(m.avatar_json || "{}")) }
  }));
  return {
    group: built.group,
    members: detailedMembers,
    messages: getGroupMessages(groupId, viewerUserId, 60),
    challenges: getCommunityChallenges(viewerUserId, groupId)
  };
}
function joinAccountabilityGroupByCode(userId, inviteCode) {
  const normalized = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!normalized) return { status: "not_found" };
  const groupRow = db.prepare("SELECT id, name, creator_id FROM accountability_groups WHERE UPPER(invite_code) = ?").get(normalized);
  if (!groupRow) return { status: "not_found" };
  const existing = db.prepare("SELECT 1 as ok FROM group_members WHERE group_id = ? AND user_id = ?").get(groupRow.id, userId);
  if (existing) {
    return {
      status: "already_member",
      groupId: groupRow.id,
      groupName: groupRow.name,
      creatorId: groupRow.creator_id
    };
  }
  const joinedAt = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)").run(
    groupRow.id,
    userId,
    joinedAt
  );
  return {
    status: "joined",
    groupId: groupRow.id,
    groupName: groupRow.name,
    creatorId: groupRow.creator_id,
    joinedAt
  };
}
function insertGroupMessage(params) {
  db.prepare(
    "INSERT INTO group_messages (id, group_id, user_id, message_type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(params.id, params.groupId, params.userId, params.messageType, params.content, params.createdAt);
  const userRow = db.prepare("SELECT full_name, username, streak, avatar_json FROM users WHERE id = ?").get(params.userId);
  if (!userRow) return null;
  return {
    id: params.id,
    groupId: params.groupId,
    userId: params.userId,
    fullName: String(userRow.full_name),
    username: String(userRow.username),
    streak: Number(userRow.streak ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(userRow.avatar_json || "{}")) },
    messageType: params.messageType,
    content: params.content,
    createdAt: params.createdAt
  };
}
function getViewerFollowContext(viewerUserId) {
  const viewerRow = db.prepare("SELECT streak FROM users WHERE id = ?").get(viewerUserId);
  const myStreak = Number(viewerRow?.streak ?? 0);
  const followingSet = new Set(
    db.prepare("SELECT following_id FROM user_follows WHERE follower_id = ?").all(viewerUserId).map((r) => String(r.following_id))
  );
  const followersSet = new Set(
    db.prepare("SELECT follower_id FROM user_follows WHERE following_id = ?").all(viewerUserId).map((r) => String(r.follower_id))
  );
  return { myStreak, followingSet, followersSet };
}
function buildSocialConnectionItem(params) {
  const { viewerContext } = params;
  const isFollowing = viewerContext.followingSet.has(params.id);
  const followsMe = viewerContext.followersSet.has(params.id);
  return {
    userId: params.id,
    fullName: params.fullName,
    username: params.username,
    bio: params.bio,
    xp: params.xp,
    level: computeLevelFromXp(params.xp).level,
    streak: params.streak,
    totalCompletedDays: params.totalCompletedDays,
    avatar: params.avatar,
    isFollowing,
    followsMe,
    isMutualFriend: isFollowing && followsMe,
    sharedStreak: Math.min(viewerContext.myStreak, params.streak),
    combinedStreak: viewerContext.myStreak + params.streak
  };
}
function getSocialConnections(viewerUserId) {
  const viewerContext = getViewerFollowContext(viewerUserId);
  const visClause = userVisibilityClause(viewerUserId, "u");
  const rows = db.prepare(
    `SELECT u.id, u.full_name, u.username, u.bio, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE u.id != ? AND ${visClause}
       ORDER BY u.xp DESC
       LIMIT 40`
  ).all(viewerUserId);
  return rows.map(
    (r) => buildSocialConnectionItem({
      id: String(r.id),
      fullName: String(r.full_name),
      username: String(r.username),
      bio: String(r.bio ?? ""),
      xp: Number(r.xp ?? 0),
      streak: Number(r.streak ?? 0),
      totalCompletedDays: Number(r.total_completed_days ?? 0),
      avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
      viewerContext
    })
  ).sort((a, b) => {
    if (a.isMutualFriend !== b.isMutualFriend) return a.isMutualFriend ? -1 : 1;
    if (a.isFollowing !== b.isFollowing) return a.isFollowing ? -1 : 1;
    if (a.followsMe !== b.followsMe) return a.followsMe ? -1 : 1;
    return b.xp - a.xp;
  });
}
function findUsersByEmails(viewerUserId, emails) {
  const cleanEmails = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 150);
  if (cleanEmails.length === 0) return [];
  const viewerContext = getViewerFollowContext(viewerUserId);
  const visClause = userVisibilityClause(viewerUserId, "u");
  const placeholders = cleanEmails.map(() => "?").join(",");
  const rows = db.prepare(
    `SELECT u.id, u.email, u.full_name, u.username, u.bio, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE u.id != ? AND ${visClause} AND LOWER(u.email) IN (${placeholders})
       ORDER BY u.xp DESC`
  ).all(viewerUserId, ...cleanEmails);
  return rows.map((r) => ({
    ...buildSocialConnectionItem({
      id: String(r.id),
      fullName: String(r.full_name),
      username: String(r.username),
      bio: String(r.bio ?? ""),
      xp: Number(r.xp ?? 0),
      streak: Number(r.streak ?? 0),
      totalCompletedDays: Number(r.total_completed_days ?? 0),
      avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
      viewerContext
    }),
    matchedEmail: String(r.email || "").trim().toLowerCase()
  }));
}
function getViewerFollowSnapshot(viewerUserId) {
  return getViewerFollowContext(viewerUserId);
}
function getCommunityChallenges(viewerUserId, groupIdFilter) {
  const visClause = userVisibilityClause(viewerUserId, "u");
  const myGroupIds = new Set(
    db.prepare("SELECT group_id FROM group_members WHERE user_id = ?").all(viewerUserId).map((r) => String(r.group_id))
  );
  const challengeRows = groupIdFilter ? db.prepare(`
            SELECT ch.*, ag.name as group_name, ag.visibility as group_visibility, ag.creator_id as group_creator_id
            FROM community_challenges ch
            LEFT JOIN accountability_groups ag ON ag.id = ch.group_id
            WHERE ch.group_id = ?
            ORDER BY ch.created_at DESC, ch.rowid ASC
          `).all(groupIdFilter) : db.prepare(`
            SELECT ch.*, ag.name as group_name, ag.visibility as group_visibility, ag.creator_id as group_creator_id
            FROM community_challenges ch
            LEFT JOIN accountability_groups ag ON ag.id = ch.group_id
            ORDER BY ch.created_at DESC, ch.rowid ASC
          `).all();
  return challengeRows.filter((ch) => {
    const gid = ch.group_id ? String(ch.group_id) : null;
    if (!gid) return true;
    const groupVisibility = String(ch.group_visibility || "open");
    if (groupVisibility !== "private") return true;
    const groupCreatorId = ch.group_creator_id ? String(ch.group_creator_id) : null;
    return groupCreatorId === viewerUserId || myGroupIds.has(gid);
  }).map((ch) => {
    const challengeId = String(ch.id);
    const challengeType = ch.challenge_type || "shared_goal";
    const targetValue = Math.max(1, Number(ch.target_value ?? 30));
    const partRows = db.prepare(`
          SELECT cp.user_id, cp.contribution_value, u.full_name, u.username, u.streak, u.avatar_json
          FROM challenge_participants cp
          JOIN users u ON u.id = cp.user_id
          WHERE cp.challenge_id = ? AND ${visClause}
          ORDER BY cp.contribution_value DESC, u.streak DESC
        `).all(challengeId);
    const participants = partRows.map((p) => {
      const userStreak = Number(p.streak ?? 0);
      const rawContribution = Number(p.contribution_value ?? 0);
      const effectiveContribution = challengeType === "streak_squad" ? Math.max(rawContribution, userStreak) : rawContribution;
      return {
        userId: String(p.user_id),
        fullName: String(p.full_name),
        username: String(p.username),
        streak: userStreak,
        contributionValue: effectiveContribution,
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(p.avatar_json || "{}")) }
      };
    });
    const collectiveStreak = participants.reduce((sum, p) => sum + p.streak, 0);
    const totalProgress = participants.reduce((sum, p) => sum + p.contributionValue, 0);
    const progressPct = Math.min(100, Math.round(totalProgress / targetValue * 100));
    const me = participants.find((p) => p.userId === viewerUserId);
    return {
      id: challengeId,
      creatorId: ch.creator_id ? String(ch.creator_id) : null,
      groupId: ch.group_id ? String(ch.group_id) : null,
      groupName: ch.group_name ? String(ch.group_name) : null,
      title: String(ch.title),
      description: String(ch.description ?? ""),
      challengeType,
      lifeArea: ch.life_area || "MENTALIDADE",
      targetValue,
      metricLabel: String(ch.metric_label || "dias"),
      targetDate: String(ch.target_date || ""),
      createdAt: String(ch.created_at || (/* @__PURE__ */ new Date()).toISOString()),
      joinedByMe: Boolean(me),
      myContribution: me?.contributionValue ?? 0,
      totalProgress,
      progressPct,
      collectiveStreak,
      participantCount: participants.length,
      participants
    };
  });
}
function getPublicProfile(targetUserId, viewerUserId) {
  if (targetUserId.startsWith("seed-") && viewerUserId !== targetUserId) {
    return null;
  }
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(targetUserId);
  if (!row) return null;
  const user = mapUserRow(row);
  const lvl = computeLevelFromXp(user.xp);
  const medals = getUserMedals(user.id);
  const recentPosts = getCommunityFeed(viewerUserId).filter((p) => p.userId === user.id).slice(0, 8);
  const followersRow = db.prepare("SELECT COUNT(*) as c FROM user_follows WHERE following_id = ?").get(targetUserId);
  const followingRow = db.prepare("SELECT COUNT(*) as c FROM user_follows WHERE follower_id = ?").get(targetUserId);
  const isFollowedRow = db.prepare("SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?").get(viewerUserId, targetUserId);
  const followsMeRow = db.prepare("SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?").get(targetUserId, viewerUserId);
  const viewerRow = db.prepare("SELECT streak FROM users WHERE id = ?").get(viewerUserId);
  const care = normalizeCareProfile(user.preferences.careProfile);
  const publicBirthday = care.showBirthdayPublic && care.userBirthday ? care.userBirthday : null;
  const cityParts = [care.city, care.region].filter((s) => Boolean(s && s.trim()));
  const publicCity = care.showCityPublic && cityParts.length > 0 ? cityParts.join(" \xB7 ") : null;
  const publicLovedOnes = care.lovedOnes.filter((lo) => Boolean(lo.isPublic)).map((lo) => ({
    id: lo.id,
    name: lo.name,
    nickname: lo.nickname && lo.nickname !== lo.name ? lo.nickname : void 0,
    relationship: lo.relationship,
    birthday: lo.birthday || void 0
  }));
  const publicGroups = care.showPublicGroups !== false ? db.prepare(`
              SELECT
                ag.id,
                ag.name,
                ag.focus_area,
                (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.group_id = ag.id) as members_count
              FROM group_members gm
              JOIN accountability_groups ag ON ag.id = gm.group_id
              WHERE gm.user_id = ? AND COALESCE(ag.visibility, 'open') = 'open'
              ORDER BY members_count DESC, ag.name ASC
              LIMIT 12
            `).all(targetUserId).map((g) => ({
    id: String(g.id),
    name: String(g.name),
    focusArea: g.focus_area || "MENTALIDADE",
    membersCount: Number(g.members_count ?? 1)
  })) : [];
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio,
    xp: user.xp,
    level: lvl.level,
    levelTitle: lvl.title,
    streak: user.streak,
    bestStreak: user.bestStreak,
    totalCompletedDays: user.totalCompletedDays,
    totalPagesRead: user.totalPagesRead,
    avatar: user.avatar,
    medals,
    recentPosts,
    followersCount: Number(followersRow?.c ?? 0),
    followingCount: Number(followingRow?.c ?? 0),
    isFollowedByMe: Boolean(isFollowedRow),
    followsMe: Boolean(followsMeRow),
    sharedStreakWithMe: Math.min(user.streak, Number(viewerRow?.streak ?? 0)),
    publicBirthday,
    publicCity,
    publicLovedOnes,
    publicGroups
  };
}
var SUPABASE_MANAGED_PASSWORD_SENTINEL = "!supabase-auth-managed!";
function cleanupConflictingStubUser(id, username, email) {
  const conflicts = db.prepare(
    "SELECT id, password_hash FROM users WHERE (LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)) AND id != ?"
  ).all(email, username, id);
  for (const c of conflicts) {
    if (c.password_hash === SUPABASE_MANAGED_PASSWORD_SENTINEL || isValidUuid(c.id)) {
      db.prepare("DELETE FROM users WHERE id = ?").run(c.id);
    }
  }
}
function upsertHydratedUserFromSupabase(hydrated, rawPassword) {
  const existingRow = db.prepare("SELECT password_hash, preferences_json FROM users WHERE id = ?").get(hydrated.uid);
  const passHash = typeof rawPassword === "string" && rawPassword.length > 0 ? hashPassword(rawPassword) : existingRow?.password_hash || SUPABASE_MANAGED_PASSWORD_SENTINEL;
  const localPrefs = existingRow?.preferences_json ? JSON.parse(String(existingRow.preferences_json || "{}")) : void 0;
  const mergedPreferences = {
    ...hydrated.preferences,
    goldWallet: mergeGoldWallets(
      localPrefs?.goldWallet,
      hydrated.preferences.goldWallet,
      {
        xp: hydrated.xp,
        totalCompletedDays: hydrated.totalCompletedDays,
        streak: hydrated.streak,
        bestStreak: hydrated.bestStreak
      }
    )
  };
  const tx = db.transaction(() => {
    cleanupConflictingStubUser(hydrated.uid, hydrated.username, hydrated.email);
    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        username = excluded.username,
        email = excluded.email,
        password_hash = excluded.password_hash,
        full_name = excluded.full_name,
        bio = excluded.bio,
        xp = excluded.xp,
        streak = excluded.streak,
        best_streak = excluded.best_streak,
        total_completed_days = excluded.total_completed_days,
        total_pages_read = excluded.total_pages_read,
        total_journal_entries = excluded.total_journal_entries,
        avatar_json = excluded.avatar_json,
        preferences_json = excluded.preferences_json
    `).run(
      hydrated.uid,
      hydrated.username,
      hydrated.email,
      passHash,
      hydrated.fullName,
      hydrated.bio,
      hydrated.xp,
      hydrated.streak,
      hydrated.bestStreak,
      hydrated.totalCompletedDays,
      hydrated.totalPagesRead,
      hydrated.totalJournalEntries,
      JSON.stringify(hydrated.avatar),
      JSON.stringify(mergedPreferences),
      hydrated.createdAt
    );
    const goalIds = new Set(hydrated.goals.map((g) => g.id));
    const existingGoals = db.prepare("SELECT id FROM goals_level10 WHERE user_id = ?").all(hydrated.uid);
    for (const eg of existingGoals) {
      if (!goalIds.has(eg.id)) {
        db.prepare("DELETE FROM goals_level10 WHERE id = ? AND user_id = ?").run(eg.id, hydrated.uid);
      }
    }
    for (const g of hydrated.goals) {
      const existingGoal = db.prepare("SELECT created_at FROM goals_level10 WHERE id = ?").get(g.id);
      const preservedCreatedAt = g.createdAt || existingGoal?.created_at || "";
      db.prepare(`
        INSERT OR REPLACE INTO goals_level10 (id, user_id, title, life_area, current_score, target_score, deep_why, identity_commitment, committed_action, frequency_label, target_date, progress_pct, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        g.id,
        hydrated.uid,
        g.title,
        g.lifeArea,
        g.currentScore,
        g.targetScore,
        g.deepWhy,
        g.identityCommitment,
        g.committedAction,
        g.frequencyLabel,
        g.targetDate,
        g.progressPct,
        g.status,
        preservedCreatedAt
      );
    }
    const taskIds = new Set(hydrated.tasks.map((t) => t.id));
    const existingTasks = db.prepare("SELECT id FROM morning_tasks WHERE user_id = ?").all(hydrated.uid);
    for (const et of existingTasks) {
      if (!taskIds.has(et.id)) {
        db.prepare("DELETE FROM morning_tasks WHERE id = ? AND user_id = ?").run(et.id, hydrated.uid);
      }
    }
    for (const t of hydrated.tasks) {
      const safeGoalId = t.goalId && goalIds.has(t.goalId) ? t.goalId : null;
      db.prepare(`
        INSERT OR REPLACE INTO morning_tasks (
          id, user_id, goal_id, title, description, saver_type, fiee, life_area,
          duration_minutes, six_min_duration_seconds, scheduled_time, priority,
          target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
          sort_order, is_default_book_task, active,
          routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        t.id,
        hydrated.uid,
        safeGoalId,
        t.title,
        t.description,
        t.saverType,
        t.fiee,
        t.lifeArea,
        t.durationMinutes,
        t.sixMinDurationSeconds,
        t.scheduledTime,
        t.priority,
        t.targetMetricLabel,
        t.targetMetricValue,
        JSON.stringify(t.daysOfWeek),
        JSON.stringify(t.subtasks),
        t.sortOrder,
        t.isDefaultBookTask ? 1 : 0,
        t.active ? 1 : 0,
        t.routineScope === "daily" ? "daily" : "morning",
        t.taskFormat || "standard",
        t.youtubeUrl || "",
        t.youtubeVideoId || "",
        t.reminderEnabled ? 1 : 0,
        t.reminderTime || ""
      );
    }
    const affIds = new Set(hydrated.affirmations.map((a) => a.id));
    const existingAffs = db.prepare("SELECT id FROM affirmations WHERE user_id = ?").all(hydrated.uid);
    for (const ea of existingAffs) {
      if (!affIds.has(ea.id)) {
        db.prepare("DELETE FROM affirmations WHERE id = ? AND user_id = ?").run(ea.id, hydrated.uid);
      }
    }
    for (const a of hydrated.affirmations) {
      db.prepare(`
        INSERT OR REPLACE INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        a.id,
        hydrated.uid,
        a.lifeArea,
        a.whatIWant,
        a.whyIWantIt,
        a.whoICommitToBe,
        a.whatICommitToDo,
        a.inspiringQuote,
        a.active ? 1 : 0
      );
    }
    for (const l of hydrated.logs) {
      db.prepare(`
        INSERT OR REPLACE INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed)
        VALUES (
          COALESCE((SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?), ?),
          ?, ?, ?, ?, ?, ?, ?, ?
        )
      `).run(
        hydrated.uid,
        l.date,
        crypto3.randomUUID(),
        hydrated.uid,
        l.date,
        JSON.stringify(l.completedTaskIds),
        JSON.stringify(l.wakeStepsCompleted),
        l.nmaScore,
        l.minutesFocused,
        l.pagesReadToday,
        l.routineCompleted ? 1 : 0
      );
    }
    for (const j of hydrated.journals) {
      db.prepare(`
        INSERT OR REPLACE INTO journal_entries (
          id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
          daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
          feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
          book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        j.id,
        hydrated.uid,
        j.date,
        j.gratitude,
        j.accomplishments,
        j.improvements,
        j.commitments,
        j.dailySynopsis,
        j.dominantFeeling ?? "",
        j.whatIDid ?? "",
        j.likedMost ?? "",
        j.dislikedMost ?? "",
        j.feelingsNotes ?? "",
        j.privateDiaryText ?? "",
        j.moodScore,
        j.energyScore,
        j.pagesRead,
        j.bookTitle,
        j.readingInsights ?? "",
        j.morningCheckIn ? JSON.stringify(j.morningCheckIn) : "{}",
        j.sharedToFeed ? 1 : 0,
        j.updatedAt
      );
    }
    for (const m of hydrated.medalCodes) {
      db.prepare("INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)").run(
        hydrated.uid,
        m.code,
        m.unlockedAt
      );
    }
    db.prepare("DELETE FROM group_members WHERE user_id = ?").run(hydrated.uid);
    for (const gid of hydrated.groupIds) {
      const grpExists = db.prepare("SELECT id FROM accountability_groups WHERE id = ?").get(gid);
      if (!grpExists) continue;
      db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)").run(
        gid,
        hydrated.uid,
        (/* @__PURE__ */ new Date()).toISOString()
      );
    }
    if (Array.isArray(hydrated.followingIds)) {
      db.prepare("DELETE FROM user_follows WHERE follower_id = ?").run(hydrated.uid);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      for (const targetId of hydrated.followingIds) {
        const targetExists = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
        if (targetExists && targetId !== hydrated.uid) {
          db.prepare(
            "INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)"
          ).run(hydrated.uid, targetId, nowIso);
        }
      }
    }
    if (Array.isArray(hydrated.challengeParticipations)) {
      db.prepare("DELETE FROM challenge_participants WHERE user_id = ?").run(hydrated.uid);
      for (const cp of hydrated.challengeParticipations) {
        const chExists = db.prepare("SELECT id FROM community_challenges WHERE id = ?").get(cp.challengeId);
        if (chExists) {
          db.prepare(`
            INSERT OR REPLACE INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
          `).run(cp.challengeId, hydrated.uid, cp.contributionValue, cp.joinedAt, cp.updatedAt);
        }
      }
    }
    if (Array.isArray(hydrated.pushSubscriptions)) {
      const subEndpoints = new Set(hydrated.pushSubscriptions.map((ps) => ps.endpoint));
      const existingSubs = db.prepare("SELECT endpoint FROM push_subscriptions WHERE user_id = ?").all(hydrated.uid);
      for (const es of existingSubs) {
        if (!subEndpoints.has(es.endpoint)) {
          db.prepare("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?").run(
            hydrated.uid,
            es.endpoint
          );
        }
      }
      for (const ps of hydrated.pushSubscriptions) {
        db.prepare("DELETE FROM push_subscriptions WHERE id = ? OR endpoint = ?").run(
          ps.id,
          ps.endpoint
        );
        db.prepare(`
          INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          ps.id,
          hydrated.uid,
          ps.endpoint,
          ps.p256dh,
          ps.auth,
          ps.timezoneOffsetMinutes,
          ps.lastSentDate,
          ps.createdAt,
          ps.updatedAt
        );
      }
    }
  });
  tx();
}
function upsertCommunityProfileRow(p) {
  cleanupConflictingStubUser(p.id, p.username, p.email);
  const existingRow = db.prepare("SELECT preferences_json FROM users WHERE id = ?").get(p.id);
  const localPrefs = existingRow?.preferences_json ? JSON.parse(String(existingRow.preferences_json || "{}")) : void 0;
  const mergedPreferences = {
    ...p.preferences,
    goldWallet: mergeGoldWallets(
      localPrefs?.goldWallet,
      p.preferences.goldWallet,
      {
        xp: p.xp,
        totalCompletedDays: p.totalCompletedDays,
        streak: p.streak,
        bestStreak: p.bestStreak
      }
    )
  };
  db.prepare(`
    INSERT INTO users (
      id, username, email, password_hash, full_name, bio, xp, streak, best_streak,
      total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      email = excluded.email,
      full_name = excluded.full_name,
      bio = excluded.bio,
      xp = excluded.xp,
      streak = excluded.streak,
      best_streak = excluded.best_streak,
      total_completed_days = excluded.total_completed_days,
      total_pages_read = excluded.total_pages_read,
      total_journal_entries = excluded.total_journal_entries,
      avatar_json = excluded.avatar_json,
      preferences_json = excluded.preferences_json
  `).run(
    p.id,
    p.username,
    p.email,
    SUPABASE_MANAGED_PASSWORD_SENTINEL,
    p.fullName,
    p.bio,
    p.xp,
    p.streak,
    p.bestStreak,
    p.totalCompletedDays,
    p.totalPagesRead,
    p.totalJournalEntries,
    JSON.stringify(p.avatar),
    JSON.stringify(mergedPreferences),
    p.createdAt
  );
}
function mergeCommunitySnapshotIntoSqlite(snapshot) {
  const tx = db.transaction(() => {
    const loadedProfileIds = /* @__PURE__ */ new Set();
    for (const p of snapshot.profiles) {
      upsertCommunityProfileRow(p);
      loadedProfileIds.add(p.id);
    }
    const loadedGroupIds = new Set(
      db.prepare("SELECT id FROM accountability_groups").all().map((r) => r.id)
    );
    for (const g of snapshot.groups) {
      const validCreator = g.creatorId && loadedProfileIds.has(g.creatorId) ? g.creatorId : null;
      db.prepare(`
        INSERT INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          creator_id = excluded.creator_id,
          name = excluded.name,
          focus_area = excluded.focus_area,
          description = excluded.description,
          wake_up_window = excluded.wake_up_window,
          visibility = excluded.visibility,
          invite_code = excluded.invite_code
      `).run(
        g.id,
        validCreator,
        g.name,
        g.focusArea,
        g.description,
        g.wakeUpWindow,
        g.visibility ?? "open",
        g.inviteCode ?? null
      );
      loadedGroupIds.add(g.id);
    }
    const existingMembers = db.prepare("SELECT group_id, user_id FROM group_members").all();
    for (const em of existingMembers) {
      if (isValidUuid(em.user_id)) {
        db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").run(
          em.group_id,
          em.user_id
        );
      }
    }
    for (const m of snapshot.memberships) {
      if (loadedProfileIds.has(m.userId) && loadedGroupIds.has(m.groupId)) {
        db.prepare(
          "INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)"
        ).run(m.groupId, m.userId, m.joinedAt);
      }
    }
    if (Array.isArray(snapshot.follows)) {
      const existingFollows = db.prepare("SELECT follower_id, following_id FROM user_follows").all();
      for (const ef of existingFollows) {
        if (isValidUuid(ef.follower_id) && isValidUuid(ef.following_id)) {
          db.prepare("DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?").run(
            ef.follower_id,
            ef.following_id
          );
        }
      }
      for (const f of snapshot.follows) {
        if (loadedProfileIds.has(f.followerId) && loadedProfileIds.has(f.followingId)) {
          db.prepare(
            "INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)"
          ).run(f.followerId, f.followingId, f.createdAt);
        }
      }
    }
    const loadedChallengeIds = new Set(
      db.prepare("SELECT id FROM community_challenges").all().map((r) => r.id)
    );
    if (Array.isArray(snapshot.challenges)) {
      for (const ch of snapshot.challenges) {
        const validCreator = ch.creatorId && loadedProfileIds.has(ch.creatorId) ? ch.creatorId : null;
        const validGroupId = ch.groupId && loadedGroupIds.has(ch.groupId) ? ch.groupId : null;
        db.prepare(`
          INSERT INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            creator_id = excluded.creator_id,
            group_id = excluded.group_id,
            title = excluded.title,
            description = excluded.description,
            challenge_type = excluded.challenge_type,
            life_area = excluded.life_area,
            target_value = excluded.target_value,
            metric_label = excluded.metric_label,
            target_date = excluded.target_date
        `).run(
          ch.id,
          validCreator,
          validGroupId,
          ch.title,
          ch.description,
          ch.challengeType,
          ch.lifeArea,
          ch.targetValue,
          ch.metricLabel,
          ch.targetDate,
          ch.createdAt
        );
        loadedChallengeIds.add(ch.id);
      }
    }
    if (Array.isArray(snapshot.groupMessages)) {
      for (const gm of snapshot.groupMessages) {
        if (loadedProfileIds.has(gm.userId) && loadedGroupIds.has(gm.groupId)) {
          db.prepare(`
            INSERT OR REPLACE INTO group_messages (id, group_id, user_id, message_type, content, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(gm.id, gm.groupId, gm.userId, gm.messageType, gm.content, gm.createdAt);
        }
      }
    }
    if (Array.isArray(snapshot.challengeParticipants)) {
      const existingParts = db.prepare("SELECT challenge_id, user_id FROM challenge_participants").all();
      for (const ep of existingParts) {
        if (isValidUuid(ep.user_id)) {
          db.prepare("DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?").run(
            ep.challenge_id,
            ep.user_id
          );
        }
      }
      for (const cp of snapshot.challengeParticipants) {
        if (loadedProfileIds.has(cp.userId) && loadedChallengeIds.has(cp.challengeId)) {
          db.prepare(`
            INSERT OR REPLACE INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
          `).run(cp.challengeId, cp.userId, cp.contributionValue, cp.joinedAt, cp.updatedAt);
        }
      }
    }
    for (const m of snapshot.medals) {
      if (loadedProfileIds.has(m.userId)) {
        db.prepare(
          "INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)"
        ).run(m.userId, m.code, m.unlockedAt);
      }
    }
    if (Array.isArray(snapshot.feedbacks)) {
      for (const fb of snapshot.feedbacks) {
        if (loadedProfileIds.has(fb.userId)) {
          db.prepare(`
            INSERT OR REPLACE INTO user_feedbacks (id, user_id, category, rating, message, status, admin_notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            fb.id,
            fb.userId,
            fb.category,
            fb.rating,
            fb.message,
            fb.status,
            fb.adminNotes,
            fb.createdAt,
            fb.updatedAt
          );
        }
      }
    }
    if (snapshot.activeRelease) {
      db.prepare("UPDATE app_releases SET is_active = 0").run();
      db.prepare(`
        INSERT INTO app_releases (id, version_tag, notes, validated_by, is_active, validated_at)
        VALUES (?, ?, ?, ?, 1, ?)
        ON CONFLICT(version_tag) DO UPDATE SET
          notes = excluded.notes,
          validated_by = excluded.validated_by,
          is_active = 1,
          validated_at = excluded.validated_at
      `).run(
        snapshot.activeRelease.id,
        snapshot.activeRelease.versionTag,
        snapshot.activeRelease.notes,
        snapshot.activeRelease.validatedBy,
        snapshot.activeRelease.validatedAt
      );
    }
    if (Array.isArray(snapshot.systemLogs)) {
      for (const sl of snapshot.systemLogs) {
        db.prepare(`
          INSERT OR IGNORE INTO system_logs (id, level, method, path, status_code, latency_ms, user_id, message, meta_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          sl.id,
          sl.level,
          sl.method,
          sl.path,
          sl.statusCode,
          sl.latencyMs,
          sl.userId,
          sl.message,
          JSON.stringify(sl.meta || {}),
          sl.createdAt
        );
      }
    }
    if (Array.isArray(snapshot.aiCareLogs)) {
      for (const cl of snapshot.aiCareLogs) {
        db.prepare(`
          INSERT OR IGNORE INTO ai_care_log (id, user_id, trigger_type, event_key, title, body, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          cl.id,
          cl.userId,
          cl.triggerType,
          cl.eventKey,
          cl.title,
          cl.body,
          cl.source,
          cl.createdAt
        );
      }
    }
    if (Array.isArray(snapshot.aiPregeneratedQueue)) {
      for (const pq of snapshot.aiPregeneratedQueue) {
        db.prepare(`
          INSERT OR REPLACE INTO ai_pregenerated_queue (cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          pq.cacheKey,
          pq.userId,
          pq.triggerType,
          pq.title,
          pq.body,
          pq.angryPhrase,
          pq.source,
          pq.createdAt
        );
      }
    }
    if (Array.isArray(snapshot.pushSubscriptions)) {
      for (const ps of snapshot.pushSubscriptions) {
        if (loadedProfileIds.has(ps.userId)) {
          const existingPush = db.prepare("SELECT last_sent_date FROM push_subscriptions WHERE id = ? OR endpoint = ? LIMIT 1").get(ps.id, ps.endpoint);
          const preservedLastSent = ps.lastSentDate ?? existingPush?.last_sent_date ?? null;
          db.prepare("DELETE FROM push_subscriptions WHERE id = ? OR endpoint = ?").run(ps.id, ps.endpoint);
          db.prepare(`
            INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            ps.id,
            ps.userId,
            ps.endpoint,
            ps.p256dh,
            ps.auth,
            ps.timezoneOffsetMinutes,
            preservedLastSent,
            ps.createdAt,
            ps.updatedAt
          );
        }
      }
    }
    const fetchedPostIds = /* @__PURE__ */ new Set();
    for (const post of snapshot.posts) {
      if (!loadedProfileIds.has(post.userId)) continue;
      fetchedPostIds.add(post.id);
      db.prepare(`
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }
    if (snapshot.fetchedFullPostList) {
      const localPosts = db.prepare("SELECT id FROM community_posts").all();
      for (const lp of localPosts) {
        if (isValidUuid(lp.id) && !fetchedPostIds.has(lp.id)) {
          db.prepare("DELETE FROM community_posts WHERE id = ?").run(lp.id);
        }
      }
    }
    for (const postId of fetchedPostIds) {
      db.prepare("DELETE FROM post_likes WHERE post_id = ?").run(postId);
    }
    for (const like of snapshot.likes) {
      if (fetchedPostIds.has(like.postId) && loadedProfileIds.has(like.userId)) {
        db.prepare(
          "INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)"
        ).run(like.postId, like.userId, like.createdAt);
      }
    }
  });
  tx();
}
function mergePublicProfileSnapshotIntoSqlite(snapshot) {
  const tx = db.transaction(() => {
    upsertCommunityProfileRow(snapshot.profile);
    for (const m of snapshot.medals) {
      db.prepare(
        "INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)"
      ).run(snapshot.profile.id, m.code, m.unlockedAt);
    }
    for (const post of snapshot.posts) {
      db.prepare(`
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }
    for (const like of snapshot.likes) {
      if (isValidUuid(like.userId)) {
        const authorExists = db.prepare("SELECT id FROM users WHERE id = ?").get(like.userId);
        if (authorExists) {
          db.prepare(
            "INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)"
          ).run(like.postId, like.userId, like.createdAt);
        }
      }
    }
  });
  tx();
}
function mergePagedCommunityPostsIntoSqlite(page) {
  const tx = db.transaction(() => {
    for (const p of page.profiles) {
      upsertCommunityProfileRow(p);
    }
    for (const post of page.posts) {
      const authorExists = db.prepare("SELECT id FROM users WHERE id = ?").get(post.userId);
      if (!authorExists) continue;
      db.prepare(`
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }
    for (const like of page.likes) {
      const authorExists = db.prepare("SELECT id FROM users WHERE id = ?").get(like.userId);
      if (!authorExists) continue;
      db.prepare(
        "INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)"
      ).run(like.postId, like.userId, like.createdAt);
    }
  });
  tx();
}
function getOrCreateAppSetting(key, generator) {
  const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key);
  if (row?.value) return row.value;
  const generated = generator();
  db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").run(key, generated);
  return generated;
}
function upsertPushSubscription(params) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const existing = db.prepare("SELECT id, created_at, last_sent_date FROM push_subscriptions WHERE endpoint = ?").get(params.endpoint);
  const id = existing?.id ?? crypto3.randomUUID();
  const createdAt = existing?.created_at ?? nowIso;
  const lastSentDate = existing?.last_sent_date ?? null;
  db.prepare(`
    INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      timezone_offset_minutes = excluded.timezone_offset_minutes,
      updated_at = excluded.updated_at
  `).run(
    id,
    params.userId,
    params.endpoint,
    params.p256dh,
    params.auth,
    params.timezoneOffsetMinutes,
    lastSentDate,
    createdAt,
    nowIso
  );
  return {
    id,
    userId: params.userId,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    timezoneOffsetMinutes: params.timezoneOffsetMinutes,
    lastSentDate,
    createdAt,
    updatedAt: nowIso
  };
}
function deletePushSubscription(userId, endpoint) {
  if (endpoint) {
    db.prepare("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?").run(userId, endpoint);
  } else {
    db.prepare("DELETE FROM push_subscriptions WHERE user_id = ?").run(userId);
  }
}
function deletePushSubscriptionByEndpoint(endpoint) {
  db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}
function getUserPushSubscriptions(userId) {
  const rows = db.prepare("SELECT * FROM push_subscriptions WHERE user_id = ?").all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    timezoneOffsetMinutes: Number(r.timezone_offset_minutes ?? 180),
    lastSentDate: r.last_sent_date ? String(r.last_sent_date) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}
function getAllPushSubscriptionsForScheduler() {
  const rows = db.prepare(`
      SELECT ps.*, u.full_name, u.streak, u.preferences_json
      FROM push_subscriptions ps
      JOIN users u ON u.id = ps.user_id
      ORDER BY ps.updated_at DESC
    `).all();
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    timezoneOffsetMinutes: Number(r.timezone_offset_minutes ?? 180),
    lastSentDate: r.last_sent_date ? String(r.last_sent_date) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    fullName: String(r.full_name),
    streak: Number(r.streak ?? 0),
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...JSON.parse(String(r.preferences_json || "{}"))
    }
  }));
}
function markPushSubscriptionSentDate(id, isoDate) {
  db.prepare("UPDATE push_subscriptions SET last_sent_date = ?, updated_at = ? WHERE id = ?").run(
    isoDate,
    (/* @__PURE__ */ new Date()).toISOString(),
    id
  );
}
function hasCareNotificationSentRecently(userId, eventKey, withinMinutes) {
  const cutoffIso = new Date(Date.now() - withinMinutes * 6e4).toISOString();
  const row = db.prepare(
    "SELECT id FROM ai_care_log WHERE user_id = ? AND event_key = ? AND created_at >= ? LIMIT 1"
  ).get(userId, eventKey, cutoffIso);
  return Boolean(row);
}
function getLastCareNotificationIso(userId, triggerTypes) {
  if (triggerTypes.length === 0) return null;
  const placeholders = triggerTypes.map(() => "?").join(", ");
  const row = db.prepare(
    `SELECT created_at FROM ai_care_log WHERE user_id = ? AND trigger_type IN (${placeholders}) ORDER BY created_at DESC LIMIT 1`
  ).get(userId, ...triggerTypes);
  return row?.created_at ?? null;
}
function recordCareNotificationLog(params) {
  const id = crypto3.randomUUID();
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "INSERT INTO ai_care_log (id, user_id, trigger_type, event_key, title, body, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    params.userId,
    params.triggerType,
    params.eventKey,
    params.title,
    params.body,
    params.source,
    createdAt
  );
  return { id, createdAt };
}
function pruneOldCareNotificationLogs(daysToKeep = 30) {
  const cutoffIso = new Date(Date.now() - daysToKeep * 24 * 60 * 6e4).toISOString();
  db.prepare("DELETE FROM ai_care_log WHERE created_at < ?").run(cutoffIso);
}
function getPregeneratedAiMessage(cacheKey) {
  const row = db.prepare("SELECT * FROM ai_pregenerated_queue WHERE cache_key = ?").get(cacheKey);
  if (!row) return null;
  return {
    cacheKey: String(row.cache_key),
    userId: String(row.user_id),
    triggerType: String(row.trigger_type),
    title: String(row.title),
    body: String(row.body),
    angryPhrase: row.angry_phrase ? String(row.angry_phrase) : void 0,
    source: String(row.source) === "gemini" ? "gemini" : "fallback",
    createdAt: String(row.created_at)
  };
}
function savePregeneratedAiMessage(params) {
  db.prepare(`
    INSERT OR REPLACE INTO ai_pregenerated_queue (cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.cacheKey,
    params.userId,
    params.triggerType,
    params.title,
    params.body,
    params.angryPhrase ?? null,
    params.source,
    (/* @__PURE__ */ new Date()).toISOString()
  );
}
function pruneOldPregeneratedAiMessages(daysToKeep = 2) {
  const cutoffIso = new Date(Date.now() - daysToKeep * 24 * 60 * 6e4).toISOString();
  db.prepare("DELETE FROM ai_pregenerated_queue WHERE created_at < ?").run(cutoffIso);
}
function getUserRecentJournalsForAi(userId, limit = 3) {
  const rows = db.prepare(
    "SELECT entry_date, dominant_feeling, mood_score, energy_score, gratitude, private_diary_text FROM journal_entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT ?"
  ).all(userId, limit);
  return rows.map((r) => ({
    date: String(r.entry_date || ""),
    dominantFeeling: String(r.dominant_feeling || ""),
    moodScore: Number(r.mood_score ?? 7),
    energyScore: Number(r.energy_score ?? 7),
    gratitude: String(r.gratitude || ""),
    privateDiaryText: String(r.private_diary_text || "")
  }));
}
function touchUserLastActive(userId) {
  const row = db.prepare("SELECT xp, streak, best_streak, total_completed_days, preferences_json FROM users WHERE id = ?").get(userId);
  if (!row) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const parsed = JSON.parse(String(row.preferences_json || "{}"));
    const nextPrefs = {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      goldWallet: normalizeGoldWallet(parsed.goldWallet, {
        xp: Number(row.xp ?? 0),
        totalCompletedDays: Number(row.total_completed_days ?? 0),
        streak: Number(row.streak ?? 0),
        bestStreak: Number(row.best_streak ?? 0)
      }),
      careProfile: {
        ...DEFAULT_PREFERENCES.careProfile,
        ...parsed.careProfile || {},
        lastActiveAt: nowIso
      }
    };
    db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(
      JSON.stringify(nextPrefs),
      userId
    );
    return { lastActiveAt: nowIso, preferences: nextPrefs };
  } catch {
    return null;
  }
}
function grantAlarmAntiSabotageXp(userId, xpGain = 15) {
  const row = db.prepare("SELECT xp FROM users WHERE id = ?").get(userId);
  if (!row) return null;
  const nextXp = Number(row.xp || 0) + xpGain;
  db.prepare("UPDATE users SET xp = ? WHERE id = ?").run(nextXp, userId);
  return { xp: nextXp };
}
function getAllUsersForCareScheduler() {
  const rows = db.prepare("SELECT id, full_name, streak, created_at, preferences_json FROM users").all();
  return rows.map((r) => ({
    userId: String(r.id),
    fullName: String(r.full_name || "Praticante"),
    streak: Number(r.streak ?? 0),
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString()),
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...JSON.parse(String(r.preferences_json || "{}"))
    }
  }));
}
function exportUserArchive(userId) {
  const ws = getUserWorkspace(userId);
  if (!ws) return null;
  const allRange = getUserHistoryRange(userId, "1970-01-01", "2999-12-31");
  return {
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    service: "Ruptura \u2014 Ritual Matinal, H\xE1bitos & Performance",
    user: ws.user,
    tasks: ws.tasks,
    goals: ws.goals,
    affirmations: ws.affirmations,
    medals: ws.medals,
    logs: allRange.logs,
    journals: allRange.journals
  };
}
function deleteUserAccountLocal(userId) {
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM ai_care_log WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM ai_pregenerated_queue WHERE user_id = ?").run(userId);
    db.prepare("UPDATE system_logs SET user_id = NULL WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  });
  tx();
}
var systemLogInsertCounter = 0;
function insertSystemLog(params) {
  const id = crypto3.randomUUID();
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const method = (params.method || "").slice(0, 16);
  const reqPath = (params.path || "").slice(0, 200);
  const statusCode = Number(params.statusCode ?? 200);
  const latencyMs = Math.max(0, Math.round(Number(params.latencyMs ?? 0)));
  const userId = params.userId ?? null;
  const message = String(params.message || "").slice(0, 1e3);
  const meta = params.meta || {};
  try {
    db.prepare(`
      INSERT INTO system_logs (id, level, method, path, status_code, latency_ms, user_id, message, meta_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.level,
      method,
      reqPath,
      statusCode,
      latencyMs,
      userId,
      message,
      JSON.stringify(meta),
      createdAt
    );
    systemLogInsertCounter += 1;
    if (systemLogInsertCounter % 100 === 0) {
      db.prepare(`
        DELETE FROM system_logs
        WHERE id NOT IN (
          SELECT id FROM system_logs ORDER BY created_at DESC LIMIT 1500
        )
      `).run();
    }
  } catch {
  }
  return {
    id,
    level: params.level,
    method,
    path: reqPath,
    statusCode,
    latencyMs,
    userId,
    message,
    meta,
    createdAt
  };
}
function getSystemLogs(params) {
  const safeLimit = Math.min(400, Math.max(10, Number(params?.limit ?? 150)));
  const level = (params?.level || "").trim().toUpperCase();
  const search = (params?.search || "").trim().toLowerCase();
  const conditions = [];
  const sqlArgs = [];
  if (level && level !== "ALL" && level !== "TODOS") {
    conditions.push("level = ?");
    sqlArgs.push(level);
  }
  if (search) {
    const likePattern = `%${search}%`;
    conditions.push(
      "(LOWER(level) LIKE ? OR LOWER(method) LIKE ? OR LOWER(path) LIKE ? OR LOWER(message) LIKE ? OR LOWER(COALESCE(user_id, '')) LIKE ?)"
    );
    sqlArgs.push(likePattern, likePattern, likePattern, likePattern, likePattern);
  }
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  sqlArgs.push(safeLimit);
  const rows = db.prepare(`SELECT * FROM system_logs ${whereClause} ORDER BY created_at DESC LIMIT ?`).all(...sqlArgs);
  return rows.map((r) => ({
    id: String(r.id),
    level: String(r.level) || "INFO",
    method: String(r.method || ""),
    path: String(r.path || ""),
    statusCode: Number(r.status_code ?? 200),
    latencyMs: Number(r.latency_ms ?? 0),
    userId: r.user_id ? String(r.user_id) : null,
    message: String(r.message || ""),
    meta: safeJsonParse(r.meta_json, {}),
    createdAt: String(r.created_at)
  }));
}
function createUserFeedback(params) {
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(params.userId);
  if (!userRow) return null;
  const user = mapUserRow(userRow);
  const id = crypto3.randomUUID();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const rating = Math.min(5, Math.max(1, Math.round(Number(params.rating || 5))));
  const cleanMsg = String(params.message || "").trim().slice(0, 2e3);
  db.prepare(`
    INSERT INTO user_feedbacks (id, user_id, category, rating, message, status, admin_notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'novo', '', ?, ?)
  `).run(id, params.userId, params.category, rating, cleanMsg, nowIso, nowIso);
  return {
    id,
    userId: user.id,
    userFullName: user.fullName,
    username: user.username,
    userEmail: user.email,
    userAvatar: user.avatar,
    category: params.category,
    rating,
    message: cleanMsg,
    status: "novo",
    adminNotes: "",
    createdAt: nowIso,
    updatedAt: nowIso
  };
}
function getUserFeedbacks(userId) {
  const rows = db.prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      WHERE uf.user_id = ?
      ORDER BY uf.created_at DESC
    `).all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userFullName: String(r.full_name),
    username: String(r.username),
    userEmail: String(r.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
    category: r.category || "sugestao",
    rating: Number(r.rating ?? 5),
    message: String(r.message ?? ""),
    status: r.status || "novo",
    adminNotes: String(r.admin_notes ?? ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}
function getAllFeedbacksForAdmin() {
  const rows = db.prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      ORDER BY uf.created_at DESC
    `).all();
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userFullName: String(r.full_name),
    username: String(r.username),
    userEmail: String(r.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || "{}")) },
    category: r.category || "sugestao",
    rating: Number(r.rating ?? 5),
    message: String(r.message ?? ""),
    status: r.status || "novo",
    adminNotes: String(r.admin_notes ?? ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}
function updateFeedbackAdmin(feedbackId, status, adminNotes) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "UPDATE user_feedbacks SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?"
  ).run(status, adminNotes, nowIso, feedbackId);
  const row = db.prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      WHERE uf.id = ?
    `).get(feedbackId);
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    userFullName: String(row.full_name),
    username: String(row.username),
    userEmail: String(row.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(row.avatar_json || "{}")) },
    category: row.category || "sugestao",
    rating: Number(row.rating ?? 5),
    message: String(row.message ?? ""),
    status: row.status || "novo",
    adminNotes: String(row.admin_notes ?? ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}
function getActiveValidatedRelease() {
  const row = db.prepare(
    "SELECT version_tag, notes, validated_by, validated_at FROM app_releases WHERE is_active = 1 ORDER BY validated_at DESC LIMIT 1"
  ).get();
  if (!row) return null;
  return {
    versionTag: String(row.version_tag),
    notes: String(row.notes ?? ""),
    validatedBy: String(row.validated_by ?? "admin@ruptura.app"),
    validatedAt: String(row.validated_at)
  };
}
function setActiveValidatedRelease(params) {
  const id = crypto3.randomUUID();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const tx = db.transaction(() => {
    db.prepare("UPDATE app_releases SET is_active = 0").run();
    db.prepare(`
      INSERT INTO app_releases (id, version_tag, notes, validated_by, is_active, validated_at)
      VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(version_tag) DO UPDATE SET
        notes = excluded.notes,
        validated_by = excluded.validated_by,
        is_active = 1,
        validated_at = excluded.validated_at
    `).run(id, params.versionTag, params.notes, params.validatedBy, nowIso);
  });
  tx();
  const saved = db.prepare("SELECT id FROM app_releases WHERE version_tag = ?").get(params.versionTag);
  return {
    id: saved?.id || id,
    versionTag: params.versionTag,
    notes: params.notes,
    validatedBy: params.validatedBy,
    validatedAt: nowIso
  };
}
function getAdminUsersSummaryList() {
  const rows = db.prepare(`
      SELECT
        u.*,
        (SELECT COUNT(*) FROM morning_tasks mt WHERE mt.user_id = u.id) as tasks_count,
        (SELECT COUNT(*) FROM goals_level10 g WHERE g.user_id = u.id) as goals_count,
        (SELECT COUNT(*) FROM affirmations a WHERE a.user_id = u.id) as affirmations_count,
        (SELECT COUNT(*) FROM user_feedbacks uf WHERE uf.user_id = u.id) as feedbacks_count
      FROM users u
      ORDER BY u.created_at DESC, u.xp DESC
    `).all();
  return rows.map((r) => {
    const user = mapUserRow(r);
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      bio: user.bio,
      xp: user.xp,
      gold: user.gold,
      level: computeLevelFromXp(user.xp).level,
      streak: user.streak,
      bestStreak: user.bestStreak,
      totalCompletedDays: user.totalCompletedDays,
      totalPagesRead: user.totalPagesRead,
      totalJournalEntries: user.totalJournalEntries,
      tasksCount: Number(r.tasks_count ?? 0),
      goalsCount: Number(r.goals_count ?? 0),
      affirmationsCount: Number(r.affirmations_count ?? 0),
      feedbacksCount: Number(r.feedbacks_count ?? 0),
      avatar: user.avatar,
      createdAt: user.createdAt
    };
  });
}
function getAdminUserFullDetail(userId) {
  const ws = getUserWorkspace(userId);
  if (!ws) return null;
  const fullHistory = getUserHistoryRange(userId, "1970-01-01", "2999-12-31");
  const feedbacks = getUserFeedbacks(userId);
  const pushRows = db.prepare(
    "SELECT id, timezone_offset_minutes, last_sent_date, updated_at FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC"
  ).all(userId);
  const redactText = (val) => val && val.trim() ? `[Confidencial \xB7 ${val.length} caracteres protegidos \u2014 vis\xEDvel apenas ao usu\xE1rio]` : "";
  const redactedJournals = fullHistory.journals.map((j) => ({
    ...j,
    gratitude: redactText(j.gratitude),
    accomplishments: redactText(j.accomplishments),
    improvements: redactText(j.improvements),
    commitments: redactText(j.commitments),
    dailySynopsis: redactText(j.dailySynopsis),
    dominantFeeling: redactText(j.dominantFeeling),
    whatIDid: redactText(j.whatIDid),
    likedMost: redactText(j.likedMost),
    dislikedMost: redactText(j.dislikedMost),
    feelingsNotes: redactText(j.feelingsNotes),
    readingInsights: j.readingInsights ? redactText(j.readingInsights) : void 0,
    privateDiaryText: redactText(j.privateDiaryText),
    morningCheckIn: j.morningCheckIn ? {
      ...j.morningCheckIn,
      dominantFeeling: j.morningCheckIn.dominantFeeling ? redactText(j.morningCheckIn.dominantFeeling) : void 0,
      sleepNotes: j.morningCheckIn.sleepNotes ? redactText(j.morningCheckIn.sleepNotes) : void 0,
      morningNote: j.morningCheckIn.morningNote ? redactText(j.morningCheckIn.morningNote) : void 0
    } : void 0
  }));
  return {
    user: ws.user,
    tasks: ws.tasks,
    goals: ws.goals,
    affirmations: ws.affirmations,
    logs: fullHistory.logs,
    journals: redactedJournals,
    medals: ws.medals,
    feedbacks,
    pushDevices: pushRows.map((p) => ({
      id: String(p.id),
      timezoneOffsetMinutes: Number(p.timezone_offset_minutes ?? 180),
      lastSentDate: p.last_sent_date ? String(p.last_sent_date) : null,
      updatedAt: String(p.updated_at || "")
    }))
  };
}
function getUserTokenVersion(userId) {
  const row = db.prepare("SELECT token_version, preferences_json FROM users WHERE id = ?").get(userId);
  if (!row) return 0;
  const colVersion = Number(row.token_version ?? 0);
  const prefs = safeJsonParse(row.preferences_json, {});
  const prefVersion = Number(prefs._sessionVersion ?? 0);
  return Math.max(
    Number.isFinite(colVersion) ? Math.floor(colVersion) : 0,
    Number.isFinite(prefVersion) ? Math.floor(prefVersion) : 0
  );
}
function bumpUserTokenVersion(userId) {
  const row = db.prepare("SELECT token_version, preferences_json FROM users WHERE id = ?").get(userId);
  if (!row) return { nextVersion: 1, updatedPreferences: null };
  const current = getUserTokenVersion(userId);
  const nextVersion = current + 1;
  const prefs = safeJsonParse(row.preferences_json, {});
  const updatedPreferences = { ...prefs, _sessionVersion: nextVersion };
  db.prepare("UPDATE users SET token_version = ?, preferences_json = ? WHERE id = ?").run(
    nextVersion,
    JSON.stringify(updatedPreferences),
    userId
  );
  return { nextVersion, updatedPreferences };
}
function getGroupVisibilityAndMembers(groupId) {
  if (!groupId) return null;
  const grp = db.prepare("SELECT visibility, creator_id FROM accountability_groups WHERE id = ?").get(groupId);
  if (!grp) return null;
  const visibility = grp.visibility === "private" ? "private" : "open";
  const members = db.prepare("SELECT user_id FROM group_members WHERE group_id = ?").all(groupId);
  const memberSet = new Set(members.map((m) => String(m.user_id)));
  if (grp.creator_id) {
    memberSet.add(String(grp.creator_id));
  }
  return { visibility, memberIds: Array.from(memberSet) };
}
function resolvePreviousWeekOutcome(userId, prevWeekKey) {
  const prevRow = db.prepare("SELECT * FROM weekly_league_members WHERE user_id = ? AND week_key = ?").get(userId, prevWeekKey);
  if (!prevRow) {
    const latest = db.prepare("SELECT tier FROM weekly_league_members WHERE user_id = ? ORDER BY week_key DESC LIMIT 1").get(userId);
    const inheritedTier = latest?.tier ?? "bronze";
    return {
      nextTier: inheritedTier,
      prevRow: null,
      prevRank: 0,
      promoted: false,
      relegated: false,
      rewardGold: 0
    };
  }
  const bucketRows = db.prepare(
    "SELECT user_id, weekly_xp, joined_at FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?"
  ).all(prevRow.week_key, prevRow.tier, prevRow.bucket_index);
  const standings = computeLeagueStandings(
    bucketRows.map((r) => ({
      userId: r.user_id,
      weeklyXp: Number(r.weekly_xp ?? 0),
      joinedAt: r.joined_at
    })),
    prevRow.tier,
    userId
  );
  const prevRank = standings.myRank ?? bucketRows.length;
  const outcome = computeNextWeekTierAndReward({
    previousTier: prevRow.tier,
    previousRank: prevRank,
    previousBucketSize: bucketRows.length,
    previousWeeklyXp: Number(prevRow.weekly_xp ?? 0)
  });
  if (prevRow.promoted !== (outcome.promoted ? 1 : 0) || prevRow.relegated !== (outcome.relegated ? 1 : 0)) {
    db.prepare("UPDATE weekly_league_members SET promoted = ?, relegated = ?, updated_at = ? WHERE id = ?").run(
      outcome.promoted ? 1 : 0,
      outcome.relegated ? 1 : 0,
      (/* @__PURE__ */ new Date()).toISOString(),
      prevRow.id
    );
  }
  return {
    nextTier: outcome.nextTier,
    prevRow,
    prevRank,
    promoted: outcome.promoted,
    relegated: outcome.relegated,
    rewardGold: outcome.rewardGold
  };
}
function ensureUserInWeeklyLeague(userId, now = /* @__PURE__ */ new Date()) {
  const weekKey = getIsoWeekKey(now);
  const existing = db.prepare("SELECT * FROM weekly_league_members WHERE week_key = ? AND user_id = ?").get(weekKey, userId);
  if (existing) return existing;
  const prevWeekKey = getPreviousIsoWeekKey(now);
  const { nextTier } = resolvePreviousWeekOutcome(userId, prevWeekKey);
  const bucketCounts = db.prepare(
    `SELECT bucket_index, COUNT(*) AS cnt
       FROM weekly_league_members
       WHERE week_key = ? AND tier = ?
       GROUP BY bucket_index
       ORDER BY bucket_index ASC`
  ).all(weekKey, nextTier);
  let chosenBucket = 0;
  for (const b of bucketCounts) {
    if (Number(b.cnt) < LEAGUE_BUCKET_SIZE) {
      chosenBucket = Number(b.bucket_index);
      break;
    }
    chosenBucket = Number(b.bucket_index) + 1;
  }
  const nowIso = now.toISOString();
  const id = crypto3.randomUUID();
  db.prepare(
    `INSERT OR IGNORE INTO weekly_league_members
      (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`
  ).run(id, weekKey, nextTier, chosenBucket, userId, nowIso, nowIso);
  return db.prepare("SELECT * FROM weekly_league_members WHERE week_key = ? AND user_id = ?").get(weekKey, userId);
}
function addWeeklyLeagueXp(userId, xpDelta, now = /* @__PURE__ */ new Date()) {
  const delta = Math.round(xpDelta);
  if (!Number.isFinite(delta) || delta === 0) return null;
  const row = ensureUserInWeeklyLeague(userId, now);
  const nowIso = now.toISOString();
  db.prepare(
    "UPDATE weekly_league_members SET weekly_xp = MAX(0, weekly_xp + ?), updated_at = ? WHERE id = ?"
  ).run(delta, nowIso, row.id);
  return db.prepare("SELECT * FROM weekly_league_members WHERE id = ?").get(row.id);
}
function getLeagueBucketPeerUserIds(userId, now = /* @__PURE__ */ new Date()) {
  const weekKey = getIsoWeekKey(now);
  const myRow = db.prepare("SELECT week_key, tier, bucket_index FROM weekly_league_members WHERE week_key = ? AND user_id = ?").get(weekKey, userId);
  if (!myRow) return [];
  const peers = db.prepare(
    "SELECT user_id FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?"
  ).all(myRow.week_key, myRow.tier, myRow.bucket_index);
  return peers.map((p) => String(p.user_id));
}
function getWeeklyLeagueBoardForUser(userId, now = /* @__PURE__ */ new Date()) {
  const myRow = ensureUserInWeeklyLeague(userId, now);
  const weekKey = myRow.week_key;
  const tier = myRow.tier;
  const bucketSizeRow = db.prepare(
    "SELECT COUNT(*) AS cnt FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?"
  ).get(weekKey, tier, myRow.bucket_index);
  if (tier === "bronze" && Number(bucketSizeRow?.cnt ?? 0) < LEAGUE_BUCKET_SIZE) {
    const spotsLeft = LEAGUE_BUCKET_SIZE - Number(bucketSizeRow?.cnt ?? 0);
    const activePeers = db.prepare(
      `SELECT id, xp FROM users
         WHERE id != ?
           AND id NOT LIKE 'seed-%'
           AND id NOT IN (SELECT user_id FROM weekly_league_members WHERE week_key = ?)
         ORDER BY COALESCE(json_extract(preferences_json, '$.careProfile.lastActiveAt'), created_at) DESC, xp DESC
         LIMIT ?`
    ).all(userId, weekKey, spotsLeft);
    const nowIso = now.toISOString();
    const insertStmt = db.prepare(
      `INSERT OR IGNORE INTO weekly_league_members
        (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`
    );
    for (const peer of activePeers) {
      insertStmt.run(crypto3.randomUUID(), weekKey, tier, myRow.bucket_index, peer.id, nowIso, nowIso);
    }
  }
  const members = db.prepare(
    `SELECT m.user_id, m.weekly_xp, m.joined_at, u.full_name, u.avatar_json, u.xp, u.streak
       FROM weekly_league_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.week_key = ? AND m.tier = ? AND m.bucket_index = ?`
  ).all(weekKey, tier, myRow.bucket_index);
  const standingsResult = computeLeagueStandings(
    members.map((m) => ({
      userId: m.user_id,
      weeklyXp: Number(m.weekly_xp ?? 0),
      joinedAt: m.joined_at,
      name: m.full_name || "Praticante",
      avatar: normalizeAvatarConfig(safeJsonParse(m.avatar_json, DEFAULT_AVATAR)),
      level: computeLevelFromXp(Number(m.xp ?? 0)).level,
      streakDays: Number(m.streak ?? 0)
    })),
    tier,
    userId
  );
  const prevWeekKey = getPreviousIsoWeekKey(now);
  const prevOutcome = resolvePreviousWeekOutcome(userId, prevWeekKey);
  let previousReward = null;
  if (prevOutcome.prevRow && prevOutcome.rewardGold > 0) {
    previousReward = {
      weekKey: prevWeekKey,
      tier: prevOutcome.prevRow.tier,
      rank: prevOutcome.prevRank,
      promoted: prevOutcome.promoted,
      relegated: prevOutcome.relegated,
      rewardGold: prevOutcome.rewardGold,
      claimed: Boolean(prevOutcome.prevRow.reward_claimed)
    };
  }
  return {
    weekKey,
    tier,
    bucketIndex: Number(myRow.bucket_index),
    remainingMs: getWeekRemainingMs(now),
    promotionCutoff: standingsResult.promotionCutoff,
    relegationStartRank: standingsResult.relegationStartRank,
    myRank: standingsResult.myRank,
    myZone: standingsResult.myZone,
    myWeeklyXp: Number(myRow.weekly_xp ?? 0),
    xpToPromotion: standingsResult.xpToPromotion,
    xpToSafety: standingsResult.xpToSafety,
    standings: standingsResult.ranked.map((item) => ({
      userId: item.userId,
      name: item.name,
      avatar: item.avatar,
      level: item.level,
      streakDays: item.streakDays,
      weeklyXp: item.weeklyXp,
      rank: item.rank,
      zone: item.zone,
      isCurrentUser: item.userId === userId
    })),
    previousReward
  };
}
function markPreviousLeagueRewardClaimed(userId, weekKey) {
  const row = db.prepare("SELECT * FROM weekly_league_members WHERE user_id = ? AND week_key = ?").get(userId, weekKey);
  if (!row) return null;
  db.prepare("UPDATE weekly_league_members SET reward_claimed = 1, updated_at = ? WHERE id = ?").run(
    (/* @__PURE__ */ new Date()).toISOString(),
    row.id
  );
  return db.prepare("SELECT * FROM weekly_league_members WHERE id = ?").get(row.id);
}
function generatePactInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = crypto3.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `RUP-${suffix}`;
}
function createMorningPact(creatorId) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const id = crypto3.randomUUID();
  let inviteCode = generatePactInviteCode();
  for (let tries = 0; tries < 5; tries += 1) {
    const exists = db.prepare("SELECT 1 FROM morning_pacts WHERE invite_code = ?").get(inviteCode);
    if (!exists) break;
    inviteCode = generatePactInviteCode();
  }
  db.prepare(
    `INSERT INTO morning_pacts
      (id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at)
     VALUES (?, ?, ?, NULL, 'pending', 0, 0, NULL, NULL, NULL, 0, ?, ?)`
  ).run(id, inviteCode, creatorId, nowIso, nowIso);
  return db.prepare("SELECT * FROM morning_pacts WHERE id = ?").get(id);
}
function joinMorningPactByCode(userId, rawCode) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { status: "not_found", pact: null };
  const pact = db.prepare("SELECT * FROM morning_pacts WHERE UPPER(invite_code) = ? AND status != 'ended'").get(code);
  if (!pact) return { status: "not_found", pact: null };
  if (pact.creator_id === userId) return { status: "self_invite", pact };
  if (pact.partner_id === userId) return { status: "already_member", pact };
  if (pact.partner_id && pact.partner_id !== userId) return { status: "full", pact: null };
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "UPDATE morning_pacts SET partner_id = ?, status = 'active', updated_at = ? WHERE id = ?"
  ).run(userId, nowIso, pact.id);
  const updated = db.prepare("SELECT * FROM morning_pacts WHERE id = ?").get(pact.id);
  return { status: "joined", pact: updated };
}
function hasUserCompletedRoutineOnDate(userId, dateIso) {
  const log = db.prepare("SELECT routine_completed FROM daily_logs WHERE user_id = ? AND log_date = ?").get(userId, dateIso);
  return Boolean(log?.routine_completed);
}
function getMorningPactsForUser(userId, todayIso) {
  const rows = db.prepare(
    `SELECT * FROM morning_pacts
       WHERE (creator_id = ? OR partner_id = ?) AND status != 'ended'
       ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, updated_at DESC`
  ).all(userId, userId);
  const myCompletedToday = hasUserCompletedRoutineOnDate(userId, todayIso);
  const myUserRow = db.prepare("SELECT preferences_json FROM users WHERE id = ?").get(userId);
  const myPrefs = safeJsonParse(myUserRow?.preferences_json, {});
  const myRewardedKeys = new Set(
    Array.isArray(myPrefs.goldWallet?.rewardedKeys) ? myPrefs.goldWallet.rewardedKeys : []
  );
  return rows.map((row) => {
    const isCreator = row.creator_id === userId;
    const partnerId = isCreator ? row.partner_id : row.creator_id;
    let partner = null;
    if (partnerId) {
      const pRow = db.prepare("SELECT id, full_name, avatar_json, xp, streak FROM users WHERE id = ?").get(partnerId);
      if (pRow) {
        partner = {
          id: pRow.id,
          name: pRow.full_name || "Parceiro",
          avatar: normalizeAvatarConfig(safeJsonParse(pRow.avatar_json, DEFAULT_AVATAR)),
          level: computeLevelFromXp(Number(pRow.xp ?? 0)).level,
          streakDays: Number(pRow.streak ?? 0),
          completedToday: hasUserCompletedRoutineOnDate(pRow.id, todayIso)
        };
      }
    }
    const nudgedTodayByMe = row.last_nudge_date === todayIso && row.last_nudge_by === userId;
    const nudgedTodayByPartner = row.last_nudge_date === todayIso && Boolean(partnerId) && row.last_nudge_by === partnerId;
    const canNudgeToday = row.status === "active" && Boolean(partner) && !partner.completedToday && !nudgedTodayByMe;
    const duoStreak = Number(row.duo_streak ?? 0);
    const milestone7Claimed = myRewardedKeys.has(`pact_milestone_7:${row.id}`);
    return {
      id: row.id,
      inviteCode: row.invite_code,
      status: row.status ?? "pending",
      isCreator,
      duoStreak,
      bestDuoStreak: Number(row.best_duo_streak ?? 0),
      lastBothCompletedDate: row.last_both_completed_date ?? null,
      myCompletedToday,
      partner,
      canNudgeToday,
      nudgedTodayByMe,
      nudgedTodayByPartner,
      milestone7Eligible: duoStreak >= 7 && !milestone7Claimed,
      milestone7Claimed,
      createdAt: row.created_at
    };
  });
}
function getMorningPactById(pactId) {
  const row = db.prepare("SELECT * FROM morning_pacts WHERE id = ?").get(pactId);
  return row ?? null;
}
function recordPactNudge(pactId, senderId, todayIso) {
  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== "active") return null;
  db.prepare(
    "UPDATE morning_pacts SET last_nudge_by = ?, last_nudge_date = ?, updated_at = ? WHERE id = ?"
  ).run(senderId, todayIso, (/* @__PURE__ */ new Date()).toISOString(), pactId);
  return getMorningPactById(pactId);
}
function advanceMorningPactsOnRoutineComplete(userId, todayIso) {
  const activePacts = db.prepare(
    "SELECT * FROM morning_pacts WHERE (creator_id = ? OR partner_id = ?) AND status = 'active' AND partner_id IS NOT NULL"
  ).all(userId, userId);
  if (activePacts.length === 0) return [];
  const [y, m, d] = todayIso.split("-").map(Number);
  const yesterdayDate = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  const yesterdayIso = yesterdayDate.toISOString().slice(0, 10);
  const updatedRows = [];
  for (const pact of activePacts) {
    const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
    if (!partnerId) continue;
    if (!hasUserCompletedRoutineOnDate(partnerId, todayIso)) continue;
    const advance = computeDuoStreakAdvance({
      currentDuoStreak: Number(pact.duo_streak ?? 0),
      bestDuoStreak: Number(pact.best_duo_streak ?? 0),
      lastBothCompletedDate: pact.last_both_completed_date ?? null,
      todayIso,
      yesterdayIso
    });
    if (advance.changed) {
      db.prepare(
        `UPDATE morning_pacts
         SET duo_streak = ?, best_duo_streak = ?, last_both_completed_date = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        advance.duoStreak,
        advance.bestDuoStreak,
        advance.lastBothCompletedDate,
        (/* @__PURE__ */ new Date()).toISOString(),
        pact.id
      );
      const refreshed = getMorningPactById(pact.id);
      if (refreshed) updatedRows.push(refreshed);
    }
  }
  return updatedRows;
}
function markPactMilestone7Claimed(pactId) {
  db.prepare("UPDATE morning_pacts SET milestone_7_claimed = 1, updated_at = ? WHERE id = ?").run(
    (/* @__PURE__ */ new Date()).toISOString(),
    pactId
  );
  return getMorningPactById(pactId);
}
function endMorningPact(pactId, userId) {
  const pact = getMorningPactById(pactId);
  if (!pact || pact.creator_id !== userId && pact.partner_id !== userId) return null;
  db.prepare("UPDATE morning_pacts SET status = 'ended', updated_at = ? WHERE id = ?").run(
    (/* @__PURE__ */ new Date()).toISOString(),
    pactId
  );
  return getMorningPactById(pactId);
}
function mergeLeaguesAndPactsIntoSqlite(payload) {
  const knownUsers = new Set(
    db.prepare("SELECT id FROM users").all().map((u2) => u2.id)
  );
  const upsertLeague = db.prepare(`
    INSERT INTO weekly_league_members
      (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(week_key, user_id) DO UPDATE SET
      tier = excluded.tier,
      bucket_index = excluded.bucket_index,
      weekly_xp = MAX(weekly_league_members.weekly_xp, excluded.weekly_xp),
      promoted = MAX(weekly_league_members.promoted, excluded.promoted),
      relegated = MAX(weekly_league_members.relegated, excluded.relegated),
      reward_claimed = MAX(weekly_league_members.reward_claimed, excluded.reward_claimed),
      updated_at = excluded.updated_at
  `);
  const upsertPact = db.prepare(`
    INSERT INTO morning_pacts
      (id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      partner_id = COALESCE(excluded.partner_id, morning_pacts.partner_id),
      status = excluded.status,
      duo_streak = MAX(morning_pacts.duo_streak, excluded.duo_streak),
      best_duo_streak = MAX(morning_pacts.best_duo_streak, excluded.best_duo_streak),
      last_both_completed_date = COALESCE(excluded.last_both_completed_date, morning_pacts.last_both_completed_date),
      last_nudge_by = COALESCE(excluded.last_nudge_by, morning_pacts.last_nudge_by),
      last_nudge_date = COALESCE(excluded.last_nudge_date, morning_pacts.last_nudge_date),
      milestone_7_claimed = MAX(morning_pacts.milestone_7_claimed, excluded.milestone_7_claimed),
      updated_at = excluded.updated_at
  `);
  const runTx = db.transaction(() => {
    for (const l of payload.leagues) {
      if (!knownUsers.has(l.user_id)) continue;
      upsertLeague.run(
        l.id,
        l.week_key,
        l.tier,
        l.bucket_index,
        l.user_id,
        l.weekly_xp,
        l.promoted ? 1 : 0,
        l.relegated ? 1 : 0,
        l.reward_claimed ? 1 : 0,
        l.joined_at,
        l.updated_at
      );
    }
    for (const p of payload.pacts) {
      if (!knownUsers.has(p.creator_id)) continue;
      if (p.partner_id && !knownUsers.has(p.partner_id)) continue;
      upsertPact.run(
        p.id,
        p.invite_code,
        p.creator_id,
        p.partner_id,
        p.status,
        p.duo_streak,
        p.best_duo_streak,
        p.last_both_completed_date,
        p.last_nudge_by,
        p.last_nudge_date,
        p.milestone_7_claimed ? 1 : 0,
        p.created_at,
        p.updated_at
      );
    }
  });
  runTx();
}

// src/server/aiCareEngine.ts
import { GoogleGenAI } from "@google/genai";
var RELATIONSHIP_LABELS = {
  filha: "filha",
  filho: "filho",
  mae: "m\xE3e",
  pai: "pai",
  parceiro: "parceiro(a)",
  irmao: "irm\xE3o/irm\xE3",
  amigo: "amigo(a)",
  pet: "pet",
  outro: "pessoa querida"
};
function isGeminiCareConfigured() {
  return Boolean((process.env.GEMINI_API_KEY || "").trim());
}
function isWithinQuietHours(hhmm, quietStart, quietEnd) {
  if (!quietStart || !quietEnd || !/^\d{2}:\d{2}$/.test(quietStart) || !/^\d{2}:\d{2}$/.test(quietEnd)) {
    return false;
  }
  const toMinutes = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const current = toMinutes(hhmm);
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);
  if (start === end) return false;
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}
function extractMonthDay(dateStr) {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  const full = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (full) return `${full[2]}-${full[3]}`;
  const md = /^(\d{2})-(\d{2})$/.exec(clean);
  if (md) return `${md[1]}-${md[2]}`;
  return null;
}
function isNthWeekdayOfMonth(year, month1Based, day, weekday, nth) {
  const dt = new Date(Date.UTC(year, month1Based - 1, day));
  if (dt.getUTCDay() !== weekday) return false;
  const occurrence = Math.floor((day - 1) / 7) + 1;
  return occurrence === nth;
}
function detectContextualEvents(ctx) {
  const events = [];
  const [yearStr, monthStr, dayStr] = ctx.localIsoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const mmdd = `${monthStr}-${dayStr}`;
  let isUserBirthday = false;
  if (extractMonthDay(ctx.careProfile.userBirthday) === mmdd) {
    isUserBirthday = true;
    events.push("Hoje \xE9 o ANIVERS\xC1RIO do pr\xF3prio usu\xE1rio! Parabenize com carinho genu\xEDno e celebre a vida dele(a).");
  }
  let birthdayLovedOne;
  for (const loved of ctx.careProfile.lovedOnes) {
    if (extractMonthDay(loved.birthday) === mmdd) {
      birthdayLovedOne = loved;
      const callName = loved.nickname || loved.name;
      const rel = RELATIONSHIP_LABELS[loved.relationship] || "pessoa querida";
      events.push(`Hoje \xE9 ANIVERS\xC1RIO de ${callName} (${rel} do usu\xE1rio)!`);
    }
  }
  const isFriday13 = ctx.localDayOfWeek === 5 && day === 13;
  if (isFriday13) {
    events.push("Hoje \xE9 Sexta-feira 13! Use isso de forma leve e corajosa (ex.: quem assusta o medo hoje \xE9 o usu\xE1rio).");
  }
  const countryLower = (ctx.careProfile.country || "Brasil").toLowerCase();
  const isBrazil = countryLower.includes("brasil") || countryLower.includes("brazil") || countryLower === "br";
  if (mmdd === "01-01") events.push("Ano Novo \u2014 recome\xE7o gentil sem press\xE3o.");
  if (mmdd === "03-08") events.push("Dia Internacional da Mulher.");
  if (isBrazil && mmdd === "06-12") events.push("Dia dos Namorados no Brasil.");
  if (!isBrazil && mmdd === "02-14") events.push("Valentine's Day (Dia dos Namorados).");
  if (mmdd === "07-20") events.push("Dia do Amigo.");
  if (mmdd === "10-12" && isBrazil) events.push("Dia das Crian\xE7as no Brasil.");
  if (mmdd === "12-24" || mmdd === "12-25") events.push("Natal \u2014 tempo de acolhimento e presen\xE7a.");
  if (mmdd === "12-31") events.push("V\xE9spera de Ano Novo \u2014 celebrar cada sobreviv\xEAncia e vit\xF3ria do ano.");
  if (month === 9 && isBrazil) events.push("Setembro Amarelo \u2014 m\xEAs de valoriza\xE7\xE3o da vida e cuidado emocional.");
  if (isNthWeekdayOfMonth(year, 5, day, 0, 2)) events.push("Dia das M\xE3es.");
  if (isBrazil && isNthWeekdayOfMonth(year, 8, day, 0, 2)) events.push("Dia dos Pais no Brasil.");
  if (ctx.localDayOfWeek === 1) {
    events.push("Segunda-feira \u2014 come\xE7ar com um passo pequeno j\xE1 \xE9 vit\xF3ria.");
  } else if (ctx.localDayOfWeek === 5 && !isFriday13) {
    events.push("Sexta-feira \u2014 celebrar que atravessou mais uma semana.");
  } else if (ctx.localDayOfWeek === 0) {
    events.push("Domingo \u2014 desacelerar com gentileza e preparar a semana sem cobran\xE7a pesada.");
  }
  return {
    events,
    hasBirthday: isUserBirthday || Boolean(birthdayLovedOne),
    birthdayLovedOne,
    isUserBirthday,
    isFriday13
  };
}
function pickRandom(arr, seedOffset = 0) {
  const idx = Math.abs(Math.floor(Date.now() / 6e4) + seedOffset) % arr.length;
  return arr[idx];
}
function buildFallbackNotification(ctx, trigger) {
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(" ")[0] || "voc\xEA";
  const detected = detectContextualEvents(ctx);
  const lovedOnes = ctx.careProfile.lovedOnes || [];
  const pets = lovedOnes.filter((l) => l.relationship === "pet");
  const humans = lovedOnes.filter((l) => l.relationship !== "pet");
  const randomLoved = lovedOnes.length > 0 ? pickRandom(lovedOnes) : void 0;
  const randomPet = pets.length > 0 ? pickRandom(pets, 3) : void 0;
  const randomHuman = humans.length > 0 ? pickRandom(humans, 5) : void 0;
  if (trigger === "alarm" && ctx.alarm) {
    const anchor = randomLoved ? randomLoved.nickname || randomLoved.name : null;
    const baseAngry = ctx.alarm.angryPhrase?.trim() || (ctx.alarm.category === "medication" ? `Bora tomar o rem\xE9dio agora, ${callUser}! Cuidar de voc\xEA n\xE3o pode ficar pra depois!` : `Hey ${callUser}, vamos levantar! Nada de soneca hoje!`);
    const enrichedAngry = anchor && !baseAngry.toLowerCase().includes(anchor.toLowerCase()) ? `${baseAngry} ${anchor} torce por voc\xEA!` : baseAngry;
    return {
      title: `\u23F0 ${ctx.alarm.label}`,
      body: enrichedAngry,
      angryPhrase: enrichedAngry,
      source: "fallback",
      trigger,
      eventTag: `alarm:${ctx.alarm.id}`
    };
  }
  if (detected.isUserBirthday) {
    return {
      title: `\u{1F382} Feliz anivers\xE1rio, ${callUser}!`,
      body: `Que bom que voc\xEA chegou at\xE9 hoje, ${callUser}. O mundo tem mais cor com voc\xEA aqui \u2014 d\xEA a si mesmo(a) um gesto de carinho hoje.`,
      source: "fallback",
      trigger: "birthday_or_seasonal",
      eventTag: "user-birthday"
    };
  }
  if (detected.birthdayLovedOne) {
    const lName = detected.birthdayLovedOne.nickname || detected.birthdayLovedOne.name;
    return {
      title: `\u{1F389} Hoje \xE9 dia de ${lName}!`,
      body: `${callUser}, hoje \xE9 anivers\xE1rio de ${lName}. Cuidar da sua energia hoje \xE9 o melhor presente que voc\xEA pode dar para quem voc\xEA ama.`,
      source: "fallback",
      trigger: "birthday_or_seasonal",
      eventTag: `loved-birthday:${detected.birthdayLovedOne.id}`
    };
  }
  if (detected.isFriday13) {
    return {
      title: `\u2728 Sexta-feira 13, ${callUser}`,
      body: `Sexta-feira 13, mas quem vai assustar o medo hoje \xE9 voc\xEA, ${callUser}! Coragem \u2014 um passo pequeno j\xE1 muda o dia.`,
      source: "fallback",
      trigger: "birthday_or_seasonal",
      eventTag: "friday-13"
    };
  }
  if (trigger === "absence_rescue") {
    if (randomHuman) {
      const lName = randomHuman.nickname || randomHuman.name;
      return {
        title: `\u{1F49B} Sentimos sua falta, ${callUser}`,
        body: `Volte pra sua rotina, ${callUser} \u2014 ${lName} agradece ver voc\xEA se cuidando. Sem culpa pelo tempo fora, s\xF3 um passinho hoje.`,
        source: "fallback",
        trigger,
        eventTag: "absence-human"
      };
    }
    if (randomPet) {
      const pName = randomPet.nickname || randomPet.name;
      return {
        title: `\u{1F43E} ${pName} est\xE1 esperando voc\xEA bem`,
        body: `Se voc\xEA est\xE1 bem, ${pName} tamb\xE9m! Aproveite o amor incondicional do seu pet e volte devagar pra sua rotina, ${callUser}.`,
        source: "fallback",
        trigger,
        eventTag: "absence-pet"
      };
    }
    return {
      title: `\u{1F305} Sem culpa, s\xF3 recome\xE7o, ${callUser}`,
      body: `Voc\xEA sumiu um pouquinho, mas a porta est\xE1 sempre aberta. Entre por 2 minutinhos hoje e fa\xE7a s\xF3 uma pequena a\xE7\xE3o por voc\xEA.`,
      source: "fallback",
      trigger,
      eventTag: "absence-generic"
    };
  }
  if (trigger === "spontaneous_care") {
    const options = [];
    if (randomPet) {
      const pName = randomPet.nickname || randomPet.name;
      options.push({
        title: `\u{1F43E} Um lembrete cheio de carinho`,
        body: `Se voc\xEA est\xE1 bem, ${pName} tamb\xE9m! Aproveite o amor incondicional do seu pet e viva mais leve hoje, ${callUser}.`,
        tag: "spontaneous-pet"
      });
    }
    if (randomHuman) {
      const lName = randomHuman.nickname || randomHuman.name;
      options.push({
        title: `\u{1F49B} Por voc\xEA e por ${lName}`,
        body: `${callUser}, mesmo nos dias pesados, cada pequeno cuidado seu reflete em ${lName}. Respire fundo e fa\xE7a 1 passo agora.`,
        tag: "spontaneous-loved"
      });
    }
    options.push({
      title: `\u{1F33F} Pausa gentil para voc\xEA, ${callUser}`,
      body: ctx.nextPendingTaskTitle ? `Que tal tirar 2 minutinhos s\xF3 para "${ctx.nextPendingTaskTitle}"? Voc\xEA n\xE3o precisa fazer tudo perfeito, s\xF3 estar presente.` : `Beba um copo de \xE1gua, olhe pela janela e lembre: voc\xEA j\xE1 venceu 100% dos seus dias dif\xEDceis at\xE9 aqui.`,
      tag: "spontaneous-gentle"
    });
    const chosen = pickRandom(options, ctx.streak);
    return {
      title: chosen.title,
      body: chosen.body,
      source: "fallback",
      trigger,
      eventTag: chosen.tag
    };
  }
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
    lovedOneName: randomLoved ? randomLoved.nickname || randomLoved.name : void 0,
    streak: ctx.streak
  });
  if (trigger === "pre_alarm_morning") {
    return {
      title: `${dailyWelcome.themeEmoji} Mensagem do Dia \xB7 ${dailyWelcome.themeLabel}`,
      body: dailyWelcome.message.slice(0, 180),
      source: "fallback",
      trigger,
      eventTag: `pre-alarm:${dailyWelcome.preferenceId}`
    };
  }
  return {
    title: `${dailyWelcome.themeEmoji} Bom dia, ${callUser}!`,
    body: dailyWelcome.message.slice(0, 175),
    source: "fallback",
    trigger,
    eventTag: `scheduled-daily:${dailyWelcome.preferenceId}`
  };
}
var cachedAiClient = null;
var cachedApiKey = "";
function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}
async function generateAiCareNotification(ctx, trigger) {
  const fallback = buildFallbackNotification(ctx, trigger);
  const client = getGeminiClient();
  if (!client) {
    return fallback;
  }
  const detected = detectContextualEvents(ctx);
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(" ")[0];
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const lovedSummary = ctx.careProfile.lovedOnes.length > 0 ? ctx.careProfile.lovedOnes.map((l) => {
    const rel = RELATIONSHIP_LABELS[l.relationship] || "querido(a)";
    const bday = l.birthday ? `, anivers\xE1rio ${l.birthday}` : "";
    const note = l.note ? `, nota: "${l.note}"` : "";
    return `- ${l.name} (apelido: ${l.nickname || l.name}, v\xEDnculo: ${rel}${bday}${note})`;
  }).join("\n") : "Nenhum v\xEDnculo cadastrado ainda.";
  const freshJournals = ctx.recentJournals.filter(
    (j) => j.date && isoDaysBetween(j.date, ctx.localIsoDate) >= 0 && isoDaysBetween(j.date, ctx.localIsoDate) <= 1
  );
  const journalSummary = freshJournals.length > 0 ? freshJournals.slice(0, 2).map(
    (j) => `- [${j.date}] sentimento: ${j.dominantFeeling || "n\xE3o informado"}, humor: ${j.moodScore ?? "?"}/10, energia: ${j.energyScore ?? "?"}/10`
  ).join("\n") : "Sem entradas de di\xE1rio nas \xFAltimas 24h (N\xC3O mencione di\xE1rios antigos como se fossem ontem).";
  const locationStr = [ctx.careProfile.city, ctx.careProfile.region, ctx.careProfile.country].filter(Boolean).join(", ");
  const dailyPref = selectDailyPreferenceForDate({
    preferences: ctx.careProfile.messagePreferences,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    recentMoodScore: freshJournals[0]?.moodScore
  });
  const zodiacContext = dailyPref.zodiac ? `${dailyPref.zodiac.sign} (Elemento ${dailyPref.zodiac.element}, regente ${dailyPref.zodiac.rulingPlanet}, arqu\xE9tipo: ${dailyPref.zodiac.archetype})` : "data de nascimento n\xE3o informada";
  const numerologyContext = `Caminho de Vida/Destino: ${dailyPref.numerology.lifePathNumber ?? "n\xE3o informado"} | Dia Pessoal hoje: ${dailyPref.numerology.personalDayNumber} (${dailyPref.numerology.personalDayMeaning})${dailyPref.numerology.isPortalDay ? " \xB7 HOJE \xC9 DIA PORTAL NUMEROL\xD3GICO" : ""}`;
  const systemInstruction = `Voc\xEA \xE9 o motor silencioso de sabedoria, f\xE9 e cuidado emocional do aplicativo Ruptura.
REGRAS ABSOLUTAS:
1. Escreva sempre em Portugu\xEAs do Brasil (pt-BR), com tom humano, caloroso, profundo, natural e sem parecer rob\xF3tico ou clich\xEA.
2. NUNCA d\xEA serm\xE3o pesado, NUNCA gere culpa por atrasos ou aus\xEAncias, e NUNCA fa\xE7a diagn\xF3stico m\xE9dico.
3. FOCO TEM\xC1TICO EXCLUSIVO DO DIA: O tema ativo de hoje para este usu\xE1rio \xE9 "${dailyPref.preference.label}" (${dailyPref.selectionReason}).
   - Diretriz de conhecimento do tema de hoje: ${dailyPref.preference.aiKnowledgeGuide}
   - N\xC3O misture v\xE1rios temas diferentes na mesma mensagem para n\xE3o confundir o usu\xE1rio; mantenha 100% de fidelidade ao tema ativo de hoje.
4. Personalize cruzando com intelig\xEAncia e sutileza:
   - Use o nome/apelido (${callUser}), a ess\xEAncia de personalidade (Signo: ${zodiacContext}; Numerologia: ${numerologyContext}), metas ativas e afirma\xE7\xF5es para falar de forma \xEDntima (como mentor, destino ou Deus conforme a cren\xE7a), SEM expor f\xF3rmulas ("baseado no seu n\xFAmero X", "como seu signo \xE9 Y") e NUNCA cite di\xE1rios antigos como se fossem de ontem.
5. Mantenha curto para notifica\xE7\xE3o push de celular:
   - "title": m\xE1ximo 52 caracteres (pode usar 1 emoji coerente com o tema).
   - "body": m\xE1ximo 165 caracteres, direto ao cora\xE7\xE3o.
   - Se o gatilho for "alarm", inclua tamb\xE9m "angryPhrase": uma frase bem-humorada, firme e carinhosa do avatar bravo impedindo o soneca (m\xE1x. 130 caracteres).
6. Responda ESTRITAMENTE em JSON v\xE1lido com as chaves: {"title":"...","body":"...","angryPhrase":"..."} (sem markdown, sem blocos \`\`\`).`;
  const triggerInstructions = {
    scheduled_reminder: `Gere a notifica\xE7\xE3o matinal do dia baseada exclusivamente no tema "${dailyPref.preference.label}".`,
    pre_alarm_morning: `Gere a MENSAGEM DO DIA preparat\xF3ria enviada minutos antes do alarme tocar, fundamentada em "${dailyPref.preference.label}".`,
    alarm: `Gere uma notifica\xE7\xE3o de ALARME para "${ctx.alarm?.label || "Alarme"}" (categoria: ${ctx.alarm?.category || "wake"}, frase base: "${ctx.alarm?.angryPhrase || ""}"). Inclua "angryPhrase" personalizada para o avatar bravo anti-soneca.`,
    spontaneous_care: `Gere uma notifica\xE7\xE3o ESPONT\xC2NEA fora de hora inspirada em "${dailyPref.preference.label}" para elevar a energia do usu\xE1rio, lembrando seus sonhos, afirma\xE7\xF5es ou quem ele ama.`,
    absence_rescue: `O usu\xE1rio est\xE1 h\xE1 ~${Math.round(ctx.hoursSinceLastActive)} horas sem entrar no app. Chame-o de volta com carinho genu\xEDno, zero culpa, usando "${dailyPref.preference.label}" e uma \xE2ncora emocional.`,
    birthday_or_seasonal: "H\xE1 um evento especial hoje (anivers\xE1rio ou data sazonal). Crie uma mensagem marcante, corajosa e afetiva usando esse evento."
  };
  const userPrompt = `GATILHO: ${trigger}
INSTRU\xC7\xC3O: ${triggerInstructions[trigger]}

TEMA ATIVO DO DIA (CICLO INTELIGENTE):
- Tema escolhido para hoje: ${dailyPref.preference.emoji} ${dailyPref.preference.label}
- Motivo da sele\xE7\xE3o hoje: ${dailyPref.selectionReason}
- Cren\xE7a/livro personalizado adicional do usu\xE1rio: ${ctx.careProfile.customBeliefTopic || "nenhum"}

CONTEXTO DO USU\xC1RIO:
- Nome/Apelido: ${callUser} (completo: ${ctx.fullName})
- Data de nascimento: ${ctx.careProfile.userBirthday || "n\xE3o informada"}
- Signo Solar (Hor\xF3scopo): ${zodiacContext}
- Perfil Numerol\xF3gico hoje: ${numerologyContext}
- Localiza\xE7\xE3o: ${locationStr || "Brasil"}
- Data e hora local agora: ${ctx.localIsoDate} \xE0s ${ctx.localHHMM}
- Hor\xE1rio inicial desejado de acordar: ${ctx.careProfile.wakeUpStartTime} | Objetivo futuro: ${ctx.careProfile.wakeUpGoalTime}
- Progresso hoje: ${ctx.completedTodayCount}/${ctx.totalTasksCount} pr\xE1ticas (pr\xF3xima pendente: ${ctx.nextPendingTaskTitle || "nenhuma"})
- Ofensiva atual: ${ctx.streak} dias | Meta ativa: ${ctx.topGoalTitle ? `${ctx.topGoalTitle} (${ctx.topGoalProgressPct ?? 0}%)` : "nenhuma"}
- Afirma\xE7\xE3o pessoal declarada pelo usu\xE1rio: ${ctx.topAffirmationText || "n\xE3o cadastrada"}
- Horas desde o \xFAltimo acesso: ${Math.round(ctx.hoursSinceLastActive)}h

PESSOAS E PETS QUE AMA:
${lovedSummary}

DATAS ESPECIAIS / SAZONAIS HOJE:
${detected.events.length > 0 ? detected.events.join("\n") : "Dia comum."}

\xDALTIMOS DI\xC1RIOS (CONFIDENCIAL \u2014 use apenas a sensibilidade emocional, sem citar detalhes invasivos demais na tela bloqueada):
${journalSummary}`;
  try {
    let timeoutHandle = null;
    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error("Gemini request timeout (8000ms)")), 8e3);
    });
    const interaction = await Promise.race([
      client.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false
      }),
      timeoutPromise
    ]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });
    const rawText = (interaction.output_text || "").trim();
    if (!rawText) return fallback;
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;
    const parsed = JSON.parse(jsonMatch[0]);
    const title = typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim().slice(0, 72) : fallback.title;
    const body = typeof parsed.body === "string" && parsed.body.trim() ? parsed.body.trim().slice(0, 220) : fallback.body;
    const angryPhrase = typeof parsed.angryPhrase === "string" && parsed.angryPhrase.trim() ? parsed.angryPhrase.trim().slice(0, 180) : fallback.angryPhrase;
    return {
      title,
      body,
      angryPhrase,
      source: "gemini",
      trigger,
      eventTag: fallback.eventTag
    };
  } catch (err) {
    console.warn("[AI Care Engine] Gemini fallback activated:", err instanceof Error ? err.message : String(err));
    return fallback;
  }
}
async function generateDailyVisionPhrase(params) {
  const { firstName, streak, boardTitle, dreamTitles } = params;
  const fallbackList = [
    `${firstName}, cada manh\xE3 vencida aproxima voc\xEA do estilo de vida que desenhou neste quadro.`,
    `${firstName}, seus sonhos n\xE3o s\xE3o dist\xE2ncia \u2014 s\xE3o dire\xE7\xE3o. Honre hoje o que voc\xEA visualiza aqui.`,
    `${firstName}, disciplina silenciosa pela manh\xE3 constr\xF3i a realidade extraordin\xE1ria que voc\xEA v\xEA neste quadro.`,
    `${firstName}, ${streak > 0 ? `com ${streak} dia(s) de ofensiva, ` : ""}voc\xEA est\xE1 provando que merece viver cada cena deste quadro.`
  ];
  const fallbackPhrase = fallbackList[Math.abs((/* @__PURE__ */ new Date()).getUTCDate() + firstName.length) % fallbackList.length];
  const client = getGeminiClient();
  if (!client) return { phrase: fallbackPhrase, source: "fallback" };
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const prompt = `Voc\xEA \xE9 o mentor de alta performance do app Ruptura.
Escreva UMA \xDANICA frase de efeito curta, poderosa e emocionalmente inspiradora em Portugu\xEAs do Brasil (m\xE1ximo 140 caracteres, sem aspas, sem hashtags, sem emojis excessivos) para motivar ${firstName} ao abrir seu Quadro de Visualiza\xE7\xF5es ("${boardTitle}").
Sonhos no quadro: ${dreamTitles.length > 0 ? dreamTitles.join(", ") : "liberdade, prop\xF3sito, fam\xEDlia, conquistas"}.
Ofensiva atual: ${streak} dias.
Retorne APENAS a frase pura.`;
  let timeoutHandle = null;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error("Gemini vision phrase timeout (6500ms)")), 6500);
    });
    const interaction = await Promise.race([
      client.interactions.create({
        model,
        input: prompt,
        store: false
      }),
      timeoutPromise
    ]);
    const text = (interaction.output_text || "").replace(/^["'“”]+|["'“”]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 180);
    if (text.length >= 16) {
      return { phrase: text, source: "gemini" };
    }
    return { phrase: fallbackPhrase, source: "fallback" };
  } catch (err) {
    console.warn("[AI Care Engine] Vision phrase fallback:", err instanceof Error ? err.message : String(err));
    return { phrase: fallbackPhrase, source: "fallback" };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
function isoDaysBetween(olderIso, newerIso) {
  const a = Date.parse(`${olderIso}T12:00:00Z`);
  const b = Date.parse(`${newerIso}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 864e5);
}
function selectIntimateVoice(preferenceId, todayIso, hasFaithBelief) {
  const dayNum = Number(todayIso.slice(-2)) || 1;
  const mod = dayNum % 3;
  if (preferenceId === "deus_fe" || hasFaithBelief && mod === 0 && ["gratidao", "reflexoes_vida"].includes(preferenceId)) {
    if (dayNum % 2 === 0) {
      return {
        personaLabel: "Voz Direta de Deus falando ao cora\xE7\xE3o",
        voiceDirective: 'Fale em 1\xAA pessoa como a voz amorosa, firme e \xEDntima de Deus falando diretamente com esta pessoa ("Eu tenho visto...", "Eu te chamei..."). Comunique acolhimento profundo misturado com coragem e prop\xF3sito.'
      };
    }
    return {
      personaLabel: "Conselheiro Espiritual \xCDntimo",
      voiceDirective: "Fale como um conselheiro espiritual s\xE1bio e pr\xF3ximo que conhece as lutas interiores da pessoa e a lembra da presen\xE7a viva de Deus no dia de hoje."
    };
  }
  if (["horoscopo_astrologia", "numerologia", "lei_atracao_cocriacao", "fisica_quantica", "reflexoes_vida"].includes(
    preferenceId
  ) && mod === 1) {
    return {
      personaLabel: "A Voz do Pr\xF3prio Destino falando com a pessoa",
      voiceDirective: 'Fale em 1\xAA pessoa como se fosse o pr\xF3prio Destino / Futuro da pessoa conversando intimamente com ela ("Eu sou o caminho que voc\xEA est\xE1 construindo...", "N\xE3o me fa\xE7a esperar por medo..."). Profundo, magn\xE9tico e humano.'
    };
  }
  return {
    personaLabel: "Mentor, Coach e Conselheiro de Vida Pr\xF3ximo",
    voiceDirective: "Fale como um mentor, coach e conselheiro de alt\xEDssimo n\xEDvel que conhece profundamente a personalidade, os sonhos e os pontos cegos desta pessoa. Seja \xEDntimo, l\xFAcido, respeitoso e provocador na medida certa."
  };
}
async function generateDailyWelcomeMessage(ctx) {
  const callUser = ctx.careProfile.userNickname || ctx.fullName.split(" ")[0] || "Praticante";
  const firstLoved = ctx.careProfile.lovedOnes[0];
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
    lovedOneName: firstLoved ? firstLoved.nickname || firstLoved.name : void 0,
    streak: ctx.streak
  });
  const client = getGeminiClient();
  if (!client) {
    return {
      ...localBuilt,
      source: "fallback",
      date: ctx.localIsoDate
    };
  }
  const sel = selectDailyPreferenceForDate({
    preferences: ctx.careProfile.messagePreferences,
    birthday: ctx.careProfile.userBirthday,
    todayIso: ctx.localIsoDate,
    recentMoodScore: freshJournal?.moodScore
  });
  const hasFaithBelief = (ctx.careProfile.messagePreferences ?? []).includes("deus_fe");
  const voice = selectIntimateVoice(sel.preference.id, ctx.localIsoDate, hasFaithBelief);
  const dayOfMonth = Number(ctx.localIsoDate.slice(-2)) || 1;
  const allowRareDirectMention = sel.isSpecialPriorityDay || dayOfMonth === 1 || dayOfMonth === 15;
  const zodiacTraits = sel.zodiac ? `Signo ${sel.zodiac.sign} (Elemento ${sel.zodiac.element}, regente ${sel.zodiac.rulingPlanet}) \u2014 ess\xEAncia de personalidade: ${sel.zodiac.archetype}` : "data de nascimento n\xE3o informada";
  const numerologyTraits = `Caminho de Vida ${sel.numerology.lifePathNumber ?? "n\xE3o informado"} (${sel.numerology.lifePathMeaning}) | Energia pessoal de hoje: ${sel.numerology.personalDayNumber} (${sel.numerology.personalDayMeaning})${sel.numerology.isPortalDay ? " [Portal]" : ""}`;
  const goalsDossier = ctx.activeGoalTitles && ctx.activeGoalTitles.length > 0 ? ctx.activeGoalTitles.join(" | ") : ctx.topGoalTitle || "Cumprir o ritual matinal";
  const identityDossier = ctx.identityNotes && ctx.identityNotes.length > 0 ? ctx.identityNotes.join(" | ") : ctx.topAffirmationText || "Evoluir com consist\xEAncia e prop\xF3sito";
  const lovedOnesDossier = ctx.careProfile.lovedOnes.length > 0 ? ctx.careProfile.lovedOnes.slice(0, 3).map((l) => `${l.nickname || l.name} (${l.relationship})`).join(", ") : "n\xE3o informado";
  const freshContextLine = freshJournal ? `- Pulso emocional atual (registrado nas \xFAltimas 24h): sentimento "${freshJournal.dominantFeeling || "em busca de clareza"}", humor ${freshJournal.moodScore ?? "n\xE3o informado"}/10.` : "- Pulso emocional atual: n\xE3o houve registro de di\xE1rio nas \xFAltimas 24h.";
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const prompt = `Voc\xEA \xE9 a voz \xEDntima que fala com ${callUser} no in\xEDcio desta manh\xE3 (${ctx.localIsoDate}).

PERSONA E VOZ DE HOJE:
- Papel: ${voice.personaLabel}
- Diretriz de voz: ${voice.voiceDirective}

FOCO TEM\xC1TICO & CREN\xC7AS DO USU\xC1RIO:
- Tema principal de hoje: "${sel.preference.label}" (${sel.selectionReason})
- Sabedoria deste tema: ${sel.preference.aiKnowledgeGuide}
- Cren\xE7a/t\xF3pico pessoal informado pelo usu\xE1rio: ${ctx.careProfile.customBeliefTopic || "nenhum"}

DOSSI\xCA CONSOLIDADO DO USU\xC1RIO (USE PARA CONHECER A ALMA DELE \u2014 N\xC3O CITE COMO FICHA T\xC9CNICA):
- Nome/Apelido: ${callUser}
- Personalidade profunda (Astrologia Solar pela data de nascimento): ${zodiacTraits}
- Ess\xEAncia & momento do ciclo (Numerologia pela data de nascimento): ${numerologyTraits}
- Metas de vida ativas: ${goalsDossier}
- Afirma\xE7\xF5es e identidade declarada: ${identityDossier}
- Pessoas importantes na vida dele(a): ${lovedOnesDossier}
- Ofensiva atual no ritual: ${ctx.streak} dias seguidos
${freshContextLine}

REGRAS INEGOCI\xC1VEIS DE NATURALIDADE E EXCEL\xCANCIA:
1. PROIBIDO CITAR DI\xC1RIOS ANTIGOS COMO "ONTEM": NUNCA diga "ontem voc\xEA escreveu no di\xE1rio...", "no que voc\xEA anotou ontem..." ou referencie entradas antigas de di\xE1rio. Fale para quem ${callUser} \xC9 hoje e para o futuro que est\xE1 construindo.
2. PERSONALIDADE INVIS\xCDVEL (SEM REVELAR A F\xD3RMULA): Use os tra\xE7os de personalidade do signo e da numerologia acima para moldar profundamente o tom, os conselhos e a conex\xE3o emocional com ${callUser}, mas ${allowRareDirectMention ? 'se citar o signo ou o momento do ciclo, fa\xE7a de forma extremamente po\xE9tica e sutil (jamais escreva "baseado no seu n\xFAmero X" ou "como seu signo \xE9 Y").' : 'N\xC3O mencione o nome do signo, nem "Caminho de Vida", nem "Dia Pessoal", nem "baseado no seu n\xFAmero X" ou "segundo sua numerologia". Deixe a pessoa sentir que a mensagem foi feita sob medida para a alma dela sem expor o c\xE1lculo!'}
3. COMUNICA\xC7\xC3O \xCDNTIMA E PROFUNDA:
   - Comece tocando diretamente na verdade interior de ${callUser} (sem sauda\xE7\xF5es gen\xE9ricas de calend\xE1rio).
   - Traga uma reflex\xE3o l\xFAcida ou chacoalhada carinhosa que quebre o piloto autom\xE1tico e converse com a personalidade real dele(a).
   - Feche com um chamado \xEDntimo e forte para agir nesta manh\xE3 honrando suas metas e quem escolheu ser.

FORMATO OBRIGAT\xD3RIO:
- Portugu\xEAs do Brasil natural, humano e envolvente, com **4 a 6 linhas curtas** (entre 300 e 560 caracteres no total).
- Proibido clich\xEAs vazios ("tenha um \xF3timo dia", "voc\xEA consegue", "acredite nos seus sonhos").
- N\xC3O use aspas no in\xEDcio ou no fim, N\xC3O use markdown (negrito/it\xE1lico) e N\xC3O use hashtags.
- Retorne APENAS o texto puro da mensagem.`;
  let timeoutHandle = null;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(
        () => reject(new Error("Gemini daily welcome timeout (7000ms)")),
        7e3
      );
    });
    const interaction = await Promise.race([
      client.interactions.create({
        model,
        input: prompt,
        store: false
      }),
      timeoutPromise
    ]);
    const cleanText = (interaction.output_text || "").replace(/^["'“”]+|["'“”]+$/g, "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).filter(Boolean).slice(0, 7).join("\n").trim().slice(0, 680);
    if (cleanText.length >= 24) {
      return {
        ...localBuilt,
        message: cleanText,
        source: "gemini",
        date: ctx.localIsoDate
      };
    }
    return {
      ...localBuilt,
      source: "fallback",
      date: ctx.localIsoDate
    };
  } catch (err) {
    console.warn(
      "[AI Care Engine] Daily welcome fallback:",
      err instanceof Error ? err.message : String(err)
    );
    return {
      ...localBuilt,
      source: "fallback",
      date: ctx.localIsoDate
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
async function generateWeeklyAiCoachInsights(params) {
  const { firstName, streakDays, topGoalTitle, metrics } = params;
  const fallbackInsights = [];
  if (metrics.avgMoodWithRoutine !== null && metrics.avgMoodWithoutRoutine !== null) {
    const diff = Number((metrics.avgMoodWithRoutine - metrics.avgMoodWithoutRoutine).toFixed(1));
    fallbackInsights.push(
      diff > 0 ? `Nos dias em que voc\xEA fechou a rotina, seu humor m\xE9dio foi ${metrics.avgMoodWithRoutine}/10 vs ${metrics.avgMoodWithoutRoutine}/10 nos demais dias (+${diff} pontos reais).` : `Seu humor m\xE9dio ficou em ${metrics.avgMoodWithRoutine}/10 nos dias de rotina fechada \u2014 manter o ritual estabiliza sua base emocional.`
    );
  } else if (metrics.avgMoodWithRoutine !== null) {
    fallbackInsights.push(
      `Seu humor m\xE9dio nos dias de protocolo conclu\xEDdo foi ${metrics.avgMoodWithRoutine}/10 \u2014 excelente sinal de clareza mental.`
    );
  } else {
    fallbackInsights.push(
      `Voc\xEA fechou ${metrics.completedDays} dias com ${metrics.totalMinutesFocused} min de foco e ${metrics.totalPagesRead} p\xE1ginas lidas.`
    );
  }
  if (metrics.roughSleepDays >= 2) {
    fallbackInsights.push(
      `Foram registrados ${metrics.roughSleepDays} dias de sono agitado recentemente. Nos dias pesados, use o Protocolo Express (6 min) para proteger sua ofensiva sem sobrecarga.`
    );
  } else if (metrics.bestWeekdayLabel) {
    fallbackInsights.push(
      `${metrics.bestWeekdayLabel} tem sido seu dia mais forte de execu\xE7\xE3o. Repita o que voc\xEA faz na v\xE9spera desse dia para multiplicar sua consist\xEAncia.`
    );
  } else {
    fallbackInsights.push(
      `Registrar o Check-in Express (30s) no Di\xE1rio libera correla\xE7\xF5es mais precisas entre seu sono, foco e humor.`
    );
  }
  fallbackInsights.push(
    streakDays >= 7 ? `Com ${streakDays} dias de ofensiva, voc\xEA j\xE1 est\xE1 consolidando o h\xE1bito no autom\xE1tico \u2014 mantenha o foco na sua meta "${topGoalTitle || "Protocolo Matinal"}".` : `Foque em encadear 3 manh\xE3s seguidas esta semana para acelerar sua evolu\xE7\xE3o de Pet e subir de divis\xE3o na Liga Semanal.`
  );
  const fallbackResult = {
    summaryHeadline: metrics.consistencyPct >= 70 ? `Semana de alta consist\xEAncia (${metrics.consistencyPct}%), ${firstName}!` : `Diagn\xF3stico de evolu\xE7\xE3o para destravar sua semana, ${firstName}`,
    insights: fallbackInsights.slice(0, 3),
    tomorrowMicroAction: metrics.roughSleepDays >= 2 ? "Prepare o ambiente de descanso 20 min mais cedo hoje e deixe o Modo Express (6 min) como plano B amanh\xE3." : "Deixe seu copo de \xE1gua e livro prontos hoje \xE0 noite para come\xE7ar a etapa 1 em menos de 60 segundos amanh\xE3.",
    source: "fallback"
  };
  const client = getGeminiClient();
  if (!client) return fallbackResult;
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const prompt = `Voc\xEA \xE9 o Coach de Alta Performance do aplicativo Ruptura-App (focado em rotina matinal SAVERS, disciplina leve e psicologia comportamental).
Analise os dados REAIS dos \xFAltimos ${metrics.daysAnalyzed} dias de ${firstName}:
- Dias com rotina 100% conclu\xEDda: ${metrics.completedDays} (${metrics.consistencyPct}%)
- Ofensiva atual: ${streakDays} dias
- Minutos focados acumulados: ${metrics.totalMinutesFocused} min
- P\xE1ginas lidas: ${metrics.totalPagesRead}
- Humor m\xE9dio COM rotina: ${metrics.avgMoodWithRoutine ?? "sem dados"}/10
- Humor m\xE9dio SEM rotina: ${metrics.avgMoodWithoutRoutine ?? "sem dados"}/10
- Dias com sono agitado: ${metrics.roughSleepDays}
- Dia mais consistente: ${metrics.bestWeekdayLabel || "em constru\xE7\xE3o"}
- Meta principal ativa: ${topGoalTitle || "Consist\xEAncia matinal"}

Retorne EXCLUSIVAMENTE um JSON v\xE1lido (sem markdown, sem \`\`\`json) neste formato exato:
{
  "summaryHeadline": "frase curta de at\xE9 80 chars resumindo a semana",
  "insights": [
    "insight 1 citando n\xFAmeros reais acima (at\xE9 170 chars)",
    "insight 2 identificando padr\xE3o ou ponto de atrito (at\xE9 170 chars)",
    "insight 3 refor\xE7ando identidade e pr\xF3ximo passo (at\xE9 170 chars)"
  ],
  "tomorrowMicroAction": "1 micro-a\xE7\xE3o pr\xE1tica e concreta para amanh\xE3 cedo (at\xE9 160 chars)"
}`;
  let timeoutHandle = null;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error("Gemini weekly insights timeout (8000ms)")), 8e3);
    });
    const interaction = await Promise.race([
      client.interactions.create({ model, input: prompt, store: false }),
      timeoutPromise
    ]);
    const raw = (interaction.output_text || "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(raw);
    const cleanInsights = Array.isArray(parsed.insights) ? parsed.insights.filter((x) => typeof x === "string" && x.trim().length > 8).slice(0, 3).map((x) => x.trim().slice(0, 220)) : [];
    if (typeof parsed.summaryHeadline === "string" && parsed.summaryHeadline.trim().length > 4 && cleanInsights.length >= 2 && typeof parsed.tomorrowMicroAction === "string" && parsed.tomorrowMicroAction.trim().length > 8) {
      return {
        summaryHeadline: parsed.summaryHeadline.trim().slice(0, 110),
        insights: cleanInsights,
        tomorrowMicroAction: parsed.tomorrowMicroAction.trim().slice(0, 200),
        source: "gemini"
      };
    }
    return fallbackResult;
  } catch (err) {
    console.warn("[AI Coach] Weekly insights fallback:", err instanceof Error ? err.message : String(err));
    return fallbackResult;
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
async function generateAiAffirmationFromGoal(params) {
  const { firstName, lifeAreaLabel, goalTitle, deepWhy, identityCommitment } = params;
  const cleanGoal = goalTitle.trim() || `evoluir em ${lifeAreaLabel}`;
  const cleanWhy = deepWhy?.trim() || `construir uma vida com mais clareza, energia e liberdade em ${lifeAreaLabel}`;
  const fallback = {
    whatIWant: `Eu realizo "${cleanGoal}" com consist\xEAncia, clareza e excel\xEAncia todos os dias.`,
    whyIWantIt: `Porque ${cleanWhy.charAt(0).toLowerCase()}${cleanWhy.slice(1)}.`,
    whoICommitToBe: identityCommitment?.trim() || `Eu me comprometo a ser a vers\xE3o disciplinada, presente e confiante de ${firstName} que honra a pr\xF3pria palavra.`,
    whatICommitToDo: `Eu ajo todos os dias com pelo menos 1 bloco focado nesta meta logo ap\xF3s meu Protocolo Matinal, sem negociar com desculpas.`,
    inspiringQuote: "A disciplina di\xE1ria transforma o que parecia distante na sua nova identidade.",
    source: "fallback"
  };
  const client = getGeminiClient();
  if (!client) return fallback;
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const prompt = `Voc\xEA \xE9 especialista em Afirma\xE7\xF5es Estruturadas de Identidade (m\xE9todo Hal Elrod / Miracle Morning).
Crie uma afirma\xE7\xE3o poderosa em 1\xAA pessoa (Portugu\xEAs do Brasil) para ${firstName}:
- \xC1rea da Vida: ${lifeAreaLabel}
- Meta de \xC1pice: ${cleanGoal}
- Porqu\xEA Profundo: ${cleanWhy}
- Identidade Desejada: ${identityCommitment?.trim() || "disciplinada, consistente e realizadora"}

Retorne EXCLUSIVAMENTE um JSON v\xE1lido (sem markdown, sem \`\`\`json):
{
  "whatIWant": "O que eu quero de verdade (1\xAA pessoa, presente, at\xE9 160 chars)",
  "whyIWantIt": "Por que isso importa profundamente para mim (at\xE9 160 chars)",
  "whoICommitToBe": "Quem eu me comprometo a ser para merecer isso (at\xE9 160 chars)",
  "whatICommitToDo": "A\xE7\xE3o di\xE1ria concreta que me comprometo a fazer (at\xE9 160 chars)",
  "inspiringQuote": "1 frase curta marcante de impacto (at\xE9 110 chars)"
}`;
  let timeoutHandle = null;
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error("Gemini affirmation timeout (7500ms)")), 7500);
    });
    const interaction = await Promise.race([
      client.interactions.create({ model, input: prompt, store: false }),
      timeoutPromise
    ]);
    const raw = (interaction.output_text || "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(raw);
    if (typeof parsed.whatIWant === "string" && parsed.whatIWant.trim().length > 5 && typeof parsed.whyIWantIt === "string" && parsed.whyIWantIt.trim().length > 5 && typeof parsed.whoICommitToBe === "string" && parsed.whoICommitToBe.trim().length > 5 && typeof parsed.whatICommitToDo === "string" && parsed.whatICommitToDo.trim().length > 5) {
      return {
        whatIWant: parsed.whatIWant.trim().slice(0, 220),
        whyIWantIt: parsed.whyIWantIt.trim().slice(0, 220),
        whoICommitToBe: parsed.whoICommitToBe.trim().slice(0, 220),
        whatICommitToDo: parsed.whatICommitToDo.trim().slice(0, 220),
        inspiringQuote: (parsed.inspiringQuote || fallback.inspiringQuote).trim().slice(0, 140),
        source: "gemini"
      };
    }
    return fallback;
  } catch (err) {
    console.warn("[AI Coach] Affirmation fallback:", err instanceof Error ? err.message : String(err));
    return fallback;
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

// src/server/supabaseAdapter.ts
import { createClient } from "@supabase/supabase-js";
var supabaseAdmin = null;
var supabasePublic = null;
var MAX_SYNC_RETRIES = 3;
var MAX_RETRY_QUEUE_SIZE = 200;
var activeRetryQueueCount = 0;
function normalizeSupabaseUrl(raw) {
  if (!raw) return null;
  try {
    return new URL(raw.trim()).origin;
  } catch {
    return null;
  }
}
function isSupabaseConfigured() {
  return Boolean(normalizeSupabaseUrl(process.env.SUPABASE_URL) && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
function getSupabaseAdmin() {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return supabaseAdmin;
}
function getSupabasePublic() {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey) return null;
  if (!supabasePublic) {
    supabasePublic = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
  return supabasePublic;
}
function scheduleRetry(label, fn, attempt = 0) {
  if (attempt >= MAX_SYNC_RETRIES || activeRetryQueueCount >= MAX_RETRY_QUEUE_SIZE) {
    console.error(`[SupabaseSync] Desistindo ap\xF3s ${attempt} tentativa(s): ${label}`);
    return;
  }
  activeRetryQueueCount += 1;
  const delayMs = computeRetryDelayMs(attempt, 2e3, 3e4);
  const timer = setTimeout(async () => {
    activeRetryQueueCount = Math.max(0, activeRetryQueueCount - 1);
    try {
      const ok = await fn();
      if (!ok) {
        scheduleRetry(label, fn, attempt + 1);
      }
    } catch (err) {
      console.error(`[SupabaseSync] Falha na retentativa (${label}):`, err);
      scheduleRetry(label, fn, attempt + 1);
    }
  }, delayMs);
  timer.unref?.();
}
async function syncRegisterToSupabase(params) {
  const client = getSupabaseAdmin();
  if (!client) return { uid: null };
  try {
    const normalizedUsername = params.username.trim().toLowerCase();
    const { data: existingUsername } = await client.from("profiles").select("id").eq("username", normalizedUsername).maybeSingle();
    if (existingUsername?.id) {
      return { uid: null, error: "Nome de usu\xE1rio j\xE1 est\xE1 em uso." };
    }
    const { data, error } = await client.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      user_metadata: { username: normalizedUsername, full_name: params.fullName }
    });
    if (error || !data.user) {
      return { uid: null, error: error?.message };
    }
    const uid = data.user.id;
    const { error: upsertError } = await client.from("profiles").upsert({
      id: uid,
      username: normalizedUsername,
      email: params.email,
      full_name: params.fullName,
      bio: params.bio,
      avatar_config: params.avatar,
      preferences: params.preferences,
      share_achievements: params.preferences.shareAchievements,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (upsertError) {
      console.error("[SupabaseSync] Erro ao gravar profile p\xF3s-cadastro (executando rollback):", upsertError.message);
      await client.auth.admin.deleteUser(uid).catch(() => {
      });
      return { uid: null, error: upsertError.message };
    }
    return { uid };
  } catch (err) {
    return { uid: null, error: err instanceof Error ? err.message : "Supabase registration error" };
  }
}
async function fetchFullUserWorkspaceFromSupabase(uid) {
  if (!isValidUuid(uid)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [
      { data: profile, error: profileErr },
      { data: goals },
      { data: tasks },
      { data: affirmations },
      { data: logs },
      { data: journals },
      { data: medals },
      { data: memberships },
      { data: pushSubs },
      { data: follows },
      { data: challengeParts }
    ] = await Promise.all([
      admin.from("profiles").select("*").eq("id", uid).maybeSingle(),
      admin.from("goals_level10").select("*").eq("user_id", uid),
      admin.from("morning_tasks").select("*").eq("user_id", uid).order("sort_order", { ascending: true }),
      admin.from("affirmations").select("*").eq("user_id", uid),
      admin.from("daily_logs").select("*").eq("user_id", uid).order("log_date", { ascending: false }).limit(365),
      admin.from("journal_entries").select("*").eq("user_id", uid).order("entry_date", { ascending: false }).limit(365),
      admin.from("user_medals").select("medal_code, unlocked_at").eq("user_id", uid),
      admin.from("group_members").select("group_id").eq("user_id", uid),
      admin.from("push_subscriptions").select("*").eq("user_id", uid),
      admin.from("user_follows").select("following_id").eq("follower_id", uid),
      admin.from("challenge_participants").select("challenge_id, contribution_value, joined_at, updated_at").eq("user_id", uid)
    ]);
    if (profileErr) {
      console.error("[SupabaseSync] Erro ao hidratar perfil:", profileErr.message);
      return null;
    }
    if (!profile) return null;
    const rawPrefs = profile.preferences || {};
    let nextVisionBoard = rawPrefs.visionBoard;
    if (nextVisionBoard && Array.isArray(nextVisionBoard.items) && nextVisionBoard.items.length > 0) {
      const refreshedVb = await refreshVisionBoardSignedUrls(uid, nextVisionBoard);
      nextVisionBoard = refreshedVb.visionBoard;
      if (refreshedVb.refreshed) {
        void admin.from("profiles").update({
          preferences: { ...rawPrefs, visionBoard: nextVisionBoard },
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        }).eq("id", uid);
      }
    }
    return {
      uid,
      email: String(profile.email),
      username: String(profile.username),
      fullName: String(profile.full_name),
      bio: String(profile.bio ?? ""),
      xp: Number(profile.xp ?? 0),
      streak: Number(profile.streak ?? 0),
      bestStreak: Number(profile.best_streak ?? 0),
      totalCompletedDays: Number(profile.total_completed_days ?? 0),
      totalPagesRead: Number(profile.total_pages_read ?? 0),
      totalJournalEntries: Number(profile.total_journal_entries ?? 0),
      avatar: { ...DEFAULT_AVATAR, ...profile.avatar_config || {} },
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...rawPrefs,
        ...nextVisionBoard ? { visionBoard: nextVisionBoard } : {},
        goldWallet: normalizeGoldWallet(
          rawPrefs.goldWallet,
          {
            xp: Number(profile.xp ?? 0),
            totalCompletedDays: Number(profile.total_completed_days ?? 0),
            streak: Number(profile.streak ?? 0),
            bestStreak: Number(profile.best_streak ?? 0)
          }
        )
      },
      createdAt: String(profile.created_at || (/* @__PURE__ */ new Date()).toISOString()),
      goals: (goals || []).map((g) => ({
        id: String(g.id),
        userId: uid,
        title: String(g.title),
        lifeArea: g.life_area,
        currentScore: Number(g.current_score),
        targetScore: Number(g.target_score),
        deepWhy: String(g.deep_why ?? ""),
        identityCommitment: String(g.identity_commitment ?? ""),
        committedAction: String(g.committed_action ?? ""),
        frequencyLabel: String(g.frequency_label ?? "Di\xE1rio"),
        targetDate: String(g.target_date ?? ""),
        progressPct: Number(g.progress_pct ?? 0),
        status: g.status ?? "active",
        createdAt: g.created_at ? String(g.created_at) : void 0
      })),
      tasks: (tasks || []).map((t) => ({
        id: String(t.id),
        userId: uid,
        goalId: t.goal_id ? String(t.goal_id) : null,
        title: String(t.title),
        description: String(t.description ?? ""),
        saverType: t.saver_type,
        fiee: t.fiee,
        lifeArea: t.life_area,
        durationMinutes: Number(t.duration_minutes ?? 10),
        sixMinDurationSeconds: Number(t.six_min_duration_seconds ?? 60),
        scheduledTime: String(t.scheduled_time ?? "05:30"),
        priority: t.priority ?? "essencial",
        targetMetricLabel: String(t.target_metric_label ?? "minutos"),
        targetMetricValue: Number(t.target_metric_value ?? 10),
        daysOfWeek: Array.isArray(t.days_of_week) ? t.days_of_week : [0, 1, 2, 3, 4, 5, 6],
        subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
        sortOrder: Number(t.sort_order ?? 1),
        isDefaultBookTask: Boolean(t.is_default_book_task),
        active: Boolean(t.active),
        routineScope: t.routine_scope === "daily" ? "daily" : "morning",
        taskFormat: typeof t.task_format === "string" && t.task_format ? t.task_format : "standard",
        youtubeUrl: String(t.youtube_url ?? ""),
        youtubeVideoId: String(t.youtube_video_id ?? ""),
        reminderEnabled: Boolean(t.reminder_enabled),
        reminderTime: String(t.reminder_time ?? "")
      })),
      affirmations: (affirmations || []).map((a) => ({
        id: String(a.id),
        userId: uid,
        lifeArea: a.life_area,
        whatIWant: String(a.what_i_want),
        whyIWantIt: String(a.why_i_want_it),
        whoICommitToBe: String(a.who_i_commit_to_be),
        whatICommitToDo: String(a.what_i_commit_to_do),
        inspiringQuote: String(a.inspiring_quote ?? ""),
        active: Boolean(a.active)
      })),
      logs: (logs || []).map((l) => ({
        date: String(l.log_date),
        completedTaskIds: Array.isArray(l.completed_task_ids) ? l.completed_task_ids : [],
        wakeStepsCompleted: Array.isArray(l.wake_steps_completed) ? l.wake_steps_completed : [],
        nmaScore: Number(l.nma_score ?? 1),
        minutesFocused: Number(l.minutes_focused ?? 0),
        pagesReadToday: Number(l.pages_read_today ?? 0),
        routineCompleted: Boolean(l.routine_completed)
      })),
      journals: (journals || []).map((j) => ({
        id: String(j.id),
        userId: uid,
        date: String(j.entry_date),
        gratitude: String(j.gratitude ?? ""),
        accomplishments: String(j.accomplishments ?? ""),
        improvements: String(j.improvements ?? ""),
        commitments: String(j.commitments ?? ""),
        dailySynopsis: String(j.daily_synopsis ?? ""),
        dominantFeeling: String(j.dominant_feeling ?? ""),
        whatIDid: String(j.what_i_did ?? ""),
        likedMost: String(j.liked_most ?? ""),
        dislikedMost: String(j.disliked_most ?? ""),
        feelingsNotes: String(j.feelings_notes ?? ""),
        privateDiaryText: String(j.private_diary_text ?? ""),
        moodScore: Number(j.mood_score ?? 8),
        energyScore: Number(j.energy_score ?? 8),
        pagesRead: Number(j.pages_read ?? 0),
        bookTitle: String(j.book_title ?? ""),
        readingInsights: String(j.reading_insights ?? ""),
        morningCheckIn: j.morning_checkin && typeof j.morning_checkin === "object" && Object.keys(j.morning_checkin).length > 0 ? j.morning_checkin : void 0,
        sharedToFeed: Boolean(j.shared_to_feed),
        updatedAt: String(j.updated_at ?? (/* @__PURE__ */ new Date()).toISOString())
      })),
      medalCodes: (medals || []).map((m) => ({
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at)
      })),
      groupIds: (memberships || []).map((g) => String(g.group_id)),
      followingIds: (follows || []).map((f) => String(f.following_id)),
      challengeParticipations: (challengeParts || []).map((cp) => ({
        challengeId: String(cp.challenge_id),
        contributionValue: Number(cp.contribution_value ?? 0),
        joinedAt: String(cp.joined_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(cp.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      pushSubscriptions: (pushSubs || []).map((ps) => ({
        id: String(ps.id),
        userId: uid,
        endpoint: String(ps.endpoint),
        p256dh: String(ps.p256dh),
        auth: String(ps.auth),
        timezoneOffsetMinutes: Number(ps.timezone_offset_minutes ?? 180),
        lastSentDate: ps.last_sent_date ? String(ps.last_sent_date) : null,
        createdAt: String(ps.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(ps.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      }))
    };
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o ao hidratar workspace:", err);
    return null;
  }
}
async function hydrateUserFromSupabaseLogin(identifier, password) {
  const admin = getSupabaseAdmin();
  const pub = getSupabasePublic();
  if (!admin || !pub) return null;
  try {
    let emailToUse = identifier;
    if (!identifier.includes("@")) {
      const { data: profLookup } = await admin.from("profiles").select("email").eq("username", identifier.trim().toLowerCase()).maybeSingle();
      if (!profLookup?.email) return null;
      emailToUse = String(profLookup.email);
    }
    const { data: authData, error: authError } = await pub.auth.signInWithPassword({
      email: emailToUse,
      password
    });
    if (authError || !authData.user) return null;
    return await fetchFullUserWorkspaceFromSupabase(authData.user.id);
  } catch (err) {
    console.error("[SupabaseSync] Erro no login via Supabase:", err);
    return null;
  }
}
async function hydrateUserFromSupabaseById(uid) {
  return fetchFullUserWorkspaceFromSupabase(uid);
}
async function fetchCommunitySnapshotFromSupabase() {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [
      { data: profileRows, error: profErr },
      { data: groupRows, error: grpErr },
      { data: memberRows },
      { data: groupMessageRows },
      { data: postRows, error: postErr },
      { data: pushSubRows },
      { data: followRows },
      { data: challengeRows },
      { data: challengePartRows },
      { data: feedbackRows },
      { data: activeReleaseRow },
      { data: systemLogRows },
      { data: aiCareLogRows },
      { data: aiPregenRows }
    ] = await Promise.all([
      admin.from("profiles").select(
        "id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at"
      ).order("xp", { ascending: false }).limit(500),
      admin.from("accountability_groups").select("id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code"),
      admin.from("group_members").select("group_id, user_id, joined_at"),
      admin.from("group_messages").select("id, group_id, user_id, message_type, content, created_at").order("created_at", { ascending: false }).limit(300),
      admin.from("community_posts").select("id, user_id, post_type, title, message, badge_label, created_at").order("created_at", { ascending: false }).limit(50),
      admin.from("push_subscriptions").select("*"),
      admin.from("user_follows").select("follower_id, following_id, created_at"),
      admin.from("community_challenges").select("*").order("created_at", { ascending: false }),
      admin.from("challenge_participants").select("*"),
      admin.from("user_feedbacks").select("*").order("created_at", { ascending: false }).limit(200),
      admin.from("app_releases").select("*").eq("is_active", true).order("validated_at", { ascending: false }).limit(1).maybeSingle(),
      admin.from("system_logs").select("*").order("created_at", { ascending: false }).limit(150),
      admin.from("ai_care_log").select("*").gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 6e4).toISOString()).order("created_at", { ascending: false }).limit(400),
      admin.from("ai_pregenerated_queue").select("*").gte("created_at", new Date(Date.now() - 48 * 60 * 6e4).toISOString()).order("created_at", { ascending: false }).limit(400)
    ]);
    if (profErr || grpErr || postErr) {
      console.error(
        "[SupabaseSync] Erro ao buscar comunidade:",
        profErr?.message || grpErr?.message || postErr?.message
      );
      return null;
    }
    const postIds = (postRows || []).map((p) => String(p.id));
    const profileIds = Array.from(
      new Set([
        ...(profileRows || []).map((p) => String(p.id)),
        ...(groupRows || []).map((g) => g.creator_id ? String(g.creator_id) : ""),
        ...(challengeRows || []).map((c) => c.creator_id ? String(c.creator_id) : ""),
        ...(postRows || []).map((p) => String(p.user_id)),
        ...(memberRows || []).map((m) => String(m.user_id)),
        ...(groupMessageRows || []).map((gm) => String(gm.user_id)),
        ...(pushSubRows || []).map((ps) => String(ps.user_id)),
        ...(followRows || []).flatMap((f) => [String(f.follower_id), String(f.following_id)]),
        ...(challengePartRows || []).map((cp) => String(cp.user_id)),
        ...(feedbackRows || []).map((fb) => String(fb.user_id))
      ].filter(Boolean))
    );
    async function fetchInChunks(ids, chunkSize, fetcher) {
      if (ids.length === 0) return [];
      const results = [];
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const { data } = await fetcher(chunk);
        if (data && data.length > 0) {
          results.push(...data);
        }
      }
      return results;
    }
    const [likeRows, medalRows] = await Promise.all([
      fetchInChunks(postIds, 100, async (chunk) => {
        const res = await admin.from("post_likes").select("post_id, user_id, created_at").in("post_id", chunk);
        return { data: res.data ?? null };
      }),
      fetchInChunks(profileIds, 100, async (chunk) => {
        const res = await admin.from("user_medals").select("user_id, medal_code, unlocked_at").in("user_id", chunk);
        return { data: res.data ?? null };
      })
    ]);
    const loadedProfileSet = new Set((profileRows || []).map((p) => String(p.id)));
    const missingProfileIds = profileIds.filter((id) => !loadedProfileSet.has(id) && isValidUuid(id));
    const extraProfiles = await fetchInChunks(
      missingProfileIds,
      100,
      async (chunk) => {
        const res = await admin.from("profiles").select(
          "id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at"
        ).in("id", chunk);
        return { data: res.data ?? null };
      }
    );
    const allProfiles = [...profileRows || [], ...extraProfiles];
    return {
      profiles: allProfiles.map((p) => ({
        id: String(p.id),
        username: String(p.username),
        email: String(p.email || `${String(p.id)}@supabase.local`),
        fullName: String(p.full_name),
        bio: String(p.bio ?? ""),
        xp: Number(p.xp ?? 0),
        streak: Number(p.streak ?? 0),
        bestStreak: Number(p.best_streak ?? 0),
        totalCompletedDays: Number(p.total_completed_days ?? 0),
        totalPagesRead: Number(p.total_pages_read ?? 0),
        totalJournalEntries: Number(p.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...p.avatar_config || {} },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...p.preferences || {}
        },
        createdAt: String(p.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      groups: (groupRows || []).map((g) => ({
        id: String(g.id),
        creatorId: g.creator_id ? String(g.creator_id) : null,
        name: String(g.name),
        focusArea: String(g.focus_area),
        description: String(g.description),
        wakeUpWindow: String(g.wake_up_window),
        visibility: String(g.visibility || "open") === "private" ? "private" : "open",
        inviteCode: g.invite_code ? String(g.invite_code) : null
      })),
      memberships: (memberRows || []).map((m) => ({
        groupId: String(m.group_id),
        userId: String(m.user_id),
        joinedAt: String(m.joined_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      groupMessages: (groupMessageRows || []).map((gm) => ({
        id: String(gm.id),
        groupId: String(gm.group_id),
        userId: String(gm.user_id),
        messageType: String(gm.message_type || "checkin"),
        content: String(gm.content),
        createdAt: String(gm.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      follows: (followRows || []).map((f) => ({
        followerId: String(f.follower_id),
        followingId: String(f.following_id),
        createdAt: String(f.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      challenges: (challengeRows || []).map((c) => ({
        id: String(c.id),
        creatorId: c.creator_id ? String(c.creator_id) : null,
        groupId: c.group_id ? String(c.group_id) : null,
        title: String(c.title),
        description: String(c.description ?? ""),
        challengeType: String(c.challenge_type || "shared_goal"),
        lifeArea: String(c.life_area || "MENTALIDADE"),
        targetValue: Number(c.target_value ?? 30),
        metricLabel: String(c.metric_label || "dias"),
        targetDate: String(c.target_date || ""),
        createdAt: String(c.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      challengeParticipants: (challengePartRows || []).map((cp) => ({
        challengeId: String(cp.challenge_id),
        userId: String(cp.user_id),
        contributionValue: Number(cp.contribution_value ?? 0),
        joinedAt: String(cp.joined_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(cp.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      posts: (postRows || []).map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type,
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at)
      })),
      likes: (likeRows || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      medals: (medalRows || []).map((m) => ({
        userId: String(m.user_id),
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at)
      })),
      pushSubscriptions: (pushSubRows || []).map((ps) => ({
        id: String(ps.id),
        userId: String(ps.user_id),
        endpoint: String(ps.endpoint),
        p256dh: String(ps.p256dh),
        auth: String(ps.auth),
        timezoneOffsetMinutes: Number(ps.timezone_offset_minutes ?? 180),
        lastSentDate: ps.last_sent_date ? String(ps.last_sent_date) : null,
        createdAt: String(ps.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(ps.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      feedbacks: (feedbackRows || []).map((fb) => ({
        id: String(fb.id),
        userId: String(fb.user_id),
        category: String(fb.category || "sugestao"),
        rating: Number(fb.rating ?? 5),
        message: String(fb.message ?? ""),
        status: String(fb.status || "novo"),
        adminNotes: String(fb.admin_notes ?? ""),
        createdAt: String(fb.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(fb.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      activeRelease: activeReleaseRow ? {
        id: String(activeReleaseRow.id),
        versionTag: String(activeReleaseRow.version_tag),
        notes: String(activeReleaseRow.notes ?? ""),
        validatedBy: String(activeReleaseRow.validated_by ?? "admin@ruptura.app"),
        validatedAt: String(activeReleaseRow.validated_at || (/* @__PURE__ */ new Date()).toISOString())
      } : null,
      systemLogs: (systemLogRows || []).map((sl) => ({
        id: String(sl.id),
        level: String(sl.level || "INFO"),
        method: String(sl.method || ""),
        path: String(sl.path || ""),
        statusCode: Number(sl.status_code ?? 200),
        latencyMs: Number(sl.latency_ms ?? 0),
        userId: sl.user_id ? String(sl.user_id) : null,
        message: String(sl.message || ""),
        meta: sl.meta || {},
        createdAt: String(sl.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      aiCareLogs: (aiCareLogRows || []).map((cl) => ({
        id: String(cl.id),
        userId: String(cl.user_id),
        triggerType: String(cl.trigger_type || "spontaneous_care"),
        eventKey: String(cl.event_key || ""),
        title: String(cl.title || ""),
        body: String(cl.body || ""),
        source: String(cl.source || "fallback"),
        createdAt: String(cl.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      aiPregeneratedQueue: (aiPregenRows || []).map((pq) => ({
        cacheKey: String(pq.cache_key),
        userId: String(pq.user_id),
        triggerType: String(pq.trigger_type || "alarm"),
        title: String(pq.title || ""),
        body: String(pq.body || ""),
        angryPhrase: String(pq.angry_phrase || ""),
        source: String(pq.source || "fallback"),
        createdAt: String(pq.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      fetchedFullPostList: (postRows || []).length < 50
    };
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o ao sincronizar comunidade:", err);
    return null;
  }
}
async function fetchUserHistoryRangeFromSupabase(uid, startDate, endDate) {
  if (!isValidUuid(uid)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [{ data: logs, error: logErr }, { data: journals, error: jErr }] = await Promise.all([
      admin.from("daily_logs").select("*").eq("user_id", uid).gte("log_date", startDate).lte("log_date", endDate).order("log_date", { ascending: false }),
      admin.from("journal_entries").select("*").eq("user_id", uid).gte("entry_date", startDate).lte("entry_date", endDate).order("entry_date", { ascending: false })
    ]);
    if (logErr || jErr) {
      console.error("[SupabaseSync] Erro ao buscar hist\xF3rico estendido:", logErr?.message || jErr?.message);
      return null;
    }
    return {
      logs: (logs || []).map((l) => ({
        date: String(l.log_date),
        completedTaskIds: Array.isArray(l.completed_task_ids) ? l.completed_task_ids : [],
        wakeStepsCompleted: Array.isArray(l.wake_steps_completed) ? l.wake_steps_completed : [],
        nmaScore: Number(l.nma_score ?? 1),
        minutesFocused: Number(l.minutes_focused ?? 0),
        pagesReadToday: Number(l.pages_read_today ?? 0),
        routineCompleted: Boolean(l.routine_completed)
      })),
      journals: (journals || []).map((j) => ({
        id: String(j.id),
        userId: uid,
        date: String(j.entry_date),
        gratitude: String(j.gratitude ?? ""),
        accomplishments: String(j.accomplishments ?? ""),
        improvements: String(j.improvements ?? ""),
        commitments: String(j.commitments ?? ""),
        dailySynopsis: String(j.daily_synopsis ?? ""),
        dominantFeeling: String(j.dominant_feeling ?? ""),
        whatIDid: String(j.what_i_did ?? ""),
        likedMost: String(j.liked_most ?? ""),
        dislikedMost: String(j.disliked_most ?? ""),
        feelingsNotes: String(j.feelings_notes ?? ""),
        privateDiaryText: String(j.private_diary_text ?? ""),
        moodScore: Number(j.mood_score ?? 8),
        energyScore: Number(j.energy_score ?? 8),
        pagesRead: Number(j.pages_read ?? 0),
        bookTitle: String(j.book_title ?? ""),
        readingInsights: String(j.reading_insights ?? ""),
        morningCheckIn: j.morning_checkin && typeof j.morning_checkin === "object" && Object.keys(j.morning_checkin).length > 0 ? j.morning_checkin : void 0,
        sharedToFeed: Boolean(j.shared_to_feed),
        updatedAt: String(j.updated_at ?? (/* @__PURE__ */ new Date()).toISOString())
      }))
    };
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o ao buscar hist\xF3rico estendido:", err);
    return null;
  }
}
async function fetchPublicProfileSnapshotFromSupabase(userId) {
  if (!isValidUuid(userId)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [{ data: profile }, { data: medals }, { data: posts }] = await Promise.all([
      admin.from("profiles").select(
        "id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at"
      ).eq("id", userId).maybeSingle(),
      admin.from("user_medals").select("medal_code, unlocked_at").eq("user_id", userId),
      admin.from("community_posts").select("id, user_id, post_type, title, message, badge_label, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(8)
    ]);
    if (!profile) return null;
    const postIds = (posts || []).map((p) => String(p.id));
    const { data: likes } = postIds.length > 0 ? await admin.from("post_likes").select("post_id, user_id, created_at").in("post_id", postIds) : { data: [] };
    return {
      profile: {
        id: String(profile.id),
        username: String(profile.username),
        email: String(profile.email || `${String(profile.id)}@supabase.local`),
        fullName: String(profile.full_name),
        bio: String(profile.bio ?? ""),
        xp: Number(profile.xp ?? 0),
        streak: Number(profile.streak ?? 0),
        bestStreak: Number(profile.best_streak ?? 0),
        totalCompletedDays: Number(profile.total_completed_days ?? 0),
        totalPagesRead: Number(profile.total_pages_read ?? 0),
        totalJournalEntries: Number(profile.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...profile.avatar_config || {} },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...profile.preferences || {}
        },
        createdAt: String(profile.created_at || (/* @__PURE__ */ new Date()).toISOString())
      },
      medals: (medals || []).map((m) => ({
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at)
      })),
      posts: (posts || []).map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type,
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at)
      })),
      likes: (likes || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || (/* @__PURE__ */ new Date()).toISOString())
      }))
    };
  } catch (err) {
    console.error("[SupabaseSync] Erro ao buscar perfil p\xFAblico:", err);
    return null;
  }
}
async function executeUpsert(client, table, payload, onConflict) {
  if (table === "profiles" && typeof payload.id === "string" && (!payload.username || !payload.email || !payload.full_name)) {
    const { id, ...updateFields } = payload;
    const updRes = await client.from("profiles").update(updateFields).eq("id", id);
    if (updRes.error) {
      return { ok: false, errorMessage: updRes.error.message };
    }
    return { ok: true };
  }
  const res = onConflict ? await client.from(table).upsert(payload, { onConflict }) : await client.from(table).upsert(payload);
  if (res.error && table === "morning_tasks" && (res.error.code === "42703" || /PGRST204|column|schema cache/i.test(res.error.message || ""))) {
    console.warn(
      "[SupabaseSync] Fallback morning_tasks por coluna da Fase 5 ausente no schema:",
      res.error.message
    );
    const {
      routine_scope: _rs,
      task_format: _tf,
      youtube_url: _yu,
      youtube_video_id: _yv,
      reminder_enabled: _re,
      reminder_time: _rt,
      ...legacyTaskPayload
    } = payload;
    const fallback = onConflict ? await client.from(table).upsert(legacyTaskPayload, { onConflict }) : await client.from(table).upsert(legacyTaskPayload);
    if (!fallback.error) return { ok: true };
    return { ok: false, errorMessage: fallback.error.message };
  }
  if (res.error && table === "journal_entries" && (res.error.code === "42703" || /PGRST204|column|schema cache/i.test(res.error.message || ""))) {
    console.warn(
      "[SupabaseSync] Fallback journal_entries por coluna ausente no schema:",
      res.error.message
    );
    const {
      reading_insights: _ri,
      morning_checkin: _mc,
      ...withoutMorningCols
    } = payload;
    const midFallback = onConflict ? await client.from(table).upsert(withoutMorningCols, { onConflict }) : await client.from(table).upsert(withoutMorningCols);
    if (!midFallback.error) return { ok: true };
    const {
      dominant_feeling: _df,
      what_i_did: _wd,
      liked_most: _lm,
      disliked_most: _dm,
      feelings_notes: _fn,
      private_diary_text: _pd,
      ...corePayload
    } = withoutMorningCols;
    const fallback = onConflict ? await client.from(table).upsert(corePayload, { onConflict }) : await client.from(table).upsert(corePayload);
    if (!fallback.error) return { ok: true };
    return { ok: false, errorMessage: fallback.error.message };
  }
  if (res.error) {
    return { ok: false, errorMessage: res.error.message };
  }
  return { ok: true };
}
async function syncRecordToSupabase(table, payload, onConflict) {
  const client = getSupabaseAdmin();
  if (!client) return;
  const requiredUuidKeys = table === "system_logs" ? ["id", "post_id", "follower_id", "following_id", "challenge_id"] : ["id", "user_id", "post_id", "follower_id", "following_id", "challenge_id"];
  const optionalUuidKeys = table === "system_logs" ? ["user_id", "group_id", "goal_id", "creator_id", "partner_id", "last_nudge_by"] : ["group_id", "goal_id", "creator_id", "partner_id", "last_nudge_by"];
  if (hasNonUuidKeys(payload, requiredUuidKeys, optionalUuidKeys)) {
    return;
  }
  const runOnce = async () => {
    const result = await executeUpsert(client, table, payload, onConflict);
    if (!result.ok) {
      console.error(`[SupabaseSync] Falha em upsert (${table}):`, result.errorMessage);
      return false;
    }
    return true;
  };
  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`upsert:${table}`, runOnce, 0);
    }
  } catch (err) {
    console.error(`[SupabaseSync] Exce\xE7\xE3o em upsert (${table}):`, err);
    scheduleRetry(`upsert:${table}`, runOnce, 0);
  }
}
async function deleteRecordFromSupabase(table, match) {
  const client = getSupabaseAdmin();
  if (!client) return;
  if (hasNonUuidKeys(match, [
    "id",
    "user_id",
    "post_id",
    "group_id",
    "follower_id",
    "following_id",
    "challenge_id"
  ])) {
    return;
  }
  const runOnce = async () => {
    let query = client.from(table).delete();
    for (const [k, v] of Object.entries(match)) {
      query = query.eq(k, v);
    }
    const { error } = await query;
    if (error) {
      console.error(`[SupabaseSync] Falha em delete (${table}):`, error.message);
      return false;
    }
    return true;
  };
  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`delete:${table}`, runOnce, 0);
    }
  } catch (err) {
    console.error(`[SupabaseSync] Exce\xE7\xE3o em delete (${table}):`, err);
    scheduleRetry(`delete:${table}`, runOnce, 0);
  }
}
async function syncStarterDataToSupabase(params) {
  const client = getSupabaseAdmin();
  if (!client || !isValidUuid(params.userId)) return;
  const runOnce = async () => {
    const { error: goalErr } = await client.from("goals_level10").upsert({
      id: params.goal.id,
      user_id: params.userId,
      title: params.goal.title,
      life_area: params.goal.lifeArea,
      current_score: params.goal.currentScore,
      target_score: params.goal.targetScore,
      deep_why: params.goal.deepWhy,
      identity_commitment: params.goal.identityCommitment,
      committed_action: params.goal.committedAction,
      frequency_label: params.goal.frequencyLabel,
      target_date: params.goal.targetDate,
      progress_pct: params.goal.progressPct,
      status: params.goal.status
    });
    if (goalErr) {
      console.error("[SupabaseSync] Erro starter goal:", goalErr.message);
      return false;
    }
    if (params.tasks.length > 0) {
      const { error: tasksErr } = await client.from("morning_tasks").upsert(
        params.tasks.map((t) => ({
          id: t.id,
          user_id: params.userId,
          goal_id: t.goalId,
          title: t.title,
          description: t.description,
          saver_type: t.saverType,
          fiee: t.fiee,
          life_area: t.lifeArea,
          duration_minutes: t.durationMinutes,
          six_min_duration_seconds: t.sixMinDurationSeconds,
          scheduled_time: t.scheduledTime,
          priority: t.priority,
          target_metric_label: t.targetMetricLabel,
          target_metric_value: t.targetMetricValue,
          days_of_week: t.daysOfWeek,
          subtasks: t.subtasks,
          sort_order: t.sortOrder,
          is_default_book_task: t.isDefaultBookTask,
          active: t.active
        }))
      );
      if (tasksErr) {
        console.error("[SupabaseSync] Erro starter tasks:", tasksErr.message);
        return false;
      }
    }
    const { error: affErr } = await client.from("affirmations").upsert({
      id: params.affirmation.id,
      user_id: params.userId,
      life_area: params.affirmation.lifeArea,
      what_i_want: params.affirmation.whatIWant,
      why_i_want_it: params.affirmation.whyIWantIt,
      who_i_commit_to_be: params.affirmation.whoICommitToBe,
      what_i_commit_to_do: params.affirmation.whatICommitToDo,
      inspiring_quote: params.affirmation.inspiringQuote,
      active: params.affirmation.active
    });
    if (affErr) {
      console.error("[SupabaseSync] Erro starter affirmation:", affErr.message);
      return false;
    }
    return true;
  };
  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`starter:${params.userId}`, runOnce, 0);
    }
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o starter data:", err);
    scheduleRetry(`starter:${params.userId}`, runOnce, 0);
  }
}
async function fetchMoreCommunityPostsFromSupabase(beforeIso, limit = 20) {
  const admin = getSupabaseAdmin();
  if (!admin || !beforeIso) return null;
  try {
    const safeLimit = Math.min(50, Math.max(1, limit));
    const { data: postRows, error } = await admin.from("community_posts").select("id, user_id, post_type, title, message, badge_label, created_at").lt("created_at", beforeIso).order("created_at", { ascending: false }).limit(safeLimit);
    if (error || !postRows || postRows.length === 0) {
      return { posts: [], likes: [], profiles: [] };
    }
    const postIds = postRows.map((p) => String(p.id));
    const authorIds = Array.from(new Set(postRows.map((p) => String(p.user_id)).filter(isValidUuid)));
    const [{ data: likeRows }, { data: profileRows }] = await Promise.all([
      admin.from("post_likes").select("post_id, user_id, created_at").in("post_id", postIds),
      authorIds.length > 0 ? admin.from("profiles").select(
        "id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at"
      ).in("id", authorIds) : Promise.resolve({ data: [] })
    ]);
    return {
      posts: postRows.map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type,
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at)
      })),
      likes: (likeRows || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      profiles: (profileRows || []).map((p) => ({
        id: String(p.id),
        username: String(p.username),
        email: String(p.email || `${String(p.id)}@supabase.local`),
        fullName: String(p.full_name),
        bio: String(p.bio ?? ""),
        xp: Number(p.xp ?? 0),
        streak: Number(p.streak ?? 0),
        bestStreak: Number(p.best_streak ?? 0),
        totalCompletedDays: Number(p.total_completed_days ?? 0),
        totalPagesRead: Number(p.total_pages_read ?? 0),
        totalJournalEntries: Number(p.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...p.avatar_config || {} },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...p.preferences || {}
        },
        createdAt: String(p.created_at || (/* @__PURE__ */ new Date()).toISOString())
      }))
    };
  } catch (err) {
    console.error("[SupabaseSync] Erro ao paginar posts antigos:", err);
    return null;
  }
}
async function deactivateOtherReleasesInSupabase(activeVersionTag) {
  const admin = getSupabaseAdmin();
  if (!admin) return true;
  try {
    const { error } = await admin.from("app_releases").update({ is_active: false }).neq("version_tag", activeVersionTag).eq("is_active", true);
    if (error) {
      console.error("[SupabaseSync] Erro ao desativar releases anteriores:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o ao desativar releases anteriores:", err);
    return false;
  }
}
async function verifySupabaseUserPassword(email, password) {
  const pub = getSupabasePublic();
  if (!pub) return false;
  try {
    const { data, error } = await pub.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    });
    return Boolean(!error && data?.user);
  } catch {
    return false;
  }
}
function subscribeToSupabaseCommunityRealtime(onChange) {
  const admin = getSupabaseAdmin();
  if (!admin) return () => {
  };
  const tables = [
    "community_posts",
    "post_likes",
    "group_members",
    "group_messages",
    "accountability_groups",
    "user_follows",
    "community_challenges",
    "challenge_participants",
    "profiles",
    "user_medals",
    "daily_logs",
    "journal_entries",
    "morning_tasks",
    "goals_level10",
    "affirmations",
    "user_feedbacks",
    "app_releases",
    "weekly_league_members",
    "morning_pacts"
  ];
  let activeChannel = null;
  let reconnectTimer = null;
  let stopped = false;
  let reconnectAttempt = 0;
  const connect = () => {
    if (stopped) return;
    if (activeChannel) {
      void admin.removeChannel(activeChannel);
      activeChannel = null;
    }
    const channel = admin.channel(`ruptura-server-realtime-bridge-${Date.now()}`);
    activeChannel = channel;
    for (const table of tables) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload) => {
          onChange({
            table,
            eventType: payload.eventType,
            newRow: payload.new || null,
            oldRow: payload.old || null
          });
        }
      );
    }
    channel.subscribe((status, err) => {
      if (stopped || activeChannel !== channel) return;
      if (status === "SUBSCRIBED") {
        reconnectAttempt = 0;
        console.log("[SupabaseRealtime] Ponte servidor inscrita em tabelas comunit\xE1rias e privadas.");
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        console.error("[SupabaseRealtime] Queda na ponte servidor, agendando reconex\xE3o:", status, err?.message);
        if (!reconnectTimer) {
          const delayMs = computeRetryDelayMs(reconnectAttempt, 3e3, 3e4);
          reconnectAttempt += 1;
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, delayMs);
          reconnectTimer.unref?.();
        }
      }
    });
  };
  connect();
  return () => {
    stopped = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeChannel) {
      void admin.removeChannel(activeChannel);
      activeChannel = null;
    }
  };
}
async function deleteAuthUserFromSupabase(uid) {
  if (!isValidUuid(uid)) return false;
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  try {
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) {
      console.error("[SupabaseSync] Erro ao excluir usu\xE1rio no Auth:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[SupabaseSync] Exce\xE7\xE3o ao excluir usu\xE1rio no Auth:", err);
    return false;
  }
}
async function updateAuthUserCredentialsInSupabase(uid, params) {
  if (!isValidUuid(uid)) return { ok: true };
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: true };
  try {
    const attrs = {};
    if (params.email) {
      attrs.email = params.email.trim().toLowerCase();
      attrs.email_confirm = true;
    }
    if (params.password) {
      attrs.password = params.password;
    }
    if (Object.keys(attrs).length > 0) {
      const { error } = await admin.auth.admin.updateUserById(uid, attrs);
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    if (params.email) {
      await admin.from("profiles").update({ email: params.email.trim().toLowerCase(), updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", uid);
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao atualizar credenciais no Supabase."
    };
  }
}
async function fetchProfilesByEmailsFromSupabase(emails, excludeUserId) {
  const admin = getSupabaseAdmin();
  const cleanEmails = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 150);
  if (!admin || cleanEmails.length === 0) return [];
  try {
    const { data, error } = await admin.from("profiles").select("id, email, username, full_name, bio, xp, streak, total_completed_days, avatar_config").in("email", cleanEmails);
    if (error || !data) return [];
    return data.filter((row) => String(row.id) !== excludeUserId).map((row) => ({
      id: String(row.id),
      email: String(row.email || "").trim().toLowerCase(),
      username: String(row.username || ""),
      fullName: String(row.full_name || ""),
      bio: String(row.bio || ""),
      xp: Number(row.xp ?? 0),
      streak: Number(row.streak ?? 0),
      totalCompletedDays: Number(row.total_completed_days ?? 0),
      avatar: {
        ...DEFAULT_AVATAR,
        ...row.avatar_config || {}
      }
    }));
  } catch {
    return [];
  }
}
async function pruneOperationalLogsInSupabase(daysToKeep = 30) {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  try {
    const safeDays = Math.max(7, Math.min(365, Math.round(daysToKeep)));
    const { error } = await admin.rpc("prune_old_operational_logs", { p_days: safeDays });
    if (error) {
      console.warn("[SupabaseSync] Falha ao executar prune_old_operational_logs:", error.message);
    }
  } catch (err) {
    console.warn("[SupabaseSync] Exce\xE7\xE3o ao executar prune_old_operational_logs:", err);
  }
}
async function fetchActiveReleaseFromSupabase() {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const { data, error } = await admin.from("app_releases").select("version_tag, notes, validated_by, validated_at").eq("is_active", true).order("validated_at", { ascending: false }).limit(1).maybeSingle();
    if (error || !data || !data.version_tag) return null;
    return {
      versionTag: String(data.version_tag),
      notes: String(data.notes ?? ""),
      validatedBy: String(data.validated_by ?? "admin"),
      validatedAt: String(data.validated_at ?? (/* @__PURE__ */ new Date()).toISOString())
    };
  } catch {
    return null;
  }
}
async function fetchPregeneratedAiMessageFromSupabase(cacheKey) {
  const admin = getSupabaseAdmin();
  if (!admin || !cacheKey) return null;
  try {
    const { data, error } = await admin.from("ai_pregenerated_queue").select("cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at").eq("cache_key", cacheKey).maybeSingle();
    if (error || !data || !data.body) return null;
    return {
      cacheKey: String(data.cache_key),
      userId: String(data.user_id),
      triggerType: String(data.trigger_type || "daily_welcome"),
      title: String(data.title || ""),
      body: String(data.body || ""),
      angryPhrase: data.angry_phrase ? String(data.angry_phrase) : null,
      source: data.source === "gemini" ? "gemini" : "fallback",
      createdAt: String(data.created_at || (/* @__PURE__ */ new Date()).toISOString())
    };
  } catch {
    return null;
  }
}
async function hasCareNotificationInSupabase(userId, eventKey, withinMinutes) {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || !eventKey) return false;
  try {
    const cutoffIso = new Date(Date.now() - withinMinutes * 6e4).toISOString();
    const { data, error } = await admin.from("ai_care_log").select("id").eq("user_id", userId).eq("event_key", eventKey).gte("created_at", cutoffIso).limit(1);
    if (error || !data) return false;
    return data.length > 0;
  } catch {
    return false;
  }
}
function extractVisionBoardStoragePath(userId, item) {
  if (!isValidUuid(userId)) return null;
  const prefix = `${userId}/`;
  if (typeof item.storagePath === "string" && item.storagePath.startsWith(prefix) && !item.storagePath.includes("..") && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(item.storagePath)) {
    return item.storagePath;
  }
  if (typeof item.url === "string" && item.url.includes("/storage/v1/object/sign/vision-board/")) {
    try {
      const u2 = new URL(item.url);
      const marker = "/storage/v1/object/sign/vision-board/";
      const idx = u2.pathname.indexOf(marker);
      if (idx >= 0) {
        const candidate = decodeURIComponent(u2.pathname.slice(idx + marker.length));
        if (candidate.startsWith(prefix) && !candidate.includes("..") && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(candidate)) {
          return candidate;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}
function getSignedUrlExpiryMs(rawUrl) {
  try {
    const u2 = new URL(rawUrl);
    const token = u2.searchParams.get("token");
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson);
    return typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp * 1e3 : null;
  } catch {
    return null;
  }
}
async function refreshVisionBoardSignedUrls(userId, visionBoard) {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || !Array.isArray(visionBoard.items) || visionBoard.items.length === 0) {
    return { visionBoard, refreshed: false };
  }
  let refreshed = false;
  const minRemainingMs = 30 * 24 * 60 * 60 * 1e3;
  const nextItems = await Promise.all(
    visionBoard.items.map(async (item) => {
      const storagePath = extractVisionBoardStoragePath(userId, item);
      if (!storagePath) return item;
      const expMs = getSignedUrlExpiryMs(item.url);
      const needsRenewal = expMs === null || expMs - Date.now() < minRemainingMs;
      if (!needsRenewal) {
        if (item.storagePath !== storagePath) {
          refreshed = true;
          return { ...item, storagePath };
        }
        return item;
      }
      try {
        const { data: signed, error } = await admin.storage.from("vision-board").createSignedUrl(storagePath, 31536e3);
        if (!error && signed?.signedUrl) {
          refreshed = true;
          return {
            ...item,
            url: signed.signedUrl,
            thumbUrl: signed.signedUrl,
            storagePath,
            source: "upload"
          };
        }
      } catch {
      }
      return item.storagePath ? item : { ...item, storagePath };
    })
  );
  return {
    visionBoard: {
      ...visionBoard,
      items: nextItems
    },
    refreshed
  };
}
async function deleteVisionBoardObjectsFromSupabase(userId, storagePaths) {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || storagePaths.length === 0) return 0;
  const prefix = `${userId}/`;
  const safePaths = Array.from(
    new Set(
      storagePaths.map((p) => typeof p === "string" ? p.trim() : "").filter(
        (p) => p.startsWith(prefix) && !p.includes("..") && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(p)
      )
    )
  );
  if (safePaths.length === 0) return 0;
  try {
    const { data, error } = await admin.storage.from("vision-board").remove(safePaths);
    if (error) {
      console.warn("[Supabase Storage] vision-board remove skipped:", error.message);
      return 0;
    }
    return data?.length ?? 0;
  } catch {
    return 0;
  }
}
async function sendSupabasePasswordRecoveryEmail(identifier, redirectTo) {
  const admin = getSupabaseAdmin();
  const pub = getSupabasePublic();
  if (!admin || !pub) {
    return { ok: false, error: "Servi\xE7o de recupera\xE7\xE3o de senha em nuvem n\xE3o configurado." };
  }
  try {
    let emailToUse = identifier.trim().toLowerCase();
    if (!emailToUse.includes("@")) {
      const { data: profLookup } = await admin.from("profiles").select("email").eq("username", emailToUse).maybeSingle();
      if (!profLookup?.email) {
        return { ok: true };
      }
      emailToUse = String(profLookup.email).trim().toLowerCase();
    }
    const { error } = await pub.auth.resetPasswordForEmail(emailToUse, { redirectTo });
    if (error) {
      console.warn("[SupabaseAuth] resetPasswordForEmail warning:", error.message);
    }
    return { ok: true };
  } catch (err) {
    console.warn("[SupabaseAuth] resetPasswordForEmail exception:", err);
    return { ok: true };
  }
}
async function verifySupabaseRecoveryAccessToken(accessToken) {
  const admin = getSupabaseAdmin();
  if (!admin || !accessToken || accessToken.length < 20) return null;
  try {
    const parts = accessToken.split(".");
    if (parts.length !== 3) return null;
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson);
    if (!Array.isArray(payload.amr) || payload.amr.length === 0) {
      return null;
    }
    const hasRecoveryMethod = payload.amr.some((entry) => {
      const m = typeof entry === "string" ? entry : entry?.method;
      return m === "recovery" || m === "otp";
    });
    if (!hasRecoveryMethod) {
      return null;
    }
    const { data, error } = await admin.auth.getUser(accessToken);
    if (error || !data?.user?.id || !isValidUuid(data.user.id)) {
      return null;
    }
    return {
      uid: data.user.id,
      email: String(data.user.email || "").toLowerCase()
    };
  } catch {
    return null;
  }
}
async function uploadVisionBoardImageToSupabase(userId, dataUrl) {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId)) return null;
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > 4 * 1024 * 1024) {
    return null;
  }
  const storagePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  try {
    const { error: uploadErr } = await admin.storage.from("vision-board").upload(storagePath, buffer, {
      contentType: mime,
      upsert: false
    });
    if (uploadErr) {
      console.warn("[Supabase Storage] vision-board upload skipped:", uploadErr.message);
      return null;
    }
    const { data: signed, error: signErr } = await admin.storage.from("vision-board").createSignedUrl(storagePath, 31536e3);
    if (signErr || !signed?.signedUrl) {
      console.warn("[Supabase Storage] vision-board sign skipped:", signErr?.message);
      return null;
    }
    return { url: signed.signedUrl, storagePath };
  } catch (err) {
    console.warn("[Supabase Storage] vision-board exception:", err instanceof Error ? err.message : String(err));
    return null;
  }
}
async function fetchLeaguesAndPactsFromSupabase() {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [{ data: leagueRows, error: lErr }, { data: pactRows, error: pErr }] = await Promise.all([
      admin.from("weekly_league_members").select("id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at").order("updated_at", { ascending: false }).limit(1e3),
      admin.from("morning_pacts").select("id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at").order("updated_at", { ascending: false }).limit(500)
    ]);
    if (lErr && pErr) return null;
    return {
      leagues: (leagueRows || []).map((r) => ({
        id: String(r.id),
        week_key: String(r.week_key),
        tier: String(r.tier || "bronze"),
        bucket_index: Number(r.bucket_index ?? 0),
        user_id: String(r.user_id),
        weekly_xp: Number(r.weekly_xp ?? 0),
        promoted: Boolean(r.promoted),
        relegated: Boolean(r.relegated),
        reward_claimed: Boolean(r.reward_claimed),
        joined_at: String(r.joined_at || (/* @__PURE__ */ new Date()).toISOString()),
        updated_at: String(r.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      })),
      pacts: (pactRows || []).map((p) => ({
        id: String(p.id),
        invite_code: String(p.invite_code),
        creator_id: String(p.creator_id),
        partner_id: p.partner_id ? String(p.partner_id) : null,
        status: String(p.status || "pending"),
        duo_streak: Number(p.duo_streak ?? 0),
        best_duo_streak: Number(p.best_duo_streak ?? 0),
        last_both_completed_date: p.last_both_completed_date ? String(p.last_both_completed_date) : null,
        last_nudge_by: p.last_nudge_by ? String(p.last_nudge_by) : null,
        last_nudge_date: p.last_nudge_date ? String(p.last_nudge_date) : null,
        milestone_7_claimed: Boolean(p.milestone_7_claimed),
        created_at: String(p.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updated_at: String(p.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      }))
    };
  } catch {
    return null;
  }
}

// src/utils/visionBoardCatalog.ts
var u = (photoId, w = 800) => `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=${w}&q=80`;
function makeItem(id, title, category, photoId, tags) {
  return {
    id,
    title,
    category,
    url: u(photoId, 900),
    thumbUrl: u(photoId, 480),
    tags,
    source: "curated"
  };
}
var CURATED_VISION_IMAGES = [
  // LUGARES & VIAGENS (cidades e pontos turísticos famosos)
  makeItem("vb-paris", "Paris \xB7 Torre Eiffel", "viagens", "1502602898657-3e91760cbb34", ["paris", "fran\xE7a", "torre eiffel", "europa", "viagem", "turismo"]),
  makeItem("vb-maldivas", "Ilhas Maldivas \xB7 Bangal\xF4s", "viagens", "1514282401047-d79a71a590e8", ["maldivas", "praia", "paraiso", "ilha", "mar", "ferias", "resort"]),
  makeItem("vb-santorini", "Santorini \xB7 Gr\xE9cia", "viagens", "1570077188670-e3a8d69ac5ff", ["santorini", "grecia", "europa", "mar", "viagem", "casas brancas"]),
  makeItem("vb-suica", "Alpes Su\xED\xE7os \xB7 Montanhas", "viagens", "1530122037265-a5f1f91d3b99", ["suica", "alpes", "neve", "montanha", "europa", "trem", "viagem"]),
  makeItem("vb-ny", "Nova York \xB7 Manhattan", "viagens", "1496442226666-8d4d0e62e6e9", ["nova york", "new york", "eua", "estados unidos", "cidade", "manhattan"]),
  makeItem("vb-tokyo", "T\xF3quio \xB7 Jap\xE3o", "viagens", "1540959733332-eab4deabeeaf", ["toquio", "tokyo", "japao", "asia", "viagem", "cidade"]),
  makeItem("vb-dubai", "Dubai \xB7 Skyline de Luxo", "viagens", "1512453979798-5ea266f8880c", ["dubai", "emirados", "luxo", "arranha ceu", "viagem"]),
  makeItem("vb-rio", "Rio de Janeiro \xB7 Cristo Redentor", "viagens", "1483729558449-99ef09a8c325", ["rio de janeiro", "cristo redentor", "brasil", "praia", "turismo"]),
  makeItem("vb-roma", "Roma \xB7 Coliseu", "viagens", "1552832230-c0197dd311b5", ["roma", "italia", "coliseu", "europa", "historia", "viagem"]),
  makeItem("vb-londres", "Londres \xB7 Big Ben", "viagens", "1513635269975-59663e0ac1ad", ["londres", "inglaterra", "reino unido", "europa", "viagem"]),
  makeItem("vb-bali", "Bali \xB7 Indon\xE9sia", "viagens", "1537996194471-e657df975ab4", ["bali", "indonesia", "templo", "natureza", "praia", "viagem"]),
  makeItem("vb-aurora", "Aurora Boreal \xB7 Isl\xE2ndia", "viagens", "1483347756197-71ef80e95f73", ["aurora boreal", "islandia", "noruega", "ceu", "estrelas", "viagem"]),
  // IMÓVEIS & CASAS
  makeItem("vb-casa-moderna", "Casa Moderna com Piscina", "imoveis", "1600596542815-ffad4c1539a9", ["casa", "mansao", "imovel", "piscina", "arquitetura", "lar", "sonho"]),
  makeItem("vb-mansao-luxo", "Mans\xE3o Contempor\xE2nea", "imoveis", "1613490493576-7fde63acd811", ["mansao", "casa de luxo", "imovel", "piscina", "arquitetura"]),
  makeItem("vb-sala-estar", "Sala de Estar Aconchegante", "imoveis", "1600210492486-724fe5c67fb0", ["sala", "apartamento", "decoracao", "interior", "lar", "casa"]),
  makeItem("vb-cobertura", "Cobertura com Vista Panor\xE2mica", "imoveis", "1502672260266-1c1ef2d93688", ["apartamento", "cobertura", "imovel", "cidade", "decoracao"]),
  makeItem("vb-chale", "Chal\xE9 na Serra", "imoveis", "1518780664697-55e3ad937233", ["chale", "casa de campo", "montanha", "madeira", "natureza", "imovel"]),
  makeItem("vb-cozinha", "Cozinha Gourmet Planejada", "imoveis", "1556911220-bff31c812dba", ["cozinha", "casa", "reforma", "imovel", "decoracao"]),
  makeItem("vb-quarto-luxo", "Su\xEDte Master Minimalista", "imoveis", "1616594039964-ae9021a400a0", ["quarto", "suite", "casa", "conforto", "imovel"]),
  makeItem("vb-chaves", "Chaves da Casa Pr\xF3pria", "imoveis", "1560518883-ce09059eeffa", ["chaves", "casa propria", "imovel", "conquista", "lar"]),
  // CARROS & MOTOS
  makeItem("vb-porsche", "Esportivo Branco \xB7 Porsche", "carros", "1503376780353-7e6692767b70", ["carro", "porsche", "esportivo", "luxo", "automovel", "veiculo"]),
  makeItem("vb-ferrari", "Superesportivo Vermelho", "carros", "1583121274602-3e2820c69888", ["carro", "ferrari", "esportivo", "vermelho", "luxo", "velocidade"]),
  makeItem("vb-suv", "SUV Executivo Premium", "carros", "1519641471654-76ce0107ad1b", ["suv", "carro", "familia", "viagem", "executivo", "veiculo"]),
  makeItem("vb-mercedes", "Sed\xE3 Executivo Preto", "carros", "1618843479313-40f8afb4b4d8", ["mercedes", "carro", "seda", "preto", "luxo", "executivo"]),
  makeItem("vb-eletrico", "Carro El\xE9trico Futurista", "carros", "1560958089-b8a1929cea89", ["tesla", "carro eletrico", "tecnologia", "moderno", "carro"]),
  makeItem("vb-moto", "Moto Esportiva na Estrada", "carros", "1558981806-ec527fa84c39", ["moto", "motocicleta", "estrada", "liberdade", "viagem"]),
  makeItem("vb-estrada", "Dirigindo com Liberdade", "carros", "1494976388531-d1058494cdd8", ["carro", "estrada", "liberdade", "volante", "viagem"]),
  // CASAL & FAMÍLIA
  makeItem("vb-casal-por-sol", "Casal Feliz ao P\xF4r do Sol", "familia", "1516589178581-6cd7833ae3b2", ["casal", "amor", "relacionamento", "felicidade", "por do sol", "pessoas felizes"]),
  makeItem("vb-familia-praia", "Fam\xEDlia Unida na Praia", "familia", "1511895426328-dc8714191300", ["familia", "filhos", "praia", "alegria", "pessoas felizes", "amor"]),
  makeItem("vb-casamento", "Casamento dos Sonhos", "familia", "1519741497674-611481863552", ["casamento", "noivos", "casal", "alianca", "amor", "familia"]),
  makeItem("vb-amigos", "Amigos Celebrando a Vida", "familia", "1529156069898-49953e39b3ac", ["amigos", "pessoas felizes", "alegria", "celebracao", "amizade"]),
  makeItem("vb-pais-filhos", "Momento Especial com Filhos", "familia", "1476703993599-0035a21b17a9", ["filhos", "familia", "pais", "amor", "carinho", "crianca"]),
  makeItem("vb-jantar-casal", "Jantar Rom\xE2ntico", "familia", "1529634806980-85c3dd6d34ac", ["casal", "jantar", "romance", "amor", "relacionamento"]),
  makeItem("vb-sorriso", "Sorriso & Plenitude", "familia", "1494790108377-be9c29b29330", ["pessoas felizes", "sorriso", "alegria", "autoestima", "felicidade"]),
  makeItem("vb-familia-ferias-praia", "Fam\xEDlia Feliz na Praia", "familia", "1517164850305-99a3e65bb47e", ["familia na praia", "familia", "praia", "ferias", "mar", "felicidade", "momentos felizes"]),
  makeItem("vb-familia-praia-por-sol", "Fam\xEDlia ao P\xF4r do Sol na Praia", "familia", "1475503572774-15a45e5d60b9", ["familia na praia", "pais e filhos", "por do sol", "praia", "amor", "familia"]),
  makeItem("vb-criancas-praia", "Crian\xE7as Brincando na Praia", "familia", "1502086223501-7ea6ecd79368", ["criancas na praia", "criancas", "filhos", "praia", "areia", "brincando", "felicidade"]),
  makeItem("vb-criancas-correndo", "Crian\xE7as Correndo Felizes", "familia", "1503454537195-1dcabb73ffb9", ["criancas", "filhos", "alegria", "infancia", "momentos felizes", "sorriso"]),
  makeItem("vb-familia-piquenique", "Piquenique em Fam\xEDlia no Parque", "familia", "1529333166437-7750a6dd5a70", ["familia", "piquenique", "parque", "natureza", "momentos felizes", "domingo"]),
  makeItem("vb-abraco-familia", "Abra\xE7o em Fam\xEDlia & Uni\xE3o", "familia", "1609220136736-443140cffec6", ["familia", "abraco", "uniao", "amor", "lar", "felicidade"]),
  makeItem("vb-casal-praia", "Casal Caminhando na Praia", "familia", "1473496169904-658ba7c44d8a", ["casal", "praia", "amor", "romance", "viagem", "momentos felizes"]),
  makeItem("vb-bebe-pais", "Pais Sorrindo com Beb\xEA", "familia", "1519689680058-324335c77eba", ["bebe", "filhos", "familia", "pais", "amor", "realizacao"]),
  makeItem("vb-familia-cozinha", "Fam\xEDlia Cozinhando Junta", "familia", "1556910103-1c02745aae4d", ["familia", "casa", "jantar", "momentos felizes", "uniao", "alegria"]),
  makeItem("vb-amigos-por-sol", "Amigos Celebrando ao P\xF4r do Sol", "familia", "1506869640319-fe1a24fd76dc", ["amigos", "celebracao", "momentos felizes", "por do sol", "realizacoes", "alegria"]),
  // FINANÇAS & LIBERDADE
  makeItem("vb-dinheiro", "Prosperidade & Abund\xE2ncia", "financas", "1579621970563-ebec7560ff3e", ["dinheiro", "financas", "riqueza", "prosperidade", "investimentos", "liberdade financeira"]),
  makeItem("vb-investimentos", "Crescimento Patrimonial", "financas", "1611974789855-9c2a0a7236a3", ["investimentos", "bolsa", "acoes", "dinheiro", "financas", "patrimonio"]),
  makeItem("vb-ouro", "Reserva de Valor & Ouro", "financas", "1610375461246-83df859d849d", ["ouro", "riqueza", "dinheiro", "financas", "abundancia"]),
  makeItem("vb-liberdade", "Trabalho Remoto & Liberdade", "financas", "1522202176988-66273c2fd55f", ["liberdade", "nomade digital", "trabalho remoto", "dinheiro", "tempo livre"]),
  makeItem("vb-economia", "Planejamento Financeiro", "financas", "1554224155-6726b3ff858f", ["financas", "planejamento", "dinheiro", "metas", "independencia"]),
  makeItem("vb-iate", "Iate & Liberdade no Mar", "financas", "1567899378494-47b22a2ae96a", ["iate", "barco", "luxo", "mar", "liberdade", "prosperidade"]),
  // SAÚDE & CORPO
  makeItem("vb-corrida", "Corrida ao Amanhecer", "saude", "1476480862126-209bfaa8edc8", ["corrida", "saude", "fitness", "manha", "exercicio", "treino"]),
  makeItem("vb-academia", "Treino & For\xE7a F\xEDsica", "saude", "1534438327276-14e5300c3a48", ["academia", "musculacao", "treino", "saude", "corpo", "fitness"]),
  makeItem("vb-yoga", "Yoga & Flexibilidade", "saude", "1544367567-0f2fcb009e0b", ["yoga", "saude", "equilibrio", "bem estar", "alongamento"]),
  makeItem("vb-alimentacao", "Alimenta\xE7\xE3o Saud\xE1vel", "saude", "1490645935967-10de6ba17061", ["alimentacao", "dieta", "saude", "frutas", "nutricao", "energia"]),
  makeItem("vb-natacao", "Nata\xE7\xE3o & Vitalidade", "saude", "1530549387789-4c1017266635", ["natacao", "piscina", "esporte", "saude", "energia"]),
  makeItem("vb-ciclismo", "Ciclismo ao Ar Livre", "saude", "1541625602330-2277a4c46182", ["bicicleta", "ciclismo", "saude", "esporte", "natureza"]),
  // PETS
  makeItem("vb-golden", "Golden Retriever Feliz", "pets", "1552053831-71594a27632d", ["cachorro", "pet", "golden retriever", "cao", "animal", "amor"]),
  makeItem("vb-gato", "Gatinho Aconchegante", "pets", "1514888286974-6c03e2ca1dba", ["gato", "gatinho", "pet", "felino", "animal"]),
  makeItem("vb-filhote", "Filhote Carinhoso", "pets", "1587300003388-59208cc962cb", ["filhote", "cachorro", "pet", "cao"]),
  makeItem("vb-pets-parque", "Passeio com Pet", "pets", "1548199973-03cce0bbc87b", ["cachorros", "pet", "parque", "alegria", "passeio"]),
  // CARREIRA & SUCESSO
  makeItem("vb-escritorio", "Escrit\xF3rio Executivo Moderno", "carreira", "1497366216548-37526070297c", ["escritorio", "empresa", "carreira", "negocios", "sucesso"]),
  makeItem("vb-setup", "Home Office de Alta Performance", "carreira", "1498050108023-c5249f4df085", ["home office", "computador", "trabalho", "foco", "carreira", "tecnologia"]),
  makeItem("vb-palco", "Palestra & Lideran\xE7a", "carreira", "1475721027785-f74eccf877e2", ["palestra", "lideranca", "palco", "sucesso", "carreira", "impacto"]),
  makeItem("vb-formatura", "Formatura & Conquista Acad\xEAmica", "carreira", "1523050854058-8df90110c9f1", ["formatura", "diploma", "estudos", "faculdade", "conquista"]),
  makeItem("vb-livros", "Biblioteca & Conhecimento", "carreira", "1507842217343-583bb7270b66", ["livros", "leitura", "estudo", "sabedoria", "biblioteca"]),
  // AVIÃO & PASSAPORTE
  makeItem("vb-aviao-janela", "Janela do Avi\xE3o nas Nuvens", "aviacao", "1436491865332-7a61a109cc05", ["aviao", "voo", "nuvens", "viagem", "aeroporto", "passaporte"]),
  makeItem("vb-passaporte", "Passaporte & Carimbos do Mundo", "aviacao", "1544735716-392fe2489ffa", ["passaporte", "viagem", "mundo", "aviao", "turismo", "internacional"]),
  makeItem("vb-jatinho", "Avia\xE7\xE3o Executiva", "aviacao", "1540962351504-03099e0a754b", ["jatinho", "aviao", "luxo", "viagem", "liberdade"]),
  makeItem("vb-aeroporto", "Embarque para Novos Destinos", "aviacao", "1464037866556-6812c9d1c72e", ["aeroporto", "aviao", "viagem", "embarque", "malas"]),
  // NATUREZA & PAISAGENS
  makeItem("vb-montanhas", "Montanhas ao Nascer do Sol", "natureza", "1464822759023-fed622ff2c3b", ["montanha", "paisagem", "nascer do sol", "natureza", "topo"]),
  makeItem("vb-cachoeira", "Cachoeira Cristalina", "natureza", "1432405972618-c60b0225b8f9", ["cachoeira", "agua", "natureza", "paisagem", "paz"]),
  makeItem("vb-praia-por-sol", "Praia Paradis\xEDaca ao Entardecer", "natureza", "1507525428034-b723cf961d3e", ["praia", "mar", "por do sol", "paisagem", "natureza"]),
  makeItem("vb-floresta", "Floresta com Raios de Sol", "natureza", "1441974231531-c6227db76b6e", ["floresta", "arvores", "sol", "natureza", "paisagem", "paz"]),
  makeItem("vb-lago", "Lago Espelhado na Montanha", "natureza", "1506744038136-46273834b3fb", ["lago", "montanha", "paisagem", "reflexo", "natureza"]),
  makeItem("vb-trilha-montanha", "Trilha na Montanha ao Amanhecer", "natureza", "1551632811-561732d1e306", ["trilha", "trilhas", "trekking", "caminhada", "montanha", "natureza", "aventura", "superacao"]),
  makeItem("vb-trilha-floresta", "Trilha na Floresta Verde", "natureza", "1448375240586-882707db888b", ["trilha", "trilhas", "floresta", "natureza", "caminhada", "arvores", "paz"]),
  makeItem("vb-trilha-topo", "Conquista no Topo da Trilha", "natureza", "1454496522488-7a8e488e8606", ["trilha", "topo", "realizacoes", "conquista", "montanha", "aventura", "natureza"]),
  makeItem("vb-acampamento", "Acampamento Sob as Estrelas", "natureza", "1504280390367-361c6d9f38f4", ["acampamento", "camping", "trilha", "natureza", "estrelas", "aventura", "liberdade"]),
  makeItem("vb-caiaque-lago", "Caiaque em \xC1guas Cristalinas", "natureza", "1472745942893-4b9f730c7668", ["caiaque", "lago", "natureza", "aventura", "paz", "liberdade"]),
  makeItem("vb-aurora-boreal", "Vale Nevado & C\xE9u Noturno", "natureza", "1531366936337-7c912a4589a7", ["aurora boreal", "natureza", "viagem", "sonho", "ceu", "magia"]),
  makeItem("vb-canion-sol", "P\xF4r do Sol no C\xE2nion", "natureza", "1469854523086-cc02fe5d8800", ["canion", "estrada", "trilha", "natureza", "viagem", "liberdade"]),
  makeItem("vb-campo-flores", "Campo Florido ao Entardecer", "natureza", "1490750967868-88aa4486c946", ["flores", "campo", "natureza", "paz", "paisagem", "beleza"]),
  makeItem("vb-trilha-costa", "Trilha \xE0 Beira-Mar", "natureza", "1501785888041-af3ef285b470", ["trilha", "mar", "costa", "natureza", "viagem", "paisagem"]),
  // ESPIRITUALIDADE & PAZ
  makeItem("vb-meditacao", "Medita\xE7\xE3o & Clareza Interior", "espiritualidade", "1506126613408-eca07ce68773", ["meditacao", "paz", "silencio", "espiritualidade", "calma", "mente"]),
  makeItem("vb-gratidao", "Amanhecer de Gratid\xE3o", "espiritualidade", "1470252649378-9c29740c9fa8", ["amanhecer", "gratidao", "luz", "fe", "espiritualidade", "esperanca"]),
  makeItem("vb-ceu-estrelado", "C\xE9u Estrelado & Prop\xF3sito", "espiritualidade", "1419242902214-272b3f66ee7a", ["estrelas", "universo", "proposito", "cosmos", "paz"]),
  // ESTILO DE VIDA
  makeItem("vb-cafe-manha", "Caf\xE9 da Manh\xE3 Especial", "lifestyle", "1495474472287-4d71bcdd2085", ["cafe", "manha", "rotina", "estilo de vida", "prazer"]),
  makeItem("vb-relogio", "Rel\xF3gio de Alta Relojoaria", "lifestyle", "1523275335684-37898b6baf30", ["relogio", "luxo", "tempo", "estilo de vida", "conquista"]),
  makeItem("vb-musica", "M\xFAsica & Criatividade", "lifestyle", "1511379938547-c1f69419868d", ["musica", "violao", "piano", "arte", "criatividade", "hobby"]),
  makeItem("vb-fotografia", "Fotografia & Mem\xF3rias", "lifestyle", "1502920917128-1aa500764cbd", ["camera", "fotografia", "viagem", "arte", "estilo de vida"]),
  makeItem("vb-chaves-casa", "Casa Nova \xB7 Realiza\xE7\xE3o do Sonho", "imoveis", "1564013799919-ab600027ffc6", ["chaves", "casa nova", "realizacoes", "conquista", "imovel", "sonho", "momentos felizes"]),
  makeItem("vb-linha-chegada", "Cruzando a Linha de Chegada", "saude", "1452626038306-9aae5e071dd3", ["maratona", "corrida", "realizacoes", "conquista", "vitoria", "superacao", "momentos felizes"]),
  makeItem("vb-celebracao-sucesso", "Celebrando Grandes Realiza\xE7\xF5es", "carreira", "1522071820081-009f0129c71c", ["realizacoes", "sucesso", "equipe", "conquista", "carreira", "momentos felizes"]),
  makeItem("vb-brinde-vitoria", "Brinde \xE0s Conquistas da Vida", "lifestyle", "1513151233558-d860c5398176", ["brinde", "realizacoes", "celebracao", "momentos felizes", "alegria", "vitoria"]),
  makeItem("vb-liberdade-topo", "Bra\xE7os Abertos para a Vida", "lifestyle", "1499209974431-9dddcece7f88", ["momentos felizes", "liberdade", "realizacoes", "alegria", "gratidao", "felicidade"])
];
var PT_TO_EN_TERMS = {
  casa: "modern luxury house",
  mansao: "luxury mansion pool",
  apartamento: "modern apartment interior",
  imovel: "luxury real estate home",
  carro: "sports car luxury",
  carros: "luxury sports car",
  moto: "motorcycle road",
  aviao: "airplane sky travel",
  passaporte: "passport travel airport",
  dinheiro: "wealth finance success",
  riqueza: "wealth luxury lifestyle",
  praia: "tropical beach ocean",
  montanha: "mountain landscape sunrise",
  paisagem: "scenic nature landscape",
  paisagens: "beautiful landscape nature",
  familia: "happy family together",
  casal: "happy couple sunset",
  casamento: "wedding couple celebration",
  cachorro: "happy dog golden retriever",
  gato: "cute cat",
  pet: "cute dog cat pet",
  pets: "cute pets dog cat",
  academia: "fitness gym workout",
  saude: "healthy lifestyle fitness",
  viagem: "travel destination landmark",
  viagens: "world travel destinations",
  paris: "Eiffel Tower Paris",
  londres: "Big Ben London",
  roma: "Colosseum Rome",
  grecia: "Santorini Greece",
  maldivas: "Maldives resort beach",
  suica: "Swiss Alps Switzerland",
  japao: "Tokyo Japan Mount Fuji",
  toquio: "Tokyo skyline Japan",
  dubai: "Dubai skyline Burj Khalifa",
  "nova york": "New York City skyline",
  "rio de janeiro": "Christ the Redeemer Rio de Janeiro",
  gramado: "Gramado Brazil",
  disney: "Magic Kingdom castle",
  barco: "luxury yacht ocean",
  iate: "luxury yacht sea",
  escritorio: "modern executive office",
  formatura: "university graduation celebration",
  meditacao: "meditation sunrise peace",
  pessoas: "happy smiling people",
  felizes: "happy people smiling",
  livros: "books library reading",
  cafe: "morning coffee aesthetic",
  carreira: "executive career success office",
  financas: "wealth finance investment",
  espiritualidade: "spirituality meditation sunrise peace",
  corrida: "morning running sunrise fitness",
  yoga: "yoga meditation wellness",
  chale: "mountain cabin chalet wood",
  piscina: "luxury swimming pool house",
  investimentos: "stock market finance wealth",
  relogio: "luxury wristwatch",
  musica: "music guitar piano studio",
  fotografia: "camera photography travel",
  trilha: "mountain hiking trail nature",
  trilhas: "forest mountain hiking trail",
  caminhada: "hiking trail nature landscape",
  trekking: "mountain trekking adventure",
  natureza: "scenic nature forest waterfall mountain",
  acampamento: "camping tent mountains stars",
  "familia na praia": "happy family beach sunset ocean",
  "criancas na praia": "happy kids children playing beach sand",
  criancas: "happy children playing smiling",
  filhos: "parents children happy family",
  "momentos felizes": "happy moments celebration smiling people",
  realizacoes: "achievement success celebration victory",
  realizacao: "achievement success dream come true",
  conquista: "success trophy celebration mountain top",
  conquistas: "achievement celebration success",
  felicidade: "happy joyful people smiling",
  piquenique: "family picnic park sunny",
  maratona: "marathon runner finish line victory",
  cachoeira: "beautiful waterfall tropical nature",
  "aurora boreal": "northern lights aurora borealis",
  floresta: "green forest sunlight trail"
};
var MULTI_WORD_PT_KEYS = Object.keys(PT_TO_EN_TERMS).filter((k) => k.includes(" ")).sort((a, b) => b.length - a.length);
function normalizeSearchText(str) {
  return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function translateVisionQueryToEnglish(rawQuery) {
  let norm = normalizeSearchText(rawQuery);
  if (!norm) return "";
  if (PT_TO_EN_TERMS[norm]) return PT_TO_EN_TERMS[norm];
  for (const phrase of MULTI_WORD_PT_KEYS) {
    if (norm.includes(phrase)) {
      norm = norm.split(phrase).join(PT_TO_EN_TERMS[phrase]);
    }
  }
  const words = norm.split(/\s+/).filter(Boolean);
  const mapped = words.map((w) => PT_TO_EN_TERMS[w] || w);
  return mapped.join(" ");
}
function searchCuratedVisionImages(query, category = "all") {
  const norm = normalizeSearchText(query);
  const tokens = norm ? norm.split(/\s+/).filter((t) => t.length >= 2) : [];
  const filteredByCategory = CURATED_VISION_IMAGES.filter(
    (img) => category === "all" || img.category === category
  );
  if (tokens.length === 0) return filteredByCategory;
  return filteredByCategory.map((img) => {
    const titleNorm = normalizeSearchText(img.title);
    const hay = normalizeSearchText(`${img.title} ${img.category} ${img.tags.join(" ")}`);
    const matchedCount = tokens.filter((tok) => hay.includes(tok)).length;
    if (matchedCount === 0) return null;
    let score = matchedCount * 10;
    if (matchedCount === tokens.length) score += 25;
    if (titleNorm.includes(norm)) score += 30;
    return { img, score };
  }).filter((entry) => entry !== null).sort((a, b) => b.score - a.score).map((entry) => entry.img);
}

// src/utils/dailyQuests.ts
var DAILY_CHEST_REWARD = {
  gold: 50,
  xp: 30
};
function getDailyQuestRewardKey(dateIso, questId) {
  return `quest:${dateIso}:${questId}`;
}
function getDailyChestRewardKey(dateIso) {
  return `quest_chest:${dateIso}`;
}
function evaluateDailyQuests(params) {
  const { dateIso, tasks, todayLog, todayJournal, rewardedKeys } = params;
  const rewardedSet = new Set(rewardedKeys);
  const activeTasks = getScheduledActiveTasksForDate(tasks, dateIso);
  const completedIds = new Set(todayLog?.completedTaskIds ?? []);
  const completedTaskCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
  const wakeStepsCount = new Set(
    (todayLog?.wakeStepsCompleted ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
  ).size;
  const routineDone = Boolean(todayLog?.routineCompleted) || activeTasks.length > 0 && completedTaskCount >= activeTasks.length;
  const stepTarget = Math.max(1, Math.min(2, activeTasks.length || 2));
  const stepProgress = Math.min(stepTarget, completedTaskCount);
  const hasJournalActivity = Boolean(
    todayJournal && (todayJournal.gratitude?.trim() || todayJournal.accomplishments?.trim() || todayJournal.dailySynopsis?.trim() || todayJournal.privateDiaryText?.trim() || (todayJournal.pagesRead ?? 0) > 0 || todayJournal.morningCheckIn?.completedAt)
  );
  const mindDone = hasJournalActivity || wakeStepsCount >= 3;
  const q1Key = getDailyQuestRewardKey(dateIso, "morning_steps");
  const q2Key = getDailyQuestRewardKey(dateIso, "mind_checkin");
  const q3Key = getDailyQuestRewardKey(dateIso, "full_protocol");
  const quests = [
    {
      id: "morning_steps",
      title: `Concluir ${stepTarget} ${stepTarget === 1 ? "etapa" : "etapas"} do Protocolo`,
      subtitle: "Comece quebrando a in\xE9rcia logo cedo",
      emoji: "\u26A1",
      tier: "easy",
      progress: stepProgress,
      target: stepTarget,
      completed: stepProgress >= stepTarget,
      claimed: rewardedSet.has(q1Key),
      rewardGold: 25,
      rewardXp: 15,
      rewardKey: q1Key
    },
    {
      id: "mind_checkin",
      title: "Di\xE1rio Express ou 3 passos de Igni\xE7\xE3o",
      subtitle: "Registre 1 gratid\xE3o/leitura ou ative seu despertar",
      emoji: "\u{1F9E0}",
      tier: "medium",
      progress: mindDone ? 1 : 0,
      target: 1,
      completed: mindDone,
      claimed: rewardedSet.has(q2Key),
      rewardGold: 40,
      rewardXp: 20,
      rewardKey: q2Key
    },
    {
      id: "full_protocol",
      title: "Fechar 100% da Rotina Matinal",
      subtitle: "Complete todas as tarefas ativas de hoje",
      emoji: "\u{1F451}",
      tier: "challenge",
      progress: routineDone ? 1 : 0,
      target: 1,
      completed: routineDone,
      claimed: rewardedSet.has(q3Key),
      rewardGold: 75,
      rewardXp: 40,
      rewardKey: q3Key
    }
  ];
  const claimedCount = quests.filter((q) => q.claimed).length;
  const chestRewardKey = getDailyChestRewardKey(dateIso);
  const chestClaimed = rewardedSet.has(chestRewardKey);
  const chestUnlocked = claimedCount === quests.length;
  return {
    date: dateIso,
    quests,
    claimedCount,
    totalCount: quests.length,
    chestRewardKey,
    chestRewardGold: DAILY_CHEST_REWARD.gold,
    chestRewardXp: DAILY_CHEST_REWARD.xp,
    chestUnlocked,
    chestClaimed
  };
}

// src/utils/companionEngine.ts
var WEEKDAY_LABELS = ["Domingo", "Segunda", "Ter\xE7a", "Quarta", "Quinta", "Sexta", "S\xE1bado"];
function computeWeeklyCorrelationMetrics(logs, journals) {
  const recentLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  const journalByDate = new Map(journals.map((j) => [j.date, j]));
  let completedDays = 0;
  let totalMinutesFocused = 0;
  let totalPagesRead = 0;
  const moodsWithRoutine = [];
  const moodsWithoutRoutine = [];
  let roughSleepDays = 0;
  const weekdayCompletions = /* @__PURE__ */ new Map();
  for (const log of recentLogs) {
    totalMinutesFocused += Number(log.minutesFocused ?? 0);
    totalPagesRead += Number(log.pagesReadToday ?? 0);
    const j = journalByDate.get(log.date);
    if (log.routineCompleted) {
      completedDays += 1;
      const d = /* @__PURE__ */ new Date(`${log.date}T12:00:00Z`);
      if (!Number.isNaN(d.getTime())) {
        const wd = d.getUTCDay();
        weekdayCompletions.set(wd, (weekdayCompletions.get(wd) ?? 0) + 1);
      }
      if (j && j.moodScore > 0) moodsWithRoutine.push(j.moodScore);
    } else if (j && j.moodScore > 0) {
      moodsWithoutRoutine.push(j.moodScore);
    }
    if (j?.morningCheckIn?.sleepQuality === "agitado") {
      roughSleepDays += 1;
    }
  }
  const avg = (arr) => arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;
  let bestWeekdayLabel = null;
  let bestCount = 0;
  for (const [wd, count] of weekdayCompletions.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestWeekdayLabel = WEEKDAY_LABELS[wd] ?? null;
    }
  }
  const daysAnalyzed = Math.max(recentLogs.length, 7);
  return {
    daysAnalyzed,
    completedDays,
    consistencyPct: Math.min(100, Math.round(completedDays / Math.min(daysAnalyzed, 7) * 100)),
    totalMinutesFocused,
    totalPagesRead,
    avgMoodWithRoutine: avg(moodsWithRoutine),
    avgMoodWithoutRoutine: avg(moodsWithoutRoutine),
    roughSleepDays,
    bestWeekdayLabel
  };
}

// src/utils/contactParser.ts
var MAX_CONTACT_LOOKUP_BATCH = 150;
var EMAIL_VALIDATION_REGEX = /^[^\s@<>"',;:()[\]]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/i;
function normalizeContactEmail(raw) {
  const cleaned = (raw || "").trim().replace(/^mailto:/i, "").toLowerCase();
  if (!cleaned || cleaned.length > 254 || !EMAIL_VALIDATION_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}
function deduplicateContacts(items, max = MAX_CONTACT_LOOKUP_BATCH) {
  const map = /* @__PURE__ */ new Map();
  for (const item of items) {
    const email = normalizeContactEmail(item.email);
    if (!email) continue;
    const cleanName = (item.name || "").trim().slice(0, 80);
    const existing = map.get(email);
    if (!existing) {
      map.set(email, cleanName ? { name: cleanName, email } : { email });
    } else if (!existing.name && cleanName) {
      map.set(email, { name: cleanName, email });
    }
    if (map.size >= max) break;
  }
  return Array.from(map.values());
}

// src/utils/passwordPolicy.ts
var COMMON_WEAK_PASSWORDS = /* @__PURE__ */ new Set([
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "00000000",
  "11111111",
  "22222222",
  "12312312",
  "12341234",
  "password",
  "password1",
  "password123",
  "passw0rd",
  "qwerty",
  "qwerty123",
  "qwertyui",
  "qwertyuiop",
  "asdfghjk",
  "zxcvbnm",
  "abc12345",
  "abcd1234",
  "admin123",
  "admin1234",
  "letmein1",
  "welcome1",
  "iloveyou",
  "mudar123",
  "trocar123",
  "senha123",
  "senha1234",
  "senhaforte",
  "minhasenha",
  "ruptura10",
  "ruptura123",
  "ritual10",
  "ritual123",
  "test1234"
]);
function isCommonOrWeakPassword(password) {
  const cleaned = password.trim().toLowerCase();
  if (!cleaned) return true;
  const alphaNum = cleaned.replace(/[^a-z0-9]/g, "");
  if (COMMON_WEAK_PASSWORDS.has(cleaned) || COMMON_WEAK_PASSWORDS.has(alphaNum)) {
    return true;
  }
  if (cleaned.length >= 6 && (new Set(cleaned).size <= 2 || /(.)\1{4,}/.test(cleaned))) {
    return true;
  }
  return false;
}
function evaluatePasswordPolicy(password, _context) {
  const value = typeof password === "string" ? password : "";
  const maxLengthOk = value.length <= 128;
  const minLength = value.length >= 8;
  const hasUppercase = /\p{Lu}/u.test(value);
  const hasLowercase = /\p{Ll}/u.test(value);
  const hasNumber = /\d/.test(value);
  const hasSpecial = /[^\p{L}\p{N}\p{Z}\p{C}]/u.test(value);
  const ctxEmail = _context?.email?.trim().toLowerCase();
  const ctxUser = _context?.username?.trim().toLowerCase();
  const valLower = value.trim().toLowerCase();
  const equalsIdentity = Boolean(ctxEmail && valLower === ctxEmail || ctxUser && valLower === ctxUser);
  const notCommonWeak = value.length > 0 && !isCommonOrWeakPassword(value) && !equalsIdentity;
  const checks = [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial];
  const score = checks.filter(Boolean).length;
  const isValid = maxLengthOk && minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial && notCommonWeak;
  let firstError = null;
  if (!maxLengthOk) {
    firstError = "A senha deve ter no m\xE1ximo 128 caracteres.";
  } else if (!minLength) {
    firstError = "A senha deve ter no m\xEDnimo 8 caracteres.";
  } else if (!hasUppercase) {
    firstError = "Inclua pelo menos 1 letra mai\xFAscula na senha.";
  } else if (!hasLowercase) {
    firstError = "Inclua pelo menos 1 letra min\xFAscula na senha.";
  } else if (!hasNumber) {
    firstError = "Inclua pelo menos 1 n\xFAmero na senha.";
  } else if (!hasSpecial) {
    firstError = "Inclua pelo menos 1 caractere especial (ex.: !@#$%&*).";
  } else if (!notCommonWeak) {
    firstError = "Esta senha \xE9 muito comum. Escolha outra combina\xE7\xE3o.";
  }
  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    notCommonWeak,
    score,
    isValid,
    firstError
  };
}

// server.ts
initDatabase();
function resolveVapidConfig() {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const rawSubject = process.env.VAPID_SUBJECT?.trim() || "mailto:admin@ruptura.app";
  const subject = rawSubject.startsWith("mailto:") || rawSubject.startsWith("https://") ? rawSubject : `mailto:${rawSubject}`;
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject };
  }
  if (process.env.NODE_ENV === "production") {
    console.error(
      "[WebPush][CRITICAL] VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY ausentes em produ\xE7\xE3o! Chaves geradas em SQLite ef\xEAmero ser\xE3o perdidas no pr\xF3ximo restart."
    );
  }
  let cachedGenerated = null;
  const ensureGenerated = () => {
    if (!cachedGenerated) {
      cachedGenerated = webpush.generateVAPIDKeys();
    }
    return cachedGenerated;
  };
  const publicKey = getOrCreateAppSetting("vapid_public_key", () => ensureGenerated().publicKey);
  const privateKey = getOrCreateAppSetting("vapid_private_key", () => ensureGenerated().privateKey);
  return { publicKey, privateKey, subject };
}
var vapidConfig = resolveVapidConfig();
var vapidReady = false;
try {
  webpush.setVapidDetails(vapidConfig.subject, vapidConfig.publicKey, vapidConfig.privateKey);
  vapidReady = true;
} catch (err) {
  console.error("[WebPush] Falha ao configurar chaves VAPID:", err);
}
var app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
function asyncHandler(fn) {
  return (req, res, next) => {
    try {
      Promise.resolve(fn(req, res, next)).catch(next);
    } catch (err) {
      next(err);
    }
  };
}
for (const method of ["get", "post", "patch", "put", "delete"]) {
  const original = app[method].bind(app);
  app[method] = (pathArg, ...handlers) => {
    if (method === "get" && handlers.length === 0) {
      return original(pathArg);
    }
    const wrapped = handlers.map(
      (h) => typeof h === "function" && h.length < 4 ? asyncHandler(h) : h
    );
    return original(pathArg, ...wrapped);
  };
}
var CAPACITOR_NATIVE_ORIGINS = new Set(
  process.env.NODE_ENV === "production" ? ["https://localhost", "capacitor://localhost"] : ["https://localhost", "http://localhost", "capacitor://localhost"]
);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isAdminPath = req.path.startsWith("/api/admin");
  if (origin && CAPACITOR_NATIVE_ORIGINS.has(origin) && !isAdminPath) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
        "connect-src 'self' https: wss:",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
        "base-uri 'self'"
      ].join("; ")
    );
  }
  next();
});
app.use(express.json({ limit: "2mb" }));
var ALLOWED_SAVER_TYPES = /* @__PURE__ */ new Set([
  "SILENCE",
  "AFFIRMATIONS",
  "VISUALIZATION",
  "EXERCISE",
  "READING",
  "SCRIBING",
  "CUSTOM"
]);
var ALLOWED_FIEE = /* @__PURE__ */ new Set(["FISICA", "INTELECTUAL", "EMOCIONAL", "ESPIRITUAL"]);
var ALLOWED_LIFE_AREAS = /* @__PURE__ */ new Set([
  "SAUDE",
  "FINANCAS",
  "CARREIRA",
  "RELACIONAMENTOS",
  "MENTALIDADE",
  "ESPIRITUALIDADE"
]);
var ALLOWED_PRIORITIES = /* @__PURE__ */ new Set(["essencial", "alta", "media"]);
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function sanitizeIsoDate(raw) {
  if (typeof raw === "string" && ISO_DATE_RE.test(raw.trim())) {
    return raw.trim();
  }
  return getLocalIsoDate();
}
function isWithinRewardDateWindow(isoDate) {
  const parsedMs = Date.parse(`${isoDate}T12:00:00Z`);
  if (!Number.isFinite(parsedMs)) return false;
  return Math.abs(parsedMs - Date.now()) <= 48 * 60 * 6e4;
}
function recordCareLogAndSync(params) {
  const saved = recordCareNotificationLog(params);
  if (isValidUuid(params.userId)) {
    void syncRecordToSupabase("ai_care_log", {
      id: saved.id,
      user_id: params.userId,
      trigger_type: params.triggerType,
      event_key: params.eventKey,
      title: params.title,
      body: params.body,
      source: params.source,
      created_at: saved.createdAt
    });
  }
}
var lastActiveSyncMap = /* @__PURE__ */ new Map();
function syncLastActiveThrottled(userId, preferences) {
  if (!isValidUuid(userId)) return;
  const now = Date.now();
  const prev = lastActiveSyncMap.get(userId) ?? 0;
  if (now - prev < 15 * 6e4) return;
  lastActiveSyncMap.set(userId, now);
  if (lastActiveSyncMap.size > 2e3) {
    const oldest = lastActiveSyncMap.keys().next().value;
    if (oldest) lastActiveSyncMap.delete(oldest);
  }
  void syncRecordToSupabase("profiles", {
    id: userId,
    preferences,
    updated_at: new Date(now).toISOString()
  });
}
var inviteCodeLimiter = createRateLimiter({ windowMs: 10 * 60 * 1e3, maxRequests: 12 });
var feedbackRateLimiter = createRateLimiter({ windowMs: 10 * 60 * 1e3, maxRequests: 5 });
var challengeProgressLimiter = createRateLimiter({ windowMs: 10 * 60 * 1e3, maxRequests: 25 });
function resolveServerBuildId() {
  if (process.env.RENDER_GIT_COMMIT) {
    return process.env.RENDER_GIT_COMMIT.slice(0, 7);
  }
  if (process.env.APP_BUILD_ID) {
    return process.env.APP_BUILD_ID.trim().slice(0, 32);
  }
  try {
    const metaPath = path2.resolve(process.cwd(), "dist", "build-meta.json");
    if (fs2.existsSync(metaPath)) {
      const parsed = JSON.parse(fs2.readFileSync(metaPath, "utf-8"));
      if (parsed.buildId && typeof parsed.buildId === "string" && parsed.buildId.trim()) {
        return parsed.buildId.trim().slice(0, 32);
      }
    }
  } catch {
  }
  return "v10-stable";
}
var SERVER_BUILD_ID = resolveServerBuildId();
var latencyWindow = [];
var totalHttpRequests = 0;
var totalHttpErrors = 0;
var lastLatencyMs = 1;
function logSystemEvent(params) {
  const entry = insertSystemLog(params);
  if (params.persistRemote || params.level === "ERROR" || params.level === "ADMIN" || params.level === "DEPLOY") {
    void syncRecordToSupabase("system_logs", {
      id: entry.id,
      level: entry.level,
      method: entry.method,
      path: entry.path,
      status_code: entry.statusCode,
      latency_ms: entry.latencyMs,
      user_id: entry.userId && isValidUuid(entry.userId) ? entry.userId : null,
      message: entry.message,
      meta: entry.meta,
      created_at: entry.createdAt
    });
  }
}
app.use((req, res, next) => {
  if (!req.originalUrl.startsWith("/api")) {
    next();
    return;
  }
  const startHr = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startHr) / 1e6));
    const status = res.statusCode;
    const isSilentCheck = status < 400 && (req.originalUrl.startsWith("/api/health") || req.originalUrl.startsWith("/api/ping") || req.originalUrl.startsWith("/api/cron/keep-alive") || req.originalUrl.startsWith("/api/admin/overview"));
    if (!isSilentCheck) {
      totalHttpRequests += 1;
      lastLatencyMs = durationMs;
      latencyWindow.push(durationMs);
      if (latencyWindow.length > 300) {
        latencyWindow.shift();
      }
    }
    if (status >= 400) {
      totalHttpErrors += 1;
    }
    if (!isSilentCheck) {
      const authedReq = req;
      const level = status >= 500 ? "ERROR" : status >= 400 ? "WARN" : req.originalUrl.startsWith("/api/admin") ? "ADMIN" : req.originalUrl.startsWith("/api/auth") ? "AUTH" : "INFO";
      logSystemEvent({
        level,
        method: req.method,
        path: req.originalUrl.split("?")[0],
        statusCode: status,
        latencyMs: durationMs,
        userId: authedReq.userId ?? null,
        message: `${req.method} ${req.originalUrl.split("?")[0]} -> ${status} (${durationMs}ms)`
      });
    }
  });
  next();
});
var authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxRequests: 25
});
function rateLimitAuth(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const result = authRateLimiter.check(`auth:${ip}`);
  if (!result.allowed) {
    res.setHeader("Retry-After", String(result.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas tentativas de acesso. Aguarde ${result.retryAfterSeconds}s e tente novamente.`
    });
    return;
  }
  next();
}
var server = http.createServer(app);
var wss = new WebSocketServer({ server, path: "/ws", maxPayload: 64 * 1024 });
var PUBLIC_WS_EVENT_TYPES = /* @__PURE__ */ new Set(["presence:count", "app:update-available"]);
var recentLocalWriteByUser = /* @__PURE__ */ new Map();
function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
function markLocalUserWrite(userId) {
  if (!userId) return;
  recentLocalWriteByUser.set(userId, Date.now());
  if (recentLocalWriteByUser.size > 1e3) {
    const cutoff = Date.now() - 6e4;
    for (const [k, ts] of recentLocalWriteByUser.entries()) {
      if (ts < cutoff) recentLocalWriteByUser.delete(k);
    }
  }
}
function savePregeneratedAndSync(params) {
  savePregeneratedAiMessage(params);
  void syncRecordToSupabase(
    "ai_pregenerated_queue",
    {
      cache_key: params.cacheKey,
      user_id: params.userId,
      trigger_type: params.triggerType,
      title: params.title,
      body: params.body,
      angry_phrase: params.angryPhrase ?? "",
      source: params.source,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    },
    "cache_key"
  );
}
function broadcastWs(payload) {
  const serialized = JSON.stringify(payload);
  const isPublicEvent = PUBLIC_WS_EVENT_TYPES.has(String(payload.type || ""));
  for (const client of wss.clients) {
    const hb = client;
    if (hb.readyState === WebSocket.OPEN && (isPublicEvent || Boolean(hb.userId))) {
      try {
        hb.send(serialized);
      } catch {
      }
    }
  }
}
function broadcastToUser(userId, payload) {
  if (!userId) return;
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    const hb = client;
    if (hb.readyState === WebSocket.OPEN && hb.userId === userId) {
      try {
        hb.send(serialized);
      } catch {
      }
    }
  }
}
function broadcastToUsers(userIds, payload) {
  const targetSet = new Set(userIds);
  if (targetSet.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    const hb = client;
    if (hb.readyState === WebSocket.OPEN && hb.userId && targetSet.has(hb.userId)) {
      try {
        hb.send(serialized);
      } catch {
      }
    }
  }
}
function broadcastGroupUpdate(groupId) {
  if (!groupId) {
    broadcastWs({ type: "group:updated" });
    return;
  }
  const info = getGroupVisibilityAndMembers(groupId);
  if (info && info.visibility === "private") {
    broadcastToUsers(info.memberIds, { type: "group:updated", groupId });
    return;
  }
  broadcastWs({ type: "group:updated", groupId });
}
async function notifyUserInAppAndPush(params) {
  if (!params.targetUserId) return;
  if (params.alarmId) {
    broadcastToUser(params.targetUserId, {
      type: "alarm:trigger",
      alarmId: params.alarmId,
      title: params.title,
      body: params.body,
      angryPhrase: params.angryPhrase || params.body
    });
  } else {
    broadcastToUser(params.targetUserId, {
      type: "social:notification",
      notification: {
        id: crypto4.randomUUID(),
        title: params.title,
        body: params.body,
        category: params.category,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        alarmId: params.alarmId
      }
    });
  }
  const subs = getUserPushSubscriptions(params.targetUserId);
  if (!vapidReady || subs.length === 0) return;
  const pushPayload = JSON.stringify({
    title: params.title,
    body: params.body,
    url: params.alarmId ? `/?alarmId=${encodeURIComponent(params.alarmId)}&snooze=1` : "/",
    tag: params.tag || `ruptura-${params.category}-${Date.now()}`,
    alarmId: params.alarmId || null,
    angryPhrase: params.angryPhrase || null,
    soundPreset: params.soundPreset || "brisa_suave"
  });
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          pushPayload,
          { timeout: 8e3 }
        );
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          deletePushSubscriptionByEndpoint(sub.endpoint);
          void deleteRecordFromSupabase("push_subscriptions", { endpoint: sub.endpoint });
        }
      }
    })
  );
}
function buildStreakPartnerMorningMessages(senderName, partnerName, streakDays) {
  const safeStreak = Math.max(1, Math.round(streakDays || 1));
  const variant = (safeStreak - 1) % 4;
  switch (variant) {
    case 0:
      return {
        title: `\u{1F525} ${senderName} j\xE1 venceu o dia!`,
        body: `Ei, ${partnerName}! J\xE1 venci o meu dia \u2014 bora manter nossa ofensiva firme e cumprir nossos objetivos hoje!`
      };
    case 1:
      return {
        title: `\u{1F305} Guia Matinal conclu\xEDdo por ${senderName}!`,
        body: `${partnerName}, acabei de finalizar o meu Guia Matinal! Sua vez de entrar em a\xE7\xE3o para protegermos nossa ofensiva e conquistar o dia!`
      };
    case 2:
      return {
        title: `\u{1F4AA} Miss\xE3o matinal cumprida (${safeStreak} dias)!`,
        body: `Bora pra cima, ${partnerName}! J\xE1 garanti a minha parte da nossa ofensiva de hoje \u2014 vamos juntos rumo aos nossos objetivos!`
      };
    default:
      return {
        title: `\u{1F3C6} Chama da ofensiva acesa por ${senderName}!`,
        body: `Ei, ${partnerName}, j\xE1 venci minha manh\xE3 por aqui! Agora s\xF3 falta voc\xEA para mantermos nossa sequ\xEAncia invicta hoje!`
      };
  }
}
function notifyStreakPartnersOnMorningComplete(actorUserId, targetDate) {
  const actorRow = db.prepare("SELECT full_name, streak FROM users WHERE id = ?").get(actorUserId);
  if (!actorRow) return;
  const actorStreak = Math.max(0, Number(actorRow.streak ?? 0));
  const senderName = String(actorRow.full_name || "Seu parceiro").split(" ")[0];
  const mutualRows = actorStreak >= 1 ? db.prepare(
    `SELECT u.id, u.full_name, u.streak
             FROM user_follows f1
             INNER JOIN user_follows f2
               ON f2.follower_id = f1.following_id
              AND f2.following_id = f1.follower_id
             INNER JOIN users u ON u.id = f1.following_id
             WHERE f1.follower_id = ?
               AND u.id <> ?
               AND u.streak >= 1
             ORDER BY u.streak DESC
             LIMIT 25`
  ).all(actorUserId, actorUserId) : [];
  const pactRows = db.prepare(
    `SELECT DISTINCT u.id, u.full_name, u.streak
       FROM challenge_participants cp_me
       INNER JOIN community_challenges c
         ON c.id = cp_me.challenge_id
        AND (
          c.challenge_type = 'morning_pact_1v1'
          OR (c.challenge_type = 'streak_squad' AND c.group_id IS NOT NULL)
        )
        AND (c.target_date = '' OR c.target_date >= ?)
       INNER JOIN challenge_participants cp_other
         ON cp_other.challenge_id = cp_me.challenge_id
        AND cp_other.user_id <> cp_me.user_id
       INNER JOIN users u ON u.id = cp_other.user_id
       WHERE cp_me.user_id = ?
       LIMIT 25`
  ).all(targetDate, actorUserId);
  const partnersMap = /* @__PURE__ */ new Map();
  for (const row of [...mutualRows, ...pactRows]) {
    if (row.id && row.id !== actorUserId && !partnersMap.has(row.id)) {
      partnersMap.set(row.id, row);
    }
  }
  if (partnersMap.size === 0) return;
  for (const partner of partnersMap.values()) {
    const dedupKey = `partner-streak-morning:${actorUserId}:${targetDate}`;
    if (hasCareNotificationSentRecently(partner.id, dedupKey, 20 * 60)) continue;
    const partnerName = String(partner.full_name || "Amigo").split(" ")[0];
    const sharedDays = Math.max(1, Math.min(actorStreak || 1, Number(partner.streak ?? 0) || actorStreak || 1));
    const msg = buildStreakPartnerMorningMessages(senderName, partnerName, sharedDays);
    recordCareLogAndSync({
      userId: partner.id,
      triggerType: "partner_streak_nudge",
      eventKey: dedupKey,
      title: msg.title,
      body: msg.body,
      source: "fallback"
    });
    void notifyUserInAppAndPush({
      targetUserId: partner.id,
      title: msg.title,
      body: msg.body,
      category: "social",
      tag: `ruptura-streak-partner-${actorUserId}-${targetDate}`
    });
  }
}
function notifyFollowersOfUser(actorUserId, title, body, category = "social") {
  const followerRows = db.prepare(
    "SELECT follower_id FROM user_follows WHERE following_id = ? ORDER BY created_at DESC LIMIT 200"
  ).all(actorUserId);
  const targets = followerRows.map((r) => r.follower_id).filter((id) => Boolean(id && id !== actorUserId));
  if (targets.length === 0) return;
  void (async () => {
    const BATCH_SIZE = 15;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(
          (targetUserId) => notifyUserInAppAndPush({
            targetUserId,
            title,
            body,
            category
          })
        )
      );
    }
  })();
}
var MAX_WS_CONNECTIONS_PER_IP = 20;
var wsConnectionsByIp = /* @__PURE__ */ new Map();
var presenceBroadcastTimer = null;
function schedulePresenceBroadcast() {
  if (presenceBroadcastTimer) return;
  presenceBroadcastTimer = setTimeout(() => {
    presenceBroadcastTimer = null;
    broadcastWs({ type: "presence:count", onlineCount: wss.clients.size });
  }, 500);
  presenceBroadcastTimer.unref?.();
}
function authenticateWsToken(token) {
  const payload = verifySessionToken(token);
  if (!payload?.userId) return null;
  const currentVersion = getUserTokenVersion(payload.userId);
  const tokenVer = typeof payload.v === "number" ? payload.v : 0;
  if (tokenVer < currentVersion) return null;
  return payload.userId;
}
wss.on("connection", (socket, req) => {
  if (process.env.NODE_ENV === "production" && req.headers.origin) {
    const allowedOrigins = new Set(CAPACITOR_NATIVE_ORIGINS);
    for (const candidate of [process.env.APP_URL, process.env.RENDER_EXTERNAL_URL]) {
      if (candidate) {
        try {
          allowedOrigins.add(new URL(candidate).origin);
        } catch {
        }
      }
    }
    const hostHeader = req.headers.host;
    if (hostHeader) {
      allowedOrigins.add(`https://${hostHeader}`);
      allowedOrigins.add(`http://${hostHeader}`);
    }
    if (allowedOrigins.size > 0 && !allowedOrigins.has(req.headers.origin)) {
      socket.close(1008, "Origin not allowed");
      return;
    }
  }
  const forwardedFor = req.headers["x-forwarded-for"];
  const clientIp = (typeof forwardedFor === "string" ? forwardedFor.split(",")[0]?.trim() : "") || req.socket.remoteAddress || "unknown";
  const currentIpCount = wsConnectionsByIp.get(clientIp) ?? 0;
  if (currentIpCount >= MAX_WS_CONNECTIONS_PER_IP) {
    socket.close(1008, "Too many connections");
    return;
  }
  wsConnectionsByIp.set(clientIp, currentIpCount + 1);
  socket.isAlive = true;
  try {
    const token = extractTokenFromRequest(req);
    const authedUserId = authenticateWsToken(token);
    if (authedUserId) {
      socket.userId = authedUserId;
    }
  } catch {
  }
  socket.on("message", (rawData) => {
    if (socket.userId) return;
    try {
      const text = typeof rawData === "string" ? rawData : rawData.toString("utf8");
      if (text.length > 2048) return;
      const msg = JSON.parse(text);
      if (msg?.type === "auth" && typeof msg.token === "string") {
        const authedUserId = authenticateWsToken(msg.token.trim());
        if (authedUserId) {
          socket.userId = authedUserId;
        }
      }
    } catch {
    }
  });
  socket.on("pong", () => {
    socket.isAlive = true;
  });
  schedulePresenceBroadcast();
  socket.on("close", () => {
    const remaining = (wsConnectionsByIp.get(clientIp) ?? 1) - 1;
    if (remaining <= 0) {
      wsConnectionsByIp.delete(clientIp);
    } else {
      wsConnectionsByIp.set(clientIp, remaining);
    }
    schedulePresenceBroadcast();
  });
});
var wsHeartbeatInterval = setInterval(() => {
  for (const client of wss.clients) {
    const hbClient = client;
    if (hbClient.isAlive === false) {
      hbClient.terminate();
      continue;
    }
    hbClient.isAlive = false;
    hbClient.ping();
  }
}, 25e3);
wsHeartbeatInterval.unref?.();
wss.on("close", () => {
  clearInterval(wsHeartbeatInterval);
});
var lastCommunitySyncAt = 0;
var inflightCommunitySync = null;
async function syncCommunityFromSupabase(force = false) {
  if (!isSupabaseConfigured()) return;
  const now = Date.now();
  if (!force && now - lastCommunitySyncAt < 5e3) {
    return;
  }
  if (inflightCommunitySync) {
    return inflightCommunitySync;
  }
  inflightCommunitySync = (async () => {
    try {
      const snapshot = await fetchCommunitySnapshotFromSupabase();
      if (snapshot) {
        mergeCommunitySnapshotIntoSqlite(snapshot);
        lastCommunitySyncAt = Date.now();
      }
      const socialComp = await fetchLeaguesAndPactsFromSupabase();
      if (socialComp) {
        mergeLeaguesAndPactsIntoSqlite(socialComp);
      }
    } finally {
      inflightCommunitySync = null;
    }
  })();
  return inflightCommunitySync;
}
function setAuthCookie(res, token) {
  res.cookie("ruptura_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 1e3 * 60 * 60 * 24 * 30
  });
}
async function requireAuth(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: "Sess\xE3o expirada ou n\xE3o autenticada." });
      return;
    }
    let userExists = db.prepare("SELECT id FROM users WHERE id = ?").get(payload.userId);
    if (!userExists && isSupabaseConfigured() && isValidUuid(payload.userId)) {
      const hydrated = await hydrateUserFromSupabaseById(payload.userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
        userExists = { id: hydrated.uid };
      }
    }
    if (!userExists) {
      res.status(401).json({ error: "Usu\xE1rio n\xE3o encontrado." });
      return;
    }
    const currentTokenVersion = getUserTokenVersion(payload.userId);
    const payloadVersion = typeof payload.v === "number" ? payload.v : 0;
    if (payloadVersion < currentTokenVersion) {
      res.status(401).json({ error: "Sess\xE3o encerrada ap\xF3s altera\xE7\xE3o de seguran\xE7a. Entre novamente." });
      return;
    }
    req.userId = payload.userId;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    res.status(500).json({ error: "Erro ao validar sess\xE3o." });
  }
}
function recomputeUserConsistencyStats(userId, referenceDate) {
  const completedRows = db.prepare("SELECT log_date FROM daily_logs WHERE user_id = ? AND routine_completed = 1 ORDER BY log_date DESC").all(userId);
  const completedSet = new Set(completedRows.map((r) => r.log_date));
  const totalCompletedDays = completedSet.size;
  const subRow = db.prepare("SELECT timezone_offset_minutes FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1").get(userId);
  const tzOffset = Number.isFinite(Number(subRow?.timezone_offset_minutes)) ? Number(subRow?.timezone_offset_minutes) : 180;
  const serverLocalToday = computeLocalTimeAtOffset(/* @__PURE__ */ new Date(), tzOffset).isoDate;
  let validRef = serverLocalToday;
  if (typeof referenceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    const diffDays = Math.abs(
      (Date.parse(`${referenceDate}T12:00:00Z`) - Date.parse(`${serverLocalToday}T12:00:00Z`)) / 864e5
    );
    if (Number.isFinite(diffDays) && diffDays <= 1) {
      validRef = referenceDate;
    }
  }
  const anchorDate = /* @__PURE__ */ new Date(`${validRef}T12:00:00`);
  const today = getLocalIsoDate(anchorDate);
  const yesterdayDt = new Date(anchorDate);
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);
  const yesterday = getLocalIsoDate(yesterdayDt);
  const userPrefRow = db.prepare("SELECT best_streak, preferences_json, xp, total_completed_days FROM users WHERE id = ?").get(userId);
  let parsedPrefs = {};
  try {
    parsedPrefs = userPrefRow?.preferences_json ? JSON.parse(userPrefRow.preferences_json) : {};
  } catch {
    parsedPrefs = {};
  }
  const wallet = normalizeGoldWallet(
    parsedPrefs.goldWallet,
    {
      xp: Number(userPrefRow?.xp ?? 0),
      totalCompletedDays
    }
  );
  const frozenSet = new Set(wallet.streakFreezeUsedDates ?? []);
  let freezeConsumed = false;
  const dayBeforeYesterdayDt = new Date(yesterdayDt);
  dayBeforeYesterdayDt.setDate(dayBeforeYesterdayDt.getDate() - 1);
  const dayBeforeYesterday = getLocalIsoDate(dayBeforeYesterdayDt);
  if (!completedSet.has(yesterday) && !frozenSet.has(yesterday) && completedSet.has(dayBeforeYesterday) && (wallet.streakFreezeCount ?? 0) > 0) {
    frozenSet.add(yesterday);
    wallet.streakFreezeCount = Math.max(0, (wallet.streakFreezeCount ?? 0) - 1);
    wallet.streakFreezeUsedDates = Array.from(frozenSet).slice(-60);
    freezeConsumed = true;
  }
  let streak = 0;
  let cursor = null;
  if (completedSet.has(today)) {
    cursor = new Date(anchorDate);
  } else if (completedSet.has(yesterday) || frozenSet.has(yesterday)) {
    cursor = yesterdayDt;
  }
  while (cursor) {
    const iso = getLocalIsoDate(cursor);
    if (completedSet.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (frozenSet.has(iso)) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  let nextPrefsToSync = null;
  if (freezeConsumed) {
    const nextPrefs = { ...parsedPrefs, goldWallet: wallet };
    nextPrefsToSync = nextPrefs;
    markLocalUserWrite(userId);
    db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(
      JSON.stringify(nextPrefs),
      userId
    );
  }
  const userRow = userPrefRow;
  const bestStreak = Math.max(Number(userRow?.best_streak ?? 0), streak, totalCompletedDays > 0 ? 1 : 0);
  const pagesFromJournals = db.prepare("SELECT COALESCE(SUM(pages_read), 0) as p FROM journal_entries WHERE user_id = ?").get(userId);
  const pagesFromLogs = db.prepare("SELECT COALESCE(SUM(pages_read_today), 0) as p FROM daily_logs WHERE user_id = ?").get(userId);
  const journalCountRow = db.prepare("SELECT COUNT(*) as c FROM journal_entries WHERE user_id = ?").get(userId);
  const totalPagesRead = Math.max(Number(pagesFromJournals.p ?? 0), Number(pagesFromLogs.p ?? 0));
  db.prepare(`
    UPDATE users
    SET streak = ?, best_streak = ?, total_completed_days = ?, total_pages_read = ?, total_journal_entries = ?
    WHERE id = ?
  `).run(
    streak,
    bestStreak,
    totalCompletedDays,
    totalPagesRead,
    Number(journalCountRow.c ?? 0),
    userId
  );
  const statsRow = db.prepare("SELECT xp FROM users WHERE id = ?").get(userId);
  void syncRecordToSupabase("profiles", {
    id: userId,
    xp: Number(statsRow?.xp ?? 0),
    streak,
    best_streak: bestStreak,
    total_completed_days: totalCompletedDays,
    total_pages_read: totalPagesRead,
    total_journal_entries: Number(journalCountRow.c ?? 0),
    ...nextPrefsToSync ? { preferences: nextPrefsToSync } : {},
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
}
function refreshUserStreakIfStale(userId) {
  const row = db.prepare("SELECT streak, best_streak, preferences_json, xp, total_completed_days FROM users WHERE id = ?").get(userId);
  if (!row) return;
  const completedRows = db.prepare("SELECT log_date FROM daily_logs WHERE user_id = ? AND routine_completed = 1").all(userId);
  const completedSet = new Set(completedRows.map((r) => r.log_date));
  let parsedPrefs = {};
  try {
    parsedPrefs = row.preferences_json ? JSON.parse(row.preferences_json) : {};
  } catch {
    parsedPrefs = {};
  }
  const wallet = normalizeGoldWallet(
    parsedPrefs.goldWallet,
    {
      xp: Number(row.xp ?? 0),
      totalCompletedDays: completedSet.size
    }
  );
  const frozenSet = new Set(wallet.streakFreezeUsedDates ?? []);
  const tzRow = db.prepare("SELECT timezone_offset_minutes FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1").get(userId);
  const tzOffset = typeof tzRow?.timezone_offset_minutes === "number" ? tzRow.timezone_offset_minutes : 180;
  const { isoDate: today } = computeLocalTimeAtOffset(/* @__PURE__ */ new Date(), tzOffset);
  const anchorDate = /* @__PURE__ */ new Date(`${today}T12:00:00Z`);
  const yesterdayDt = new Date(anchorDate);
  yesterdayDt.setUTCDate(yesterdayDt.getUTCDate() - 1);
  const yesterday = yesterdayDt.toISOString().slice(0, 10);
  const dayBeforeDt = new Date(yesterdayDt);
  dayBeforeDt.setUTCDate(dayBeforeDt.getUTCDate() - 1);
  const dayBefore = dayBeforeDt.toISOString().slice(0, 10);
  if (!completedSet.has(yesterday) && !frozenSet.has(yesterday) && completedSet.has(dayBefore) && (wallet.streakFreezeCount ?? 0) > 0) {
    recomputeUserConsistencyStats(userId, today);
    return;
  }
  let computedStreak = 0;
  let cursor = null;
  if (completedSet.has(today)) {
    cursor = new Date(anchorDate);
  } else if (completedSet.has(yesterday) || frozenSet.has(yesterday)) {
    cursor = yesterdayDt;
  }
  while (cursor) {
    const iso = cursor.toISOString().slice(0, 10);
    if (completedSet.has(iso)) {
      computedStreak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else if (frozenSet.has(iso)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }
  if (Number(row.streak ?? 0) !== computedStreak) {
    recomputeUserConsistencyStats(userId, today);
  }
}
function grantUserGold(userId, awards) {
  if (awards.length === 0) return 0;
  const row = db.prepare("SELECT xp, total_completed_days, preferences_json FROM users WHERE id = ?").get(userId);
  if (!row) return 0;
  const rawPrefs = {
    ...DEFAULT_PREFERENCES,
    ...JSON.parse(String(row.preferences_json || "{}"))
  };
  let wallet = normalizeGoldWallet(rawPrefs.goldWallet, {
    xp: Number(row.xp ?? 0),
    totalCompletedDays: Number(row.total_completed_days ?? 0)
  });
  let totalAwarded = 0;
  for (const item of awards) {
    const res = awardGoldOnce(wallet, item.key, item.amount);
    wallet = res.wallet;
    totalAwarded += res.awarded;
  }
  if (totalAwarded > 0 || !rawPrefs.goldWallet?.initialized) {
    markLocalUserWrite(userId);
    const nextPrefs = {
      ...rawPrefs,
      goldWallet: wallet
    };
    db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(
      JSON.stringify(nextPrefs),
      userId
    );
    void syncRecordToSupabase("profiles", {
      id: userId,
      preferences: nextPrefs,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  return totalAwarded;
}
function awardMedalsAndNotify(userId, allowAutoShare) {
  const newMedals = syncUserMedals(userId);
  if (newMedals.length > 0) {
    const unlockedIso = (/* @__PURE__ */ new Date()).toISOString();
    const medalGoldAwards = [];
    for (const code of newMedals) {
      void syncRecordToSupabase(
        "user_medals",
        { user_id: userId, medal_code: code, unlocked_at: unlockedIso },
        "user_id,medal_code"
      );
      const medalInfo = MEDAL_CATALOG.find((m) => m.code === code);
      const tierGold = medalInfo?.tier === "platina" ? GOLD_REWARDS.MEDAL_PLATINUM : medalInfo?.tier === "ouro" ? GOLD_REWARDS.MEDAL_GOLD : medalInfo?.tier === "prata" ? GOLD_REWARDS.MEDAL_SILVER : GOLD_REWARDS.MEDAL_BRONZE;
      medalGoldAwards.push({ key: `medal:${code}`, amount: tierGold });
    }
    grantUserGold(userId, medalGoldAwards);
  }
  if (newMedals.length > 0 && allowAutoShare) {
    for (const code of newMedals) {
      const medalInfo = MEDAL_CATALOG.find((m) => m.code === code);
      if (!medalInfo) continue;
      const postId = crypto4.randomUUID();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const title = `Conquistou a medalha ${medalInfo.title}`;
      const message = medalInfo.description;
      const badgeLabel = `Medalha \xB7 ${medalInfo.tier.toUpperCase()}`;
      db.prepare(
        "INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(postId, userId, "medal_unlocked", title, message, badgeLabel, nowIso);
      void syncRecordToSupabase("community_posts", {
        id: postId,
        user_id: userId,
        post_type: "medal_unlocked",
        title,
        message,
        badge_label: badgeLabel,
        created_at: nowIso
      });
      const post = getCommunityFeed(userId).find((p) => p.id === postId);
      if (post) {
        broadcastWs({ type: "feed:new", post });
      }
    }
  }
  return newMedals;
}
function autoAdvanceUserChallenges(userId, challengeTypes, delta) {
  if (delta === 0 || !Number.isFinite(delta) || challengeTypes.length === 0) return;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const placeholders = challengeTypes.map(() => "?").join(", ");
  const rows = db.prepare(`
      SELECT cp.challenge_id, cp.contribution_value, cp.joined_at
      FROM challenge_participants cp
      JOIN community_challenges cc ON cc.id = cp.challenge_id
      WHERE cp.user_id = ? AND cc.challenge_type IN (${placeholders})
    `).all(userId, ...challengeTypes);
  for (const r of rows) {
    const nextVal = Math.max(0, Number(r.contribution_value ?? 0) + delta);
    db.prepare(
      "UPDATE challenge_participants SET contribution_value = ?, updated_at = ? WHERE challenge_id = ? AND user_id = ?"
    ).run(nextVal, nowIso, r.challenge_id, userId);
    void syncRecordToSupabase(
      "challenge_participants",
      {
        challenge_id: r.challenge_id,
        user_id: userId,
        contribution_value: nextVal,
        joined_at: r.joined_at || nowIso,
        updated_at: nowIso
      },
      "challenge_id,user_id"
    );
  }
}
function handleKeepAlive(_req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  let sqliteOk = false;
  try {
    const row = db.prepare("SELECT 1 as ok").get();
    sqliteOk = row?.ok === 1;
  } catch {
    sqliteOk = false;
  }
  res.status(200).json({
    status: "ok",
    alive: true,
    service: "ruptura-ritual-matinal",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024 * 10) / 10,
    sqliteOk,
    onlineClients: wss.clients.size,
    supabaseConfigured: isSupabaseConfigured()
  });
}
var remoteApkCheckCache = {
  checkedAt: 0,
  available: false,
  url: ""
};
app.get("/api/downloads/android-apk", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const remoteUrl = (process.env.ANDROID_APK_DOWNLOAD_URL || "").trim() || "https://github.com/MarcioPereira001/Ruptura-App/releases/latest/download/Ruptura-Android.apk";
  if (Date.now() - remoteApkCheckCache.checkedAt > 6e4 || remoteApkCheckCache.url !== remoteUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const headRes = await fetch(remoteUrl, {
        method: "HEAD",
        redirect: "manual",
        signal: controller.signal
      });
      clearTimeout(timer);
      remoteApkCheckCache = {
        checkedAt: Date.now(),
        available: headRes.status === 200 || headRes.status === 301 || headRes.status === 302,
        url: remoteUrl
      };
    } catch {
      remoteApkCheckCache = { checkedAt: Date.now(), available: false, url: remoteUrl };
    }
  }
  if (remoteApkCheckCache.available) {
    res.redirect(302, remoteUrl);
    return;
  }
  const localCandidates = [
    path2.resolve(process.cwd(), "public", "downloads", "Ruptura-Android.apk"),
    path2.resolve(process.cwd(), "Ruptura-Android.apk")
  ];
  for (const candidate of localCandidates) {
    if (fs2.existsSync(candidate)) {
      res.setHeader("Content-Type", "application/vnd.android.package-archive");
      res.setHeader("Content-Disposition", 'attachment; filename="Ruptura-Android.apk"');
      res.sendFile(candidate);
      return;
    }
  }
  res.redirect(302, remoteUrl);
});
app.options(["/api/health", "/api/ping"], (_req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.status(204).end();
});
app.get(["/api/health", "/api/cron/keep-alive", "/api/ping"], handleKeepAlive);
app.head(["/api/health", "/api/cron/keep-alive", "/api/ping"], (_req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.status(200).end();
});
var releaseCheckLimiter = createRateLimiter({ windowMs: 6e4, maxRequests: 60 });
var lastRemoteReleaseCheckAt = 0;
app.get("/api/release/active", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  if (!releaseCheckLimiter.check(`release:${clientIp}`).allowed) {
    res.json({
      validatedRelease: getActiveValidatedRelease(),
      currentBuildId: SERVER_BUILD_ID
    });
    return;
  }
  try {
    if (isSupabaseConfigured() && Date.now() - lastRemoteReleaseCheckAt >= 5e3) {
      lastRemoteReleaseCheckAt = Date.now();
      const remoteRelease = await fetchActiveReleaseFromSupabase();
      if (remoteRelease) {
        const localRelease = getActiveValidatedRelease();
        if (!localRelease || localRelease.versionTag !== remoteRelease.versionTag) {
          setActiveValidatedRelease(remoteRelease);
        }
      }
    }
  } catch {
  }
  res.json({
    validatedRelease: getActiveValidatedRelease(),
    currentBuildId: SERVER_BUILD_ID
  });
});
function buildFullWorkspace(userId) {
  const workspace = getUserWorkspace(userId);
  if (!workspace) return null;
  const feedSlice = getCommunityFeed(userId, 21);
  return {
    ...workspace,
    communityFeed: feedSlice.slice(0, 20),
    communityFeedHasMore: feedSlice.length > 20,
    leaderboard: getLeaderboard(12, userId),
    groups: getAccountabilityGroups(userId),
    socialConnections: getSocialConnections(userId),
    challenges: getCommunityChallenges(userId),
    myFeedbacks: getUserFeedbacks(userId),
    validatedRelease: getActiveValidatedRelease(),
    currentBuildId: SERVER_BUILD_ID,
    onlineCount: wss.clients.size
  };
}
app.get("/api/auth/session", async (req, res) => {
  try {
    const token = extractTokenFromRequest(req);
    const payload = verifySessionToken(token);
    if (!payload) {
      res.json({ authenticated: false });
      return;
    }
    if (isSupabaseConfigured() && isValidUuid(payload.userId)) {
      const hydrated = await hydrateUserFromSupabaseById(payload.userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
      await syncCommunityFromSupabase();
    }
    const currentTokenVersion = getUserTokenVersion(payload.userId);
    const payloadVersion = typeof payload.v === "number" ? payload.v : 0;
    if (payloadVersion < currentTokenVersion) {
      res.json({ authenticated: false });
      return;
    }
    refreshUserStreakIfStale(payload.userId);
    const workspace = buildFullWorkspace(payload.userId);
    if (!workspace) {
      res.json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, workspace });
  } catch (err) {
    console.error("Session restore error:", err);
    res.json({ authenticated: false });
  }
});
app.post("/api/auth/register", rateLimitAuth, async (req, res) => {
  try {
    const { fullName, username, email, password, confirmPassword } = req.body;
    const cleanName = (fullName || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanUsername = (username || cleanEmail.split("@")[0] || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (cleanName.length < 2) {
      res.status(400).json({ error: "Informe seu nome completo (m\xEDnimo 2 caracteres)." });
      return;
    }
    if (!cleanEmail.includes("@") || cleanEmail.length < 5) {
      res.status(400).json({ error: "Informe um e-mail v\xE1lido." });
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      res.status(400).json({ error: "Nome de usu\xE1rio precisa ter ao menos 3 caracteres v\xE1lidos." });
      return;
    }
    if (typeof password !== "string") {
      res.status(400).json({ error: "Informe uma senha v\xE1lida." });
      return;
    }
    const passwordCheck = evaluatePasswordPolicy(password, {
      email: cleanEmail,
      username: cleanUsername,
      fullName: cleanName
    });
    if (!passwordCheck.isValid) {
      res.status(400).json({ error: passwordCheck.firstError || "Escolha uma senha forte." });
      return;
    }
    if (confirmPassword !== void 0 && password !== confirmPassword) {
      res.status(400).json({ error: "As senhas informadas n\xE3o coincidem." });
      return;
    }
    const existing = db.prepare("SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?").get(cleanEmail, cleanUsername);
    if (existing) {
      res.status(409).json({ error: "E-mail ou nome de usu\xE1rio j\xE1 est\xE1 em uso." });
      return;
    }
    const defaultBio = "Em jornada de 30 dias \xB7 Ritual Matinal & Protocolo de Ativa\xE7\xE3o.";
    const initialPreferences = { ...DEFAULT_PREFERENCES, avatarSetupDone: false };
    const sbResult = await syncRegisterToSupabase({
      email: cleanEmail,
      password,
      username: cleanUsername,
      fullName: cleanName,
      bio: defaultBio,
      avatar: DEFAULT_AVATAR,
      preferences: initialPreferences
    });
    if (isSupabaseConfigured() && !sbResult.uid && sbResult.error) {
      const isConflict = /already|exists|uso|registered/i.test(sbResult.error);
      res.status(isConflict ? 409 : 400).json({
        error: isConflict ? "E-mail ou nome de usu\xE1rio j\xE1 est\xE1 em uso." : "N\xE3o foi poss\xEDvel concluir o cadastro no momento. Verifique os dados informados."
      });
      return;
    }
    const userId = sbResult.uid || crypto4.randomUUID();
    const passHash = hashPassword(password);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      db.prepare(`
        INSERT INTO users (id, username, email, password_hash, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, ?, ?, ?)
      `).run(
        userId,
        cleanUsername,
        cleanEmail,
        passHash,
        cleanName,
        defaultBio,
        JSON.stringify(DEFAULT_AVATAR),
        JSON.stringify(initialPreferences),
        nowIso
      );
    } catch (insertErr) {
      if (sbResult.uid) {
        await deleteAuthUserFromSupabase(sbResult.uid).catch(() => {
        });
      }
      throw insertErr;
    }
    const starter = createUserStarterData(userId);
    void syncStarterDataToSupabase({
      userId,
      goal: starter.goal,
      tasks: starter.tasks,
      affirmation: starter.affirmation
    });
    const token = signSessionToken(userId, cleanUsername, 0);
    setAuthCookie(res, token);
    const workspace = buildFullWorkspace(userId);
    res.status(201).json({ token, workspace });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Erro interno ao criar conta." });
  }
});
app.post("/api/auth/login", rateLimitAuth, async (req, res) => {
  try {
    const { identifier, email, password } = req.body;
    const rawId = (identifier || email || "").trim().toLowerCase();
    if (!rawId || !password) {
      res.status(400).json({ error: "Informe seu usu\xE1rio/e-mail e senha." });
      return;
    }
    let row = db.prepare("SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?").get(rawId, rawId);
    if (isSupabaseConfigured() && (!row || isValidUuid(String(row.id)))) {
      const hydrated = await hydrateUserFromSupabaseLogin(rawId, password);
      if (!hydrated) {
        res.status(401).json({ error: "Credenciais inv\xE1lidas. Confira usu\xE1rio e senha." });
        return;
      }
      upsertHydratedUserFromSupabase(hydrated, password);
      row = db.prepare("SELECT * FROM users WHERE id = ?").get(hydrated.uid);
    }
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: "Credenciais inv\xE1lidas. Confira usu\xE1rio e senha." });
      return;
    }
    await syncCommunityFromSupabase();
    const userId = String(row.id);
    const username = String(row.username);
    const tokenVersion = getUserTokenVersion(userId);
    const token = signSessionToken(userId, username, tokenVersion);
    setAuthCookie(res, token);
    refreshUserStreakIfStale(userId);
    const workspace = buildFullWorkspace(userId);
    res.json({ token, workspace });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Erro interno ao entrar." });
  }
});
app.post("/api/auth/logout", (req, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeSessionToken(token);
  }
  res.clearCookie("ruptura_token", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
  res.json({ ok: true });
});
var changePasswordLimiter = createRateLimiter({ windowMs: 15 * 6e4, maxRequests: 10 });
app.patch("/api/auth/password", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rl = changePasswordLimiter.check(`pwd:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Muitas tentativas de altera\xE7\xE3o de senha. Aguarde ${rl.retryAfterSeconds}s.`
    });
    return;
  }
  const { currentPassword, newPassword } = req.body;
  const curr = String(currentPassword || "");
  const next = String(newPassword || "");
  if (!curr || !next) {
    res.status(400).json({ error: "Informe a senha atual e a nova senha." });
    return;
  }
  const row = db.prepare("SELECT id, username, email, full_name, password_hash FROM users WHERE id = ?").get(userId);
  if (!row) {
    res.status(404).json({ error: "Conta n\xE3o encontrada." });
    return;
  }
  let currentPasswordOk = verifyPassword(curr, row.password_hash);
  if (!currentPasswordOk && isSupabaseConfigured() && isValidUuid(userId)) {
    currentPasswordOk = await verifySupabaseUserPassword(row.email, curr);
  }
  if (!currentPasswordOk) {
    res.status(401).json({ error: "Senha atual incorreta." });
    return;
  }
  if (curr === next) {
    res.status(400).json({ error: "A nova senha deve ser diferente da senha atual." });
    return;
  }
  const policy = evaluatePasswordPolicy(next, {
    email: row.email,
    username: row.username,
    fullName: row.full_name
  });
  if (!policy.isValid) {
    res.status(400).json({ error: policy.firstError || "A nova senha n\xE3o atende aos crit\xE9rios de seguran\xE7a." });
    return;
  }
  if (isSupabaseConfigured() && isValidUuid(userId)) {
    const supaRes = await updateAuthUserCredentialsInSupabase(userId, { password: next });
    if (!supaRes.ok) {
      res.status(502).json({
        error: supaRes.error || "Falha ao atualizar senha no servi\xE7o de autentica\xE7\xE3o."
      });
      return;
    }
  }
  const nextHash = hashPassword(next);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, userId);
  const { nextVersion, updatedPreferences } = bumpUserTokenVersion(userId);
  if (updatedPreferences) {
    void syncRecordToSupabase("profiles", {
      id: userId,
      preferences: updatedPreferences,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  const freshToken = signSessionToken(userId, row.username, nextVersion);
  setAuthCookie(res, freshToken);
  logSystemEvent({
    level: "AUTH",
    method: "PATCH",
    path: "/api/auth/password",
    statusCode: 200,
    userId,
    message: "Senha alterada pelo pr\xF3prio usu\xE1rio (sess\xF5es anteriores revogadas).",
    meta: { changedBy: "self", tokenVersion: nextVersion },
    persistRemote: true
  });
  res.json({ ok: true, token: freshToken });
});
var passwordRecoveryLimiter = createRateLimiter({ windowMs: 15 * 60 * 1e3, maxRequests: 6 });
app.post("/api/auth/forgot-password", async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const rl = passwordRecoveryLimiter.check(`forgot:${clientIp}`);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSeconds));
    res.status(429).json({ error: "Muitas tentativas. Aguarde alguns minutos antes de solicitar novamente." });
    return;
  }
  const rawIdentifier = String(req.body?.identifier ?? "").trim().toLowerCase();
  if (!rawIdentifier || rawIdentifier.length < 3 || rawIdentifier.length > 120) {
    res.status(400).json({ error: "Informe seu e-mail ou nome de usu\xE1rio cadastrado." });
    return;
  }
  if (!isSupabaseConfigured()) {
    res.status(503).json({
      error: "Recupera\xE7\xE3o autom\xE1tica por e-mail indispon\xEDvel neste ambiente. Entre em contato com o administrador."
    });
    return;
  }
  const publicBaseUrl = (process.env.PUBLIC_APP_URL || "https://ruptura-app.onrender.com").replace(/\/+$/, "");
  await sendSupabasePasswordRecoveryEmail(rawIdentifier, `${publicBaseUrl}/`);
  res.status(200).json({
    ok: true,
    message: "Se a conta estiver cadastrada, enviamos um link seguro de redefini\xE7\xE3o para o e-mail vinculado."
  });
});
app.post("/api/auth/reset-password", async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const rl = passwordRecoveryLimiter.check(`reset:${clientIp}`);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSeconds));
    res.status(429).json({ error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." });
    return;
  }
  const { accessToken, newPassword, confirmPassword } = req.body || {};
  const tokenStr = typeof accessToken === "string" ? accessToken.trim() : "";
  const nextPass = typeof newPassword === "string" ? newPassword : "";
  if (!tokenStr) {
    res.status(400).json({ error: "Token de recupera\xE7\xE3o ausente ou expirado. Solicite um novo link." });
    return;
  }
  if (!nextPass) {
    res.status(400).json({ error: "Informe a nova senha." });
    return;
  }
  if (confirmPassword !== void 0 && nextPass !== confirmPassword) {
    res.status(400).json({ error: "A confirma\xE7\xE3o da nova senha n\xE3o coincide." });
    return;
  }
  const verified = await verifySupabaseRecoveryAccessToken(tokenStr);
  if (!verified) {
    res.status(401).json({ error: "Link de recupera\xE7\xE3o inv\xE1lido ou expirado. Solicite um novo e-mail." });
    return;
  }
  let localRow = db.prepare("SELECT id, username, email, full_name FROM users WHERE id = ?").get(verified.uid);
  if (!localRow) {
    const hydrated = await hydrateUserFromSupabaseById(verified.uid);
    if (hydrated) {
      upsertHydratedUserFromSupabase(hydrated);
      localRow = db.prepare("SELECT id, username, email, full_name FROM users WHERE id = ?").get(verified.uid);
    }
  }
  if (!localRow) {
    res.status(404).json({ error: "Conta associada n\xE3o encontrada." });
    return;
  }
  const policy = evaluatePasswordPolicy(nextPass, {
    email: localRow.email,
    username: localRow.username,
    fullName: localRow.full_name
  });
  if (!policy.isValid) {
    res.status(400).json({ error: policy.firstError || "Escolha uma senha forte." });
    return;
  }
  const supaUpdate = await updateAuthUserCredentialsInSupabase(verified.uid, { password: nextPass });
  if (!supaUpdate.ok) {
    res.status(502).json({ error: supaUpdate.error || "Falha ao redefinir senha na nuvem." });
    return;
  }
  const nextHash = hashPassword(nextPass);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, verified.uid);
  const { nextVersion, updatedPreferences } = bumpUserTokenVersion(verified.uid);
  if (updatedPreferences) {
    void syncRecordToSupabase("profiles", {
      id: verified.uid,
      preferences: updatedPreferences,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  const freshSessionToken = signSessionToken(verified.uid, localRow.username, nextVersion);
  setAuthCookie(res, freshSessionToken);
  logSystemEvent({
    level: "AUTH",
    method: "POST",
    path: "/api/auth/reset-password",
    statusCode: 200,
    userId: verified.uid,
    message: "Senha redefinida via link seguro de recupera\xE7\xE3o (sess\xF5es antigas revogadas).",
    meta: { tokenVersion: nextVersion },
    persistRemote: true
  });
  refreshUserStreakIfStale(verified.uid);
  const workspace = buildFullWorkspace(verified.uid);
  res.status(200).json({ ok: true, token: freshSessionToken, workspace });
});
app.get("/api/workspace", requireAuth, async (req, res) => {
  const userId = req.userId;
  if (isSupabaseConfigured()) {
    await syncCommunityFromSupabase();
  }
  refreshUserStreakIfStale(userId);
  const workspace = buildFullWorkspace(userId);
  if (!workspace) {
    res.status(404).json({ error: "Perfil n\xE3o encontrado." });
    return;
  }
  res.json(workspace);
});
app.get("/api/history/range", requireAuth, async (req, res) => {
  const userId = req.userId;
  const start = String(req.query.start || "").trim();
  const end = String(req.query.end || "").trim();
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoPattern.test(start) || !isoPattern.test(end) || start > end) {
    res.status(400).json({ error: "Informe start e end v\xE1lidos no formato YYYY-MM-DD." });
    return;
  }
  if (isSupabaseConfigured() && isValidUuid(userId)) {
    const remote = await fetchUserHistoryRangeFromSupabase(userId, start, end);
    if (remote) {
      mergeUserHistoryRangeIntoSqlite(userId, remote.logs, remote.journals);
    }
  }
  const rangeData = getUserHistoryRange(userId, start, end);
  res.json(rangeData);
});
app.patch("/api/profile", requireAuth, async (req, res) => {
  const userId = req.userId;
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!row) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const current = mapUserRow(row);
  const { fullName, bio, avatar, preferences } = req.body;
  const nextFullName = typeof fullName === "string" && fullName.trim().length >= 2 ? fullName.trim().slice(0, 80) : current.fullName;
  const nextBio = typeof bio === "string" ? bio.trim().slice(0, 320) : current.bio;
  const currentWallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays
  });
  const rawNextAvatar = avatar ? normalizeAvatarConfig({ ...current.avatar, ...avatar }) : current.avatar;
  const nextAvatar = sanitizeAvatarAgainstWallet(
    rawNextAvatar,
    current.avatar,
    currentWallet.ownedItemIds
  );
  const nextPrefs = (() => {
    if (!preferences || typeof preferences !== "object") return current.preferences;
    const p = preferences;
    const merged = { ...current.preferences };
    if (typeof p.theme === "string" && p.theme.trim()) merged.theme = p.theme.trim().slice(0, 40);
    if (typeof p.accent === "string" && p.accent.trim()) merged.accent = p.accent.trim().slice(0, 40);
    if (Array.isArray(p.widgets)) {
      merged.widgets = p.widgets.filter((w) => typeof w === "string").slice(0, 20);
    }
    if (p.routineMode === "full" || p.routineMode === "six_min") merged.routineMode = p.routineMode;
    if (typeof p.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.reminderTime)) {
      merged.reminderTime = p.reminderTime;
    }
    if (typeof p.wakeUpTarget === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.wakeUpTarget)) {
      merged.wakeUpTarget = p.wakeUpTarget;
    }
    if (typeof p.reminderEnabled === "boolean") merged.reminderEnabled = p.reminderEnabled;
    if (typeof p.shareAchievements === "boolean") merged.shareAchievements = p.shareAchievements;
    if (typeof p.avatarSetupDone === "boolean") merged.avatarSetupDone = p.avatarSetupDone;
    if (typeof p.onboardingCompleted === "boolean") merged.onboardingCompleted = p.onboardingCompleted;
    if (typeof p.primaryFocus === "string" && ["energy", "focus", "peace", "discipline"].includes(p.primaryFocus)) {
      merged.primaryFocus = p.primaryFocus;
    }
    if (p.careProfile && typeof p.careProfile === "object") {
      const normalizedCare = normalizeCareProfile({
        ...current.preferences.careProfile,
        ...p.careProfile
      });
      normalizedCare.lastActiveAt = current.preferences.careProfile?.lastActiveAt || (/* @__PURE__ */ new Date()).toISOString();
      merged.careProfile = normalizedCare;
    }
    if (p.visionBoard && typeof p.visionBoard === "object") {
      const normalizedVb = normalizeVisionBoard(p.visionBoard);
      const prevItems = current.preferences.visionBoard?.items ?? [];
      const nextPaths = new Set(
        normalizedVb.items.map((it) => extractVisionBoardStoragePath(userId, it)).filter((sp) => Boolean(sp))
      );
      const removedPaths = prevItems.map((it) => extractVisionBoardStoragePath(userId, it)).filter((sp) => typeof sp === "string" && !nextPaths.has(sp));
      if (removedPaths.length > 0) {
        void deleteVisionBoardObjectsFromSupabase(userId, removedPaths);
      }
      merged.visionBoard = normalizedVb;
    }
    if (p.goldWallet && typeof p.goldWallet === "object") {
      const gw = p.goldWallet;
      if (typeof gw.equippedCelebration === "string") {
        const nextCel = gw.equippedCelebration;
        const shopCel = GOLD_SHOP_ITEMS.find((i) => i.celebrationId === nextCel);
        if (nextCel === "classic" || shopCel && currentWallet.ownedItemIds.includes(shopCel.id)) {
          currentWallet.equippedCelebration = nextCel;
        }
      }
      merged.goldWallet = currentWallet;
    }
    return merged;
  })();
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET full_name = ?, bio = ?, avatar_json = ?, preferences_json = ? WHERE id = ?").run(
    nextFullName,
    nextBio,
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );
  await syncRecordToSupabase("profiles", {
    id: userId,
    username: current.username,
    email: current.email,
    full_name: nextFullName,
    bio: nextBio,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    share_achievements: nextPrefs.shareAchievements,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!updatedRow) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const updatedUser = mapUserRow(updatedRow);
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.json({ user: updatedUser });
});
var taskWriteLimiter = createRateLimiter({ maxRequests: 60, windowMs: 6e4 });
app.post("/api/tasks", requireAuth, (req, res) => {
  const userId = req.userId;
  const rl = taskWriteLimiter.check(`task-create:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: "Muitas opera\xE7\xF5es em sequ\xEAncia. Aguarde alguns segundos." });
    return;
  }
  const body = req.body;
  const title = String(body.title || "").trim();
  if (!title) {
    res.status(400).json({ error: "Informe o t\xEDtulo da tarefa matinal." });
    return;
  }
  const maxSort = db.prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM morning_tasks WHERE user_id = ?").get(userId);
  const id = crypto4.randomUUID();
  const rawDaysOfWeek = Array.isArray(body.daysOfWeek) ? Array.from(
    new Set(
      body.daysOfWeek.map((d) => Math.round(Number(d))).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ) : [0, 1, 2, 3, 4, 5, 6];
  const daysOfWeek = rawDaysOfWeek.length > 0 ? rawDaysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const subtasks = Array.isArray(body.subtasks) ? body.subtasks.slice(0, 25).map((s, idx) => {
    const obj = s && typeof s === "object" ? s : {};
    return {
      id: String(obj.id || `st-${idx + 1}`).slice(0, 64),
      label: String(obj.label || "").trim().slice(0, 160),
      done: Boolean(obj.done)
    };
  }).filter((s) => s.label.length > 0) : [];
  const saverType = ALLOWED_SAVER_TYPES.has(String(body.saverType)) ? String(body.saverType) : "CUSTOM";
  const fiee = ALLOWED_FIEE.has(String(body.fiee)) ? String(body.fiee) : "INTELECTUAL";
  const lifeArea = ALLOWED_LIFE_AREAS.has(String(body.lifeArea)) ? String(body.lifeArea) : "MENTALIDADE";
  const priority = ALLOWED_PRIORITIES.has(String(body.priority)) ? String(body.priority) : "alta";
  let validGoalId = null;
  if (body.goalId) {
    const candidateGoalId = String(body.goalId);
    const ownedGoal = db.prepare("SELECT id FROM goals_level10 WHERE id = ? AND user_id = ?").get(candidateGoalId, userId);
    validGoalId = ownedGoal ? ownedGoal.id : null;
  }
  markLocalUserWrite(userId);
  const durMinutes = clampInt(body.durationMinutes, 1, 180, 10);
  const sixMinSecs = clampInt(body.sixMinDurationSeconds, 15, 300, 60);
  const targetVal = clampInt(body.targetMetricValue, 1, 1e4, 10);
  const sortOrderVal = Number(maxSort.m) + 1;
  const ALLOWED_TASK_FORMATS = /* @__PURE__ */ new Set([
    "standard",
    "timer_exercise",
    "video_youtube",
    "reading",
    "writing",
    "affirmation",
    "checklist"
  ]);
  const routineScope = body.routineScope === "morning" ? "morning" : "daily";
  const taskFormat = ALLOWED_TASK_FORMATS.has(String(body.taskFormat)) ? String(body.taskFormat) : "standard";
  const youtubeUrl = typeof body.youtubeUrl === "string" ? body.youtubeUrl.trim().slice(0, 300) : "";
  const youtubeVideoId = taskFormat === "video_youtube" || youtubeUrl ? extractYouTubeVideoId(youtubeUrl || (typeof body.youtubeVideoId === "string" ? body.youtubeVideoId : "")) : "";
  const reminderEnabled = Boolean(body.reminderEnabled);
  const reminderTime = typeof body.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminderTime.trim()) ? body.reminderTime.trim() : "";
  db.prepare(`
    INSERT INTO morning_tasks (
      id, user_id, goal_id, title, description, saver_type, fiee, life_area,
      duration_minutes, six_min_duration_seconds, scheduled_time, priority,
      target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
      sort_order, is_default_book_task, active,
      routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    validGoalId,
    title.slice(0, 140),
    String(body.description || "").slice(0, 1e3),
    saverType,
    fiee,
    lifeArea,
    durMinutes,
    sixMinSecs,
    String(body.scheduledTime || "06:35").slice(0, 10),
    priority,
    String(body.targetMetricLabel || "minutos").slice(0, 40),
    targetVal,
    JSON.stringify(daysOfWeek),
    JSON.stringify(subtasks),
    sortOrderVal,
    routineScope,
    taskFormat,
    youtubeUrl,
    youtubeVideoId,
    reminderEnabled ? 1 : 0,
    reminderTime
  );
  void syncRecordToSupabase("morning_tasks", {
    id,
    user_id: userId,
    goal_id: validGoalId,
    title: title.slice(0, 140),
    description: String(body.description || "").slice(0, 1e3),
    saver_type: saverType,
    fiee,
    life_area: lifeArea,
    duration_minutes: durMinutes,
    six_min_duration_seconds: sixMinSecs,
    scheduled_time: String(body.scheduledTime || "06:35").slice(0, 10),
    priority,
    target_metric_label: String(body.targetMetricLabel || "minutos").slice(0, 40),
    target_metric_value: targetVal,
    days_of_week: daysOfWeek,
    subtasks,
    sort_order: sortOrderVal,
    is_default_book_task: false,
    active: true,
    routine_scope: routineScope,
    task_format: taskFormat,
    youtube_url: youtubeUrl,
    youtube_video_id: youtubeVideoId,
    reminder_enabled: reminderEnabled,
    reminder_time: reminderTime
  });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "morning_tasks" });
  res.status(201).json({ tasks: workspace?.tasks ?? [] });
});
app.post("/api/tasks/reorder", requireAuth, (req, res) => {
  const userId = req.userId;
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, 200) : [];
  if (orderedIds.length === 0) {
    res.status(400).json({ error: "Informe a lista ordenada de tarefas." });
    return;
  }
  markLocalUserWrite(userId);
  const updateStmt = db.prepare("UPDATE morning_tasks SET sort_order = ? WHERE id = ? AND user_id = ?");
  const runReorder = db.transaction(() => {
    orderedIds.forEach((tid, idx) => {
      updateStmt.run(idx + 1, tid, userId);
    });
  });
  runReorder();
  const workspace = getUserWorkspace(userId);
  const updatedTasks = workspace?.tasks ?? [];
  for (const t of updatedTasks) {
    if (orderedIds.includes(t.id)) {
      void syncRecordToSupabase("morning_tasks", {
        id: t.id,
        user_id: userId,
        goal_id: t.goalId,
        title: t.title,
        description: t.description,
        saver_type: t.saverType,
        fiee: t.fiee,
        life_area: t.lifeArea,
        duration_minutes: t.durationMinutes,
        six_min_duration_seconds: t.sixMinDurationSeconds,
        scheduled_time: t.scheduledTime,
        priority: t.priority,
        target_metric_label: t.targetMetricLabel,
        target_metric_value: t.targetMetricValue,
        days_of_week: t.daysOfWeek,
        subtasks: t.subtasks,
        sort_order: t.sortOrder,
        is_default_book_task: t.isDefaultBookTask,
        active: t.active,
        routine_scope: t.routineScope ?? "morning",
        task_format: t.taskFormat ?? "standard",
        youtube_url: t.youtubeUrl ?? "",
        youtube_video_id: t.youtubeVideoId ?? "",
        reminder_enabled: Boolean(t.reminderEnabled),
        reminder_time: t.reminderTime ?? ""
      });
    }
  }
  broadcastToUser(userId, { type: "workspace:sync", table: "morning_tasks" });
  res.json({ tasks: updatedTasks });
});
app.post("/api/tasks/bulk", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rl = taskWriteLimiter.check(`task-bulk:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: "Muitas opera\xE7\xF5es em sequ\xEAncia. Aguarde alguns segundos." });
    return;
  }
  const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 30) : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: "Adicione pelo menos uma tarefa para criar em massa." });
    return;
  }
  const ALLOWED_TASK_FORMATS = /* @__PURE__ */ new Set([
    "standard",
    "timer_exercise",
    "video_youtube",
    "reading",
    "writing",
    "affirmation",
    "checklist"
  ]);
  const maxSortRow = db.prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM morning_tasks WHERE user_id = ?").get(userId);
  let nextSortOrder = Number(maxSortRow.m) + 1;
  const createdRecords = [];
  let updatedCount = 0;
  const alarmsToCreate = [];
  const existingTaskRows = db.prepare("SELECT id, goal_id, subtasks_json, is_default_book_task, sort_order FROM morning_tasks WHERE user_id = ?").all(userId);
  const existingTaskMap = new Map(existingTaskRows.map((r) => [r.id, r]));
  const insertStmt = db.prepare(`
    INSERT INTO morning_tasks (
      id, user_id, goal_id, title, description, saver_type, fiee, life_area,
      duration_minutes, six_min_duration_seconds, scheduled_time, priority,
      target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
      sort_order, is_default_book_task, active,
      routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 0, 1, ?, ?, ?, ?, ?, ?)
  `);
  const updateExistingStmt = db.prepare(`
    UPDATE morning_tasks SET
      title = ?,
      description = ?,
      saver_type = ?,
      fiee = ?,
      life_area = ?,
      duration_minutes = ?,
      six_min_duration_seconds = ?,
      scheduled_time = ?,
      priority = ?,
      target_metric_label = ?,
      target_metric_value = ?,
      days_of_week_json = ?,
      active = 1,
      routine_scope = ?,
      task_format = ?,
      youtube_url = ?,
      youtube_video_id = ?,
      reminder_enabled = ?,
      reminder_time = ?
    WHERE id = ? AND user_id = ?
  `);
  markLocalUserWrite(userId);
  const runBulk = db.transaction(() => {
    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") continue;
      const b = raw;
      const title = String(b.title || "").trim().slice(0, 140);
      if (!title) continue;
      const taskFormat = ALLOWED_TASK_FORMATS.has(String(b.taskFormat)) ? String(b.taskFormat) : "standard";
      const routineScope = b.routineScope === "morning" ? "morning" : "daily";
      const defaultSaverByFormat = {
        timer_exercise: "EXERCISE",
        video_youtube: "SILENCE",
        reading: "READING",
        writing: "SCRIBING",
        affirmation: "AFFIRMATIONS",
        checklist: "CUSTOM",
        standard: "CUSTOM"
      };
      const saverType = ALLOWED_SAVER_TYPES.has(String(b.saverType)) ? String(b.saverType) : defaultSaverByFormat[taskFormat] || "CUSTOM";
      const fiee = ALLOWED_FIEE.has(String(b.fiee)) ? String(b.fiee) : saverType === "EXERCISE" ? "FISICA" : saverType === "SILENCE" ? "ESPIRITUAL" : "INTELECTUAL";
      const lifeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : "MENTALIDADE";
      const priority = ALLOWED_PRIORITIES.has(String(b.priority)) ? String(b.priority) : "media";
      const durMinutes = clampInt(b.durationMinutes, 1, 180, taskFormat === "checklist" ? 5 : 10);
      const sixMinSecs = clampInt(b.sixMinDurationSeconds, 15, 300, 60);
      const targetVal = clampInt(b.targetMetricValue, 1, 1e4, durMinutes);
      const targetLbl = String(
        b.targetMetricLabel || (taskFormat === "reading" ? "p\xE1ginas" : "minutos")
      ).slice(0, 40);
      const rawDays = Array.isArray(b.daysOfWeek) ? Array.from(
        new Set(
          b.daysOfWeek.map((d) => Math.round(Number(d))).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ) : [0, 1, 2, 3, 4, 5, 6];
      const daysOfWeek = rawDays.length > 0 ? rawDays : [0, 1, 2, 3, 4, 5, 6];
      const scheduledTime = typeof b.scheduledTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.scheduledTime.trim()) ? b.scheduledTime.trim() : "08:00";
      const youtubeUrl = typeof b.youtubeUrl === "string" ? b.youtubeUrl.trim().slice(0, 300) : "";
      const rawYtId = typeof b.youtubeVideoId === "string" ? b.youtubeVideoId.trim() : "";
      const youtubeVideoId = taskFormat === "video_youtube" || youtubeUrl || rawYtId ? extractYouTubeVideoId(youtubeUrl || rawYtId) : "";
      const reminderEnabled = Boolean(b.reminderEnabled);
      const reminderTime = typeof b.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.reminderTime.trim()) ? b.reminderTime.trim() : reminderEnabled ? scheduledTime : "";
      const mergeTargetId = typeof b.mergeTargetTaskId === "string" && existingTaskMap.has(b.mergeTargetTaskId.trim()) ? b.mergeTargetTaskId.trim() : null;
      const existingTarget = mergeTargetId ? existingTaskMap.get(mergeTargetId) : void 0;
      const description = String(b.description || "").slice(0, 1e3);
      if (existingTarget && mergeTargetId) {
        const finalScope = existingTarget.is_default_book_task ? "morning" : routineScope;
        updateExistingStmt.run(
          title,
          description,
          saverType,
          fiee,
          lifeArea,
          durMinutes,
          sixMinSecs,
          scheduledTime,
          priority,
          targetLbl,
          targetVal,
          JSON.stringify(daysOfWeek),
          finalScope,
          taskFormat,
          youtubeUrl,
          youtubeVideoId,
          reminderEnabled ? 1 : 0,
          reminderTime,
          mergeTargetId,
          userId
        );
        updatedCount += 1;
        createdRecords.push({
          id: mergeTargetId,
          user_id: userId,
          goal_id: existingTarget.goal_id ?? null,
          title,
          description,
          saver_type: saverType,
          fiee,
          life_area: lifeArea,
          duration_minutes: durMinutes,
          six_min_duration_seconds: sixMinSecs,
          scheduled_time: scheduledTime,
          priority,
          target_metric_label: targetLbl,
          target_metric_value: targetVal,
          days_of_week: daysOfWeek,
          subtasks: safeJsonParse(existingTarget.subtasks_json, []),
          sort_order: existingTarget.sort_order,
          is_default_book_task: Boolean(existingTarget.is_default_book_task),
          active: true,
          routine_scope: finalScope,
          task_format: taskFormat,
          youtube_url: youtubeUrl,
          youtube_video_id: youtubeVideoId,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime
        });
      } else {
        const id = crypto4.randomUUID();
        const sortOrderVal = nextSortOrder++;
        insertStmt.run(
          id,
          userId,
          title,
          description,
          saverType,
          fiee,
          lifeArea,
          durMinutes,
          sixMinSecs,
          scheduledTime,
          priority,
          targetLbl,
          targetVal,
          JSON.stringify(daysOfWeek),
          sortOrderVal,
          routineScope,
          taskFormat,
          youtubeUrl,
          youtubeVideoId,
          reminderEnabled ? 1 : 0,
          reminderTime
        );
        createdRecords.push({
          id,
          user_id: userId,
          goal_id: null,
          title,
          description,
          saver_type: saverType,
          fiee,
          life_area: lifeArea,
          duration_minutes: durMinutes,
          six_min_duration_seconds: sixMinSecs,
          scheduled_time: scheduledTime,
          priority,
          target_metric_label: targetLbl,
          target_metric_value: targetVal,
          days_of_week: daysOfWeek,
          subtasks: [],
          sort_order: sortOrderVal,
          is_default_book_task: false,
          active: true,
          routine_scope: routineScope,
          task_format: taskFormat,
          youtube_url: youtubeUrl,
          youtube_video_id: youtubeVideoId,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime
        });
      }
      if (Boolean(b.createSmartAlarm) && reminderTime) {
        alarmsToCreate.push({ label: title.slice(0, 60), time: reminderTime, daysOfWeek });
      }
    }
  });
  runBulk();
  const dedupedRecordsById = /* @__PURE__ */ new Map();
  for (const rec of createdRecords) {
    dedupedRecordsById.set(String(rec.id), rec);
  }
  for (const rec of dedupedRecordsById.values()) {
    void syncRecordToSupabase("morning_tasks", rec);
  }
  let updatedUser = null;
  let actualCreatedAlarmsCount = 0;
  if (alarmsToCreate.length > 0) {
    const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    if (userRow) {
      const current = mapUserRow(userRow);
      const care = normalizeCareProfile(current.preferences.careProfile);
      const nextAlarms = [...care.alarms];
      for (const a of alarmsToCreate) {
        if (nextAlarms.length >= 15) break;
        const already = nextAlarms.some(
          (ex) => ex.time === a.time && ex.label.toLowerCase() === a.label.toLowerCase()
        );
        if (already) continue;
        nextAlarms.push({
          id: `alarm-task-${crypto4.randomUUID().slice(0, 8)}`,
          label: a.label,
          time: a.time,
          daysOfWeek: a.daysOfWeek,
          enabled: true,
          sound: care.alarmSound || "despertar_suave",
          angryPhrase: `Hora da sua tarefa: ${a.label}! Sem procrastinar!`,
          category: "routine",
          antiSnoozeEnabled: true
        });
        actualCreatedAlarmsCount += 1;
      }
      if (actualCreatedAlarmsCount > 0) {
        const nextPrefs = {
          ...current.preferences,
          careProfile: { ...care, alarms: nextAlarms }
        };
        db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(JSON.stringify(nextPrefs), userId);
        await syncRecordToSupabase("profiles", {
          id: userId,
          preferences: nextPrefs,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        });
        const refreshed = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
        if (refreshed) updatedUser = mapUserRow(refreshed);
      }
    }
  }
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "morning_tasks" });
  if (actualCreatedAlarmsCount > 0) {
    broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  }
  res.status(201).json({
    createdCount: Math.max(0, dedupedRecordsById.size - updatedCount),
    updatedCount,
    createdAlarmsCount: actualCreatedAlarmsCount,
    tasks: workspace?.tasks ?? [],
    ...updatedUser ? { user: updatedUser } : {}
  });
});
var youtubeMetaRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxRequests: 25
});
var youtubeMetaCache = /* @__PURE__ */ new Map();
app.get("/api/youtube/meta", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rl = youtubeMetaRateLimiter.check(`yt-meta:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: "Muitas consultas de v\xEDdeo em sequ\xEAncia. Aguarde alguns segundos." });
    return;
  }
  const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    res.status(400).json({ error: "Link do YouTube inv\xE1lido." });
    return;
  }
  const cached = youtubeMetaCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const safeThumb = typeof data.thumbnail_url === "string" && /^https:\/\//i.test(data.thumbnail_url) ? data.thumbnail_url.slice(0, 300) : fallbackThumb;
      const payload = {
        videoId,
        title: String(data.title || "").slice(0, 120),
        authorName: String(data.author_name || "").slice(0, 80),
        thumbnailUrl: safeThumb
      };
      if (youtubeMetaCache.size >= 200) {
        const firstKey = youtubeMetaCache.keys().next().value;
        if (firstKey) youtubeMetaCache.delete(firstKey);
      }
      youtubeMetaCache.set(videoId, { expiresAt: Date.now() + 30 * 60 * 1e3, payload });
      res.json(payload);
      return;
    }
  } catch {
  }
  res.json({
    videoId,
    title: "",
    authorName: "",
    thumbnailUrl: fallbackThumb
  });
});
app.patch("/api/tasks/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  const taskId = req.params.id;
  const existing = db.prepare("SELECT * FROM morning_tasks WHERE id = ? AND user_id = ?").get(taskId, userId);
  if (!existing) {
    res.status(404).json({ error: "Tarefa n\xE3o encontrada." });
    return;
  }
  const b = req.body;
  let updatedGoalId = existing.goal_id;
  if (b.goalId !== void 0) {
    if (!b.goalId) {
      updatedGoalId = null;
    } else {
      const ownedGoal = db.prepare("SELECT id FROM goals_level10 WHERE id = ? AND user_id = ?").get(String(b.goalId), userId);
      updatedGoalId = ownedGoal ? ownedGoal.id : null;
    }
  }
  markLocalUserWrite(userId);
  const rawPatchedTitle = b.title !== void 0 ? String(b.title).trim().slice(0, 140) : "";
  const updatedTitle = rawPatchedTitle || String(existing.title);
  const updatedDesc = b.description !== void 0 ? String(b.description).slice(0, 1e3) : String(existing.description);
  const updatedSaver = b.saverType !== void 0 && ALLOWED_SAVER_TYPES.has(String(b.saverType)) ? String(b.saverType) : String(existing.saver_type);
  const updatedFiee = b.fiee !== void 0 && ALLOWED_FIEE.has(String(b.fiee)) ? String(b.fiee) : String(existing.fiee);
  const updatedArea = b.lifeArea !== void 0 && ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : String(existing.life_area);
  const updatedDur = b.durationMinutes !== void 0 ? clampInt(b.durationMinutes, 1, 180, Number(existing.duration_minutes) || 10) : clampInt(existing.duration_minutes, 1, 180, 10);
  const updated6Min = b.sixMinDurationSeconds !== void 0 ? clampInt(b.sixMinDurationSeconds, 15, 300, Number(existing.six_min_duration_seconds) || 60) : clampInt(existing.six_min_duration_seconds, 15, 300, 60);
  const updatedTime = b.scheduledTime !== void 0 ? String(b.scheduledTime).slice(0, 10) : String(existing.scheduled_time);
  const updatedPrio = b.priority !== void 0 && ALLOWED_PRIORITIES.has(String(b.priority)) ? String(b.priority) : String(existing.priority);
  const updatedMetricLbl = b.targetMetricLabel !== void 0 ? String(b.targetMetricLabel).slice(0, 40) : String(existing.target_metric_label);
  const updatedMetricVal = b.targetMetricValue !== void 0 ? clampInt(b.targetMetricValue, 1, 1e4, Number(existing.target_metric_value) || 10) : clampInt(existing.target_metric_value, 1, 1e4, 10);
  const rawUpdatedDays = Array.isArray(b.daysOfWeek) ? Array.from(
    new Set(
      b.daysOfWeek.map((d) => Math.round(Number(d))).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ) : safeJsonParse(String(existing.days_of_week_json || "[0,1,2,3,4,5,6]"), [0, 1, 2, 3, 4, 5, 6]);
  const updatedDays = rawUpdatedDays.length > 0 ? rawUpdatedDays : [0, 1, 2, 3, 4, 5, 6];
  const updatedSubs = Array.isArray(b.subtasks) ? b.subtasks.filter((s) => s && typeof s === "object").slice(0, 30).map((s, idx) => {
    const obj = s;
    return {
      id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 64) : `sub-${idx + 1}`,
      label: String(obj.label || "").trim().slice(0, 140),
      done: Boolean(obj.done)
    };
  }).filter((s) => s.label.length > 0) : safeJsonParse(String(existing.subtasks_json || "[]"), []);
  const updatedOrder = b.sortOrder !== void 0 ? clampInt(b.sortOrder, 0, 1e3, Number(existing.sort_order) || 0) : Number(existing.sort_order);
  const updatedActive = b.active !== void 0 ? Boolean(b.active) : Boolean(existing.active);
  const ALLOWED_TASK_FORMATS_PATCH = /* @__PURE__ */ new Set([
    "standard",
    "timer_exercise",
    "video_youtube",
    "reading",
    "writing",
    "affirmation",
    "checklist"
  ]);
  const updatedScope = Boolean(existing.is_default_book_task) ? "morning" : b.routineScope === "morning" || b.routineScope === "daily" ? b.routineScope : String(existing.routine_scope || "morning");
  const updatedFormat = b.taskFormat !== void 0 && ALLOWED_TASK_FORMATS_PATCH.has(String(b.taskFormat)) ? String(b.taskFormat) : String(existing.task_format || "standard");
  const updatedYtUrl = b.youtubeUrl !== void 0 ? String(b.youtubeUrl || "").trim().slice(0, 300) : String(existing.youtube_url || "");
  const updatedYtId = b.youtubeUrl !== void 0 || b.youtubeVideoId !== void 0 ? extractYouTubeVideoId(
    updatedYtUrl || (typeof b.youtubeVideoId === "string" ? b.youtubeVideoId : "")
  ) : String(existing.youtube_video_id || "");
  const updatedReminderEnabled = b.reminderEnabled !== void 0 ? Boolean(b.reminderEnabled) : Boolean(existing.reminder_enabled);
  const updatedReminderTime = b.reminderTime !== void 0 ? typeof b.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.reminderTime.trim()) ? b.reminderTime.trim() : "" : String(existing.reminder_time || "");
  db.prepare(`
    UPDATE morning_tasks SET
      goal_id = ?, title = ?, description = ?, saver_type = ?, fiee = ?, life_area = ?,
      duration_minutes = ?, six_min_duration_seconds = ?, scheduled_time = ?, priority = ?,
      target_metric_label = ?, target_metric_value = ?, days_of_week_json = ?, subtasks_json = ?,
      sort_order = ?, active = ?,
      routine_scope = ?, task_format = ?, youtube_url = ?, youtube_video_id = ?,
      reminder_enabled = ?, reminder_time = ?
    WHERE id = ? AND user_id = ?
  `).run(
    updatedGoalId,
    updatedTitle,
    updatedDesc,
    updatedSaver,
    updatedFiee,
    updatedArea,
    updatedDur,
    updated6Min,
    updatedTime,
    updatedPrio,
    updatedMetricLbl,
    updatedMetricVal,
    JSON.stringify(updatedDays),
    JSON.stringify(updatedSubs),
    updatedOrder,
    updatedActive ? 1 : 0,
    updatedScope,
    updatedFormat,
    updatedYtUrl,
    updatedYtId,
    updatedReminderEnabled ? 1 : 0,
    updatedReminderTime,
    taskId,
    userId
  );
  void syncRecordToSupabase("morning_tasks", {
    id: taskId,
    user_id: userId,
    goal_id: updatedGoalId,
    title: updatedTitle,
    description: updatedDesc,
    saver_type: updatedSaver,
    fiee: updatedFiee,
    life_area: updatedArea,
    duration_minutes: updatedDur,
    six_min_duration_seconds: updated6Min,
    scheduled_time: updatedTime,
    priority: updatedPrio,
    target_metric_label: updatedMetricLbl,
    target_metric_value: updatedMetricVal,
    days_of_week: updatedDays,
    subtasks: updatedSubs,
    sort_order: updatedOrder,
    is_default_book_task: Boolean(existing.is_default_book_task),
    active: updatedActive,
    routine_scope: updatedScope,
    task_format: updatedFormat,
    youtube_url: updatedYtUrl,
    youtube_video_id: updatedYtId,
    reminder_enabled: updatedReminderEnabled,
    reminder_time: updatedReminderTime
  });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "morning_tasks" });
  res.json({ tasks: workspace?.tasks ?? [] });
});
app.delete("/api/tasks/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  db.prepare("DELETE FROM morning_tasks WHERE id = ? AND user_id = ?").run(req.params.id, userId);
  void deleteRecordFromSupabase("morning_tasks", { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "morning_tasks" });
  res.json({ tasks: workspace?.tasks ?? [] });
});
app.post("/api/goals", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  const b = req.body;
  const title = String(b.title || "").trim();
  if (!title) {
    res.status(400).json({ error: "Informe o t\xEDtulo da Meta de \xC1pice." });
    return;
  }
  const id = crypto4.randomUUID();
  const lifeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : "CARREIRA";
  const currentScore = clampInt(b.currentScore, 1, 10, 5);
  const targetScore = clampInt(b.targetScore, 1, 10, 10);
  const progressPct = clampInt(b.progressPct, 0, 100, Math.round(currentScore / targetScore * 100));
  const status = progressPct >= 100 ? "achieved" : "active";
  const targetDate = sanitizeIsoDate(b.targetDate);
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO goals_level10 (
      id, user_id, title, life_area, current_score, target_score, deep_why,
      identity_commitment, committed_action, frequency_label, target_date, progress_pct, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    title.slice(0, 160),
    lifeArea,
    currentScore,
    targetScore,
    String(b.deepWhy || "").slice(0, 1e3),
    String(b.identityCommitment || "").slice(0, 1e3),
    String(b.committedAction || "").slice(0, 1e3),
    String(b.frequencyLabel || "Di\xE1rio").slice(0, 60),
    targetDate,
    progressPct,
    status,
    createdAt
  );
  void syncRecordToSupabase("goals_level10", {
    id,
    user_id: userId,
    title: title.slice(0, 160),
    life_area: lifeArea,
    current_score: currentScore,
    target_score: targetScore,
    deep_why: String(b.deepWhy || "").slice(0, 1e3),
    identity_commitment: String(b.identityCommitment || "").slice(0, 1e3),
    committed_action: String(b.committedAction || "").slice(0, 1e3),
    frequency_label: String(b.frequencyLabel || "Di\xE1rio").slice(0, 60),
    target_date: targetDate,
    progress_pct: progressPct,
    status,
    created_at: createdAt
  });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "goals_level10" });
  res.status(201).json({ goals: workspace?.goals ?? [] });
});
app.patch("/api/goals/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  const existing = db.prepare("SELECT * FROM goals_level10 WHERE id = ? AND user_id = ?").get(req.params.id, userId);
  if (!existing) {
    res.status(404).json({ error: "Meta n\xE3o encontrada." });
    return;
  }
  const b = req.body;
  const nextTitle = b.title !== void 0 ? String(b.title).trim().slice(0, 160) : String(existing.title);
  const nextArea = b.lifeArea !== void 0 && ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : String(existing.life_area);
  const nextCurrent = b.currentScore !== void 0 ? clampInt(b.currentScore, 1, 10, Number(existing.current_score)) : Number(existing.current_score);
  const nextTarget = b.targetScore !== void 0 ? clampInt(b.targetScore, 1, 10, Number(existing.target_score)) : Number(existing.target_score);
  const nextWhy = b.deepWhy !== void 0 ? String(b.deepWhy).slice(0, 1e3) : String(existing.deep_why);
  const nextIdentity = b.identityCommitment !== void 0 ? String(b.identityCommitment).slice(0, 1e3) : String(existing.identity_commitment);
  const nextAction = b.committedAction !== void 0 ? String(b.committedAction).slice(0, 1e3) : String(existing.committed_action);
  const nextFreq = b.frequencyLabel !== void 0 ? String(b.frequencyLabel).slice(0, 60) : String(existing.frequency_label);
  const nextDate = b.targetDate !== void 0 ? sanitizeIsoDate(b.targetDate) : String(existing.target_date);
  const nextProgress = b.progressPct !== void 0 ? clampInt(b.progressPct, 0, 100, Number(existing.progress_pct)) : Number(existing.progress_pct);
  const rawStatus = b.status !== void 0 ? String(b.status) : nextProgress >= 100 ? "achieved" : String(existing.status);
  const nextStatus = rawStatus === "achieved" ? "achieved" : "active";
  db.prepare(`
    UPDATE goals_level10 SET
      title = ?, life_area = ?, current_score = ?, target_score = ?, deep_why = ?,
      identity_commitment = ?, committed_action = ?, frequency_label = ?, target_date = ?,
      progress_pct = ?, status = ?
    WHERE id = ? AND user_id = ?
  `).run(
    nextTitle,
    nextArea,
    nextCurrent,
    nextTarget,
    nextWhy,
    nextIdentity,
    nextAction,
    nextFreq,
    nextDate,
    nextProgress,
    nextStatus,
    req.params.id,
    userId
  );
  void syncRecordToSupabase("goals_level10", {
    id: req.params.id,
    user_id: userId,
    title: nextTitle,
    life_area: nextArea,
    current_score: nextCurrent,
    target_score: nextTarget,
    deep_why: nextWhy,
    identity_commitment: nextIdentity,
    committed_action: nextAction,
    frequency_label: nextFreq,
    target_date: nextDate,
    progress_pct: nextProgress,
    status: nextStatus
  });
  let goldGain = 0;
  let goalMonths = 1;
  markLocalUserWrite(userId);
  const wasAchieved = String(existing.status) === "achieved" || Number(existing.progress_pct ?? 0) >= 100;
  if (!wasAchieved && (nextStatus === "achieved" || nextProgress >= 100)) {
    const createdAtMs = existing.created_at ? Date.parse(String(existing.created_at)) : 0;
    const maturedEnough = !createdAtMs || Date.now() - createdAtMs >= 6e4;
    const todayKey = getLocalIsoDate();
    const userPrefRow = db.prepare("SELECT preferences_json FROM users WHERE id = ?").get(userId);
    const parsedPrefs = userPrefRow?.preferences_json ? JSON.parse(userPrefRow.preferences_json) : {};
    const existingKeys = Array.isArray(parsedPrefs?.goldWallet?.rewardedKeys) ? parsedPrefs.goldWallet.rewardedKeys : [];
    const goalsRewardedToday = existingKeys.filter(
      (k) => String(k).startsWith(`goal_day:${todayKey}:`)
    ).length;
    if (maturedEnough && goalsRewardedToday < 3) {
      const reward = computeGoalGoldReward({
        targetDate: nextDate,
        frequencyLabel: nextFreq,
        title: nextTitle
      });
      goalMonths = reward.months;
      goldGain = grantUserGold(userId, [
        { key: `goal:${req.params.id}`, amount: reward.gold },
        { key: `goal_day:${todayKey}:${req.params.id}`, amount: 0 }
      ]);
    }
  }
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "goals_level10" });
  res.json({
    goals: workspace?.goals ?? [],
    user: workspace?.user,
    goldGain,
    goalMonths
  });
});
app.delete("/api/goals/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  db.prepare("DELETE FROM goals_level10 WHERE id = ? AND user_id = ?").run(req.params.id, userId);
  void deleteRecordFromSupabase("goals_level10", { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "goals_level10" });
  res.json({ goals: workspace?.goals ?? [] });
});
app.post("/api/affirmations", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  const b = req.body;
  const whatIWant = String(b.whatIWant || "").trim().slice(0, 600);
  if (!whatIWant) {
    res.status(400).json({ error: "Preencha o Passo 1 (O que voc\xEA realmente quer)." });
    return;
  }
  const id = crypto4.randomUUID();
  const safeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : "MENTALIDADE";
  const safeWhy = String(b.whyIWantIt || "").trim().slice(0, 600);
  const safeBe = String(b.whoICommitToBe || "").trim().slice(0, 600);
  const safeDo = String(b.whatICommitToDo || "").trim().slice(0, 600);
  const safeQuote = String(b.inspiringQuote || "").trim().slice(0, 400);
  db.prepare(`
    INSERT INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id,
    userId,
    safeArea,
    whatIWant,
    safeWhy,
    safeBe,
    safeDo,
    safeQuote
  );
  void syncRecordToSupabase("affirmations", {
    id,
    user_id: userId,
    life_area: safeArea,
    what_i_want: whatIWant,
    why_i_want_it: safeWhy,
    who_i_commit_to_be: safeBe,
    what_i_commit_to_do: safeDo,
    inspiring_quote: safeQuote,
    active: true
  });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "affirmations" });
  res.status(201).json({ affirmations: workspace?.affirmations ?? [] });
});
app.patch("/api/affirmations/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  const existing = db.prepare("SELECT * FROM affirmations WHERE id = ? AND user_id = ?").get(req.params.id, userId);
  if (!existing) {
    res.status(404).json({ error: "Afirma\xE7\xE3o n\xE3o encontrada." });
    return;
  }
  const b = req.body;
  const nextArea = b.lifeArea !== void 0 && ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : String(existing.life_area);
  const nextWant = b.whatIWant !== void 0 ? String(b.whatIWant).trim().slice(0, 600) : String(existing.what_i_want);
  const nextWhy = b.whyIWantIt !== void 0 ? String(b.whyIWantIt).trim().slice(0, 600) : String(existing.why_i_want_it);
  const nextBe = b.whoICommitToBe !== void 0 ? String(b.whoICommitToBe).trim().slice(0, 600) : String(existing.who_i_commit_to_be);
  const nextDo = b.whatICommitToDo !== void 0 ? String(b.whatICommitToDo).trim().slice(0, 600) : String(existing.what_i_commit_to_do);
  const nextQuote = b.inspiringQuote !== void 0 ? String(b.inspiringQuote).trim().slice(0, 400) : String(existing.inspiring_quote);
  const nextActive = b.active !== void 0 ? Boolean(b.active) : Boolean(existing.active);
  db.prepare(`
    UPDATE affirmations SET
      life_area = ?, what_i_want = ?, why_i_want_it = ?, who_i_commit_to_be = ?,
      what_i_commit_to_do = ?, inspiring_quote = ?, active = ?
    WHERE id = ? AND user_id = ?
  `).run(nextArea, nextWant, nextWhy, nextBe, nextDo, nextQuote, nextActive ? 1 : 0, req.params.id, userId);
  void syncRecordToSupabase("affirmations", {
    id: req.params.id,
    user_id: userId,
    life_area: nextArea,
    what_i_want: nextWant,
    why_i_want_it: nextWhy,
    who_i_commit_to_be: nextBe,
    what_i_commit_to_do: nextDo,
    inspiring_quote: nextQuote,
    active: nextActive
  });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "affirmations" });
  res.json({ affirmations: workspace?.affirmations ?? [] });
});
app.delete("/api/affirmations/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  markLocalUserWrite(userId);
  db.prepare("DELETE FROM affirmations WHERE id = ? AND user_id = ?").run(req.params.id, userId);
  void deleteRecordFromSupabase("affirmations", { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "affirmations" });
  res.json({ affirmations: workspace?.affirmations ?? [] });
});
app.post("/api/daily-logs/toggle-task", requireAuth, (req, res) => {
  const userId = req.userId;
  const { taskId, date, completed, addedMinutes } = req.body;
  if (!taskId) {
    res.status(400).json({ error: "taskId obrigat\xF3rio." });
    return;
  }
  const targetDate = sanitizeIsoDate(date);
  const taskRow = db.prepare("SELECT id, duration_minutes, saver_type, target_metric_label, target_metric_value FROM morning_tasks WHERE id = ? AND user_id = ?").get(taskId, userId);
  if (!taskRow) {
    res.status(404).json({ error: "Tarefa n\xE3o pertence ao usu\xE1rio." });
    return;
  }
  let logRow = db.prepare("SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?").get(userId, targetDate);
  if (!logRow) {
    const newId = crypto4.randomUUID();
    db.prepare(
      "INSERT INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed) VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0)"
    ).run(newId, userId, targetDate, "[]", "[]");
    logRow = db.prepare("SELECT * FROM daily_logs WHERE id = ?").get(newId);
  }
  const prevIds = new Set(JSON.parse(String(logRow.completed_task_ids_json || "[]")));
  const wasCompleted = prevIds.has(taskId);
  const shouldComplete = typeof completed === "boolean" ? completed : !wasCompleted;
  if (shouldComplete) {
    prevIds.add(taskId);
  } else {
    prevIds.delete(taskId);
  }
  const activeTasksRaw = db.prepare("SELECT id, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1").all(userId);
  const scheduledTasks = getScheduledActiveTasksForDate(
    activeTasksRaw.map((t) => ({
      id: t.id,
      active: true,
      daysOfWeek: safeJsonParse(t.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
      routineScope: t.routine_scope === "daily" ? "daily" : "morning",
      isDefaultBookTask: Boolean(t.is_default_book_task)
    })),
    targetDate,
    "morning"
  );
  const activeSet = new Set(scheduledTasks.map((t) => t.id));
  const completedActiveCount = Array.from(prevIds).filter((id) => activeSet.has(id)).length;
  const wasRoutineDone = Boolean(logRow.routine_completed);
  const isRoutineDoneNow = activeSet.size > 0 && completedActiveCount >= activeSet.size;
  const canRewardDate = isWithinRewardDateWindow(targetDate);
  let xpDelta = 0;
  if (canRewardDate) {
    if (!wasCompleted && shouldComplete) xpDelta += 20;
    if (wasCompleted && !shouldComplete) xpDelta -= 20;
    if (!wasRoutineDone && isRoutineDoneNow) xpDelta += 60;
    if (wasRoutineDone && !isRoutineDoneNow) xpDelta -= 60;
  }
  const safeAddedMinutes = typeof addedMinutes === "number" && Number.isFinite(addedMinutes) ? clampInt(addedMinutes, -180, 180, 0) : null;
  const nextMinutes = Math.max(
    0,
    Math.min(
      1440,
      Number(logRow.minutes_focused ?? 0) + (safeAddedMinutes !== null ? safeAddedMinutes : !wasCompleted && shouldComplete ? taskRow.duration_minutes : wasCompleted && !shouldComplete ? -taskRow.duration_minutes : 0)
    )
  );
  let nextPages = Number(logRow.pages_read_today ?? 0);
  if (taskRow.saver_type === "READING" && !wasCompleted && shouldComplete && nextPages === 0) {
    nextPages = Number(taskRow.target_metric_value || 10);
  }
  markLocalUserWrite(userId);
  db.prepare(`
    UPDATE daily_logs
    SET completed_task_ids_json = ?, minutes_focused = ?, pages_read_today = ?, routine_completed = ?
    WHERE user_id = ? AND log_date = ?
  `).run(
    JSON.stringify(Array.from(prevIds)),
    nextMinutes,
    nextPages,
    isRoutineDoneNow ? 1 : 0,
    userId,
    targetDate
  );
  if (xpDelta !== 0) {
    db.prepare("UPDATE users SET xp = MAX(0, xp + ?) WHERE id = ?").run(xpDelta, userId);
    creditWeeklyLeagueXp(userId, xpDelta);
  }
  recomputeUserConsistencyStats(userId, targetDate);
  const goldAwards = [];
  if (canRewardDate && !wasCompleted && shouldComplete) {
    goldAwards.push({
      key: `task:${targetDate}:${taskId}`,
      amount: GOLD_REWARDS.TASK_COMPLETED
    });
  }
  const goldGain = grantUserGold(userId, goldAwards);
  const unlockedStreakItem = null;
  if (!wasRoutineDone && isRoutineDoneNow && canRewardDate) {
    const routineChallengeKey = `challenge-routine:${targetDate}`;
    if (!hasCareNotificationSentRecently(userId, routineChallengeKey, 24 * 60)) {
      recordCareLogAndSync({
        userId,
        triggerType: "challenge_progress",
        eventKey: routineChallengeKey,
        title: "Progresso di\xE1rio em desafios",
        body: "Rotina matinal 100% contabilizada",
        source: "fallback"
      });
      autoAdvanceUserChallenges(userId, ["streak_squad", "savers_30d", "morning_pact_1v1"], 1);
    }
    notifyStreakPartnersOnMorningComplete(userId, targetDate);
    advanceAndSyncMorningPacts(userId, targetDate);
  }
  if (taskRow.saver_type === "READING" && !wasCompleted && shouldComplete) {
    const readingChallengeKey = `challenge-reading:${targetDate}:${taskId}`;
    if (!hasCareNotificationSentRecently(userId, readingChallengeKey, 24 * 60)) {
      recordCareLogAndSync({
        userId,
        triggerType: "challenge_progress",
        eventKey: readingChallengeKey,
        title: "Progresso di\xE1rio de leitura",
        body: "Leitura contabilizada nos desafios",
        source: "fallback"
      });
      autoAdvanceUserChallenges(userId, ["reading_sprint"], Number(taskRow.target_metric_value || 10));
    }
  }
  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  const wakeSteps = JSON.parse(String(logRow.wake_steps_json || "[]"));
  const currentNma = Number(logRow.nma_score ?? 1);
  void syncRecordToSupabase(
    "daily_logs",
    buildDailyLogSupabasePayload({
      userId,
      logDate: targetDate,
      completedTaskIds: Array.from(prevIds),
      wakeStepsCompleted: wakeSteps,
      nmaScore: currentNma,
      minutesFocused: nextMinutes,
      pagesReadToday: nextPages,
      routineCompleted: isRoutineDoneNow
    }),
    "user_id,log_date"
  );
  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "daily_logs" });
  res.json({
    ...workspace,
    newlyUnlockedMedals: newMedals,
    goldGain,
    unlockedStreakItem
  });
});
app.post("/api/daily-logs/wake-step", requireAuth, (req, res) => {
  const userId = req.userId;
  const { step, date } = req.body;
  if (typeof step !== "number" || !Number.isInteger(step) || step < 1 || step > 5) {
    res.status(400).json({ error: "Passo IDA inv\xE1lido (inteiro de 1 a 5)." });
    return;
  }
  const targetDate = sanitizeIsoDate(date);
  let logRow = db.prepare("SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?").get(userId, targetDate);
  if (!logRow) {
    const newId = crypto4.randomUUID();
    db.prepare(
      "INSERT INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed) VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0)"
    ).run(newId, userId, targetDate, "[]", "[]");
    logRow = db.prepare("SELECT * FROM daily_logs WHERE id = ?").get(newId);
  }
  const steps = new Set(JSON.parse(String(logRow.wake_steps_json || "[]")));
  const had = steps.has(step);
  if (had) {
    steps.delete(step);
  } else {
    steps.add(step);
  }
  const sortedSteps = Array.from(steps).sort((a, b) => a - b);
  const nmaScore = calculateNmaScore(sortedSteps);
  db.prepare("UPDATE daily_logs SET wake_steps_json = ?, nma_score = ? WHERE user_id = ? AND log_date = ?").run(
    JSON.stringify(sortedSteps),
    nmaScore,
    userId,
    targetDate
  );
  markLocalUserWrite(userId);
  const canRewardWakeDate = isWithinRewardDateWindow(targetDate);
  let goldGain = 0;
  if (!had) {
    if (canRewardWakeDate) {
      db.prepare("UPDATE users SET xp = xp + 10 WHERE id = ?").run(userId);
      creditWeeklyLeagueXp(userId, 10);
      goldGain = grantUserGold(userId, [
        { key: `wake:${targetDate}:${step}`, amount: GOLD_REWARDS.WAKE_STEP_COMPLETED }
      ]);
    }
    if (nmaScore === 6) {
      const wakeChallengeKey = `challenge-wake:${targetDate}`;
      if (!hasCareNotificationSentRecently(userId, wakeChallengeKey, 24 * 60)) {
        recordCareLogAndSync({
          userId,
          triggerType: "challenge_progress",
          eventKey: wakeChallengeKey,
          title: "Progresso di\xE1rio IDA 6/6",
          body: "Despertar 6/6 contabilizado nos desafios",
          source: "fallback"
        });
        autoAdvanceUserChallenges(userId, ["shared_goal"], 1);
      }
    }
  } else if (canRewardWakeDate) {
    db.prepare("UPDATE users SET xp = MAX(0, xp - 10) WHERE id = ?").run(userId);
    creditWeeklyLeagueXp(userId, -10);
  }
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const user = mapUserRow(userRow);
  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  const completedTaskIds = JSON.parse(String(logRow.completed_task_ids_json || "[]"));
  void syncRecordToSupabase(
    "daily_logs",
    buildDailyLogSupabasePayload({
      userId,
      logDate: targetDate,
      completedTaskIds,
      wakeStepsCompleted: sortedSteps,
      nmaScore,
      minutesFocused: Number(logRow.minutes_focused ?? 0),
      pagesReadToday: Number(logRow.pages_read_today ?? 0),
      routineCompleted: Boolean(logRow.routine_completed)
    }),
    "user_id,log_date"
  );
  void syncRecordToSupabase("profiles", { id: userId, xp: user.xp, updated_at: (/* @__PURE__ */ new Date()).toISOString() });
  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "daily_logs" });
  res.json({ ...workspace, newlyUnlockedMedals: newMedals, goldGain });
});
app.post("/api/journal", requireAuth, (req, res) => {
  const userId = req.userId;
  const b = req.body;
  const targetDate = sanitizeIsoDate(b.date);
  const existing = db.prepare("SELECT * FROM journal_entries WHERE user_id = ? AND entry_date = ?").get(userId, targetDate);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const pagesRead = b.pagesRead !== void 0 ? clampInt(b.pagesRead, 0, 500, 0) : Number(existing?.pages_read ?? 0);
  const moodScore = b.moodScore !== void 0 ? clampInt(b.moodScore, 1, 10, 8) : Number(existing?.mood_score ?? 8);
  const energyScore = b.energyScore !== void 0 ? clampInt(b.energyScore, 1, 10, 8) : Number(existing?.energy_score ?? 8);
  const sharedToFeed = b.sharedToFeed !== void 0 ? Boolean(b.sharedToFeed) : Boolean(existing?.shared_to_feed ?? 0);
  const gratitude = b.gratitude !== void 0 ? String(b.gratitude).slice(0, 3e3) : String(existing?.gratitude ?? "");
  const accomplishments = b.accomplishments !== void 0 ? String(b.accomplishments).slice(0, 3e3) : String(existing?.accomplishments ?? "");
  const improvements = b.improvements !== void 0 ? String(b.improvements).slice(0, 3e3) : String(existing?.improvements ?? "");
  const commitments = b.commitments !== void 0 ? String(b.commitments).slice(0, 3e3) : String(existing?.commitments ?? "");
  const dailySynopsis = b.dailySynopsis !== void 0 ? String(b.dailySynopsis).slice(0, 3e3) : String(existing?.daily_synopsis ?? "");
  const dominantFeeling = b.dominantFeeling !== void 0 ? String(b.dominantFeeling).slice(0, 120) : String(existing?.dominant_feeling ?? "");
  const whatIDid = b.whatIDid !== void 0 ? String(b.whatIDid).slice(0, 4e3) : String(existing?.what_i_did ?? "");
  const likedMost = b.likedMost !== void 0 ? String(b.likedMost).slice(0, 3e3) : String(existing?.liked_most ?? "");
  const dislikedMost = b.dislikedMost !== void 0 ? String(b.dislikedMost).slice(0, 3e3) : String(existing?.disliked_most ?? "");
  const feelingsNotes = b.feelingsNotes !== void 0 ? String(b.feelingsNotes).slice(0, 4e3) : String(existing?.feelings_notes ?? "");
  const privateDiaryText = b.privateDiaryText !== void 0 ? String(b.privateDiaryText).slice(0, 2e4) : String(existing?.private_diary_text ?? "");
  const bookTitle = b.bookTitle !== void 0 ? String(b.bookTitle).slice(0, 180) : String(existing?.book_title ?? "");
  const readingInsights = b.readingInsights !== void 0 ? String(b.readingInsights).slice(0, 6e3) : String(existing?.reading_insights ?? "");
  let existingMorning = {};
  try {
    if (existing?.morning_checkin_json) {
      const parsed = JSON.parse(String(existing.morning_checkin_json));
      if (parsed && typeof parsed === "object") existingMorning = parsed;
    }
  } catch {
    existingMorning = {};
  }
  const mergedMorningCheckIn = b.morningCheckIn && typeof b.morningCheckIn === "object" ? {
    ...existingMorning,
    ...b.morningCheckIn.dominantFeeling !== void 0 ? { dominantFeeling: String(b.morningCheckIn.dominantFeeling).slice(0, 80) } : {},
    ...b.morningCheckIn.moodScore !== void 0 ? { moodScore: clampInt(b.morningCheckIn.moodScore, 1, 10, 8) } : {},
    ...b.morningCheckIn.energyScore !== void 0 ? { energyScore: clampInt(b.morningCheckIn.energyScore, 1, 10, 8) } : {},
    ...b.morningCheckIn.sleepQuality !== void 0 ? { sleepQuality: String(b.morningCheckIn.sleepQuality).slice(0, 30) } : {},
    ...b.morningCheckIn.sleepNotes !== void 0 ? { sleepNotes: String(b.morningCheckIn.sleepNotes).slice(0, 1e3) } : {},
    ...b.morningCheckIn.somethingBetter !== void 0 ? { somethingBetter: String(b.morningCheckIn.somethingBetter).slice(0, 30) } : {},
    ...b.morningCheckIn.badFeelingCalmed !== void 0 ? { badFeelingCalmed: String(b.morningCheckIn.badFeelingCalmed).slice(0, 30) } : {},
    ...b.morningCheckIn.thankedForWaking !== void 0 ? { thankedForWaking: Boolean(b.morningCheckIn.thankedForWaking) } : {},
    ...b.morningCheckIn.restedAndReady !== void 0 ? { restedAndReady: String(b.morningCheckIn.restedAndReady).slice(0, 30) } : {},
    ...b.morningCheckIn.morningNote !== void 0 ? { morningNote: String(b.morningCheckIn.morningNote).slice(0, 3e3) } : {},
    ...b.morningCheckIn.completedAt !== void 0 ? { completedAt: String(b.morningCheckIn.completedAt).slice(0, 40) } : {},
    ...b.morningCheckIn.eveningCompleted !== void 0 ? { eveningCompleted: Boolean(b.morningCheckIn.eveningCompleted) } : {}
  } : existingMorning;
  const morningCheckInJson = JSON.stringify(mergedMorningCheckIn);
  const journalId = existing ? String(existing.id) : crypto4.randomUUID();
  if (existing) {
    db.prepare(`
      UPDATE journal_entries SET
        gratitude = ?, accomplishments = ?, improvements = ?, commitments = ?,
        daily_synopsis = ?, dominant_feeling = ?, what_i_did = ?, liked_most = ?,
        disliked_most = ?, feelings_notes = ?, private_diary_text = ?,
        mood_score = ?, energy_score = ?, pages_read = ?,
        book_title = ?, reading_insights = ?, morning_checkin_json = ?, shared_to_feed = ?, updated_at = ?
      WHERE id = ?
    `).run(
      gratitude,
      accomplishments,
      improvements,
      commitments,
      dailySynopsis,
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      bookTitle,
      readingInsights,
      morningCheckInJson,
      sharedToFeed ? 1 : 0,
      nowIso,
      journalId
    );
  } else {
    db.prepare(`
      INSERT INTO journal_entries (
        id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
        daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
        feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
        book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      journalId,
      userId,
      targetDate,
      gratitude,
      accomplishments,
      improvements,
      commitments,
      dailySynopsis,
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      bookTitle,
      readingInsights,
      morningCheckInJson,
      sharedToFeed ? 1 : 0,
      nowIso
    );
    if (isWithinRewardDateWindow(targetDate)) {
      db.prepare("UPDATE users SET xp = xp + 25 WHERE id = ?").run(userId);
      creditWeeklyLeagueXp(userId, 25);
    }
  }
  const logRow = db.prepare("SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?").get(userId, targetDate);
  if (logRow) {
    const nextLogPages = Math.max(Number(logRow.pages_read_today ?? 0), pagesRead);
    db.prepare("UPDATE daily_logs SET pages_read_today = ? WHERE id = ?").run(
      nextLogPages,
      String(logRow.id)
    );
    void syncRecordToSupabase(
      "daily_logs",
      buildDailyLogSupabasePayload({
        userId,
        logDate: targetDate,
        completedTaskIds: JSON.parse(String(logRow.completed_task_ids_json || "[]")),
        wakeStepsCompleted: JSON.parse(String(logRow.wake_steps_json || "[]")),
        nmaScore: Number(logRow.nma_score ?? 1),
        minutesFocused: Number(logRow.minutes_focused ?? 0),
        pagesReadToday: nextLogPages,
        routineCompleted: Boolean(logRow.routine_completed),
        updatedAt: nowIso
      }),
      "user_id,log_date"
    );
  }
  const prevJournalPages = existing ? Number(existing.pages_read ?? 0) : 0;
  const pagesDelta = pagesRead - prevJournalPages;
  if (pagesDelta !== 0) {
    autoAdvanceUserChallenges(userId, ["reading_sprint"], pagesDelta);
  }
  markLocalUserWrite(userId);
  recomputeUserConsistencyStats(userId, targetDate);
  const goldGain = isWithinRewardDateWindow(targetDate) ? grantUserGold(userId, [
    { key: `journal:${targetDate}`, amount: GOLD_REWARDS.JOURNAL_SAVED }
  ]) : 0;
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const user = mapUserRow(userRow);
  const cleanSynopsis = dailySynopsis.trim();
  if (sharedToFeed && user.preferences.shareAchievements && cleanSynopsis.length > 0) {
    const postId = deterministicAchievementUuid(userId, `journal:${targetDate}`);
    const alreadyPosted = db.prepare("SELECT 1 FROM community_posts WHERE id = ?").get(postId);
    if (!alreadyPosted) {
      const snippet = cleanSynopsis.slice(0, 180);
      const jTitle = `Reflex\xE3o do Di\xE1rio \xB7 ${targetDate.split("-").reverse().join("/")}`;
      const jBadge = pagesRead > 0 ? `${pagesRead} p\xE1gs lidas` : `Energia ${energyScore}/10`;
      db.prepare(
        "INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(postId, userId, "journal_milestone", jTitle, snippet, jBadge, nowIso);
      void syncRecordToSupabase("community_posts", {
        id: postId,
        user_id: userId,
        post_type: "journal_milestone",
        title: jTitle,
        message: snippet,
        badge_label: jBadge,
        created_at: nowIso
      });
      const post = getCommunityFeed(userId).find((p) => p.id === postId);
      if (post) broadcastWs({ type: "feed:new", post });
    }
  }
  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  void syncRecordToSupabase(
    "journal_entries",
    {
      id: journalId,
      user_id: userId,
      entry_date: targetDate,
      gratitude,
      accomplishments,
      improvements,
      commitments,
      daily_synopsis: dailySynopsis,
      dominant_feeling: dominantFeeling,
      what_i_did: whatIDid,
      liked_most: likedMost,
      disliked_most: dislikedMost,
      feelings_notes: feelingsNotes,
      private_diary_text: privateDiaryText,
      mood_score: moodScore,
      energy_score: energyScore,
      pages_read: pagesRead,
      book_title: bookTitle,
      reading_insights: readingInsights,
      morning_checkin: mergedMorningCheckIn,
      shared_to_feed: sharedToFeed,
      updated_at: nowIso
    },
    "user_id,entry_date"
  );
  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: "workspace:sync", table: "journal_entries" });
  res.json({
    ...workspace,
    newlyUnlockedMedals: newMedals,
    goldGain
  });
});
app.post("/api/community/posts", requireAuth, (req, res) => {
  const userId = req.userId;
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const user = mapUserRow(userRow);
  if (!user.preferences.shareAchievements) {
    res.status(403).json({ error: "Ative o compartilhamento de vit\xF3rias no seu Perfil para publicar no Hub." });
    return;
  }
  const { achievementKey, clientDate } = req.body;
  const cleanKey = typeof achievementKey === "string" ? achievementKey.trim() : "";
  if (!cleanKey) {
    res.status(400).json({ error: "Selecione uma conquista realizada do seu perfil ou tarefas para compartilhar." });
    return;
  }
  const workspace = getUserWorkspace(userId);
  if (!workspace) {
    res.status(404).json({ error: "Workspace n\xE3o encontrado." });
    return;
  }
  const todayIso = sanitizeIsoDate(clientDate);
  const currentMonth = todayIso.slice(0, 7);
  const existingFeed = getCommunityFeed(userId);
  const shareables = buildShareableAchievements({
    user: workspace.user,
    medals: workspace.medals,
    tasks: workspace.tasks,
    goals: workspace.goals,
    logs: workspace.logs,
    existingFeedPosts: existingFeed,
    referenceDate: todayIso
  });
  const achievement = shareables.find((item) => item.key === cleanKey);
  if (!achievement || achievement.monthKey !== currentMonth) {
    res.status(400).json({ error: "Esta conquista n\xE3o est\xE1 dispon\xEDvel ou n\xE3o pertence ao m\xEAs atual." });
    return;
  }
  if (achievement.alreadyShared) {
    res.status(409).json({ error: "Voc\xEA j\xE1 compartilhou esta conquista no Hub neste m\xEAs." });
    return;
  }
  const postId = deterministicAchievementUuid(userId, achievement.key);
  const existingPk = db.prepare("SELECT 1 FROM community_posts WHERE id = ?").get(postId);
  if (existingPk) {
    res.status(409).json({ error: "Voc\xEA j\xE1 compartilhou esta conquista no Hub neste m\xEAs." });
    return;
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    postId,
    userId,
    achievement.postType,
    achievement.title,
    achievement.message,
    achievement.badgeLabel,
    nowIso
  );
  void syncRecordToSupabase("community_posts", {
    id: postId,
    user_id: userId,
    post_type: achievement.postType,
    title: achievement.title,
    message: achievement.message,
    badge_label: achievement.badgeLabel,
    created_at: nowIso
  });
  const goldGain = grantUserGold(userId, [
    { key: `share:${cleanKey}`, amount: GOLD_REWARDS.COMMUNITY_SHARE }
  ]);
  const newMedals = awardMedalsAndNotify(userId, false);
  const updatedFeed = getCommunityFeed(userId);
  const post = updatedFeed.find((p) => p.id === postId);
  if (post) {
    broadcastWs({ type: "feed:new", post });
    notifyFollowersOfUser(
      userId,
      `\u{1F525} ${user.fullName.split(" ")[0]} publicou uma conquista!`,
      `${achievement.title} \u2014 Entre na Arena para incentivar e manter sua ofensiva juntos!`,
      "social"
    );
  }
  const refreshedWorkspace = getUserWorkspace(userId);
  res.status(201).json({
    post,
    communityFeed: updatedFeed,
    user: refreshedWorkspace?.user,
    medals: refreshedWorkspace?.medals ?? workspace.medals,
    newlyUnlockedMedals: newMedals,
    goldGain
  });
});
app.post("/api/community/posts/:id/like", requireAuth, (req, res) => {
  const userId = req.userId;
  const postId = req.params.id;
  const postExists = db.prepare("SELECT id FROM community_posts WHERE id = ?").get(postId);
  if (!postExists) {
    res.status(404).json({ error: "Publica\xE7\xE3o n\xE3o encontrada." });
    return;
  }
  const existingLike = db.prepare("SELECT post_id FROM post_likes WHERE post_id = ? AND user_id = ?").get(postId, userId);
  if (existingLike) {
    db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(postId, userId);
    void deleteRecordFromSupabase("post_likes", { post_id: postId, user_id: userId });
  } else {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare("INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)").run(
      postId,
      userId,
      nowIso
    );
    void syncRecordToSupabase(
      "post_likes",
      { post_id: postId, user_id: userId, created_at: nowIso },
      "post_id,user_id"
    );
    const postRow = db.prepare("SELECT user_id, title FROM community_posts WHERE id = ?").get(postId);
    const actorRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
    if (postRow && postRow.user_id !== userId) {
      const actorName = (actorRow?.full_name || "Um praticante").split(" ")[0];
      void notifyUserInAppAndPush({
        targetUserId: postRow.user_id,
        title: `\u2764\uFE0F ${actorName} incentivou sua conquista!`,
        body: `Sua vit\xF3ria "${postRow.title}" recebeu incentivo no Hub Comunit\xE1rio.`,
        category: "social"
      });
    }
  }
  const countRow = db.prepare("SELECT COUNT(*) as c FROM post_likes WHERE post_id = ?").get(postId);
  const likesCount = Number(countRow.c ?? 0);
  broadcastWs({ type: "feed:liked", postId, likesCount });
  res.json({ postId, likesCount, likedByMe: !existingLike });
});
app.post("/api/community/groups/:id/join", requireAuth, (req, res) => {
  const userId = req.userId;
  const groupId = String(req.params.id || "").trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: "Grupo n\xE3o encontrado." });
    return;
  }
  if (access.visibility === "private" && !access.canView) {
    res.status(403).json({
      error: "Este grupo \xE9 privado. Entre utilizando o c\xF3digo de convite compartilhado pelo grupo."
    });
    return;
  }
  if (access.isMember) {
    db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").run(groupId, userId);
    void deleteRecordFromSupabase("group_members", { group_id: groupId, user_id: userId });
  } else {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare("INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)").run(
      groupId,
      userId,
      nowIso
    );
    void syncRecordToSupabase(
      "group_members",
      { group_id: groupId, user_id: userId, joined_at: nowIso },
      "group_id,user_id"
    );
    const actorRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
    const actorFirst = (actorRow?.full_name || "Novo praticante").split(" ")[0];
    if (access.creatorId && access.creatorId !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: access.creatorId,
        title: `\u{1F465} ${actorFirst} entrou no grupo "${access.name}"!`,
        body: "Seu grupo de responsabiliza\xE7\xE3o matinal acaba de ficar ainda mais forte.",
        category: "social"
      });
    }
  }
  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(groupId);
  res.json({ groups, newlyUnlockedMedals: newMedals, medals: getUserWorkspace(userId)?.medals ?? [] });
});
app.post("/api/community/groups/join-by-code", requireAuth, (req, res) => {
  const userId = req.userId;
  const rl = inviteCodeLimiter.check(`invite:${userId}`);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas tentativas de c\xF3digo de convite. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`
    });
    return;
  }
  const b = req.body;
  const rawCode = String(b.inviteCode || "").trim();
  if (rawCode.length < 4) {
    res.status(400).json({ error: "Informe um c\xF3digo de convite v\xE1lido para entrar no grupo." });
    return;
  }
  const result = joinAccountabilityGroupByCode(userId, rawCode);
  if (result.status === "not_found" || !result.groupId) {
    res.status(404).json({ error: "Nenhum grupo encontrado com esse c\xF3digo de convite." });
    return;
  }
  if (result.status === "joined" && result.joinedAt) {
    void syncRecordToSupabase(
      "group_members",
      { group_id: result.groupId, user_id: userId, joined_at: result.joinedAt },
      "group_id,user_id"
    );
    const actorRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
    const actorFirst = (actorRow?.full_name || "Novo praticante").split(" ")[0];
    if (result.creatorId && result.creatorId !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: result.creatorId,
        title: `\u{1F510} ${actorFirst} entrou no grupo "${result.groupName}" via convite!`,
        body: "Um novo parceiro acabou de desbloquear o acesso ao quadro do grupo.",
        category: "social"
      });
    }
  }
  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(result.groupId);
  res.json({
    status: result.status,
    groupId: result.groupId,
    groups,
    newlyUnlockedMedals: newMedals,
    medals: getUserWorkspace(userId)?.medals ?? []
  });
});
app.get("/api/community/groups/:id/board", requireAuth, (req, res) => {
  const userId = req.userId;
  const groupId = String(req.params.id || "").trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: "Grupo n\xE3o encontrado." });
    return;
  }
  if (!access.canView) {
    res.status(403).json({ error: "Acesso restrito aos membros deste grupo privado." });
    return;
  }
  const board = getGroupBoard(groupId, userId);
  if (!board) {
    res.status(404).json({ error: "Quadro do grupo indispon\xEDvel." });
    return;
  }
  res.json({ board });
});
app.post("/api/community/groups/:id/messages", requireAuth, (req, res) => {
  const userId = req.userId;
  const groupId = String(req.params.id || "").trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: "Grupo n\xE3o encontrado." });
    return;
  }
  if (!access.isMember && access.creatorId !== userId) {
    res.status(403).json({ error: "Entre no grupo para registrar atualiza\xE7\xF5es no quadro." });
    return;
  }
  const b = req.body;
  const content = String(b.content || "").trim().slice(0, 400);
  if (content.length < 2) {
    res.status(400).json({ error: "Escreva uma mensagem com pelo menos 2 caracteres." });
    return;
  }
  const allowedMessageTypes = /* @__PURE__ */ new Set(["checkin", "encouragement", "goal_update", "milestone"]);
  const messageType = allowedMessageTypes.has(String(b.messageType)) ? String(b.messageType) : "checkin";
  const messageId = crypto4.randomUUID();
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const message = insertGroupMessage({
    id: messageId,
    groupId,
    userId,
    messageType,
    content,
    createdAt
  });
  if (!message) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado ao registrar mensagem." });
    return;
  }
  void syncRecordToSupabase("group_messages", {
    id: messageId,
    group_id: groupId,
    user_id: userId,
    message_type: messageType,
    content,
    created_at: createdAt
  });
  broadcastGroupUpdate(groupId);
  const board = getGroupBoard(groupId, userId);
  res.status(201).json({ message, board });
});
app.post("/api/community/groups", requireAuth, (req, res) => {
  const userId = req.userId;
  const b = req.body;
  const name = String(b.name || "").trim().slice(0, 80);
  if (name.length < 3) {
    res.status(400).json({ error: "Informe um nome com pelo menos 3 caracteres para o grupo." });
    return;
  }
  const rawFocus = String(b.focusArea || "MENTALIDADE").trim().toUpperCase();
  const focusArea = ALLOWED_LIFE_AREAS.has(rawFocus) ? rawFocus : "MENTALIDADE";
  const description = String(b.description || "").trim().slice(0, 280) || "Tribo matinal comprometida com consist\xEAncia di\xE1ria, h\xE1bitos e alta performance.";
  const wakeUpWindow = String(b.wakeUpWindow || "05:30 - 07:00").trim().slice(0, 40);
  const visibility = b.visibility === "private" ? "private" : "open";
  const inviteCode = visibility === "private" ? generateGroupInviteCode() : null;
  const groupId = crypto4.randomUUID();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "INSERT INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(groupId, userId, name, focusArea, description, wakeUpWindow, visibility, inviteCode);
  db.prepare("INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)").run(
    groupId,
    userId,
    nowIso
  );
  void syncRecordToSupabase("accountability_groups", {
    id: groupId,
    creator_id: isValidUuid(userId) ? userId : null,
    name,
    focus_area: focusArea,
    description,
    wake_up_window: wakeUpWindow,
    visibility,
    invite_code: inviteCode,
    created_at: nowIso
  });
  void syncRecordToSupabase(
    "group_members",
    { group_id: groupId, user_id: userId, joined_at: nowIso },
    "group_id,user_id"
  );
  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(groupId);
  res.status(201).json({
    groupId,
    visibility,
    inviteCode,
    groups,
    newlyUnlockedMedals: newMedals,
    medals: getUserWorkspace(userId)?.medals ?? []
  });
});
app.post("/api/community/follows/:id/toggle", requireAuth, (req, res) => {
  const userId = req.userId;
  const targetUserId = String(req.params.id || "").trim();
  if (!targetUserId || targetUserId === userId) {
    res.status(400).json({ error: "Usu\xE1rio inv\xE1lido para seguir." });
    return;
  }
  const targetExists = db.prepare("SELECT id FROM users WHERE id = ?").get(targetUserId);
  if (!targetExists) {
    res.status(404).json({ error: "Praticante n\xE3o encontrado." });
    return;
  }
  const existing = db.prepare("SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?").get(userId, targetUserId);
  if (existing) {
    db.prepare("DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?").run(
      userId,
      targetUserId
    );
    void deleteRecordFromSupabase("user_follows", {
      follower_id: userId,
      following_id: targetUserId
    });
  } else {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare("INSERT INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)").run(
      userId,
      targetUserId,
      nowIso
    );
    void syncRecordToSupabase(
      "user_follows",
      { follower_id: userId, following_id: targetUserId, created_at: nowIso },
      "follower_id,following_id"
    );
    const actorRow = db.prepare("SELECT full_name, streak FROM users WHERE id = ?").get(userId);
    const actorName = (actorRow?.full_name || "Um praticante").split(" ")[0];
    void notifyUserInAppAndPush({
      targetUserId,
      title: `\u{1F91D} ${actorName} come\xE7ou a seguir voc\xEA!`,
      body: `Voc\xEAs agora formam uma dupla de ofensiva na Comunidade Ruptura!`,
      category: "social"
    });
  }
  const socialConnections = getSocialConnections(userId);
  broadcastWs({ type: "group:updated" });
  res.json({
    following: !existing,
    socialConnections
  });
});
var contactsMatchLimiter = createRateLimiter({ windowMs: 10 * 6e4, maxRequests: 5 });
app.post("/api/social/contacts/match", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rl = contactsMatchLimiter.check(`contacts:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Muitas buscas de contatos seguidas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`
    });
    return;
  }
  const b = req.body;
  const rawContacts = Array.isArray(b.contacts) ? b.contacts.filter((c) => c && typeof c.email === "string").map((c) => ({
    name: typeof c.name === "string" ? c.name.trim().slice(0, 80) : void 0,
    email: String(c.email)
  })) : [];
  const sanitized = deduplicateContacts(rawContacts, MAX_CONTACT_LOOKUP_BATCH);
  if (sanitized.length === 0) {
    res.status(400).json({
      error: "Informe ou importe pelo menos 1 endere\xE7o de e-mail v\xE1lido para procurar amigos."
    });
    return;
  }
  const emails = sanitized.map((c) => c.email);
  const contactNameMap = new Map(sanitized.map((c) => [c.email, c.name]));
  const localMatches = findUsersByEmails(userId, emails);
  const byUserId = /* @__PURE__ */ new Map();
  for (const item of localMatches) {
    byUserId.set(item.userId, {
      ...item,
      contactName: contactNameMap.get(item.matchedEmail)
    });
  }
  if (isSupabaseConfigured()) {
    const remoteProfiles = await fetchProfilesByEmailsFromSupabase(emails, userId);
    if (remoteProfiles.length > 0) {
      const viewerContext = getViewerFollowSnapshot(userId);
      for (const rp of remoteProfiles) {
        if (!byUserId.has(rp.id)) {
          byUserId.set(rp.id, {
            ...buildSocialConnectionItem({
              id: rp.id,
              fullName: rp.fullName,
              username: rp.username,
              bio: rp.bio,
              xp: rp.xp,
              streak: rp.streak,
              totalCompletedDays: rp.totalCompletedDays,
              avatar: rp.avatar,
              viewerContext
            }),
            matchedEmail: rp.email,
            contactName: contactNameMap.get(rp.email)
          });
        }
      }
    }
  }
  const matches = Array.from(byUserId.values()).sort((a, bItem) => {
    if (a.isFollowing !== bItem.isFollowing) return a.isFollowing ? 1 : -1;
    return bItem.xp - a.xp;
  });
  const matchedEmailSet = new Set(matches.map((m) => m.matchedEmail.toLowerCase()));
  const meRow = db.prepare("SELECT LOWER(email) AS email FROM users WHERE id = ?").get(userId);
  const myEmail = (meRow?.email || "").toLowerCase();
  const unmatchedContacts = sanitized.filter(
    (c) => !matchedEmailSet.has(c.email) && c.email !== myEmail
  );
  res.json({
    checkedCount: sanitized.length,
    matches,
    unmatchedContacts
  });
});
app.post("/api/community/challenges", requireAuth, (req, res) => {
  const userId = req.userId;
  const b = req.body;
  const title = String(b.title || "").trim().slice(0, 90);
  if (title.length < 3) {
    res.status(400).json({ error: "Informe um t\xEDtulo para o desafio ou meta coletiva." });
    return;
  }
  const groupId = typeof b.groupId === "string" && b.groupId.trim() ? b.groupId.trim() : null;
  if (groupId) {
    const access = canAccessAccountabilityGroup(groupId, userId);
    if (!access.exists) {
      res.status(404).json({ error: "Grupo vinculado n\xE3o encontrado." });
      return;
    }
    if (!access.isMember && access.creatorId !== userId) {
      res.status(403).json({
        error: "Entre no grupo antes de criar uma meta ou desafio vinculado a ele."
      });
      return;
    }
  }
  const allowedTypes = /* @__PURE__ */ new Set(["streak_squad", "shared_goal", "reading_sprint", "savers_30d", "morning_pact_1v1"]);
  const challengeType = allowedTypes.has(String(b.challengeType)) ? String(b.challengeType) : "shared_goal";
  const allowedAreas = /* @__PURE__ */ new Set([
    "SAUDE",
    "FINANCAS",
    "CARREIRA",
    "RELACIONAMENTOS",
    "MENTALIDADE",
    "ESPIRITUALIDADE"
  ]);
  const lifeArea = allowedAreas.has(String(b.lifeArea)) ? String(b.lifeArea) : "MENTALIDADE";
  const targetValue = clampInt(b.targetValue, 1, 1e5, 30);
  const metricLabel = String(b.metricLabel || "dias").trim().slice(0, 32) || "dias";
  const description = String(b.description || "").trim().slice(0, 280) || "Meta coletiva criada na comunidade para evolu\xE7\xE3o conjunta.";
  const defaultTargetDt = /* @__PURE__ */ new Date();
  defaultTargetDt.setDate(defaultTargetDt.getDate() + 30);
  const targetDate = typeof b.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.targetDate) ? b.targetDate : getLocalIsoDate(defaultTargetDt);
  const challengeId = crypto4.randomUUID();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    challengeId,
    userId,
    groupId,
    title,
    description,
    challengeType,
    lifeArea,
    targetValue,
    metricLabel,
    targetDate,
    nowIso
  );
  db.prepare(`
    INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
    VALUES (?, ?, 0, ?, ?)
  `).run(challengeId, userId, nowIso, nowIso);
  void syncRecordToSupabase("community_challenges", {
    id: challengeId,
    creator_id: isValidUuid(userId) ? userId : null,
    group_id: groupId,
    title,
    description,
    challenge_type: challengeType,
    life_area: lifeArea,
    target_value: targetValue,
    metric_label: metricLabel,
    target_date: targetDate,
    created_at: nowIso
  });
  void syncRecordToSupabase(
    "challenge_participants",
    {
      challenge_id: challengeId,
      user_id: userId,
      contribution_value: 0,
      joined_at: nowIso,
      updated_at: nowIso
    },
    "challenge_id,user_id"
  );
  const challenges = getCommunityChallenges(userId);
  broadcastGroupUpdate(groupId ?? void 0);
  res.status(201).json({ challenges });
});
app.post("/api/community/challenges/:id/join", requireAuth, (req, res) => {
  const userId = req.userId;
  const challengeId = String(req.params.id || "").trim();
  const exists = db.prepare("SELECT id, group_id FROM community_challenges WHERE id = ?").get(challengeId);
  if (!exists) {
    res.status(404).json({ error: "Desafio ou meta coletiva n\xE3o encontrado." });
    return;
  }
  if (exists.group_id) {
    const access = canAccessAccountabilityGroup(exists.group_id, userId);
    if (!access.canView) {
      res.status(403).json({
        error: "Este desafio pertence a um grupo privado. Entre no grupo antes de participar."
      });
      return;
    }
  }
  const part = db.prepare("SELECT challenge_id FROM challenge_participants WHERE challenge_id = ? AND user_id = ?").get(challengeId, userId);
  if (part) {
    db.prepare("DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?").run(
      challengeId,
      userId
    );
    void deleteRecordFromSupabase("challenge_participants", {
      challenge_id: challengeId,
      user_id: userId
    });
  } else {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare(`
      INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
      VALUES (?, ?, 0, ?, ?)
    `).run(challengeId, userId, nowIso, nowIso);
    void syncRecordToSupabase(
      "challenge_participants",
      {
        challenge_id: challengeId,
        user_id: userId,
        contribution_value: 0,
        joined_at: nowIso,
        updated_at: nowIso
      },
      "challenge_id,user_id"
    );
    const chRow = db.prepare("SELECT title, creator_id FROM community_challenges WHERE id = ?").get(challengeId);
    const actorRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
    const actorFirst = (actorRow?.full_name || "Novo parceiro").split(" ")[0];
    if (chRow?.creator_id && chRow.creator_id !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: chRow.creator_id,
        title: `\u{1F3AF} ${actorFirst} entrou no seu desafio!`,
        body: `Agora voc\xEAs perseguem juntos a meta "${chRow.title}".`,
        category: "goal"
      });
    }
  }
  const challenges = getCommunityChallenges(userId);
  broadcastWs({ type: "group:updated" });
  res.json({ challenges });
});
app.post("/api/community/challenges/:id/progress", requireAuth, (req, res) => {
  const userId = req.userId;
  const rl = challengeProgressLimiter.check(`ch-prog:${userId}`);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas contribui\xE7\xF5es seguidas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`
    });
    return;
  }
  const challengeId = String(req.params.id || "").trim();
  const b = req.body;
  const delta = clampInt(b.delta, 1, 500, 1);
  const exists = db.prepare("SELECT id, group_id FROM community_challenges WHERE id = ?").get(challengeId);
  if (!exists) {
    res.status(404).json({ error: "Desafio ou meta coletiva n\xE3o encontrado." });
    return;
  }
  if (exists.group_id) {
    const access = canAccessAccountabilityGroup(exists.group_id, userId);
    if (!access.canView) {
      res.status(403).json({
        error: "Este desafio pertence a um grupo privado. Entre no grupo antes de registrar progresso."
      });
      return;
    }
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const part = db.prepare(
    "SELECT contribution_value, joined_at FROM challenge_participants WHERE challenge_id = ? AND user_id = ?"
  ).get(challengeId, userId);
  const nextValue = (part ? Number(part.contribution_value ?? 0) : 0) + delta;
  const joinedAt = part?.joined_at || nowIso;
  db.prepare(`
    INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(challenge_id, user_id) DO UPDATE SET
      contribution_value = excluded.contribution_value,
      updated_at = excluded.updated_at
  `).run(challengeId, userId, nextValue, joinedAt, nowIso);
  const xpEventKey = `challenge-xp:${challengeId}:${getLocalIsoDate()}`;
  const alreadyAwardedXpToday = hasCareNotificationSentRecently(userId, xpEventKey, 24 * 60);
  let goldGain = 0;
  if (!alreadyAwardedXpToday) {
    db.prepare("UPDATE users SET xp = xp + 10 WHERE id = ?").run(userId);
    creditWeeklyLeagueXp(userId, 10);
    goldGain = grantUserGold(userId, [
      { key: xpEventKey, amount: GOLD_REWARDS.CHALLENGE_CONTRIBUTION }
    ]);
    recordCareLogAndSync({
      userId,
      triggerType: "challenge_xp",
      eventKey: xpEventKey,
      title: "Avan\xE7o em meta coletiva",
      body: `+10 XP \xB7 +${GOLD_REWARDS.CHALLENGE_CONTRIBUTION} Gold`,
      source: "user"
    });
  }
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = mapUserRow(userRow);
  void syncRecordToSupabase(
    "challenge_participants",
    {
      challenge_id: challengeId,
      user_id: userId,
      contribution_value: nextValue,
      joined_at: joinedAt,
      updated_at: nowIso
    },
    "challenge_id,user_id"
  );
  void syncRecordToSupabase("profiles", {
    id: userId,
    xp: updatedUser.xp,
    updated_at: nowIso
  });
  const challenges = getCommunityChallenges(userId);
  const challengeInfo = challenges.find((c) => c.id === challengeId);
  if (challengeInfo) {
    const pushThrottleKey = `challenge-push:${challengeId}:${userId}`;
    const recentlyPushed = hasCareNotificationSentRecently(userId, pushThrottleKey, 15);
    if (!recentlyPushed) {
      recordCareLogAndSync({
        userId,
        triggerType: "challenge_push_throttle",
        eventKey: pushThrottleKey,
        title: challengeInfo.title,
        body: `+${delta}`,
        source: "user"
      });
      const firstName = updatedUser.fullName.split(" ")[0];
      const pushTargets = challengeInfo.participants.filter((p) => p.userId !== userId).slice(0, 50);
      void (async () => {
        const BATCH_SIZE = 15;
        for (let i = 0; i < pushTargets.length; i += BATCH_SIZE) {
          await Promise.allSettled(
            pushTargets.slice(i, i + BATCH_SIZE).map(
              (partUser) => notifyUserInAppAndPush({
                targetUserId: partUser.userId,
                title: `\u26A1 ${firstName} avan\xE7ou na meta coletiva!`,
                body: `+${delta} ${challengeInfo.metricLabel} em "${challengeInfo.title}" (${challengeInfo.progressPct}% conclu\xEDdo).`,
                category: "goal"
              })
            )
          );
        }
      })();
    }
  }
  broadcastWs({ type: "group:updated" });
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  res.json({
    challenges,
    user: updatedUser,
    leaderboard: getLeaderboard(12),
    goldGain
  });
});
app.get("/api/users/:id/public", requireAuth, async (req, res) => {
  const targetId = String(req.params.id);
  if (isSupabaseConfigured() && isValidUuid(targetId)) {
    const remoteSnapshot = await fetchPublicProfileSnapshotFromSupabase(targetId);
    if (remoteSnapshot) {
      mergePublicProfileSnapshotIntoSqlite(remoteSnapshot);
    }
  }
  const profile = getPublicProfile(targetId, req.userId);
  if (!profile) {
    res.status(404).json({ error: "Perfil n\xE3o encontrado." });
    return;
  }
  res.json({ profile });
});
app.get("/api/community/feed", requireAuth, async (req, res) => {
  const userId = req.userId;
  const before = typeof req.query.before === "string" ? req.query.before.trim() : "";
  const rawLimit = Number(req.query.limit ?? 20);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
  if (isSupabaseConfigured() && !before) {
    await syncCommunityFromSupabase();
  }
  let rows = getCommunityFeed(userId, limit + 1, before || void 0);
  if (isSupabaseConfigured() && before && rows.length <= limit) {
    const remotePage = await fetchMoreCommunityPostsFromSupabase(before, limit + 1);
    if (remotePage && remotePage.posts.length > 0) {
      mergePagedCommunityPostsIntoSqlite(remotePage);
      rows = getCommunityFeed(userId, limit + 1, before || void 0);
    }
  }
  res.json({
    posts: rows.slice(0, limit),
    hasMore: rows.length > limit
  });
});
app.get("/api/push/vapid-public-key", (_req, res) => {
  res.json({
    publicKey: vapidReady ? vapidConfig.publicKey : "",
    enabled: vapidReady
  });
});
app.post("/api/push/subscribe", requireAuth, (req, res) => {
  const userId = req.userId;
  const body = req.body;
  const endpoint = String(body.endpoint || "").trim();
  const p256dh = String(body.keys?.p256dh || "").trim();
  const authKey = String(body.keys?.auth || "").trim();
  const tzOffsetRaw = Number(body.timezoneOffsetMinutes);
  const timezoneOffsetMinutes = Number.isFinite(tzOffsetRaw) ? Math.max(-840, Math.min(840, Math.round(tzOffsetRaw))) : 180;
  if (!endpoint || !p256dh || !authKey) {
    res.status(400).json({ error: "Inscri\xE7\xE3o Web Push inv\xE1lida ou incompleta." });
    return;
  }
  if (!isAllowedPushEndpoint(endpoint)) {
    res.status(400).json({
      error: "Endpoint Web Push inv\xE1lido ou fora dos provedores oficiais suportados."
    });
    return;
  }
  const saved = upsertPushSubscription({
    userId,
    endpoint,
    p256dh,
    auth: authKey,
    timezoneOffsetMinutes
  });
  void syncRecordToSupabase(
    "push_subscriptions",
    {
      id: saved.id,
      user_id: userId,
      endpoint: saved.endpoint,
      p256dh: saved.p256dh,
      auth: saved.auth,
      timezone_offset_minutes: saved.timezoneOffsetMinutes,
      last_sent_date: saved.lastSentDate,
      created_at: saved.createdAt,
      updated_at: saved.updatedAt
    },
    "endpoint"
  );
  res.status(201).json({ ok: true, id: saved.id });
});
app.delete("/api/push/subscribe", requireAuth, (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : void 0;
  deletePushSubscription(userId, endpoint);
  void deleteRecordFromSupabase(
    "push_subscriptions",
    endpoint ? { endpoint, user_id: userId } : { user_id: userId }
  );
  res.json({ ok: true });
});
var pushTestLimiter = createRateLimiter({ maxRequests: 5, windowMs: 10 * 6e4 });
var visionSearchLimiter = createRateLimiter({ maxRequests: 30, windowMs: 5 * 6e4 });
var visionPhraseLimiter = createRateLimiter({ maxRequests: 6, windowMs: 10 * 6e4 });
app.post("/api/push/test", requireAuth, async (req, res) => {
  const userId = req.userId;
  const limit = pushTestLimiter.check(`push-test:${userId}`);
  if (!limit.allowed) {
    res.status(429).json({ error: "Aguarde alguns minutos antes de testar o Push novamente." });
    return;
  }
  if (!vapidReady) {
    res.status(503).json({
      error: "Web Push indispon\xEDvel neste servidor (chaves VAPID n\xE3o configuradas)."
    });
    return;
  }
  const subs = getUserPushSubscriptions(userId);
  if (subs.length === 0) {
    res.json({
      sent: 0,
      failed: 0,
      message: "Nenhum dispositivo inscrito ainda neste navegador. Ative o Push primeiro."
    });
    return;
  }
  const userRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
  const firstName = (userRow?.full_name || "Praticante").split(" ")[0];
  let sent = 0;
  let failed = 0;
  const payload = JSON.stringify({
    title: `Ruptura \xB7 Tudo pronto, ${firstName}!`,
    body: "Notifica\xE7\xF5es em segundo plano ativas. Seu lembrete matinal funcionar\xE1 mesmo com o app fechado.",
    url: "/",
    tag: "ruptura-push-test"
  });
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth }
        },
        payload
      );
      sent += 1;
    } catch (err) {
      failed += 1;
      const statusCode = err?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        deletePushSubscriptionByEndpoint(sub.endpoint);
        void deleteRecordFromSupabase("push_subscriptions", { endpoint: sub.endpoint });
      }
    }
  }
  res.json({
    sent,
    failed,
    message: sent > 0 ? `Push enviado para ${sent} dispositivo(s). Confira sua central de notifica\xE7\xF5es.` : "N\xE3o foi poss\xEDvel entregar o push para a inscri\xE7\xE3o atual. Reative as notifica\xE7\xF5es."
  });
});
function buildUserAiCareContext(userId, timezoneOffsetMinutes = 180, alarmId) {
  const userRow = db.prepare("SELECT id, full_name, streak, preferences_json, created_at FROM users WHERE id = ?").get(userId);
  if (!userRow) return null;
  const prefs = {
    ...DEFAULT_PREFERENCES,
    ...JSON.parse(String(userRow.preferences_json || "{}"))
  };
  const careProfile = normalizeCareProfile(prefs.careProfile);
  const now = /* @__PURE__ */ new Date();
  const { hhmm, isoDate } = computeLocalTimeAtOffset(now, timezoneOffsetMinutes);
  const localMs = now.getTime() - timezoneOffsetMinutes * 6e4;
  const localDayOfWeek = new Date(localMs).getUTCDay();
  const logRow = db.prepare("SELECT completed_task_ids_json FROM daily_logs WHERE user_id = ? AND log_date = ?").get(userId, isoDate);
  const activeTasksRaw = db.prepare(
    "SELECT id, title, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1 ORDER BY sort_order ASC"
  ).all(userId);
  const activeTasks = getScheduledActiveTasksForDate(
    activeTasksRaw.map((t) => ({
      id: t.id,
      title: t.title,
      active: true,
      daysOfWeek: safeJsonParse(t.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
      routineScope: t.routine_scope === "daily" ? "daily" : "morning",
      isDefaultBookTask: Boolean(t.is_default_book_task)
    })),
    isoDate,
    "morning"
  );
  const completedIds = new Set(
    logRow?.completed_task_ids_json ? JSON.parse(logRow.completed_task_ids_json) : []
  );
  const completedTodayCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
  const nextPending = activeTasks.find((t) => !completedIds.has(t.id));
  const activeGoals = db.prepare("SELECT title, progress_pct FROM goals_level10 WHERE user_id = ? AND status = ? ORDER BY progress_pct DESC LIMIT 3").all(userId, "active");
  const topGoal = activeGoals[0];
  const activeGoalTitles = activeGoals.map((g) => g.title).filter(Boolean);
  const activeAffs = db.prepare("SELECT what_i_want, who_i_commit_to_be FROM affirmations WHERE user_id = ? AND active = 1 ORDER BY rowid DESC LIMIT 2").all(userId);
  const topAff = activeAffs[0];
  const topAffirmationText = topAff?.what_i_want ? [topAff.what_i_want, topAff.who_i_commit_to_be].filter(Boolean).join(" \xB7 ").slice(0, 180) : void 0;
  const identityNotes = activeAffs.map((a) => [a.what_i_want, a.who_i_commit_to_be].filter(Boolean).join(" \xB7 ").slice(0, 140)).filter(Boolean);
  const recentJournals = getUserRecentJournalsForAi(userId, 3);
  const lastActiveMs = careProfile.lastActiveAt ? new Date(careProfile.lastActiveAt).getTime() : new Date(userRow.created_at).getTime();
  const hoursSinceLastActive = Math.max(0, (Date.now() - lastActiveMs) / 36e5);
  const alarm = alarmId ? careProfile.alarms.find((a) => a.id === alarmId) : void 0;
  return {
    userId,
    fullName: String(userRow.full_name || "Praticante"),
    careProfile,
    streak: Number(userRow.streak ?? 0),
    completedTodayCount,
    totalTasksCount: activeTasks.length,
    nextPendingTaskTitle: nextPending?.title,
    topGoalTitle: topGoal?.title,
    topGoalProgressPct: topGoal?.progress_pct,
    activeGoalTitles,
    topAffirmationText,
    identityNotes,
    recentJournals,
    localIsoDate: isoDate,
    localHHMM: hhmm,
    localDayOfWeek,
    hoursSinceLastActive,
    alarm
  };
}
app.get("/api/care/status", requireAuth, (_req, res) => {
  res.json({
    geminiConfigured: isGeminiCareConfigured(),
    model: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim()
  });
});
var dailyWelcomeRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1e3,
  maxRequests: 20
});
var inFlightAiGenerations = /* @__PURE__ */ new Map();
async function getOrFetchCachedAiMessage(cacheKey) {
  const local = getPregeneratedAiMessage(cacheKey);
  if (local && local.body) return local;
  if (!isSupabaseConfigured()) return null;
  const remote = await fetchPregeneratedAiMessageFromSupabase(cacheKey);
  if (remote && remote.body) {
    savePregeneratedAiMessage({
      cacheKey: remote.cacheKey,
      userId: remote.userId,
      triggerType: remote.triggerType,
      title: remote.title,
      body: remote.body,
      angryPhrase: remote.angryPhrase ?? void 0,
      source: remote.source
    });
    return {
      title: remote.title,
      body: remote.body,
      angryPhrase: remote.angryPhrase ?? void 0,
      source: remote.source
    };
  }
  return null;
}
app.get("/api/care/daily-welcome", requireAuth, async (req, res) => {
  const userId = req.userId;
  const limitCheck = dailyWelcomeRateLimiter.check(`daily-welcome:${userId}`);
  if (!limitCheck.allowed) {
    res.setHeader("Retry-After", String(limitCheck.retryAfterSeconds));
    res.status(429).json({
      error: `Aguarde ${limitCheck.retryAfterSeconds}s antes de solicitar outra mensagem do dia.`
    });
    return;
  }
  const tzRaw = Number(req.query.tzOffset);
  const tz = Number.isFinite(tzRaw) ? Math.max(-840, Math.min(840, Math.round(tzRaw))) : 180;
  const fallbackLocalIso = computeLocalTimeAtOffset(/* @__PURE__ */ new Date(), tz).isoDate;
  const hasExplicitDate = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim());
  const requestedDate = hasExplicitDate ? req.query.date.toString().trim() : fallbackLocalIso;
  const dateDiffMs = Math.abs(Date.parse(`${requestedDate}T12:00:00Z`) - Date.now());
  const dateKey = Number.isFinite(dateDiffMs) && dateDiffMs <= 36 * 60 * 60 * 1e3 ? requestedDate : fallbackLocalIso;
  const ctx = buildUserAiCareContext(userId, tz);
  if (!ctx) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  ctx.localIsoDate = dateKey;
  const prefsSig = crypto4.createHash("sha1").update(
    JSON.stringify({
      prefs: ctx.careProfile.messagePreferences || [],
      custom: ctx.careProfile.customBeliefTopic || "",
      bday: ctx.careProfile.userBirthday || "",
      nick: ctx.careProfile.userNickname || ""
    })
  ).digest("hex").slice(0, 10);
  const cacheKey = `daily-welcome:v2:${userId}:${dateKey}:${prefsSig}`;
  const resolveWelcome = async () => {
    const cached = await getOrFetchCachedAiMessage(cacheKey);
    if (cached && cached.body) {
      const [
        themeEmoji = "\u2728",
        themeLabel = "Mensagem do Dia",
        preferenceId = "gratidao",
        selectionReason = "Personalizada para voc\xEA"
      ] = (cached.title || "").split("||");
      return {
        message: cached.body,
        themeEmoji,
        themeLabel,
        preferenceId,
        selectionReason,
        source: cached.source,
        date: dateKey
      };
    }
    const generated = await generateDailyWelcomeMessage(ctx);
    if (generated.source === "gemini") {
      const titlePacked = [
        generated.themeEmoji,
        generated.themeLabel,
        generated.preferenceId,
        generated.selectionReason
      ].join("||");
      savePregeneratedAiMessage({
        cacheKey,
        userId,
        triggerType: "daily_welcome",
        title: titlePacked,
        body: generated.message,
        source: generated.source
      });
      if (isValidUuid(userId)) {
        await syncRecordToSupabase(
          "ai_pregenerated_queue",
          {
            cache_key: cacheKey,
            user_id: userId,
            trigger_type: "daily_welcome",
            title: titlePacked,
            body: generated.message,
            angry_phrase: null,
            source: generated.source,
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          },
          "cache_key"
        ).catch(() => {
        });
      }
    }
    return generated;
  };
  let pending = inFlightAiGenerations.get(cacheKey);
  if (!pending) {
    pending = resolveWelcome().finally(() => {
      inFlightAiGenerations.delete(cacheKey);
    });
    inFlightAiGenerations.set(cacheKey, pending);
  }
  const payload = await pending;
  res.json(payload);
});
app.post("/api/care/ping", requireAuth, (req, res) => {
  const userId = req.userId;
  const touched = touchUserLastActive(userId);
  if (touched) {
    syncLastActiveThrottled(userId, touched.preferences);
  }
  res.json({ ok: true, lastActiveAt: touched?.lastActiveAt ?? null });
});
var aiPreviewRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1e3,
  maxRequests: 8
});
app.post("/api/care/preview-nudge", requireAuth, async (req, res) => {
  const userId = req.userId;
  const limitCheck = aiPreviewRateLimiter.check(`ai-preview:${userId}`);
  if (!limitCheck.allowed) {
    res.setHeader("Retry-After", String(limitCheck.retryAfterSeconds));
    res.status(429).json({
      error: `Aguarde ${limitCheck.retryAfterSeconds}s antes de gerar outro teste de notifica\xE7\xE3o da IA.`
    });
    return;
  }
  const body = req.body || {};
  const ALLOWED_CARE_TRIGGERS = /* @__PURE__ */ new Set([
    "scheduled_reminder",
    "pre_alarm_morning",
    "alarm",
    "spontaneous_care",
    "absence_rescue",
    "birthday_or_seasonal"
  ]);
  const trigger = body.trigger && ALLOWED_CARE_TRIGGERS.has(body.trigger) ? body.trigger : "spontaneous_care";
  const tz = typeof body.timezoneOffsetMinutes === "number" ? body.timezoneOffsetMinutes : 180;
  const ctx = buildUserAiCareContext(userId, tz, body.alarmId);
  if (!ctx) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const generated = await generateAiCareNotification(ctx, trigger);
  if (body.sendPush) {
    await notifyUserInAppAndPush({
      targetUserId: userId,
      title: generated.title,
      body: generated.body,
      category: "care",
      alarmId: body.alarmId,
      angryPhrase: generated.angryPhrase,
      soundPreset: ctx.careProfile.notificationSound
    });
  }
  res.json(generated);
});
app.post("/api/care/alarm-complete", requireAuth, (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const dateKey = sanitizeIsoDate(body.clientDate);
  const canRewardAlarmDate = isWithinRewardDateWindow(dateKey);
  const preRow = db.prepare("SELECT preferences_json FROM users WHERE id = ?").get(userId);
  const parsedPrefs = preRow?.preferences_json ? JSON.parse(preRow.preferences_json) : {};
  const userAlarms = normalizeCareProfile(parsedPrefs?.careProfile).alarms;
  const requestedAlarmId = typeof body.alarmId === "string" ? body.alarmId.trim() : "";
  const alarmExists = requestedAlarmId.length > 0 && userAlarms.some((a) => a.id === requestedAlarmId);
  const existingKeys = Array.isArray(parsedPrefs?.goldWallet?.rewardedKeys) ? parsedPrefs.goldWallet.rewardedKeys : [];
  const alarmsRewardedToday = existingKeys.filter(
    (k) => String(k).startsWith(`alarm:${dateKey}:`)
  ).length;
  const eventKey = `alarm-done:${requestedAlarmId || "manual"}:${dateKey}`;
  const alreadyRewarded = !canRewardAlarmDate || !alarmExists || alarmsRewardedToday >= 3 || hasCareNotificationSentRecently(userId, eventKey, 24 * 60);
  const xpGain = alreadyRewarded ? 0 : 15;
  const result = xpGain > 0 ? grantAlarmAntiSabotageXp(userId, xpGain) : null;
  if (xpGain > 0 && result) {
    creditWeeklyLeagueXp(userId, xpGain);
  }
  const goldGain = alreadyRewarded ? 0 : grantUserGold(userId, [
    { key: `alarm:${dateKey}:${requestedAlarmId}`, amount: GOLD_REWARDS.ALARM_VICTORY }
  ]);
  const touched = touchUserLastActive(userId);
  if (touched) {
    syncLastActiveThrottled(userId, touched.preferences);
  }
  if (!alreadyRewarded) {
    recordCareLogAndSync({
      userId,
      triggerType: "alarm_completed",
      eventKey,
      title: body.label || "Alarme vencido",
      body: "Fiz e n\xE3o me sabotei! (+15 XP)",
      source: "user"
    });
  }
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!userRow) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  if (result && isValidUuid(userId)) {
    void syncRecordToSupabase("profiles", {
      id: userId,
      xp: result.xp,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  res.json({
    ok: true,
    xpGain,
    goldGain,
    user: mapUserRow(userRow)
  });
});
app.post("/api/shop/purchase", requireAuth, async (req, res) => {
  const userId = req.userId;
  const { itemId } = req.body || {};
  const cleanId = typeof itemId === "string" ? itemId.trim() : "";
  const shopItem = GOLD_SHOP_ITEMS.find((i) => i.id === cleanId);
  if (!shopItem) {
    res.status(404).json({ error: "Item n\xE3o encontrado no cat\xE1logo da Loja Gold." });
    return;
  }
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!row) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const current = mapUserRow(row);
  const wallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays
  });
  const isConsumableFreeze = shopItem.consumableKind === "streak_freeze";
  const currentFreezeCount = wallet.streakFreezeCount ?? 0;
  const maxFreezeStack = shopItem.maxStack ?? 3;
  if (isConsumableFreeze) {
    if (currentFreezeCount >= maxFreezeStack) {
      res.status(409).json({
        error: `Voc\xEA j\xE1 atingiu o estoque m\xE1ximo de ${maxFreezeStack} Escudos de Gelo no invent\xE1rio.`
      });
      return;
    }
  } else if (wallet.ownedItemIds.includes(shopItem.id)) {
    res.status(409).json({ error: "Voc\xEA j\xE1 possui este item desbloqueado na sua cole\xE7\xE3o." });
    return;
  }
  if (wallet.balance < shopItem.priceGold) {
    res.status(400).json({
      error: `Saldo insuficiente. Voc\xEA tem ${wallet.balance} Gold e este item custa ${shopItem.priceGold} Gold.`
    });
    return;
  }
  const nextWallet = {
    ...wallet,
    initialized: true,
    balance: wallet.balance - shopItem.priceGold,
    ownedItemIds: isConsumableFreeze ? wallet.ownedItemIds : [...wallet.ownedItemIds, shopItem.id],
    streakFreezeCount: isConsumableFreeze ? currentFreezeCount + 1 : currentFreezeCount,
    equippedCelebration: shopItem.celebrationId ? shopItem.celebrationId : wallet.equippedCelebration
  };
  const updatedAvatarDraft = {
    ...current.avatar,
    ...shopItem.outfitId ? { outfit: shopItem.outfitId } : {},
    ...shopItem.defaultOutfitColor ? { outfitColor: shopItem.defaultOutfitColor } : {},
    ...shopItem.auraId ? { aura: shopItem.auraId } : {},
    ...shopItem.vehicleId ? { vehicle: shopItem.vehicleId } : {},
    ...shopItem.petId ? { pet: shopItem.petId } : {}
  };
  if (shopItem.accessoryId) {
    const wristSet = /* @__PURE__ */ new Set(["watch", "ruptura_bracelet"]);
    const neckSet = /* @__PURE__ */ new Set(["scarf", "ruptura_necklace"]);
    const targetAcc = shopItem.accessoryId;
    const isWrist = wristSet.has(targetAcc);
    const isNeck = neckSet.has(targetAcc);
    const sameZone = (existing) => Boolean(
      existing && existing !== "none" && (isWrist && wristSet.has(existing) || isNeck && neckSet.has(existing))
    );
    if (updatedAvatarDraft.accessory === targetAcc || sameZone(updatedAvatarDraft.accessory)) {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    } else if (updatedAvatarDraft.accessory2 === targetAcc || sameZone(updatedAvatarDraft.accessory2)) {
      updatedAvatarDraft.accessory2 = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessory2Color = shopItem.defaultAccessoryColor;
    } else if (!updatedAvatarDraft.accessory || updatedAvatarDraft.accessory === "none") {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    } else if ((isWrist || isNeck) && (!updatedAvatarDraft.accessory2 || updatedAvatarDraft.accessory2 === "none")) {
      updatedAvatarDraft.accessory2 = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessory2Color = shopItem.defaultAccessoryColor;
    } else {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    }
  }
  const nextAvatar = normalizeAvatarConfig(updatedAvatarDraft);
  const nextPrefs = {
    ...current.preferences,
    goldWallet: nextWallet
  };
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET avatar_json = ?, preferences_json = ? WHERE id = ?").run(
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );
  await syncRecordToSupabase("profiles", {
    id: userId,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : current;
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(201).json({
    user: updatedUser,
    item: shopItem
  });
});
var ALLOWED_DAILY_QUEST_IDS = /* @__PURE__ */ new Set([
  "morning_steps",
  "mind_checkin",
  "full_protocol"
]);
app.post("/api/quests/daily/claim", requireAuth, async (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const questId = String(body.questId || "").trim();
  const targetDate = typeof body.date === "string" && ISO_DATE_RE.test(body.date.trim()) ? body.date.trim() : getLocalIsoDate();
  if (!ALLOWED_DAILY_QUEST_IDS.has(questId)) {
    res.status(400).json({ error: "Miss\xE3o di\xE1ria inv\xE1lida." });
    return;
  }
  if (!isWithinRewardDateWindow(targetDate)) {
    res.status(400).json({ error: "S\xF3 \xE9 poss\xEDvel resgatar miss\xF5es do dia atual." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak
  });
  const todayLog = ws.logs.find((l) => l.date === targetDate) ?? null;
  const todayJournal = ws.journals.find((j) => j.date === targetDate) ?? null;
  const snapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: wallet.rewardedKeys
  });
  const quest = snapshot.quests.find((q) => q.id === questId);
  if (!quest) {
    res.status(404).json({ error: "Miss\xE3o n\xE3o encontrada." });
    return;
  }
  if (!quest.completed) {
    res.status(400).json({ error: "Conclua esta miss\xE3o antes de resgatar a recompensa." });
    return;
  }
  if (quest.claimed) {
    res.status(409).json({ error: "Recompensa desta miss\xE3o j\xE1 foi resgatada hoje." });
    return;
  }
  const goldRes = awardGoldOnce(wallet, quest.rewardKey, quest.rewardGold);
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet
  };
  const nextXp = ws.user.xp + quest.rewardXp;
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?").run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, quest.rewardXp);
  await syncRecordToSupabase("profiles", {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  const afterSnapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: goldRes.wallet.rewardedKeys
  });
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: quest.rewardXp,
    questId,
    chestUnlocked: afterSnapshot.chestUnlocked
  });
});
app.post("/api/quests/daily/claim-chest", requireAuth, async (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const targetDate = typeof body.date === "string" && ISO_DATE_RE.test(body.date.trim()) ? body.date.trim() : getLocalIsoDate();
  if (!isWithinRewardDateWindow(targetDate)) {
    res.status(400).json({ error: "S\xF3 \xE9 poss\xEDvel abrir o Ba\xFA Di\xE1rio do dia atual." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak
  });
  const todayLog = ws.logs.find((l) => l.date === targetDate) ?? null;
  const todayJournal = ws.journals.find((j) => j.date === targetDate) ?? null;
  const snapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: wallet.rewardedKeys
  });
  if (!snapshot.chestUnlocked) {
    res.status(400).json({
      error: `Resgate todas as 3 miss\xF5es de hoje (${snapshot.claimedCount}/3) para destravar o Ba\xFA Di\xE1rio.`
    });
    return;
  }
  if (snapshot.chestClaimed) {
    res.status(409).json({ error: "O Ba\xFA Di\xE1rio de hoje j\xE1 foi aberto." });
    return;
  }
  const goldRes = awardGoldOnce(wallet, snapshot.chestRewardKey, snapshot.chestRewardGold);
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet
  };
  const nextXp = ws.user.xp + snapshot.chestRewardXp;
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?").run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, snapshot.chestRewardXp);
  await syncRecordToSupabase("profiles", {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: snapshot.chestRewardXp
  });
});
function syncLeagueRowToSupabase(row) {
  void syncRecordToSupabase(
    "weekly_league_members",
    {
      id: row.id,
      week_key: row.week_key,
      tier: row.tier,
      bucket_index: row.bucket_index,
      user_id: row.user_id,
      weekly_xp: row.weekly_xp,
      promoted: Boolean(row.promoted),
      relegated: Boolean(row.relegated),
      reward_claimed: Boolean(row.reward_claimed),
      joined_at: row.joined_at,
      updated_at: row.updated_at
    },
    "week_key,user_id"
  );
}
function creditWeeklyLeagueXp(userId, xpDelta) {
  try {
    const updated = addWeeklyLeagueXp(userId, xpDelta);
    if (updated) {
      syncLeagueRowToSupabase(updated);
      const peers = getLeagueBucketPeerUserIds(userId);
      for (const peerId of peers) {
        if (peerId !== userId && isValidUuid(peerId)) {
          broadcastToUser(peerId, { type: "pact:updated" });
        }
      }
    }
  } catch (err) {
    console.warn("[Leagues] Failed to credit weekly XP:", err instanceof Error ? err.message : String(err));
  }
}
function syncPactRowToSupabase(row) {
  void syncRecordToSupabase(
    "morning_pacts",
    {
      id: row.id,
      invite_code: row.invite_code,
      creator_id: row.creator_id,
      partner_id: row.partner_id,
      status: row.status,
      duo_streak: row.duo_streak,
      best_duo_streak: row.best_duo_streak,
      last_both_completed_date: row.last_both_completed_date,
      last_nudge_by: row.last_nudge_by,
      last_nudge_date: row.last_nudge_date,
      milestone_7_claimed: Boolean(row.milestone_7_claimed),
      created_at: row.created_at,
      updated_at: row.updated_at
    },
    "id"
  );
}
function advanceAndSyncMorningPacts(userId, todayIso) {
  try {
    const advanced = advanceMorningPactsOnRoutineComplete(userId, todayIso);
    for (const pact of advanced) {
      syncPactRowToSupabase(pact);
      const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
      if (partnerId) {
        broadcastToUser(partnerId, {
          type: "pact:updated",
          pactId: pact.id,
          duoStreak: pact.duo_streak
        });
        void notifyUserInAppAndPush({
          targetUserId: partnerId,
          title: `\u{1F525} ${pact.duo_streak} dias juntos no Pacto!`,
          body: pact.duo_streak === 7 ? "Voc\xEAs bateram 7 dias seguidos juntos! Resgatem +100 Gold no Pacto Matinal!" : "Voc\xEAs dois conclu\xEDram a rotina hoje e acenderam a chama da dupla!",
          category: "social",
          tag: `pact-streak-${pact.id}-${todayIso}`
        });
      }
    }
  } catch (err) {
    console.warn("[Pacts] Failed to advance duo streak:", err instanceof Error ? err.message : String(err));
  }
}
app.get("/api/leagues/current", requireAuth, async (req, res) => {
  const userId = req.userId;
  await syncCommunityFromSupabase(false);
  const myLeagueRow = ensureUserInWeeklyLeague(userId);
  if (myLeagueRow) {
    syncLeagueRowToSupabase(myLeagueRow);
  }
  const board = getWeeklyLeagueBoardForUser(userId);
  res.json(board);
});
app.post("/api/leagues/claim-reward", requireAuth, async (req, res) => {
  const userId = req.userId;
  const board = getWeeklyLeagueBoardForUser(userId);
  const prev = board.previousReward;
  if (!prev || prev.rewardGold <= 0) {
    res.status(400).json({ error: "Nenhuma recompensa de liga pendente para resgatar." });
    return;
  }
  if (prev.claimed) {
    res.status(409).json({ error: "Recompensa da liga anterior j\xE1 foi resgatada." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const rewardKey = `league_reward:${prev.weekKey}`;
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak
  });
  const goldRes = awardGoldOnce(wallet, rewardKey, prev.rewardGold);
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet
  };
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET preferences_json = ? WHERE id = ?").run(JSON.stringify(nextPrefs), userId);
  const updatedLeagueRow = markPreviousLeagueRewardClaimed(userId, prev.weekKey);
  if (updatedLeagueRow) {
    syncLeagueRowToSupabase(updatedLeagueRow);
  }
  await syncRecordToSupabase("profiles", {
    id: userId,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    board: getWeeklyLeagueBoardForUser(userId)
  });
});
app.get("/api/pacts", requireAuth, async (req, res) => {
  const userId = req.userId;
  await syncCommunityFromSupabase(false);
  const todayIso = sanitizeIsoDate(typeof req.query.date === "string" ? req.query.date : void 0);
  const pacts = getMorningPactsForUser(userId, todayIso);
  res.json({ pacts });
});
app.post("/api/pacts/create", requireAuth, (req, res) => {
  const userId = req.userId;
  const todayIso = sanitizeIsoDate(req.body?.date);
  const existing = getMorningPactsForUser(userId, todayIso);
  if (existing.length >= 5) {
    res.status(400).json({ error: "Voc\xEA atingiu o limite de 5 Pactos Matinais simult\xE2neos." });
    return;
  }
  const created = createMorningPact(userId);
  syncPactRowToSupabase(created);
  res.status(201).json({
    pactId: created.id,
    inviteCode: created.invite_code,
    pacts: getMorningPactsForUser(userId, todayIso)
  });
});
app.post("/api/pacts/join", requireAuth, (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const code = String(body.inviteCode ?? "").trim();
  const todayIso = sanitizeIsoDate(body.date);
  if (!code || code.length < 4 || code.length > 24) {
    res.status(400).json({ error: "C\xF3digo de convite do Pacto inv\xE1lido." });
    return;
  }
  const existingPacts = getMorningPactsForUser(userId, todayIso);
  if (existingPacts.length >= 5) {
    res.status(400).json({ error: "Voc\xEA atingiu o limite de 5 Pactos Matinais simult\xE2neos." });
    return;
  }
  const result = joinMorningPactByCode(userId, code);
  if (result.status === "not_found") {
    res.status(404).json({ error: "Pacto n\xE3o encontrado. Verifique o c\xF3digo de convite." });
    return;
  }
  if (result.status === "self_invite") {
    res.status(400).json({ error: "Compartilhe esse c\xF3digo com um amigo \u2014 voc\xEA j\xE1 \xE9 o criador deste Pacto." });
    return;
  }
  if (result.status === "full") {
    res.status(409).json({ error: "Este Pacto 1v1 j\xE1 tem uma dupla completa." });
    return;
  }
  if (result.pact && result.status === "joined") {
    syncPactRowToSupabase(result.pact);
    const joinerRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
    const joinerName = joinerRow?.full_name || "Seu parceiro";
    broadcastToUser(result.pact.creator_id, {
      type: "pact:updated",
      pactId: result.pact.id,
      status: "active"
    });
    void notifyUserInAppAndPush({
      targetUserId: result.pact.creator_id,
      title: "\u{1F91D} Pacto Matinal 1v1 Ativado!",
      body: `${joinerName} aceitou seu convite! Completem a rotina hoje para acender a ofensiva em dupla.`,
      category: "social",
      tag: `pact-joined-${result.pact.id}`
    });
  }
  res.status(200).json({
    status: result.status,
    pactId: result.pact?.id ?? null,
    pacts: getMorningPactsForUser(userId, todayIso)
  });
});
app.post("/api/pacts/:id/nudge", requireAuth, async (req, res) => {
  const userId = req.userId;
  const pactId = String(req.params.id || "").trim();
  const todayIso = getLocalIsoDate();
  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== "active" || pact.creator_id !== userId && pact.partner_id !== userId) {
    res.status(404).json({ error: "Pacto ativo n\xE3o encontrado." });
    return;
  }
  const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
  if (!partnerId) {
    res.status(400).json({ error: "Aguardando seu parceiro aceitar o convite." });
    return;
  }
  const nudgeEventKey = `pact-nudge:${pactId}:${todayIso}`;
  if (pact.last_nudge_date === todayIso && pact.last_nudge_by === userId || hasCareNotificationSentRecently(userId, nudgeEventKey, 20 * 60)) {
    res.status(429).json({ error: "Voc\xEA j\xE1 mandou energia hoje! Aguarde o pr\xF3ximo dia." });
    return;
  }
  recordCareLogAndSync({
    userId,
    triggerType: "pact_nudge",
    eventKey: nudgeEventKey,
    title: "Energia enviada ao parceiro",
    body: `Nudge enviado no pacto ${pactId}`,
    source: "fallback"
  });
  const updated = recordPactNudge(pactId, userId, todayIso);
  if (updated) {
    syncPactRowToSupabase(updated);
  }
  const senderRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(userId);
  const senderName = senderRow?.full_name || "Sua dupla";
  const streakLabel = pact.duo_streak > 0 ? `para manter nossa ofensiva de ${pact.duo_streak} ${pact.duo_streak === 1 ? "dia" : "dias"} juntos!` : "para acendermos nossa ofensiva em dupla hoje!";
  broadcastToUser(partnerId, {
    type: "pact:nudge",
    pactId,
    fromName: senderName,
    duoStreak: pact.duo_streak,
    message: `\u26A1 ${senderName} te mandou energia! Bora fechar a rotina ${streakLabel}`
  });
  await notifyUserInAppAndPush({
    targetUserId: partnerId,
    title: `\u26A1 ${senderName} te mandou energia!`,
    body: `Bora concluir a rotina hoje ${streakLabel} At\xE9 o Modo Express 6 min j\xE1 salva!`,
    category: "social",
    tag: `pact-nudge-${pactId}-${todayIso}`
  });
  res.status(200).json({
    ok: true,
    pacts: getMorningPactsForUser(userId, todayIso)
  });
});
app.post("/api/pacts/:id/claim-milestone", requireAuth, async (req, res) => {
  const userId = req.userId;
  const pactId = String(req.params.id || "").trim();
  const todayIso = sanitizeIsoDate(req.body?.date);
  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== "active" || pact.creator_id !== userId && pact.partner_id !== userId) {
    res.status(404).json({ error: "Pacto ativo n\xE3o encontrado." });
    return;
  }
  if (Number(pact.duo_streak ?? 0) < 7) {
    res.status(400).json({ error: "Completem 7 dias consecutivos juntos para desbloquear +100 Gold." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const rewardKey = `pact_milestone_7:${pactId}`;
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak
  });
  const goldRes = awardGoldOnce(wallet, rewardKey, PACT_MILESTONE_7_GOLD);
  if (goldRes.awarded <= 0) {
    res.status(409).json({ error: "Recompensa de 7 dias deste Pacto j\xE1 foi resgatada." });
    return;
  }
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet
  };
  const nextXp = ws.user.xp + PACT_MILESTONE_7_XP;
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?").run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, PACT_MILESTONE_7_XP);
  const updatedPact = markPactMilestone7Claimed(pactId);
  if (updatedPact) {
    syncPactRowToSupabase(updatedPact);
  }
  await syncRecordToSupabase("profiles", {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: PACT_MILESTONE_7_XP,
    pacts: getMorningPactsForUser(userId, todayIso)
  });
});
app.delete("/api/pacts/:id", requireAuth, (req, res) => {
  const userId = req.userId;
  const pactId = String(req.params.id || "").trim();
  const todayIso = sanitizeIsoDate(typeof req.query.date === "string" ? req.query.date : void 0);
  const ended = endMorningPact(pactId, userId);
  if (!ended) {
    res.status(404).json({ error: "Pacto n\xE3o encontrado." });
    return;
  }
  syncPactRowToSupabase(ended);
  const partnerId = ended.creator_id === userId ? ended.partner_id : ended.creator_id;
  if (partnerId) {
    broadcastToUser(partnerId, { type: "pact:updated", pactId, status: "ended" });
  }
  res.json({ ok: true, pacts: getMorningPactsForUser(userId, todayIso) });
});
var weeklyInsightsCache = /* @__PURE__ */ new Map();
var aiCoachRateLimiter = createRateLimiter({ maxRequests: 12, windowMs: 6e4 });
var INSIGHT_CYCLE_MS = 72 * 60 * 6e4;
app.get("/api/ai/weekly-insights", requireAuth, async (req, res) => {
  const userId = req.userId;
  const todayIso = getLocalIsoDate();
  const cacheKey = `weekly_insight_3d:${userId}`;
  const cached = weeklyInsightsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }
  try {
    const persisted = await getOrFetchCachedAiMessage(cacheKey);
    if (persisted?.body) {
      const parsed = safeJsonParse(persisted.body, null);
      const nextRefreshMs = typeof parsed?.nextRefreshAt === "string" ? Date.parse(parsed.nextRefreshAt) : 0;
      if (parsed && Number.isFinite(nextRefreshMs) && nextRefreshMs > Date.now()) {
        weeklyInsightsCache.set(cacheKey, { expiresAt: nextRefreshMs, payload: parsed });
        res.json(parsed);
        return;
      }
    }
  } catch {
  }
  const weeklyRl = aiCoachRateLimiter.check(`weekly:${userId}`);
  if (!weeklyRl.allowed) {
    res.setHeader("Retry-After", String(weeklyRl.retryAfterSeconds));
    res.status(429).json({ error: "Aguarde alguns segundos antes de carregar seus insights." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const metrics = computeWeeklyCorrelationMetrics(ws.logs, ws.journals);
  const topGoal = ws.goals.find((g) => g.status === "active") ?? ws.goals[0];
  const firstName = ws.user.fullName.split(" ")[0] || "Praticante";
  const aiResult = await generateWeeklyAiCoachInsights({
    firstName,
    streakDays: ws.user.streak,
    topGoalTitle: topGoal?.title,
    metrics
  });
  const nowMs = Date.now();
  const nextRefreshAt = new Date(nowMs + INSIGHT_CYCLE_MS).toISOString();
  const payload = {
    date: todayIso,
    generatedAt: new Date(nowMs).toISOString(),
    nextRefreshAt,
    metrics,
    ...aiResult
  };
  weeklyInsightsCache.set(cacheKey, {
    expiresAt: nowMs + INSIGHT_CYCLE_MS,
    payload
  });
  if (weeklyInsightsCache.size > 500) {
    const oldestKey = weeklyInsightsCache.keys().next().value;
    if (oldestKey) weeklyInsightsCache.delete(oldestKey);
  }
  savePregeneratedAndSync({
    cacheKey,
    userId,
    triggerType: "weekly_insight_3d",
    title: aiResult.summaryHeadline,
    body: JSON.stringify(payload),
    source: aiResult.source
  });
  res.json(payload);
});
app.post("/api/ai/generate-affirmation", requireAuth, async (req, res) => {
  const userId = req.userId;
  const affRl = aiCoachRateLimiter.check(userId);
  if (!affRl.allowed) {
    res.setHeader("Retry-After", String(affRl.retryAfterSeconds));
    res.status(429).json({ error: "Muitas gera\xE7\xF5es em sequ\xEAncia. Aguarde alguns segundos." });
    return;
  }
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const body = req.body || {};
  const matchedGoal = body.goalId ? ws.goals.find((g) => g.id === body.goalId) : void 0;
  const firstName = ws.user.fullName.split(" ")[0] || "Praticante";
  const result = await generateAiAffirmationFromGoal({
    firstName,
    lifeAreaLabel: String(body.lifeAreaLabel || matchedGoal?.lifeArea || "Prop\xF3sito").slice(0, 80),
    goalTitle: String(body.goalTitle || matchedGoal?.title || "").slice(0, 180),
    deepWhy: String(body.deepWhy || matchedGoal?.deepWhy || "").slice(0, 300),
    identityCommitment: String(body.identityCommitment || matchedGoal?.identityCommitment || "").slice(0, 260)
  });
  res.status(200).json(result);
});
app.post("/api/onboarding/complete", requireAuth, async (req, res) => {
  const userId = req.userId;
  const body = req.body || {};
  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const allowedFocus = /* @__PURE__ */ new Set(["energy", "focus", "peace", "discipline"]);
  const primaryFocus = typeof body.primaryFocus === "string" && allowedFocus.has(body.primaryFocus) ? body.primaryFocus : "discipline";
  const wakeUpTarget = typeof body.wakeUpTargetTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.wakeUpTargetTime) ? body.wakeUpTargetTime : ws.user.preferences.wakeUpTarget || "06:00";
  const routineMode = body.routineMode === "six_min" ? "six_min" : "full";
  const userNickname = typeof body.userNickname === "string" ? body.userNickname.trim().slice(0, 40) : "";
  const userBirthday = typeof body.userBirthday === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.userBirthday.trim()) ? body.userBirthday.trim() : "";
  const validPrefIds = new Set(DAILY_MESSAGE_PREFERENCES.map((p) => p.id));
  const messagePreferences = Array.isArray(body.messagePreferences) ? Array.from(
    new Set(
      body.messagePreferences.map((p) => String(p)).filter((p) => validPrefIds.has(p))
    )
  ).slice(0, 6) : [];
  const currentCare = normalizeCareProfile(ws.user.preferences.careProfile);
  const nextAlarms = [...currentCare.alarms];
  if (body.createInitialAlarm !== false && nextAlarms.length === 0) {
    nextAlarms.push({
      id: `alarm-wake-${crypto4.randomUUID().slice(0, 8)}`,
      label: "Despertar \xB7 Guia Matinal",
      time: wakeUpTarget,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      sound: currentCare.alarmSound || "despertar_suave",
      angryPhrase: `${userNickname || ws.user.fullName.split(" ")[0] || "Campe\xE3o"}, hora de acordar e vencer a manh\xE3!`,
      category: "wake",
      antiSnoozeEnabled: true
    });
  }
  const nextCareProfile = {
    ...currentCare,
    userNickname: userNickname || currentCare.userNickname,
    userBirthday: userBirthday || currentCare.userBirthday,
    messagePreferences: messagePreferences.length > 0 ? messagePreferences : currentCare.messagePreferences,
    wakeUpStartTime: wakeUpTarget,
    wakeUpGoalTime: wakeUpTarget,
    alarms: nextAlarms,
    careSetupDone: true,
    careSetupVersion: CARE_SETUP_CURRENT_VERSION
  };
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak
  });
  const goldRes = awardGoldOnce(wallet, "onboarding_ftue", 50);
  const xpGain = goldRes.awarded > 0 ? 25 : 0;
  const nextPrefs = {
    ...ws.user.preferences,
    wakeUpTarget,
    routineMode,
    reminderEnabled: true,
    reminderTime: wakeUpTarget,
    careProfile: nextCareProfile,
    onboardingCompleted: true,
    primaryFocus,
    goldWallet: goldRes.wallet
  };
  const nextAvatar = body.avatar && typeof body.avatar === "object" ? sanitizeAvatarAgainstWallet(
    normalizeAvatarConfig({ ...ws.user.avatar, ...body.avatar }),
    ws.user.avatar,
    goldRes.wallet.ownedItemIds
  ) : ws.user.avatar;
  const nextXp = ws.user.xp + xpGain;
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET xp = ?, avatar_json = ?, preferences_json = ? WHERE id = ?").run(
    nextXp,
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );
  if (xpGain > 0) {
    creditWeeklyLeagueXp(userId, xpGain);
  }
  await syncRecordToSupabase("profiles", {
    id: userId,
    xp: nextXp,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(200).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain
  });
});
app.post(
  "/api/vision-board/upload",
  express.json({ limit: "6mb" }),
  requireAuth,
  async (req, res) => {
    const userId = req.userId;
    const uploadRl = aiCoachRateLimiter.check(`vb:${userId}`);
    if (!uploadRl.allowed) {
      res.setHeader("Retry-After", String(uploadRl.retryAfterSeconds));
      res.status(429).json({ error: "Muitos uploads em sequ\xEAncia. Aguarde alguns segundos." });
      return;
    }
    const dataUrl = String(req.body?.dataUrl ?? "");
    if (!dataUrl.startsWith("data:image/") || dataUrl.length > 55e5) {
      res.status(400).json({ error: "Imagem inv\xE1lida ou acima do limite permitido (4 MB)." });
      return;
    }
    const uploaded = await uploadVisionBoardImageToSupabase(userId, dataUrl);
    if (uploaded) {
      res.status(201).json({
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        storedInCloud: true
      });
      return;
    }
    if (dataUrl.length > 19e5) {
      res.status(413).json({ error: "Imagem muito grande para salvamento local. Reduza o tamanho e tente novamente." });
      return;
    }
    res.status(200).json({
      url: dataUrl,
      storagePath: null,
      storedInCloud: false
    });
  }
);
app.delete("/api/vision-board/upload", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rawPath = String(
    req.body?.storagePath ?? (typeof req.query.storagePath === "string" ? req.query.storagePath : "")
  ).trim();
  const safePath = extractVisionBoardStoragePath(userId, { storagePath: rawPath });
  if (!safePath) {
    res.status(400).json({ error: "Caminho de arquivo inv\xE1lido." });
    return;
  }
  const deleted = await deleteVisionBoardObjectsFromSupabase(userId, [safePath]);
  res.status(200).json({ ok: true, deleted });
});
app.post("/api/rewards/streak-calendar/claim", requireAuth, async (req, res) => {
  const userId = req.userId;
  const rawDay = Number(req.body?.cycleDay);
  if (!Number.isInteger(rawDay) || rawDay < 1 || rawDay > 14) {
    res.status(400).json({ error: "Dia do calend\xE1rio inv\xE1lido (1 a 14)." });
    return;
  }
  const cycleDay = rawDay;
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!row) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const current = mapUserRow(row);
  const wallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays,
    streak: current.streak,
    bestStreak: current.bestStreak
  });
  const cycleState = getStreakCalendarCycleState({
    streak: current.streak,
    totalCompletedDays: current.totalCompletedDays,
    rewardedKeys: wallet.rewardedKeys
  });
  if (cycleState.completedInCycle <= 0 || cycleDay > cycleState.completedInCycle) {
    res.status(400).json({
      error: `Complete o Dia ${cycleDay} da sua ofensiva antes de sacar esta recompensa.`
    });
    return;
  }
  const claimKey = getStreakCalendarClaimKey(cycleState.cycleNumber, cycleDay);
  if (wallet.rewardedKeys.includes(claimKey)) {
    res.status(409).json({ error: "Voc\xEA j\xE1 recebeu a recompensa deste dia neste ciclo." });
    return;
  }
  const spec = STREAK_CALENDAR_REWARDS.find((s) => s.cycleDay === cycleDay) ?? getStreakCalendarRewardForDay(cycleDay);
  const goldRes = awardGoldOnce(wallet, claimKey, spec.goldAmount);
  let nextWallet = goldRes.wallet;
  let goldGain = goldRes.awarded;
  let unlockedItem = null;
  let nextAvatar = normalizeAvatarConfig(current.avatar);
  if (spec.bonusItemId) {
    const itemRes = unlockStreakMilestoneItemOnce(
      nextWallet,
      `${claimKey}:item`,
      spec.bonusItemId,
      spec.bonusItemFallbackGold ?? 160
    );
    nextWallet = itemRes.wallet;
    goldGain += itemRes.bonusGold;
    const foundItem = GOLD_SHOP_ITEMS.find((i) => i.id === spec.bonusItemId) ?? null;
    if (itemRes.unlockedItemId && foundItem) {
      unlockedItem = foundItem;
    }
  }
  const nextPrefs = {
    ...current.preferences,
    goldWallet: nextWallet
  };
  markLocalUserWrite(userId);
  db.prepare("UPDATE users SET avatar_json = ?, preferences_json = ? WHERE id = ?").run(
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );
  await syncRecordToSupabase("profiles", {
    id: userId,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  const updatedRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : current;
  broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: "workspace:sync", table: "profiles" });
  res.status(200).json({
    user: updatedUser,
    goldGain,
    unlockedItem: unlockedItem ? {
      id: unlockedItem.id,
      name: unlockedItem.name,
      subtitle: unlockedItem.subtitle,
      badge: unlockedItem.badge
    } : null,
    cycleNumber: cycleState.cycleNumber,
    cycleDay
  });
});
var visionSearchCache = /* @__PURE__ */ new Map();
async function fetchWikimediaVisionImages(query) {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const englishQuery = translateVisionQueryToEnglish(clean) || clean;
  const searchTerm = `${englishQuery} filetype:bitmap`;
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=24&gsrsearch=${encodeURIComponent(
    searchTerm
  )}&prop=imageinfo&iiprop=url|mime|dimensions&iiurlwidth=800&format=json&origin=*`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        "User-Agent": "RupturaApp/1.0 (https://ruptura.app; vision-board-search)"
      }
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    const pages = Object.values(json.query?.pages || {});
    const results = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info?.url || !info.mime) continue;
      if (!["image/jpeg", "image/png", "image/webp"].includes(info.mime.toLowerCase())) continue;
      const w = Number(info.width ?? 0);
      const h = Number(info.height ?? 0);
      if (w < 320 || h < 220) continue;
      const aspect = w / Math.max(1, h);
      if (aspect < 0.45 || aspect > 2.8) continue;
      const rawTitle = String(p.title || "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 72);
      const finalUrl = info.thumburl || info.url;
      try {
        const parsedUrl = new URL(finalUrl);
        if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname.endsWith(".wikimedia.org")) {
          continue;
        }
      } catch {
        continue;
      }
      results.push({
        id: `wiki-${p.pageid || Math.random().toString(36).slice(2, 9)}`,
        title: rawTitle || clean,
        category: "all",
        url: finalUrl,
        thumbUrl: finalUrl,
        tags: [clean.toLowerCase()],
        source: "wikimedia"
      });
      if (results.length >= 18) break;
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
async function fetchOpenverseVisionImages(rawQuery) {
  const clean = rawQuery.trim().slice(0, 80);
  if (clean.length < 2) return [];
  const englishQuery = translateVisionQueryToEnglish(clean) || clean;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
      englishQuery
    )}&page_size=20&mature=false`;
    const response = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        "User-Agent": "RupturaApp/1.0 (https://ruptura-app.onrender.com)",
        Accept: "application/json"
      }
    });
    if (!response.ok) return [];
    const json = await response.json();
    const results = [];
    for (const item of json.results || []) {
      const candidateUrl = item.thumbnail || item.url;
      if (!candidateUrl) continue;
      try {
        const parsed = new URL(candidateUrl);
        if (parsed.protocol !== "https:") continue;
      } catch {
        continue;
      }
      const w = Number(item.width ?? 800);
      const h = Number(item.height ?? 600);
      if (w < 300 || h < 200) continue;
      const aspect = w / Math.max(1, h);
      if (aspect < 0.45 || aspect > 2.8) continue;
      let fullUrl = candidateUrl;
      if (item.url) {
        try {
          const parsedFull = new URL(item.url);
          if (parsedFull.protocol === "https:") {
            fullUrl = item.url;
          }
        } catch {
        }
      }
      results.push({
        id: `ov-${item.id || Math.random().toString(36).slice(2, 9)}`,
        title: String(item.title || clean).trim().slice(0, 72) || clean,
        category: "all",
        url: fullUrl,
        thumbUrl: candidateUrl,
        tags: [clean.toLowerCase()],
        source: "openverse"
      });
      if (results.length >= 16) break;
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
app.get("/api/vision-board/search", requireAuth, async (req, res) => {
  const userId = req.userId;
  const searchLimit = visionSearchLimiter.check(`vision-search:${userId}`);
  if (!searchLimit.allowed) {
    res.status(429).json({ error: "Muitas buscas em sequ\xEAncia. Aguarde um instante." });
    return;
  }
  const q = String(req.query.q || "").trim().slice(0, 80);
  const category = String(req.query.category || "all").trim() || "all";
  const curated = searchCuratedVisionImages(q, category);
  if (q.length < 2) {
    res.json({ items: curated, total: curated.length });
    return;
  }
  const cacheKey = `${category}:${q.toLowerCase()}`;
  const cached = visionSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 15 * 6e4) {
    res.json({ items: cached.items, total: cached.items.length });
    return;
  }
  const [wikiRemote, openverseRemote] = await Promise.all([
    fetchWikimediaVisionImages(q),
    fetchOpenverseVisionImages(q)
  ]);
  const seenUrls = new Set(curated.map((c) => c.url));
  const combinedRemote = [];
  for (const r of [...openverseRemote, ...wikiRemote]) {
    if (!seenUrls.has(r.url)) {
      seenUrls.add(r.url);
      combinedRemote.push(r);
    }
  }
  const merged = [...curated, ...combinedRemote].slice(0, 60);
  if (visionSearchCache.size > 150) {
    const firstKey = visionSearchCache.keys().next().value;
    if (firstKey) visionSearchCache.delete(firstKey);
  }
  visionSearchCache.set(cacheKey, { at: Date.now(), items: merged });
  res.json({ items: merged, total: merged.length });
});
app.get("/api/vision-board/daily-phrase", requireAuth, async (req, res) => {
  const userId = req.userId;
  const requestedIso = sanitizeIsoDate(typeof req.query.date === "string" ? req.query.date : void 0);
  const nowUtcMs = Date.now();
  const reqMs = Date.parse(`${requestedIso}T12:00:00Z`);
  const todayIso = Number.isFinite(reqMs) && Math.abs(reqMs - nowUtcMs) <= 36 * 60 * 6e4 ? requestedIso : new Date(nowUtcMs).toISOString().slice(0, 10);
  const cacheKey = `pregen:vision_phrase:${userId}:${todayIso}`;
  const cached = await getOrFetchCachedAiMessage(cacheKey);
  if (cached) {
    res.json({ phrase: cached.body, source: cached.source, date: todayIso });
    return;
  }
  const phraseLimit = visionPhraseLimiter.check(`vision-phrase:${userId}`);
  if (!phraseLimit.allowed) {
    res.status(429).json({ error: "Limite de gera\xE7\xE3o de frase di\xE1ria atingido. Tente novamente em instantes." });
    return;
  }
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const user = row ? mapUserRow(row) : null;
  const firstName = (user?.preferences.careProfile?.userNickname || user?.fullName || "Praticante").trim().split(/\s+/)[0] || "Praticante";
  const vb = normalizeVisionBoard(user?.preferences.visionBoard);
  const dreamTitles = vb.items.map((it) => it.caption || it.title).filter(Boolean).slice(0, 5);
  let pendingPhrase = inFlightAiGenerations.get(cacheKey);
  if (!pendingPhrase) {
    pendingPhrase = (async () => {
      const generated2 = await generateDailyVisionPhrase({
        firstName,
        streak: user?.streak ?? 0,
        boardTitle: vb.title,
        dreamTitles
      });
      savePregeneratedAiMessage({
        cacheKey,
        userId,
        triggerType: "vision_daily_phrase",
        title: "Frase do Dia \xB7 Quadro dos Sonhos",
        body: generated2.phrase,
        source: generated2.source
      });
      if (isValidUuid(userId)) {
        await syncRecordToSupabase(
          "ai_pregenerated_queue",
          {
            cache_key: cacheKey,
            user_id: userId,
            trigger_type: "vision_daily_phrase",
            title: "Frase do Dia \xB7 Quadro dos Sonhos",
            body: generated2.phrase,
            angry_phrase: null,
            source: generated2.source,
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          },
          "cache_key"
        ).catch(() => {
        });
      }
      return generated2;
    })().finally(() => {
      inFlightAiGenerations.delete(cacheKey);
    });
    inFlightAiGenerations.set(cacheKey, pendingPhrase);
  }
  const generated = await pendingPhrase;
  res.json({ phrase: generated.phrase, source: generated.source, date: todayIso });
});
app.get("/api/account/export", requireAuth, (req, res) => {
  const userId = req.userId;
  const archive = exportUserArchive(userId);
  if (!archive) {
    res.status(404).json({ error: "Conta n\xE3o encontrada para exporta\xE7\xE3o." });
    return;
  }
  res.setHeader("Content-Disposition", `attachment; filename="ruptura-dados-${getLocalIsoDate()}.json"`);
  res.json(archive);
});
app.delete("/api/account", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    if (userId === "seed-demo") {
      res.status(403).json({ error: "A conta de demonstra\xE7\xE3o n\xE3o pode ser exclu\xEDda." });
      return;
    }
    if (isSupabaseConfigured() && isValidUuid(userId)) {
      const deletedRemote = await deleteAuthUserFromSupabase(userId);
      if (!deletedRemote) {
        res.status(502).json({
          error: "N\xE3o foi poss\xEDvel concluir a exclus\xE3o na nuvem agora. Tente novamente em instantes."
        });
        return;
      }
    }
    deleteUserAccountLocal(userId);
    res.clearCookie("ruptura_token", {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    });
    broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
    res.json({ ok: true });
  } catch (err) {
    console.error("[LGPD][DELETE /api/account] Falha inesperada:", err);
    res.status(500).json({ error: "Erro interno ao excluir conta." });
  }
});
app.get("/api/feedback", requireAuth, (req, res) => {
  const userId = req.userId;
  res.json({ feedbacks: getUserFeedbacks(userId) });
});
app.post("/api/feedback", requireAuth, (req, res) => {
  const userId = req.userId;
  const rl = feedbackRateLimiter.check(`feedback:${userId}`);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitos envios seguidos. Aguarde ${rl.retryAfterSeconds}s antes de enviar outro feedback.`
    });
    return;
  }
  const b = req.body;
  const cleanMessage = String(b.message || "").trim();
  if (cleanMessage.length < 3) {
    res.status(400).json({ error: "Escreva uma mensagem com pelo menos 3 caracteres." });
    return;
  }
  const allowedCats = /* @__PURE__ */ new Set(["sugestao", "elogio", "bug", "duvida", "outro"]);
  const category = allowedCats.has(String(b.category)) ? b.category : "sugestao";
  const rating = clampInt(b.rating, 1, 5, 5);
  const created = createUserFeedback({
    userId,
    category,
    rating,
    message: cleanMessage
  });
  if (!created) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  void syncRecordToSupabase("user_feedbacks", {
    id: created.id,
    user_id: userId,
    category: created.category,
    rating: created.rating,
    message: created.message,
    status: created.status,
    admin_notes: created.adminNotes,
    created_at: created.createdAt,
    updated_at: created.updatedAt
  });
  logSystemEvent({
    level: "INFO",
    method: "POST",
    path: "/api/feedback",
    statusCode: 201,
    userId,
    message: `Novo feedback recebido (${created.category}, ${created.rating}\u2605): ${created.message.slice(0, 120)}`,
    persistRemote: true
  });
  res.status(201).json({
    feedback: created,
    feedbacks: getUserFeedbacks(userId)
  });
});
function isExplicitMobileUserAgent(req) {
  const ua = String(req.headers["user-agent"] || "");
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
}
function requireAdmin(req, res, next) {
  if (isExplicitMobileUserAgent(req)) {
    res.status(403).json({ error: "Modo Administrador dispon\xEDvel exclusivamente no Desktop." });
    return;
  }
  const token = extractAdminTokenFromRequest(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: "Acesso administrativo n\xE3o autorizado." });
    return;
  }
  next();
}
function computeMetricsSummary() {
  const mem = process.memoryUsage();
  const sortedLat = [...latencyWindow].sort((a, b) => a - b);
  const avgLatencyMs = sortedLat.length > 0 ? Math.round(sortedLat.reduce((acc, v) => acc + v, 0) / sortedLat.length * 10) / 10 : 1;
  const p95Index = Math.max(0, Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95)));
  const p95LatencyMs = sortedLat.length > 0 ? sortedLat[p95Index] : 1;
  return {
    onlineClients: wss.clients.size,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024 * 10) / 10,
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024 * 10) / 10,
    totalRequests: totalHttpRequests,
    errorCount: totalHttpErrors,
    avgLatencyMs,
    p95LatencyMs,
    lastLatencyMs,
    supabaseConfigured: isSupabaseConfigured(),
    currentBuildId: SERVER_BUILD_ID,
    validatedRelease: getActiveValidatedRelease()
  };
}
app.post("/api/admin/login", rateLimitAuth, (req, res) => {
  if (isExplicitMobileUserAgent(req)) {
    res.status(403).json({ error: "Modo Administrador dispon\xEDvel exclusivamente no Desktop." });
    return;
  }
  if (!isAdminConfigured()) {
    res.status(503).json({
      error: "Console Administrativo desativado: configure ADMIN_EMAIL e ADMIN_PASSWORD nas vari\xE1veis de ambiente."
    });
    return;
  }
  const { email, password } = req.body;
  if (!verifyAdminCredentials(email || "", password || "")) {
    logSystemEvent({
      level: "WARN",
      method: "POST",
      path: "/api/admin/login",
      statusCode: 401,
      message: `Tentativa de login administrativo recusada para: ${String(email || "").slice(0, 60)}`,
      persistRemote: true
    });
    res.status(401).json({ error: "Credenciais de administrador inv\xE1lidas." });
    return;
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  const adminToken = signAdminToken(cleanEmail);
  res.cookie("ruptura_admin_token", adminToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 1e3 * 60 * 60 * 12
  });
  logSystemEvent({
    level: "ADMIN",
    method: "POST",
    path: "/api/admin/login",
    statusCode: 200,
    message: `Administrador autenticado com sucesso (${cleanEmail}).`,
    persistRemote: true
  });
  res.json({
    authenticated: true,
    adminToken,
    email: cleanEmail
  });
});
app.get("/api/admin/session", (req, res) => {
  if (isExplicitMobileUserAgent(req)) {
    res.json({ authenticated: false });
    return;
  }
  const token = extractAdminTokenFromRequest(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, email: payload.email });
});
app.post("/api/admin/logout", (_req, res) => {
  res.clearCookie("ruptura_admin_token", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
  res.json({ ok: true });
});
app.get("/api/admin/overview", requireAdmin, async (req, res) => {
  if (isSupabaseConfigured()) {
    const forceSync = req.query.force === "1";
    await syncCommunityFromSupabase(forceSync);
  }
  const level = typeof req.query.level === "string" ? req.query.level : "TODOS";
  const search = typeof req.query.search === "string" ? req.query.search : "";
  res.json({
    metrics: computeMetricsSummary(),
    logs: getSystemLogs({ limit: 300, level, search }),
    users: getAdminUsersSummaryList(),
    feedbacks: getAllFeedbacksForAdmin()
  });
});
var rateLimitClientError = createRateLimiter({ windowMs: 6e4, maxRequests: 20 });
app.post("/api/client-error", (req, res) => {
  const ipKey = req.ip || "unknown";
  if (!rateLimitClientError.check(`client-err:${ipKey}`).allowed) {
    res.status(429).json({ ok: false });
    return;
  }
  const b = req.body || {};
  const msg = String(b.message || "Erro de cliente sem mensagem").trim().slice(0, 300);
  const stack = String(b.stack || "").trim().slice(0, 1200);
  const source = String(b.source || "window.error").trim().slice(0, 60);
  const platform = String(b.platform || "web").trim().slice(0, 40);
  const clientUrl = String(b.url || "").trim().slice(0, 200);
  let reportedUserId = null;
  try {
    const token = extractTokenFromRequest(req);
    if (token) {
      const payload = verifySessionToken(token);
      if (payload?.userId) reportedUserId = payload.userId;
    }
  } catch {
  }
  logSystemEvent({
    level: "ERROR",
    method: "CLIENT",
    path: `CLIENT:${platform}`,
    statusCode: 500,
    userId: reportedUserId,
    message: `[${source}] ${msg}`,
    meta: {
      platform,
      url: clientUrl,
      stack: stack || void 0
    },
    persistRemote: true
  });
  res.json({ ok: true });
});
app.get("/api/admin/users/:id/full", requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || "").trim();
  if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
    try {
      const hydrated = await hydrateUserFromSupabaseById(targetUserId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
    } catch (err) {
      console.warn(
        "[Admin Inspect] Falha n\xE3o-fatal ao hidratar usu\xE1rio do Supabase:",
        targetUserId,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  const detail = getAdminUserFullDetail(targetUserId);
  if (!detail) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  res.json({ detail });
});
app.patch("/api/admin/users/:id/credentials", requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || "").trim();
  const { email, password, fullName } = req.body;
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(targetUserId);
  if (!userRow) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  const nextEmail = typeof email === "string" && email.includes("@") ? email.trim().toLowerCase() : String(userRow.email);
  const nextName = typeof fullName === "string" && fullName.trim().length >= 2 ? fullName.trim() : String(userRow.full_name);
  const hasNewPassword = typeof password === "string" && password.trim().length > 0;
  if (hasNewPassword) {
    const passEval = evaluatePasswordPolicy(password, {
      email: nextEmail,
      username: String(userRow.username),
      fullName: nextName
    });
    if (!passEval.isValid) {
      res.status(400).json({ error: passEval.firstError || "A nova senha n\xE3o atende \xE0 pol\xEDtica de seguran\xE7a (m\xEDn. 8 caracteres fortes)." });
      return;
    }
  }
  const nextPassHash = hasNewPassword ? hashPassword(password) : String(userRow.password_hash);
  const emailConflict = db.prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?").get(nextEmail, targetUserId);
  if (emailConflict) {
    res.status(409).json({ error: "Este e-mail j\xE1 est\xE1 em uso por outra conta." });
    return;
  }
  if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
    const remoteRes = await updateAuthUserCredentialsInSupabase(targetUserId, {
      email: nextEmail !== String(userRow.email) ? nextEmail : void 0,
      password: hasNewPassword ? password : void 0
    });
    if (!remoteRes.ok) {
      res.status(400).json({ error: remoteRes.error || "Erro ao atualizar credenciais no Supabase Auth." });
      return;
    }
  }
  db.prepare("UPDATE users SET email = ?, full_name = ?, password_hash = ? WHERE id = ?").run(
    nextEmail,
    nextName,
    nextPassHash,
    targetUserId
  );
  let updatedPreferences = null;
  if (hasNewPassword) {
    const bumped = bumpUserTokenVersion(targetUserId);
    updatedPreferences = bumped.updatedPreferences;
  }
  void syncRecordToSupabase("profiles", {
    id: targetUserId,
    username: String(userRow.username),
    email: nextEmail,
    full_name: nextName,
    ...updatedPreferences ? { preferences: updatedPreferences } : {},
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  logSystemEvent({
    level: "ADMIN",
    method: "PATCH",
    path: `/api/admin/users/${targetUserId}/credentials`,
    statusCode: 200,
    userId: targetUserId,
    message: `Credenciais atualizadas pelo Admin para @${String(userRow.username)} (${nextEmail})${hasNewPassword ? " [senha alterada]" : ""}.`,
    persistRemote: true
  });
  const detail = getAdminUserFullDetail(targetUserId);
  res.json({
    ok: true,
    detail,
    users: getAdminUsersSummaryList()
  });
});
app.post("/api/admin/users/:id/economy", requireAdmin, async (req, res) => {
  try {
    const targetUserId = String(req.params.id || "").trim();
    const b = req.body || {};
    const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(targetUserId);
    if (!userRow) {
      res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
      return;
    }
    const deltaGold = Number.isFinite(Number(b.deltaGold)) ? Math.max(-1e5, Math.min(1e5, Math.round(Number(b.deltaGold)))) : 0;
    const deltaFreezes = Number.isFinite(Number(b.deltaStreakFreezes)) ? Math.max(-50, Math.min(50, Math.round(Number(b.deltaStreakFreezes)))) : 0;
    const deltaXp = Number.isFinite(Number(b.deltaXp)) ? Math.max(-1e5, Math.min(1e5, Math.round(Number(b.deltaXp)))) : 0;
    const hasSetStreak = b.setStreak !== void 0 && b.setStreak !== null && String(b.setStreak).trim() !== "";
    const parsedSetStreak = Number(b.setStreak);
    if (hasSetStreak && (!Number.isFinite(parsedSetStreak) || parsedSetStreak < 0)) {
      res.status(400).json({ error: "Valor de ofensiva (setStreak) inv\xE1lido." });
      return;
    }
    const nextStreak = hasSetStreak ? Math.max(0, Math.min(3650, Math.round(parsedSetStreak))) : Number(userRow.streak ?? 0);
    const nextBestStreak = Math.max(Number(userRow.best_streak ?? 0), nextStreak);
    const nextXp = Math.max(0, Number(userRow.xp ?? 0) + deltaXp);
    const reason = String(b.reason || "Ajuste administrativo").trim().slice(0, 180);
    const parsedPrefs = safeJsonParse(userRow.preferences_json, {});
    const currentWallet = normalizeGoldWallet(parsedPrefs.goldWallet, {
      xp: Number(userRow.xp ?? 0),
      totalCompletedDays: Number(userRow.total_completed_days ?? 0),
      streak: Number(userRow.streak ?? 0),
      bestStreak: Number(userRow.best_streak ?? 0)
    });
    const nextBalance = Math.max(0, currentWallet.balance + deltaGold);
    const nextLifetime = deltaGold > 0 ? currentWallet.lifetimeEarned + deltaGold : currentWallet.lifetimeEarned;
    const nextFreezes = Math.max(0, (currentWallet.streakFreezeCount ?? 0) + deltaFreezes);
    const nextPrefs = {
      ...parsedPrefs,
      goldWallet: {
        ...currentWallet,
        initialized: true,
        balance: nextBalance,
        lifetimeEarned: nextLifetime,
        streakFreezeCount: nextFreezes
      }
    };
    db.prepare(
      "UPDATE users SET xp = ?, streak = ?, best_streak = ?, preferences_json = ? WHERE id = ?"
    ).run(nextXp, nextStreak, nextBestStreak, JSON.stringify(nextPrefs), targetUserId);
    markLocalUserWrite(targetUserId);
    if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
      await syncRecordToSupabase("profiles", {
        id: targetUserId,
        username: String(userRow.username),
        email: String(userRow.email),
        full_name: String(userRow.full_name),
        xp: nextXp,
        gold: nextBalance,
        streak: nextStreak,
        best_streak: nextBestStreak,
        preferences: nextPrefs,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    logSystemEvent({
      level: "ADMIN",
      method: "POST",
      path: `/api/admin/users/${targetUserId}/economy`,
      statusCode: 200,
      userId: targetUserId,
      message: `Ajuste ADM para @${String(userRow.username)}: Gold ${deltaGold >= 0 ? `+${deltaGold}` : deltaGold} (saldo ${nextBalance}), Escudos ${deltaFreezes >= 0 ? `+${deltaFreezes}` : deltaFreezes} (total ${nextFreezes}), XP ${deltaXp >= 0 ? `+${deltaXp}` : deltaXp}, Ofensiva ${nextStreak}d. Motivo: ${reason}`,
      meta: { deltaGold, nextBalance, deltaFreezes, nextFreezes, deltaXp, nextXp, nextStreak, reason },
      persistRemote: true
    });
    broadcastToUser(targetUserId, { type: "workspace:sync", table: "profiles" });
    broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
    if (b.notifyUser !== false && (deltaGold > 0 || deltaFreezes > 0 || deltaXp > 0)) {
      const parts = [];
      if (deltaGold > 0) parts.push(`+${deltaGold} Gold \u{1FA99}`);
      if (deltaFreezes > 0) parts.push(`+${deltaFreezes} Escudo(s) de Gelo \u{1F9CA}`);
      if (deltaXp > 0) parts.push(`+${deltaXp} XP \u26A1`);
      void notifyUserInAppAndPush({
        targetUserId,
        title: "\u{1F381} Presente / B\xF4nus do Administrador!",
        body: `Voc\xEA recebeu ${parts.join(", ")}! ${reason ? `(${reason})` : ""}`.trim(),
        category: "social"
      });
    }
    const detail = getAdminUserFullDetail(targetUserId);
    res.json({
      ok: true,
      detail,
      users: getAdminUsersSummaryList()
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao atualizar economia do usu\xE1rio.";
    logSystemEvent({
      level: "ERROR",
      method: "POST",
      path: `/api/admin/users/${String(req.params.id || "")}/economy`,
      statusCode: 500,
      message: msg,
      persistRemote: true
    });
    res.status(500).json({ error: msg });
  }
});
app.post("/api/admin/users/:id/notify", requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || "").trim();
  const b = req.body || {};
  const title = String(b.title || "").trim().slice(0, 120);
  const body = String(b.body || "").trim().slice(0, 300);
  if (!title || !body) {
    res.status(400).json({ error: "Informe t\xEDtulo e mensagem para enviar a notifica\xE7\xE3o." });
    return;
  }
  const userRow = db.prepare("SELECT id, username FROM users WHERE id = ?").get(targetUserId);
  if (!userRow) {
    res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado." });
    return;
  }
  await notifyUserInAppAndPush({
    targetUserId,
    title,
    body,
    category: "social",
    tag: `ruptura-admin-direct-${Date.now()}`
  });
  logSystemEvent({
    level: "ADMIN",
    method: "POST",
    path: `/api/admin/users/${targetUserId}/notify`,
    statusCode: 200,
    userId: targetUserId,
    message: `Notifica\xE7\xE3o direta enviada pelo Admin para @${userRow.username}: "${title}"`,
    meta: { title, body },
    persistRemote: true
  });
  res.json({ ok: true });
});
app.patch("/api/admin/feedbacks/:id", requireAdmin, (req, res) => {
  const feedbackId = String(req.params.id || "").trim();
  const b = req.body;
  const allowedStatus = /* @__PURE__ */ new Set(["novo", "lido", "resolvido"]);
  const status = allowedStatus.has(String(b.status)) ? b.status : "lido";
  const adminNotes = String(b.adminNotes ?? "").trim().slice(0, 1e3);
  const updated = updateFeedbackAdmin(feedbackId, status, adminNotes);
  if (!updated) {
    res.status(404).json({ error: "Feedback n\xE3o encontrado." });
    return;
  }
  void syncRecordToSupabase("user_feedbacks", {
    id: updated.id,
    user_id: updated.userId,
    category: updated.category,
    rating: updated.rating,
    message: updated.message,
    status: updated.status,
    admin_notes: updated.adminNotes,
    created_at: updated.createdAt,
    updated_at: updated.updatedAt
  });
  broadcastToUser(updated.userId, { type: "workspace:sync", table: "user_feedbacks" });
  if (updated.adminNotes || updated.status === "resolvido") {
    void notifyUserInAppAndPush({
      targetUserId: updated.userId,
      title: "\u{1F4AC} O Administrador respondeu seu feedback!",
      body: updated.adminNotes ? `"${updated.adminNotes.slice(0, 120)}"` : "Seu feedback foi marcado como resolvido no painel.",
      category: "social"
    });
  }
  res.json({
    feedback: updated,
    feedbacks: getAllFeedbacksForAdmin()
  });
});
app.post("/api/admin/releases/validate", requireAdmin, async (req, res) => {
  const b = req.body;
  const rawTag = String(b.versionTag || "").trim();
  const currentActive = getActiveValidatedRelease();
  const nowStamp = (/* @__PURE__ */ new Date()).toISOString().slice(11, 19).replace(/:/g, "");
  const versionTag = !rawTag || currentActive && currentActive.versionTag === rawTag ? `${SERVER_BUILD_ID}-${nowStamp}` : rawTag;
  const notes = String(b.notes || "").trim() || "Nova atualiza\xE7\xE3o validada dispon\xEDvel! Clique em Atualizar Agora para carregar as novidades.";
  const adminTokenPayload = verifyAdminToken(extractAdminTokenFromRequest(req));
  const release = setActiveValidatedRelease({
    versionTag,
    notes,
    validatedBy: adminTokenPayload?.email || "admin@ruptura.app"
  });
  lastRemoteReleaseCheckAt = Date.now();
  if (isSupabaseConfigured()) {
    try {
      await deactivateOtherReleasesInSupabase(release.versionTag).catch(() => false);
      await syncRecordToSupabase(
        "app_releases",
        {
          version_tag: release.versionTag,
          notes: release.notes,
          validated_by: release.validatedBy,
          is_active: true,
          validated_at: release.validatedAt
        },
        "version_tag"
      );
    } catch (syncErr) {
      console.warn("[AdminRelease] Falha ao sincronizar app_releases no Supabase:", syncErr);
    }
  }
  logSystemEvent({
    level: "DEPLOY",
    method: "POST",
    path: "/api/admin/releases/validate",
    statusCode: 201,
    message: `Deploy / Vers\xE3o ${release.versionTag} validada e liberada pelo Administrador.`,
    meta: { versionTag: release.versionTag, notes: release.notes },
    persistRemote: true
  });
  broadcastWs({
    type: "app:update-available",
    release: {
      versionTag: release.versionTag,
      notes: release.notes,
      validatedBy: release.validatedBy,
      validatedAt: release.validatedAt
    }
  });
  const allSubs = getAllPushSubscriptionsForScheduler();
  const pushPayload = JSON.stringify({
    title: `\u{1F680} Nova Vers\xE3o Validada (${release.versionTag})`,
    body: release.notes,
    url: "/",
    tag: `ruptura-release-${release.versionTag}`
  });
  void (async () => {
    const BATCH_SIZE = 10;
    for (let i = 0; i < allSubs.length; i += BATCH_SIZE) {
      const batch = allSubs.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth }
              },
              pushPayload
            );
          } catch (err) {
            const statusCode = err?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              deletePushSubscriptionByEndpoint(sub.endpoint);
              void deleteRecordFromSupabase("push_subscriptions", { endpoint: sub.endpoint });
            }
          }
        })
      );
    }
  })();
  res.status(201).json({
    release,
    metrics: computeMetricsSummary()
  });
});
function startPushReminderScheduler() {
  let isSchedulerTickRunning = false;
  let isPreGenRunning = false;
  async function resolvePreGeneratedOrFallback(cacheKey, ctx, trigger) {
    const existing = await getOrFetchCachedAiMessage(cacheKey);
    if (existing) {
      return {
        title: existing.title,
        body: existing.body,
        angryPhrase: existing.angryPhrase,
        source: existing.source
      };
    }
    let pending = inFlightAiGenerations.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const generated = await generateAiCareNotification(ctx, trigger);
        savePregeneratedAiMessage({
          cacheKey,
          userId: ctx.userId,
          triggerType: trigger,
          title: generated.title,
          body: generated.body,
          angryPhrase: generated.angryPhrase,
          source: generated.source
        });
        if (isValidUuid(ctx.userId)) {
          await syncRecordToSupabase(
            "ai_pregenerated_queue",
            {
              cache_key: cacheKey,
              user_id: ctx.userId,
              trigger_type: trigger,
              title: generated.title,
              body: generated.body,
              angry_phrase: generated.angryPhrase ?? null,
              source: generated.source,
              created_at: (/* @__PURE__ */ new Date()).toISOString()
            },
            "cache_key"
          ).catch(() => {
          });
        }
        return generated;
      })().finally(() => {
        inFlightAiGenerations.delete(cacheKey);
      });
      inFlightAiGenerations.set(cacheKey, pending);
    }
    return pending;
  }
  const runAiPreGenerationBatch = async () => {
    if (isPreGenRunning || !isGeminiCareConfigured()) return;
    isPreGenRunning = true;
    try {
      const now = /* @__PURE__ */ new Date();
      const subs = getAllPushSubscriptionsForScheduler();
      const tzByUser = /* @__PURE__ */ new Map();
      for (const s of subs) {
        if (!tzByUser.has(s.userId)) tzByUser.set(s.userId, s.timezoneOffsetMinutes);
      }
      const onlineUserIds = /* @__PURE__ */ new Set();
      for (const client of wss.clients) {
        const hb = client;
        if (hb.readyState === WebSocket.OPEN && hb.userId) {
          onlineUserIds.add(hb.userId);
        }
      }
      const allUsers = getAllUsersForCareScheduler();
      let generatedCount = 0;
      const MAX_PER_BATCH = 2;
      for (const u2 of allUsers) {
        if (generatedCount >= MAX_PER_BATCH) break;
        if (u2.userId === "seed-demo" || u2.userId.startsWith("seed-")) continue;
        const isReachable = tzByUser.has(u2.userId) || onlineUserIds.has(u2.userId);
        if (!isReachable) continue;
        const careProfile = normalizeCareProfile(u2.preferences.careProfile);
        if (!careProfile.aiNudgesEnabled) continue;
        const tz = tzByUser.get(u2.userId) ?? 180;
        const { isoDate, hhmm, dayOfWeek: localDayOfWeek } = computeLocalTimeAtOffset(now, tz);
        if (u2.preferences.reminderEnabled && tzByUser.has(u2.userId)) {
          const dailyKey = `pregen:daily:${u2.userId}:${isoDate}`;
          if (!await getOrFetchCachedAiMessage(dailyKey)) {
            const ctx2 = buildUserAiCareContext(u2.userId, tz);
            if (ctx2) {
              await resolvePreGeneratedOrFallback(dailyKey, ctx2, "scheduled_reminder");
              generatedCount += 1;
              if (generatedCount >= MAX_PER_BATCH) break;
            }
          }
        }
        for (const alarm of careProfile.alarms) {
          if (generatedCount >= MAX_PER_BATCH) break;
          if (!alarm.enabled || !alarm.daysOfWeek.includes(localDayOfWeek)) continue;
          const alarmCacheKey = `pregen:alarm:${u2.userId}:${alarm.id}:${isoDate}`;
          if (!await getOrFetchCachedAiMessage(alarmCacheKey)) {
            const ctx2 = buildUserAiCareContext(u2.userId, tz, alarm.id);
            if (ctx2) {
              await resolvePreGeneratedOrFallback(alarmCacheKey, ctx2, "alarm");
              generatedCount += 1;
            }
          }
        }
        if (generatedCount >= MAX_PER_BATCH) break;
        const ctx = buildUserAiCareContext(u2.userId, tz);
        if (!ctx) continue;
        const detected = detectContextualEvents(ctx);
        if (detected.hasBirthday || detected.isFriday13) {
          const specialKey = `pregen:special:${u2.userId}:${isoDate}`;
          if (!await getOrFetchCachedAiMessage(specialKey)) {
            await resolvePreGeneratedOrFallback(specialKey, ctx, "birthday_or_seasonal");
            generatedCount += 1;
            continue;
          }
        }
        if (isWithinQuietHours(hhmm, careProfile.quietHoursStart, careProfile.quietHoursEnd)) {
          continue;
        }
        const cooldownHours = careProfile.aiCheckInFrequency === "ativo" ? 3 : careProfile.aiCheckInFrequency === "suave" ? 8 : 5;
        const slot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
        const isAbsence = ctx.hoursSinceLastActive >= 18;
        const trigger = isAbsence ? "absence_rescue" : "spontaneous_care";
        const slotKey = isAbsence ? `pregen:absence:${u2.userId}:${isoDate}:${slot}` : `pregen:spontaneous:${u2.userId}:${isoDate}:${slot}`;
        if (!await getOrFetchCachedAiMessage(slotKey)) {
          await resolvePreGeneratedOrFallback(slotKey, ctx, trigger);
          generatedCount += 1;
        }
      }
    } catch (err) {
      console.warn("[AI PreGen Batch] Erro:", err instanceof Error ? err.message : String(err));
    } finally {
      isPreGenRunning = false;
    }
  };
  try {
    pruneOldCareNotificationLogs(30);
    pruneOldPregeneratedAiMessages(4);
  } catch {
  }
  const hydratedForSchedulerSet = /* @__PURE__ */ new Set();
  async function ensureUserHydratedForScheduler(userId) {
    if (!isSupabaseConfigured() || !isValidUuid(userId) || hydratedForSchedulerSet.has(userId)) {
      return;
    }
    hydratedForSchedulerSet.add(userId);
    const counts = db.prepare(
      `SELECT
          (SELECT COUNT(*) FROM morning_tasks WHERE user_id = ?) AS tasks_count,
          (SELECT COUNT(*) FROM daily_logs WHERE user_id = ?) AS logs_count`
    ).get(userId, userId);
    if ((counts?.tasks_count ?? 0) === 0 && (counts?.logs_count ?? 0) === 0) {
      const hydrated = await hydrateUserFromSupabaseById(userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
    }
  }
  async function hasCareSentLocalOrRemote(userId, eventKey, withinMinutes) {
    if (hasCareNotificationSentRecently(userId, eventKey, withinMinutes)) return true;
    if (!isSupabaseConfigured()) return false;
    return hasCareNotificationInSupabase(userId, eventKey, withinMinutes);
  }
  const runTick = async () => {
    if (isSchedulerTickRunning) return;
    isSchedulerTickRunning = true;
    try {
      const subs = getAllPushSubscriptionsForScheduler();
      const subsByUser = /* @__PURE__ */ new Map();
      for (const s of subs) {
        const list = subsByUser.get(s.userId) || [];
        list.push(s);
        subsByUser.set(s.userId, list);
      }
      const now = /* @__PURE__ */ new Date();
      for (const [targetUserId, userSubs] of subsByUser.entries()) {
        try {
          if (userSubs.length === 0) continue;
          await ensureUserHydratedForScheduler(targetUserId);
          const primarySub = userSubs[0];
          const { hhmm, isoDate } = computeLocalTimeAtOffset(now, primarySub.timezoneOffsetMinutes);
          const logRow = db.prepare(
            "SELECT completed_task_ids_json, nma_score, routine_completed FROM daily_logs WHERE user_id = ? AND log_date = ?"
          ).get(targetUserId, isoDate);
          const routineCompleted = Boolean(logRow?.routine_completed);
          const dueSubs = userSubs.filter(
            (sub) => shouldFireScheduledReminder({
              reminderEnabled: sub.preferences.reminderEnabled,
              reminderTime: sub.preferences.reminderTime || "05:35",
              currentTimeHHMM: hhmm,
              todayIso: isoDate,
              lastFiredDate: sub.lastSentDate,
              routineCompleted
            })
          );
          if (dueSubs.length === 0) continue;
          const dailyEventKey = `daily-reminder:${isoDate}`;
          const alreadyLoggedLocal = hasCareNotificationSentRecently(targetUserId, dailyEventKey, 18 * 60);
          const alreadyLoggedRemote = !alreadyLoggedLocal && isSupabaseConfigured() ? await hasCareNotificationInSupabase(targetUserId, dailyEventKey, 18 * 60) : false;
          const aiCtx = buildUserAiCareContext(targetUserId, primarySub.timezoneOffsetMinutes);
          let headline = "Ruptura \u2014 Hora do seu Ritual Matinal";
          let enrichedBody = "Seu Protocolo de Ativa\xE7\xE3o est\xE1 pronto para acolher seu dia.";
          if (aiCtx && aiCtx.careProfile.aiNudgesEnabled) {
            const aiMsg = await resolvePreGeneratedOrFallback(
              `pregen:daily:${targetUserId}:${isoDate}`,
              aiCtx,
              "scheduled_reminder"
            );
            headline = aiMsg.title;
            enrichedBody = aiMsg.body;
            if (!alreadyLoggedLocal && !alreadyLoggedRemote) {
              recordCareLogAndSync({
                userId: targetUserId,
                triggerType: "scheduled_reminder",
                eventKey: dailyEventKey,
                title: headline,
                body: enrichedBody,
                source: aiMsg.source
              });
            }
          } else {
            const rawTaskRows = db.prepare(
              "SELECT id, title, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1 ORDER BY sort_order ASC"
            ).all(targetUserId);
            const activeTasks = getScheduledActiveTasksForDate(
              rawTaskRows.map((r) => ({
                id: r.id,
                title: r.title,
                active: true,
                daysOfWeek: safeJsonParse(r.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
                routineScope: r.routine_scope === "daily" ? "daily" : "morning",
                isDefaultBookTask: Boolean(r.is_default_book_task)
              })),
              isoDate,
              "morning"
            );
            const completedIds = new Set(
              safeJsonParse(logRow?.completed_task_ids_json || "[]", [])
            );
            const completedCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
            const nextPending = activeTasks.find((t) => !completedIds.has(t.id));
            const msg = evaluateContextualReminder({
              userName: primarySub.fullName,
              completedCount,
              totalCount: activeTasks.length,
              nmaScore: Number(logRow?.nma_score ?? 1),
              streak: primarySub.streak,
              nextPendingTitle: nextPending?.title
            });
            headline = msg.headline;
            enrichedBody = msg.body;
          }
          const pushJson = JSON.stringify({
            title: headline,
            body: enrichedBody,
            url: "/",
            tag: `ruptura-daily-${isoDate}`,
            soundPreset: aiCtx?.careProfile.notificationSound || "brisa_suave"
          });
          for (const sub of dueSubs) {
            markPushSubscriptionSentDate(sub.id, isoDate);
            void syncRecordToSupabase(
              "push_subscriptions",
              {
                id: sub.id,
                user_id: sub.userId,
                endpoint: sub.endpoint,
                p256dh: sub.p256dh,
                auth: sub.auth,
                timezone_offset_minutes: sub.timezoneOffsetMinutes,
                last_sent_date: isoDate,
                created_at: sub.createdAt,
                updated_at: (/* @__PURE__ */ new Date()).toISOString()
              },
              "endpoint"
            );
            if (vapidReady) {
              try {
                await webpush.sendNotification(
                  {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth }
                  },
                  pushJson,
                  { timeout: 8e3 }
                );
              } catch (err) {
                const statusCode = err?.statusCode;
                if (statusCode === 404 || statusCode === 410) {
                  deletePushSubscriptionByEndpoint(sub.endpoint);
                  void deleteRecordFromSupabase("push_subscriptions", { endpoint: sub.endpoint });
                }
              }
            }
          }
        } catch (subErr) {
          console.warn(
            "[Scheduler] Daily reminder error for user:",
            targetUserId,
            subErr instanceof Error ? subErr.message : String(subErr)
          );
        }
      }
      const onlineUserIds = /* @__PURE__ */ new Set();
      for (const client of wss.clients) {
        const hb = client;
        if (hb.readyState === WebSocket.OPEN && hb.userId) {
          onlineUserIds.add(hb.userId);
        }
      }
      const allUsers = getAllUsersForCareScheduler();
      for (const u2 of allUsers) {
        try {
          const userSubs = subsByUser.get(u2.userId) || [];
          const isOnline = onlineUserIds.has(u2.userId);
          if (userSubs.length === 0 && !isOnline) continue;
          const tz = userSubs[0]?.timezoneOffsetMinutes ?? 180;
          const careProfile = normalizeCareProfile(u2.preferences.careProfile);
          const { hhmm, isoDate } = computeLocalTimeAtOffset(now, tz);
          const prevMinute = computeLocalTimeAtOffset(new Date(now.getTime() - 6e4), tz);
          const localDayOfWeek = new Date(now.getTime() - tz * 6e4).getUTCDay();
          for (const alarm of careProfile.alarms) {
            if (!alarm.enabled) continue;
            if (careProfile.aiNudgesEnabled && (alarm.category === "wake" || alarm.category === "routine")) {
              const [aH, aM] = alarm.time.split(":").map(Number);
              if (Number.isFinite(aH) && Number.isFinite(aM)) {
                const alarmTotalMins = aH * 60 + aM;
                const wrapsMidnight = alarmTotalMins < 5;
                const targetAlarmDayOfWeek = wrapsMidnight ? (localDayOfWeek + 1) % 7 : localDayOfWeek;
                if (alarm.daysOfWeek.includes(targetAlarmDayOfWeek)) {
                  const preTotalMins = (alarmTotalMins - 5 + 1440) % 1440;
                  const preHH = String(Math.floor(preTotalMins / 60)).padStart(2, "0");
                  const preMM = String(preTotalMins % 60).padStart(2, "0");
                  const preHHMM = `${preHH}:${preMM}`;
                  if (hhmm === preHHMM || prevMinute.hhmm === preHHMM) {
                    const targetAlarmIsoDate = wrapsMidnight ? computeLocalTimeAtOffset(new Date(now.getTime() + 864e5), tz).isoDate : isoDate;
                    const preKey = `pre-alarm-msg:${targetAlarmIsoDate}`;
                    if (!await hasCareSentLocalOrRemote(u2.userId, preKey, 18 * 60)) {
                      await ensureUserHydratedForScheduler(u2.userId);
                      const preCtx = buildUserAiCareContext(u2.userId, tz, alarm.id);
                      if (preCtx) {
                        preCtx.localIsoDate = targetAlarmIsoDate;
                        const preMsg = await resolvePreGeneratedOrFallback(
                          `pregen:prealarm:${u2.userId}:${targetAlarmIsoDate}`,
                          preCtx,
                          "pre_alarm_morning"
                        );
                        recordCareLogAndSync({
                          userId: u2.userId,
                          triggerType: "pre_alarm_morning",
                          eventKey: preKey,
                          title: preMsg.title,
                          body: preMsg.body,
                          source: preMsg.source
                        });
                        await notifyUserInAppAndPush({
                          targetUserId: u2.userId,
                          title: preMsg.title,
                          body: preMsg.body,
                          category: "care",
                          tag: `ruptura-prealarm-${targetAlarmIsoDate}`,
                          soundPreset: careProfile.notificationSound
                        });
                      }
                    }
                  }
                }
              }
            }
            const matchedCurrentMinute = alarm.daysOfWeek.includes(localDayOfWeek) && alarm.time === hhmm;
            const matchedPrevMinute = alarm.daysOfWeek.includes(prevMinute.dayOfWeek) && alarm.time === prevMinute.hhmm;
            if (!matchedCurrentMinute && !matchedPrevMinute) continue;
            const effectiveIsoDate = matchedCurrentMinute ? isoDate : prevMinute.isoDate;
            const alarmEventKey = `alarm:${alarm.id}:${effectiveIsoDate}:${alarm.time}`;
            if (await hasCareSentLocalOrRemote(u2.userId, alarmEventKey, 5)) continue;
            await ensureUserHydratedForScheduler(u2.userId);
            const ctx2 = buildUserAiCareContext(u2.userId, tz, alarm.id);
            if (!ctx2) continue;
            const aiAlarm = careProfile.aiNudgesEnabled ? await resolvePreGeneratedOrFallback(
              `pregen:alarm:${u2.userId}:${alarm.id}:${isoDate}`,
              ctx2,
              "alarm"
            ) : {
              title: `\u23F0 ${alarm.label}`,
              body: alarm.angryPhrase,
              angryPhrase: alarm.angryPhrase,
              source: "fallback"
            };
            recordCareLogAndSync({
              userId: u2.userId,
              triggerType: "alarm",
              eventKey: alarmEventKey,
              title: aiAlarm.title,
              body: aiAlarm.body,
              source: aiAlarm.source
            });
            await notifyUserInAppAndPush({
              targetUserId: u2.userId,
              title: aiAlarm.title,
              body: aiAlarm.body,
              category: "care",
              tag: `ruptura-alarm-${alarm.id}-${isoDate}`,
              alarmId: alarm.id,
              angryPhrase: aiAlarm.angryPhrase || alarm.angryPhrase,
              soundPreset: alarm.sound
            });
          }
          if (!careProfile.aiNudgesEnabled) continue;
          if (isWithinQuietHours(hhmm, careProfile.quietHoursStart, careProfile.quietHoursEnd)) continue;
          const ctx = buildUserAiCareContext(u2.userId, tz);
          if (!ctx) continue;
          const detected = detectContextualEvents(ctx);
          if (detected.hasBirthday || detected.isFriday13) {
            const specialKey = `special:${isoDate}`;
            if (!await hasCareSentLocalOrRemote(u2.userId, specialKey, 24 * 60)) {
              const specialMsg = await resolvePreGeneratedOrFallback(
                `pregen:special:${u2.userId}:${isoDate}`,
                ctx,
                "birthday_or_seasonal"
              );
              recordCareLogAndSync({
                userId: u2.userId,
                triggerType: "birthday_or_seasonal",
                eventKey: specialKey,
                title: specialMsg.title,
                body: specialMsg.body,
                source: specialMsg.source
              });
              await notifyUserInAppAndPush({
                targetUserId: u2.userId,
                title: specialMsg.title,
                body: specialMsg.body,
                category: "care",
                tag: `ruptura-special-${isoDate}`,
                soundPreset: careProfile.notificationSound
              });
              continue;
            }
          }
          const cooldownHours = careProfile.aiCheckInFrequency === "ativo" ? 3 : careProfile.aiCheckInFrequency === "suave" ? 8 : 5;
          const lastAiIso = getLastCareNotificationIso(u2.userId, [
            "spontaneous_care",
            "absence_rescue",
            "birthday_or_seasonal"
          ]);
          const hoursSinceLastAi = lastAiIso ? (Date.now() - new Date(lastAiIso).getTime()) / 36e5 : 999;
          if (hoursSinceLastAi < cooldownHours) continue;
          if (ctx.hoursSinceLastActive >= 18) {
            const rescueSlot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
            const rescueKey = `absence:${isoDate}:${Math.floor(ctx.hoursSinceLastActive / 12)}`;
            if (!await hasCareSentLocalOrRemote(u2.userId, rescueKey, cooldownHours * 60)) {
              const rescueMsg = await resolvePreGeneratedOrFallback(
                `pregen:absence:${u2.userId}:${isoDate}:${rescueSlot}`,
                ctx,
                "absence_rescue"
              );
              recordCareLogAndSync({
                userId: u2.userId,
                triggerType: "absence_rescue",
                eventKey: rescueKey,
                title: rescueMsg.title,
                body: rescueMsg.body,
                source: rescueMsg.source
              });
              await notifyUserInAppAndPush({
                targetUserId: u2.userId,
                title: rescueMsg.title,
                body: rescueMsg.body,
                category: "care",
                tag: `ruptura-rescue-${isoDate}`,
                soundPreset: careProfile.notificationSound
              });
            }
            continue;
          }
          const spontSlot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
          const spontaneousKey = `spontaneous:${isoDate}:${spontSlot}`;
          if (!await hasCareSentLocalOrRemote(u2.userId, spontaneousKey, cooldownHours * 60)) {
            const careMsg = await resolvePreGeneratedOrFallback(
              `pregen:spontaneous:${u2.userId}:${isoDate}:${spontSlot}`,
              ctx,
              "spontaneous_care"
            );
            recordCareLogAndSync({
              userId: u2.userId,
              triggerType: "spontaneous_care",
              eventKey: spontaneousKey,
              title: careMsg.title,
              body: careMsg.body,
              source: careMsg.source
            });
            await notifyUserInAppAndPush({
              targetUserId: u2.userId,
              title: careMsg.title,
              body: careMsg.body,
              category: "care",
              tag: `ruptura-care-${isoDate}`,
              soundPreset: careProfile.notificationSound
            });
          }
        } catch (userErr) {
          console.warn("[Scheduler] Care tick error for user:", u2.userId, userErr instanceof Error ? userErr.message : String(userErr));
        }
      }
    } finally {
      isSchedulerTickRunning = false;
    }
  };
  const timer = setInterval(() => {
    void runTick();
  }, 25e3);
  timer.unref?.();
  const initialPreGen = setTimeout(() => {
    void runAiPreGenerationBatch();
  }, 2e4);
  initialPreGen.unref?.();
  const preGenTimer = setInterval(() => {
    void runAiPreGenerationBatch();
  }, 2 * 6e4);
  preGenTimer.unref?.();
  const pruneTimer = setInterval(() => {
    try {
      pruneOldCareNotificationLogs(30);
      pruneOldPregeneratedAiMessages(4);
      void pruneOperationalLogsInSupabase(30);
    } catch {
    }
  }, 24 * 60 * 6e4);
  pruneTimer.unref?.();
  const externalBase = (process.env.RENDER_EXTERNAL_URL || process.env.APP_URL || "").trim();
  if (externalBase.startsWith("https://")) {
    const keepAliveTimer = setInterval(() => {
      fetch(`${externalBase.replace(/\/$/, "")}/api/cron/keep-alive`).catch(() => {
      });
    }, 9 * 6e4);
    keepAliveTimer.unref?.();
  }
}
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  startPushReminderScheduler();
  if (isSupabaseConfigured()) {
    void syncCommunityFromSupabase(true);
    const privateTables = /* @__PURE__ */ new Set([
      "daily_logs",
      "journal_entries",
      "morning_tasks",
      "goals_level10",
      "affirmations"
    ]);
    let pendingRealtimeSyncTimer = null;
    let pendingRealtimeResolvers = [];
    const scheduleDebouncedCommunitySync = () => new Promise((resolve) => {
      pendingRealtimeResolvers.push(resolve);
      if (pendingRealtimeSyncTimer) {
        clearTimeout(pendingRealtimeSyncTimer);
      }
      pendingRealtimeSyncTimer = setTimeout(() => {
        pendingRealtimeSyncTimer = null;
        const waiters = pendingRealtimeResolvers;
        pendingRealtimeResolvers = [];
        void syncCommunityFromSupabase(true).finally(() => {
          for (const done of waiters) done();
        });
      }, 1200);
      pendingRealtimeSyncTimer.unref?.();
    });
    subscribeToSupabaseCommunityRealtime((change) => {
      void (async () => {
        try {
          if (privateTables.has(change.table)) {
            const targetUserId = String(change.newRow?.user_id || change.oldRow?.user_id || "");
            if (isValidUuid(targetUserId)) {
              const lastWrite = recentLocalWriteByUser.get(targetUserId) ?? 0;
              if (Date.now() - lastWrite < 3e3) {
                return;
              }
              const hydrated = await hydrateUserFromSupabaseById(targetUserId);
              if (hydrated) {
                upsertHydratedUserFromSupabase(hydrated);
              }
              broadcastToUser(targetUserId, { type: "workspace:sync", table: change.table });
            }
            return;
          }
          await scheduleDebouncedCommunitySync();
          if (change.table === "community_posts") {
            if (change.eventType === "INSERT" && change.newRow?.id) {
              const postId = String(change.newRow.id);
              const authorId = String(change.newRow.user_id || "");
              const post = getCommunityFeed(authorId).find((p) => p.id === postId);
              if (post) {
                broadcastWs({ type: "feed:new", post });
                return;
              }
            }
            broadcastWs({ type: "group:updated" });
          } else if (change.table === "post_likes") {
            const postId = String(change.newRow?.post_id || change.oldRow?.post_id || "");
            if (postId) {
              const countRow = db.prepare("SELECT COUNT(*) as c FROM post_likes WHERE post_id = ?").get(postId);
              broadcastWs({ type: "feed:liked", postId, likesCount: Number(countRow.c ?? 0) });
            } else {
              broadcastWs({ type: "group:updated" });
            }
          } else if (change.table === "profiles") {
            const targetUserId = String(change.newRow?.id || change.oldRow?.id || "");
            if (isValidUuid(targetUserId)) {
              const lastWrite = recentLocalWriteByUser.get(targetUserId) ?? 0;
              if (Date.now() - lastWrite >= 3e3) {
                broadcastToUser(targetUserId, { type: "workspace:sync", table: "profiles" });
              }
            }
            broadcastWs({ type: "leaderboard:update", leaderboard: getLeaderboard(12) });
          } else if (change.table === "user_feedbacks") {
            const targetUserId = String(change.newRow?.user_id || change.oldRow?.user_id || "");
            if (isValidUuid(targetUserId)) {
              broadcastToUser(targetUserId, { type: "workspace:sync", table: "user_feedbacks" });
            }
          } else if (change.table === "app_releases") {
            const activeRelease = getActiveValidatedRelease();
            if (activeRelease) {
              broadcastWs({ type: "app:update-available", release: activeRelease });
            }
          } else if (change.table === "group_messages") {
            const groupId = String(change.newRow?.group_id || change.oldRow?.group_id || "");
            broadcastGroupUpdate(groupId || void 0);
          } else if (change.table === "morning_pacts") {
            const creatorId = String(change.newRow?.creator_id || change.oldRow?.creator_id || "");
            const partnerId = String(change.newRow?.partner_id || change.oldRow?.partner_id || "");
            if (isValidUuid(creatorId)) broadcastToUser(creatorId, { type: "pact:updated" });
            if (isValidUuid(partnerId)) broadcastToUser(partnerId, { type: "pact:updated" });
          } else if (change.table === "weekly_league_members") {
            const memberId = String(change.newRow?.user_id || change.oldRow?.user_id || "");
            if (isValidUuid(memberId)) {
              const notifyIds = /* @__PURE__ */ new Set([memberId, ...getLeagueBucketPeerUserIds(memberId)]);
              for (const uid of notifyIds) {
                if (isValidUuid(uid)) broadcastToUser(uid, { type: "pact:updated" });
              }
            }
          } else {
            broadcastWs({ type: "group:updated" });
          }
        } catch (err) {
          console.error("[SupabaseRealtime] Erro ao processar evento realtime:", err);
        }
      })();
    });
  }
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom"
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/ws")) {
        next();
        return;
      }
      try {
        const fs3 = await import("node:fs");
        const indexHtmlPath = path2.resolve(process.cwd(), "index.html");
        let template = fs3.readFileSync(indexHtmlPath, "utf-8");
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith("sw.js") || filePath.endsWith("push-sw.js") || filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          }
        }
      })
    );
    app.get("*", (req, res, next) => {
      if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/ws")) {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path2.join(distDir, "index.html"));
    });
  }
  app.use((err, req, res, _next) => {
    const message = err instanceof Error ? err.message : "Erro interno do servidor.";
    console.error("[HTTP Error]", req.method, req.originalUrl, message);
    logSystemEvent({
      level: "ERROR",
      method: req.method,
      path: req.originalUrl.split("?")[0],
      statusCode: 500,
      message: `Unhandled HTTP error: ${message.slice(0, 180)}`,
      persistRemote: true
    });
    if (!res.headersSent) {
      res.status(500).json({ error: "Erro interno tempor\xE1rio. Tente novamente em instantes." });
    }
  });
  const port = Number(process.env.PORT) || 3e3;
  server.listen(port, "0.0.0.0", () => {
    console.log(`Ruptura server running on http://0.0.0.0:${port}`);
  });
}
process.on("unhandledRejection", (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error("[Process] Unhandled Rejection:", reason);
  try {
    logSystemEvent({
      level: "ERROR",
      method: "PROCESS",
      path: "unhandledRejection",
      statusCode: 500,
      message: msg.slice(0, 300),
      persistRemote: true
    });
  } catch {
  }
});
process.on("uncaughtException", (err) => {
  console.error("[Process] Uncaught Exception:", err);
  try {
    logSystemEvent({
      level: "ERROR",
      method: "PROCESS",
      path: "uncaughtException",
      statusCode: 500,
      message: (err?.message || String(err)).slice(0, 300),
      meta: { stack: err?.stack?.slice(0, 800) },
      persistRemote: true
    });
  } catch {
  }
});
void startServer();
