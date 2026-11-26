import type { JournalEntry } from '../types/miracle';

export const EVENING_JOURNAL_REMINDER_HOURS = [19, 21] as const;

/**
 * Verifica se o usuário já registrou o encerramento / relato de como foi o dia no Diário.
 * O check-in matinal feito no Guia Matinal NÃO marca o encerramento noturno como concluído,
 * garantindo que os lembretes de 19h e 21h e o chamado do avatar funcionem para comparar
 * como o dia começou vs. como finalizou.
 */
export function hasCompletedEveningJournal(entry?: JournalEntry | null): boolean {
  if (!entry) return false;
  if (entry.morningCheckIn?.eveningCompleted) return true;
  return Boolean(
    entry.whatIDid?.trim() ||
      entry.likedMost?.trim() ||
      entry.dislikedMost?.trim() ||
      entry.feelingsNotes?.trim() ||
      entry.privateDiaryText?.trim() ||
      entry.dailySynopsis?.trim() ||
      entry.accomplishments?.trim()
  );
}

/**
 * Entre 19:00 e 23:59 (horário local do usuário), se ainda não escreveu o diário do fim do dia,
 * o avatar da tela inicial estende o braço com o balão "Ei, vamos escrever no diário!".
 */
export function shouldShowEveningAvatarCall(
  todayJournal?: JournalEntry | null,
  now: Date = new Date()
): boolean {
  if (hasCompletedEveningJournal(todayJournal)) return false;
  const hour = now.getHours();
  return hour >= 19 && hour <= 23;
}
