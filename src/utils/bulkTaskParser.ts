import type { LifeArea, MorningTask, TaskFormat } from '../types/miracle';
import { extractYouTubeVideoId } from './miracleRules';

export type BulkParseMode = 'smart' | 'per_line';

export interface ParsedBulkTask {
  title: string;
  description: string;
  taskFormat: TaskFormat;
  durationMinutes: number;
  targetMetricLabel: string;
  targetMetricValue: number;
  youtubeUrl: string;
  youtubeVideoId: string;
  scheduledTime?: string;
  lifeArea: LifeArea;
}

const ITEM_MARKER_REGEX =
  /^\s*(?:(?:\d{1,2}\s*[\.\)\-–—:]\s+)|(?:[-*•▪▫◦‣–—]\s+)|(?:\[[ xX✓✔]?\]\s+)|(?:(?:✅|☑️|✔️|📌|🔹|🔸|▪️|▫️|▶️|👉|⚡|🔥|🌅|💪|📖|🧘|🎯|💧|📝|⏰|✨|🌟|🏃|🧠|❤️)\s+))/;

const PURE_URL_REGEX = /^https?:\/\/\S+$/i;
const INLINE_YOUTUBE_REGEX =
  /(https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?[^\s)\],.;!?]+|shorts\/[^\s)\],.;!?]+|embed\/[^\s)\],.;!?]+|live\/[^\s)\],.;!?]+)|youtu\.be\/[^\s)\],.;!?]+))/i;

function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function stripMarker(line: string): string {
  return line.replace(ITEM_MARKER_REGEX, '').trim();
}

function isMarkerLine(line: string): boolean {
  return ITEM_MARKER_REGEX.test(line);
}

function extractTimeRange(text: string): {
  scheduledTime?: string;
  rangeDurationMinutes?: number;
  matchedFragment?: string;
} {
  const ascii = stripDiacritics(text);
  // Matches "07:00 - 07:30", "07:00 as 07:45", "7h00 a 7h30", inclusive virada de meia-noite "23:30 - 00:15"
  const rangeMatch = ascii.match(
    /\b([01]?\d|2[0-3])[:h]([0-5]\d)?\s*(?:-|–|—|as|a|ate)\s*([01]?\d|2[0-3])[:h]([0-5]\d)?\b/i
  );
  if (rangeMatch) {
    const sh = Number(rangeMatch[1]);
    const sm = rangeMatch[2] ? Number(rangeMatch[2]) : 0;
    const eh = Number(rangeMatch[3]);
    const em = rangeMatch[4] ? Number(rangeMatch[4]) : 0;
    const startTotal = sh * 60 + sm;
    const endTotal = eh * 60 + em;
    const rawDiff = endTotal > startTotal ? endTotal - startTotal : endTotal + 1440 - startTotal;
    return {
      scheduledTime: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
      rangeDurationMinutes: rawDiff >= 1 && rawDiff <= 180 ? rawDiff : undefined,
      matchedFragment: rangeMatch[0],
    };
  }

  // Matches "07:30", "7:30", "as 07:30"
  const hhmm = ascii.match(/(?:\bas\s+)?\b([01]?\d|2[0-3]):([0-5]\d)\b/i);
  if (hhmm) {
    const h = String(Number(hhmm[1])).padStart(2, '0');
    const m = hhmm[2];
    return { scheduledTime: `${h}:${m}`, matchedFragment: hhmm[0] };
  }
  const hFormat = ascii.match(/\b(?:as\s+)?([01]?\d|2[0-3])h([0-5]\d)?\b/i);
  if (hFormat && (hFormat[2] || /^as\s+/i.test(hFormat[0]))) {
    const h = String(Number(hFormat[1])).padStart(2, '0');
    const m = hFormat[2] ? hFormat[2] : '00';
    return { scheduledTime: `${h}:${m}`, matchedFragment: hFormat[0] };
  }
  return {};
}

function extractDurationMinutes(text: string): number | undefined {
  const ascii = stripDiacritics(text);
  // Matches "1h30m", "1h30min", "1h 30 minutos", "1 hora e 30"
  const hm = ascii.match(/\b([1-3])\s*(?:horas?|h)\s*(?:e\s*)?([0-5]?\d)\s*(?:minutos?|mins?|min|m)\b/i);
  if (hm) {
    const total = Number(hm[1]) * 60 + Number(hm[2]);
    if (total >= 1 && total <= 180) return total;
  }
  const hoursOnly = ascii.match(/\b([1-3])\s*(?:hora|horas|hr|hrs)\b/i);
  if (hoursOnly) {
    return Math.min(180, Number(hoursOnly[1]) * 60);
  }
  const mins = ascii.match(/\b(\d{1,3})\s*(?:minutos|minuto|mins|min)\b/i);
  if (mins) {
    const val = Number(mins[1]);
    if (val >= 1 && val <= 180) return val;
  }
  return undefined;
}

