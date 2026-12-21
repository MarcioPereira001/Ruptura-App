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
  /(https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?[^\s]+|shorts\/[^\s]+|embed\/[^\s]+|live\/[^\s]+)|youtu\.be\/[^\s]+))/i;

function stripMarker(line: string): string {
  return line.replace(ITEM_MARKER_REGEX, '').trim();
}

function isMarkerLine(line: string): boolean {
  return ITEM_MARKER_REGEX.test(line);
}

function extractTimeRange(text: string): { scheduledTime?: string; rangeDurationMinutes?: number } {
  // Matches "07:00 - 07:30", "07:00 às 07:45", "7h00 a 7h30"
  const rangeMatch = text.match(
    /\b([01]?\d|2[0-3])[:h]([0-5]\d)?\s*(?:-|–|—|às|as|a|até|ate)\s*([01]?\d|2[0-3])[:h]([0-5]\d)?\b/i
  );
  if (rangeMatch) {
    const sh = Number(rangeMatch[1]);
    const sm = rangeMatch[2] ? Number(rangeMatch[2]) : 0;
    const eh = Number(rangeMatch[3]);
    const em = rangeMatch[4] ? Number(rangeMatch[4]) : 0;
    const startTotal = sh * 60 + sm;
    const endTotal = eh * 60 + em;
    const diff = endTotal > startTotal ? endTotal - startTotal : undefined;
    return {
      scheduledTime: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
      rangeDurationMinutes: diff && diff >= 1 && diff <= 180 ? diff : undefined,
    };
  }

  // Matches "07:30", "7:30", "às 07:30", "14h30", "às 7h"
  const hhmm = text.match(/(?:\b(?:às|as)\s+)?\b([01]?\d|2[0-3]):([0-5]\d)\b/i);
  if (hhmm) {
    const h = String(Number(hhmm[1])).padStart(2, '0');
    const m = hhmm[2];
    return { scheduledTime: `${h}:${m}` };
  }
  const hFormat = text.match(/\b(?:às|as)?\s*([01]?\d|2[0-3])h([0-5]\d)?\b/i);
  if (hFormat && (hFormat[2] || /\b(?:às|as)\s+/i.test(hFormat[0]))) {
    const h = String(Number(hFormat[1])).padStart(2, '0');
    const m = hFormat[2] ? hFormat[2] : '00';
    return { scheduledTime: `${h}:${m}` };
  }
  return {};
}

function extractDurationMinutes(text: string): number | undefined {
  // Matches "1h30", "1h 30m", "2 horas", "20 min", "15 minutos", "10m"
  const hm = text.match(/\b(\d)\s*h(?:oras?)?\s*(?:e\s*)?([0-5]?\d)\s*(?:m|min(?:utos?)?)?\b/i);
  if (hm) {
    const total = Number(hm[1]) * 60 + Number(hm[2]);
    if (total >= 1 && total <= 180) return total;
  }
  const hoursOnly = text.match(/\b([1-3])\s*(?:hora|horas|hr|hrs)\b/i);
  if (hoursOnly) {
    return Math.min(180, Number(hoursOnly[1]) * 60);
  }
  const mins = text.match(/\b(\d{1,3})\s*(?:minutos|minuto|mins|min|m)\b/i);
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
  const combined = `${title} ${description}`.toLowerCase();

  if (hasYoutube) {
    return {
      taskFormat: 'video_youtube',
      defaultMinutes: 10,
      targetMetricLabel: 'minutos',
      lifeArea: /yoga|treino|along|pilates|exerc/i.test(combined) ? 'SAUDE' : 'ESPIRITUALIDADE',
    };
  }

  if (/\b(ler|leitura|livro|páginas|paginas|estudar|estudo|capítulo|capitulo)\b/i.test(combined)) {
    return {
      taskFormat: 'reading',
      defaultMinutes: 20,
      targetMetricLabel: 'páginas',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (/\b(escrever|diário|diario|anotar|planejar|planejamento|reflexão|reflexao|gratidão|gratidao|journaling)\b/i.test(combined)) {
    return {
      taskFormat: 'writing',
      defaultMinutes: 10,
      targetMetricLabel: 'minutos',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (/\b(afirmação|afirmacao|afirmações|afirmacoes|declaração|declaracao|mantra)\b/i.test(combined)) {
    return {
      taskFormat: 'affirmation',
      defaultMinutes: 5,
      targetMetricLabel: 'minutos',
      lifeArea: 'MENTALIDADE',
    };
  }

  if (
    /\b(treino|exercício|exercicio|corrida|correr|caminhada|caminhar|academia|flexão|flexao|abdominal|alongamento|yoga|pilates|hiit|musculação|musculacao|cardio|meditação|meditacao|respiração|respiracao)\b/i.test(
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
    /\b(água|agua|vitamina|remédio|remedio|suplemento|café|cafe|organizar|arrumar|revisar|pagar|enviar|ligar|limpar|banho|skincare|escovar)\b/i.test(
      combined
    )
  ) {
    return {
      taskFormat: 'checklist',
      defaultMinutes: 5,
      targetMetricLabel: 'conclusões',
      lifeArea: /água|agua|vitamina|remédio|remedio|suplemento|banho|skincare/i.test(combined)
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
      : /família|familia|esposa|marido|filho|amigo/i.test(combined)
        ? 'RELACIONAMENTOS'
        : /trabalho|projeto|cliente|reunião|reuniao/i.test(combined)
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
      }
      const withoutUrl = line.replace(candidateUrl, '').replace(/[-–—:|]+$/, '').trim();
      if (withoutUrl) {
        nonUrlLines.push(withoutUrl);
      }
      continue;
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
  const { scheduledTime, rangeDurationMinutes } = extractTimeRange(combinedText);
  const extractedMinutes = extractDurationMinutes(combinedText) ?? rangeDurationMinutes;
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
  const candTokens = normCandidate
    .split(' ')
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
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
              if (t.length >= 4 && et.length >= 4 && (t.startsWith(et.slice(0, 4)) || et.startsWith(t.slice(0, 4)))) {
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
