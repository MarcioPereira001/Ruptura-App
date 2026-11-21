import type { ContactInputItem } from '../types/miracle';

export const MAX_CONTACT_LOOKUP_BATCH = 150;

const EMAIL_VALIDATION_REGEX =
  /^[^\s@<>"',;:()[\]]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/i;

export function normalizeContactEmail(raw: string): string | null {
  const cleaned = (raw || '').trim().replace(/^mailto:/i, '').toLowerCase();
  if (!cleaned || cleaned.length > 254 || !EMAIL_VALIDATION_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function deduplicateContacts(items: ContactInputItem[], max = MAX_CONTACT_LOOKUP_BATCH): ContactInputItem[] {
  const map = new Map<string, ContactInputItem>();
  for (const item of items) {
    const email = normalizeContactEmail(item.email);
    if (!email) continue;
    const cleanName = (item.name || '').trim().slice(0, 80);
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

export function extractContactsFromText(input: string): ContactInputItem[] {
  if (!input || !input.trim()) return [];
  const results: ContactInputItem[] = [];
  // Suporta linhas/itens separados por quebra de linha, vírgula ou ponto-e-vírgula, incluindo "Nome <email>"
  const segments = input.split(/[\r\n,;]+/);
  for (const seg of segments) {
    const trimmed = seg.trim();
    if (!trimmed) continue;

    const bracketMatch = /^(?:"?([^"<]+?)"?\s*)?<([^>\s]+@[^>\s]+)>$/.exec(trimmed);
    if (bracketMatch) {
      const email = normalizeContactEmail(bracketMatch[2]);
      if (email) {
        results.push({
          name: bracketMatch[1]?.trim() || undefined,
          email,
        });
      }
      continue;
    }

    const tokens = trimmed.split(/\s+/);
    for (const token of tokens) {
      const stripped = token.replace(/^[<("'\[:]+|[>)"'.\]:]+$/g, '');
      const email = normalizeContactEmail(stripped);
      if (email) {
        results.push({ email });
      }
    }
  }
  return deduplicateContacts(results);
}

function decodeQuotedPrintableUtf8(raw: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(raw.slice(i + 1, i + 3))) {
      bytes.push(parseInt(raw.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = new TextEncoder().encode(raw[i]);
      for (const b of encoded) bytes.push(b);
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return raw;
  }
}

export function parseVCardContacts(vcfContent: string): ContactInputItem[] {
  if (!vcfContent) return [];
  // Unfold quoted-printable soft breaks and RFC 6350 folded lines
  const unfolded = vcfContent
    .replace(/=\r?\n/g, '')
    .replace(/\r?\n[ \t]/g, '');

  const lines = unfolded.split(/\r?\n/);
  const contacts: ContactInputItem[] = [];
  let inCard = false;
  let currentName = '';
  let currentEmails: string[] = [];

  const flushCard = () => {
    for (const email of currentEmails) {
      contacts.push(currentName ? { name: currentName, email } : { email });
    }
    currentName = '';
    currentEmails = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^BEGIN:VCARD$/i.test(trimmed)) {
      inCard = true;
      currentName = '';
      currentEmails = [];
      continue;
    }
    if (/^END:VCARD$/i.test(trimmed)) {
      if (inCard) flushCard();
      inCard = false;
      continue;
    }
    if (!inCard) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;

    const rawProp = trimmed.slice(0, colonIdx);
    const rawVal = trimmed.slice(colonIdx + 1).trim();
    const isQuotedPrintable = /ENCODING=QUOTED-PRINTABLE/i.test(rawProp);
    const decodedVal = isQuotedPrintable ? decodeQuotedPrintableUtf8(rawVal) : rawVal;
    const propName = rawProp.split(';')[0].replace(/^item\d+\./i, '').toUpperCase();

    if (propName === 'FN' && decodedVal) {
      currentName = decodedVal.replace(/\\([,;:\\])/g, '$1').trim();
    } else if (propName === 'N' && !currentName && decodedVal) {
      const parts = decodedVal.split(';').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) {
        currentName = parts.slice(0, 2).reverse().join(' ').trim();
      }
    } else if (propName === 'EMAIL') {
      const email = normalizeContactEmail(decodedVal);
      if (email) currentEmails.push(email);
    }
  }

  return deduplicateContacts(contacts);
}

function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function splitCsvRecords(csvContent: string): string[] {
  const records: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < csvContent.length; i++) {
    const ch = csvContent[i];
    if (ch === '"') {
      if (inQuotes && csvContent[i + 1] === '"') {
        cur += '""';
        i += 1;
      } else {
        inQuotes = !inQuotes;
        cur += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && csvContent[i + 1] === '\n') i += 1;
      if (cur.trim().length > 0) records.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) records.push(cur);
  return records;
}

export function parseCsvContacts(csvContent: string): ContactInputItem[] {
  if (!csvContent) return [];
  const cleanedCsv = csvContent.replace(/^\uFEFF/, '');
  const lines = splitCsvRecords(cleanedCsv);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter: ',' | ';' =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const contacts: ContactInputItem[] = [];
  for (const line of lines) {
    const cells = splitCsvLine(line, delimiter);
    const rowEmails: string[] = [];
    let candidateName = '';

    for (const cell of cells) {
      const maybeEmail = normalizeContactEmail(cell.replace(/^<|>$/g, ''));
      if (maybeEmail) {
        rowEmails.push(maybeEmail);
      } else if (
        !candidateName &&
        cell &&
        !/^(name|nome|email|e-mail|first name|last name|phone|telefone)$/i.test(cell) &&
        /[A-Za-zÀ-ÿ]/.test(cell)
      ) {
        candidateName = cell;
      }
    }

    for (const email of rowEmails) {
      contacts.push(candidateName ? { name: candidateName, email } : { email });
    }
  }

  return deduplicateContacts(contacts);
}

export function parseContactImportFile(filename: string, content: string): ContactInputItem[] {
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.vcf') || lower.endsWith('.vcard') || /BEGIN:VCARD/i.test(content)) {
    return parseVCardContacts(content);
  }
  if (lower.endsWith('.csv')) {
    return parseCsvContacts(content);
  }
  return extractContactsFromText(content);
}