function inferFormatAndMeta(
  title: string,
  description: string,
  hasYoutube: boolean
): {
  taskFormat: TaskFormat;
  defaultMinutes: number;
  targetMetricLabel: string;
  lifeArea: LifeArea;
} {
  const combined = stripDiacritics(`${title} ${description}`).toLowerCase();

  if (hasYoutube) {
    return {
      taskFormat: 'video_youtube',
      defaultMinutes: 10,
      targetMetricLabel: 'minutos',
      lifeArea: /yoga|treino|along|pilates|exerc/i.test(combined) ? 'SAUDE' : 'ESPIRITUALIDADE',
    };
  }

  if (/\b(ler|leitura|livro|paginas|estudar|estudo|capitulo)\b/i.test(combined)) {
    return {
      taskFormat: 'reading',
      defaultMinutes: 20,
      targetMetricLabel: 'páginas',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (/\b(escrever|diario|anotar|planejar|planejamento|reflexao|gratidao|journaling)\b/i.test(combined)) {
    return {
      taskFormat: 'writing',
      defaultMinutes: 10,
      targetMetricLabel: 'minutos',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (/\b(afirmacao|afirmacoes|declaracao|mantra)\b/i.test(combined)) {
    return {
      taskFormat: 'affirmation',
      defaultMinutes: 5,
      targetMetricLabel: 'minutos',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (
    /\b(treino|exercicio|corrida|correr|caminhada|caminhar|academia|flexao|abdominal|alongamento|yoga|pilates|hiit|musculacao|cardio|meditacao|respiracao)\b/i.test(
      combined
    )
  ) {
    return {
      taskFormat: 'timer_exercise',
      defaultMinutes: 15,
      targetMetricLabel: 'minutos',
      lifeArea: /medita|respira/i.test(combined) ? 'ESPIRITUALIDADE' : 'SAUDE',
    };
  }

  if (
    /\b(agua|vitamina|remedio|suplemento|cafe|organizar|arrumar|revisar|pagar|enviar|ligar|limpar|banho|skincare|escovar)\b/i.test(
      combined
    )
  ) {
    return {
      taskFormat: 'checklist',
      defaultMinutes: 5,
      targetMetricLabel: 'conclusões',
      lifeArea: /agua|vitamina|remedio|suplemento|banho|skincare/i.test(combined)
        ? 'SAUDE'
        : /pagar|financ|invest/i.test(combined)
          ? 'FINANCAS'
          : 'CARREIRA',
    };
  }

  return {
    taskFormat: 'checklist',
    defaultMinutes: 10,
    targetMetricLabel: 'minutos',
    lifeArea: /financ|dinheiro|invest|conta/i.test(combined)
      ? 'FINANCAS'
      : /familia|esposa|marido|filho|amigo/i.test(combined)
        ? 'RELACIONAMENTOS'
        : /trabalho|projeto|cliente|reuniao/i.test(combined)
          ? 'CARREIRA'
          : 'MENTALIDADE',
  };
}

function finalizeBlock(rawLines: string[]): ParsedBulkTask | null {
  const cleaned = rawLines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;

  let youtubeUrl = '';
  let youtubeVideoId = '';
  const nonUrlLines: string[] = [];

  for (const line of cleaned) {
    const ytMatch = line.match(INLINE_YOUTUBE_REGEX);
    if (ytMatch && !youtubeVideoId) {
      const candidateUrl = ytMatch[1];
      const vid = extractYouTubeVideoId(candidateUrl);
      if (vid) {
        youtubeUrl = candidateUrl;
        youtubeVideoId = vid;
        const withoutUrl = line.replace(candidateUrl, '').replace(/[-–—:|()]+$/, '').trim();
        if (withoutUrl) {
          nonUrlLines.push(withoutUrl);
        }
        continue;
      }
    }
    if (PURE_URL_REGEX.test(line)) {
      const vid = extractYouTubeVideoId(line);
      if (vid && !youtubeVideoId) {
        youtubeUrl = line;
        youtubeVideoId = vid;
        continue;
      }
    }
    nonUrlLines.push(line);
  }

  if (nonUrlLines.length === 0) {
    if (youtubeVideoId) {
      nonUrlLines.push('Vídeo Guiado do YouTube');
    } else {
      return null;
    }
  }

  const rawTitle = stripMarker(nonUrlLines[0]).slice(0, 140);
  if (!rawTitle) return null;

  const description = nonUrlLines
    .slice(1)
    .map((l) => l.replace(/^\s*[-*•]\s+/, '').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 600);

  const combinedText = `${rawTitle} ${description}`;
  const { scheduledTime, rangeDurationMinutes, matchedFragment } = extractTimeRange(combinedText);
  const textWithoutTimeFragment = matchedFragment
    ? stripDiacritics(combinedText).replace(matchedFragment, ' ')
    : combinedText;
  const extractedMinutes = rangeDurationMinutes ?? extractDurationMinutes(textWithoutTimeFragment);
  const inferred = inferFormatAndMeta(rawTitle, description, Boolean(youtubeVideoId));
  const durationMinutes = extractedMinutes ?? inferred.defaultMinutes;

  return {
    title: rawTitle,
    description,
    taskFormat: inferred.taskFormat,
    durationMinutes,
    targetMetricLabel: inferred.targetMetricLabel,
    targetMetricValue: inferred.taskFormat === 'checklist' ? 1 : durationMinutes,
    youtubeUrl,
    youtubeVideoId,
    scheduledTime,
    lifeArea: inferred.lifeArea,
  };
}

/**
 * Parser inteligente para listas coladas (WhatsApp, Notas, ChatGPT, Notion, PDFs) ou digitadas.
 * - Se detectar marcadores explícitos (1., 2., -, •, *, [ ], emojis), agrupa quebras de linha
 *   seguintes sem marcador como descrição/URL da mesma tarefa.
 * - Se detectar parágrafos separados por linhas em branco, cada bloco vira 1 tarefa (1ª linha = título,
 *   linhas extras = descrição/URL).
 * - Se for uma lista simples sem marcadores nem linhas em branco, trata cada linha como tarefa,
 *   mas ainda anexa URLs do YouTube soltas na linha de baixo à tarefa anterior.
 */
export function parseSmartBulkText(
  rawText: string,
  mode: BulkParseMode = 'smart',
  maxItems = 30
): ParsedBulkTask[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const allLines = normalized.split('\n');

  if (mode === 'per_line') {
    const blocks: string[][] = [];
    for (const line of allLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (PURE_URL_REGEX.test(trimmed) && extractYouTubeVideoId(trimmed) && blocks.length > 0) {
        blocks[blocks.length - 1].push(trimmed);
      } else {
        blocks.push([trimmed]);
      }
    }
    return blocks
      .map(finalizeBlock)
      .filter((item): item is ParsedBulkTask => Boolean(item))
      .slice(0, maxItems);
  }

  // Detecta se há marcadores explícitos de lista
  const nonEmptyLines = allLines.map((l) => l.trim()).filter(Boolean);
  const markerCount = nonEmptyLines.filter((l) => isMarkerLine(l)).length;
  const hasExplicitMarkers = markerCount >= 2 || (markerCount === 1 && nonEmptyLines.length > 1 && isMarkerLine(nonEmptyLines[0]));

  if (hasExplicitMarkers) {
    const blocks: string[][] = [];
    for (const rawLine of allLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      if (isMarkerLine(trimmed)) {
        blocks.push([trimmed]);
      } else if (blocks.length > 0) {
        // Continuação / descrição / link YouTube da tarefa atual!
        blocks[blocks.length - 1].push(trimmed);
      } else {
        // Cabeçalho solto antes do item 1 (ex.: "Minha rotina diária:") — só ignora se terminar com ":"
        if (!trimmed.endsWith(':')) {
          blocks.push([trimmed]);
        }
      }
    }
    return blocks
      .map(finalizeBlock)
      .filter((item): item is ParsedBulkTask => Boolean(item))
      .slice(0, maxItems);
  }

  // Sem marcadores explícitos: verifica se há separação por parágrafos (linhas em branco)
  const hasBlankLineSeparators = /\n\s*\n/.test(normalized);
  if (hasBlankLineSeparators) {
    const paragraphs = normalized
      .split(/\n\s*\n+/)
      .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean))
      .filter((lines) => lines.length > 0);

    // Se a maioria dos parágrafos tem mais de 1 linha, cada parágrafo é uma tarefa (título + descrição).
    // Caso todos os parágrafos tenham apenas 1 linha, cada linha é uma tarefa normalmente.
    const blocks: string[][] = [];
    for (const para of paragraphs) {
      // Se o parágrafo inteiro for apenas um link do YouTube, anexa ao anterior
      if (para.length === 1 && PURE_URL_REGEX.test(para[0]) && extractYouTubeVideoId(para[0]) && blocks.length > 0) {
        blocks[blocks.length - 1].push(para[0]);
      } else {
        blocks.push(para);
      }
    }
    return blocks
      .map(finalizeBlock)
      .filter((item): item is ParsedBulkTask => Boolean(item))
      .slice(0, maxItems);
  }

  // Texto simples sem marcadores e sem linhas em branco:
  // Cada linha é uma tarefa, EXCETO continuações óbvias (URL do YouTube, linha indentada ou linha iniciando com letra minúscula após linha longa).
  const blocks: string[][] = [];
  for (const rawLine of allLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const isIndented = /^\s{2,}/.test(rawLine);
    const isYoutubeOnly = PURE_URL_REGEX.test(trimmed) && Boolean(extractYouTubeVideoId(trimmed));
    const startsLowercaseContinuation =
      blocks.length > 0 &&
      /^[a-záàâãéêíóôõúç]/.test(trimmed) &&
      blocks[blocks.length - 1][blocks[blocks.length - 1].length - 1].length >= 42;

    if (blocks.length > 0 && (isYoutubeOnly || isIndented || startsLowercaseContinuation)) {
      blocks[blocks.length - 1].push(trimmed);
    } else {
      blocks.push([trimmed]);
    }
  }

  return blocks
    .map(finalizeBlock)
    .filter((item): item is ParsedBulkTask => Boolean(item))
    .slice(0, maxItems);
}

/**
 * Modo linha-por-linha inteligente (padrão da adição em massa):
 * Cada linha gera 1 tarefa, extraindo automaticamente horário, faixa de horário (ex: 07:00 - 07:30),
 * duração (min/horas), link do YouTube, formato e área da vida.
 */
export function parseLineByLineBulkText(rawText: string, maxItems = 30): ParsedBulkTask[] {
  return parseSmartBulkText(rawText, 'per_line', maxItems);
}

const STOP_WORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'para',
  'por',
  'com',
  'um',
  'uma',
  'o',
  'a',
  'os',
  'as',
  'ao',
  'min',
  'minutos',
  'minuto',
  'hora',
  'horas',
]);

function normalizeForSimilarity(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b\d{1,2}[:h]\d{0,2}\b/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findSimilarExistingTask(
  candidateTitle: string,
  existingTasks: MorningTask[]
): { task: MorningTask; score: number } | null {
  const normCandidate = normalizeForSimilarity(candidateTitle);
  if (normCandidate.length < 3) return null;
  const candTokens = Array.from(
    new Set(normCandidate.split(' ').filter((w) => w.length >= 2 && !STOP_WORDS.has(w)))
  );
  if (candTokens.length === 0) return null;

  let best: { task: MorningTask; score: number } | null = null;

  for (const task of existingTasks) {
    const normExisting = normalizeForSimilarity(task.title);
    if (!normExisting) continue;

    if (normExisting === normCandidate) {
      return { task, score: 1 };
    }

    let score = 0;
    if (
      normCandidate.length >= 5 &&
      normExisting.length >= 5 &&
      (normExisting.includes(normCandidate) || normCandidate.includes(normExisting))
    ) {
      score = 0.85;
    } else {
      const exTokens = new Set(
        normExisting.split(' ').filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
      );
      if (exTokens.size > 0) {
        let overlap = 0;
        for (const t of candTokens) {
          if (exTokens.has(t)) {
            overlap += 1;
          } else {
            // Prefix match for stems like "leitura" / "ler", "meditar" / "meditacao"
            for (const et of exTokens) {
              if (t.length >= 5 && et.length >= 5 && (t.startsWith(et.slice(0, 5)) || et.startsWith(t.slice(0, 5)))) {
                overlap += 0.75;
                break;
              }
            }
          }
        }
        const denom = Math.min(candTokens.length, exTokens.size);
        score = denom > 0 ? overlap / denom : 0;
      }
    }

    if (score >= 0.5 && (!best || score > best.score)) {
      best = { task, score };
    }
  }

  return best;
}
