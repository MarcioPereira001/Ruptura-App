import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import type { AvatarConfig, SaverType, VisionBoardItem } from '../types/miracle';
import { Avatar2D3D, type AvatarPose } from './Avatar2D3D';

interface MorningAvatarStageProps {
  avatar?: AvatarConfig;
  saverType: SaverType;
  running: boolean;
  celebratingStep: boolean;
  celebratingSaverType?: SaverType | null;
  exerciseSubStage?: 'stretch' | 'workout';
  elapsedSeconds: number;
  visionItems?: VisionBoardItem[];
  firstName?: string;
}

const ACTIVE_SPEECH_BY_SAVER: Record<SaverType, string[]> = {
  SILENCE: [
    'Respire fundo comigo... mente calma, foco afiado.',
    'Sinta o ar entrar e sair. O silêncio prepara sua clareza.',
  ],
  AFFIRMATIONS: [
    'Declare com postura firme! Sua mente acredita no que você afirma.',
    'Voz firme, peito aberto — hoje você honra a sua identidade!',
  ],
  VISUALIZATION: [
    'Feche os olhos e veja seus sonhos acontecendo como se já fossem reais...',
    'Sinta a emoção de viver cada conquista do seu Quadro Visual!',
  ],
  EXERCISE: [
    'Bora ativar o corpo! Alongamento e movimento acendem sua energia!',
    'Cada segundo aqui multiplica sua disposição para o dia inteiro!',
  ],
  READING: [
    'Puxe o livro e mergulhe! Uma boa ideia transforma a sua semana.',
    'Leitura ativa: absorva pelo menos 1 aprendizado prático hoje.',
  ],
  SCRIBING: [
    'Coloque no papel! Clareza escrita vira direção para o dia inteiro.',
    'Registrar suas ideias e gratidões blinda sua mente contra o caos.',
  ],
  CUSTOM: [
    'Foco total nessa etapa personalizada — você está no comando!',
    'Cada hábito escolhido por você fortalece a sua disciplina real!',
  ],
};

const VICTORY_SPEECH_BY_SAVER: Record<SaverType, string> = {
  SILENCE: 'Maravilha! Agora calmo, presente e pronto para focar!',
  AFFIRMATIONS: 'Show! Identidade ativada — hoje ninguém tira seu foco!',
  VISUALIZATION: 'Incrível! Seu destino já está nítido na sua mente!',
  EXERCISE: 'Energia lá no alto! Corpo desperto e pronto para vencer!',
  READING: 'Excelente! Mente afiada e abastecida com sabedoria!',
  SCRIBING: 'Perfeito! Clareza registrada — manhã vencida com maestria!',
  CUSTOM: 'Mandou muito bem! Etapa personalizada concluída com sucesso!',
};

const FALLBACK_DREAM_CHIPS = [
  { id: 'f1', emoji: '🏡', caption: 'Liberdade & Lar' },
  { id: 'f2', emoji: '✈️', caption: 'Viagens Incríveis' },
  { id: 'f3', emoji: '💪', caption: 'Saúde & Energia' },
  { id: 'f4', emoji: '🏆', caption: 'Conquistas Reais' },
];

export function MorningAvatarStage({
  avatar,
  saverType,
  running,
  celebratingStep,
  celebratingSaverType,
  exerciseSubStage = 'stretch',
  elapsedSeconds,
  visionItems = [],
  firstName = 'Campeão',
}: MorningAvatarStageProps) {
  const [tickSec, setTickSec] = useState(0);
  const [readingPocketIntro, setReadingPocketIntro] = useState(false);

  // Tick de 1 segundo para animações em looping (pausa quando o cronômetro está pausado)
  useEffect(() => {
    setTickSec(0);
  }, [saverType, exerciseSubStage]);

  useEffect(() => {
    if (!running && !celebratingStep) return;
    const id = window.setInterval(() => {
      setTickSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, celebratingStep, saverType, exerciseSubStage]);

  // Micro-entrada de Leitura: "retira o livro do bolso e senta para ler"
  useEffect(() => {
    if (saverType !== 'READING') {
      setReadingPocketIntro(false);
      return;
    }
    setReadingPocketIntro(true);
    const t = window.setTimeout(() => setReadingPocketIntro(false), 1200);
    return () => window.clearTimeout(t);
  }, [saverType]);

  const activePose: AvatarPose = useMemo(() => {
    if (celebratingStep) return 'victory';

    switch (saverType) {
      case 'SILENCE':
        return 'meditate';
      case 'AFFIRMATIONS':
        // Alterna em looping entre pose de autoridade e gesto de vitória feliz
        return Math.floor(tickSec / 2) % 2 === 0 ? 'authority' : 'victory';
      case 'VISUALIZATION':
        return 'visualize';
      case 'EXERCISE': {
        if (exerciseSubStage === 'stretch') {
          return 'exercise_stretch';
        }
        // Na etapa 2 (Exercícios): 40s polichinelos -> loop de poses de fisiculturista frente/costas a cada 1s (20s) -> repete!
        const workoutPos = tickSec % 60;
        if (workoutPos < 40) return 'exercise_jacks';
        return workoutPos % 2 === 0 ? 'exercise_bodybuilder_front' : 'exercise_bodybuilder_back';
      }
      case 'READING':
        return readingPocketIntro ? 'idle' : 'reading';
      case 'SCRIBING':
        return 'writing';
      default:
        return 'idle';
    }
  }, [celebratingStep, saverType, tickSec, exerciseSubStage, running, elapsedSeconds, readingPocketIntro]);

  const speechText = useMemo(() => {
    if (celebratingStep) {
      const targetType = celebratingSaverType ?? saverType;
      return VICTORY_SPEECH_BY_SAVER[targetType] || `Mandou muito bem, ${firstName}!`;
    }
    if (saverType === 'READING' && readingPocketIntro) {
      return 'Pegando meu livro... vamos expandir a mente!';
    }
    if (saverType === 'EXERCISE') {
      if (activePose === 'exercise_stretch') {
        return 'Etapa 1 · Alongando o corpo para acordar as articulações!';
      }
      if (activePose === 'exercise_jacks') {
        return 'Polichinelos no ritmo! Sinta o coração acelerar e a energia subir!';
      }
      if (activePose === 'exercise_bodybuilder_front' || activePose === 'exercise_bodybuilder_back') {
        return 'Postura de campeão! Força, presença e vitalidade total!';
      }
    }
    const pool = ACTIVE_SPEECH_BY_SAVER[saverType] ?? [`Vamos juntos, ${firstName}!`];
    return pool[Math.floor(tickSec / 8) % pool.length];
  }, [celebratingStep, celebratingSaverType, saverType, firstName, readingPocketIntro, activePose, tickSec]);

  const activeVisionIdx =
    visionItems.length > 0 ? Math.floor(tickSec / 3) % visionItems.length : Math.floor(tickSec / 3) % FALLBACK_DREAM_CHIPS.length;
  const currentVisionItem = visionItems.length > 0 ? visionItems[activeVisionIdx] : null;
  const currentFallbackDream = FALLBACK_DREAM_CHIPS[activeVisionIdx % FALLBACK_DREAM_CHIPS.length];

  const poseStatusLabel = useMemo(() => {
    if (celebratingStep) return '🏆 Etapa Concluída!';
    switch (activePose) {
      case 'meditate':
        return '🧘 Em Meditação & Mantra';
      case 'authority':
        return '⚡ Pose de Autoridade';
      case 'victory':
        return '🎉 Energia de Vitória';
      case 'visualize':
        return '✨ Visualizando Sonhos';
      case 'exercise_stretch':
        return '🤸 Alongamento Guiado';
      case 'exercise_jacks':
        return '🔥 Polichinelos';
      case 'exercise_bodybuilder_front':
        return '💪 Pose Bíceps Frente';
      case 'exercise_bodybuilder_back':
        return '🦾 Pose Dorsal Costas';
      case 'reading':
        return '📖 Lendo com Foco';
      case 'writing':
        return '✍️ Escrevendo no Diário';
      default:
        return '✨ Em Ação';
    }
  }, [celebratingStep, activePose]);

  if (!avatar) return null;

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-row items-center justify-center gap-3 px-1 py-0.5 sm:gap-4">
      {/* Avatar Animado de Corpo Inteiro (compacto para encaixar toda a etapa na tela sem rolar) */}
      <div className="relative flex shrink-0 flex-col items-center">
        <div
          className="pointer-events-none absolute inset-0 -m-2 rounded-full blur-xl transition-opacity duration-500"
          style={{
            background: celebratingStep
              ? 'radial-gradient(circle, rgba(250, 204, 21, 0.42), transparent 70%)'
              : 'radial-gradient(circle, color-mix(in srgb, var(--accent) 30%, transparent), transparent 72%)',
          }}
        />
        <motion.div
          key={celebratingStep ? 'win' : 'loop'}
          initial={{ scale: 0.96, y: 2 }}
          animate={
            activePose === 'exercise_jacks'
              ? { scale: 1, y: [0, -7, 0] }
              : celebratingStep
                ? { scale: [1, 1.08, 1], y: [0, -5, 0] }
                : { scale: 1, y: 0 }
          }
          transition={
            activePose === 'exercise_jacks'
              ? { duration: 0.72, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.35 }
          }
          className="relative z-10"
        >
          <Avatar2D3D
            config={avatar}
            size="sm"
            pose={activePose}
            motionMode={activePose === 'exercise_jacks' ? 'none' : 'auto'}
            divineGlow={celebratingStep}
            className="drop-shadow-xl"
          />
        </motion.div>
        <span className="relative z-10 -mt-1 max-w-[116px] truncate rounded-full border border-white/15 bg-black/50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-white/90 backdrop-blur-md">
          {poseStatusLabel}
        </span>
      </div>

      {/* Balão de Conversa + Figurinhas do Quadro dos Sonhos em Visualização */}
      <div className="relative flex min-w-0 flex-1 flex-col items-start gap-2">
        <AnimatePresence mode="wait">
          <motion.div
            key={speechText}
            initial={{ opacity: 0, y: 5, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -3, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="relative w-full rounded-2xl border px-3.5 py-2.5 text-left shadow-lg backdrop-blur-md"
            style={{
              borderColor: celebratingStep ? 'rgba(250, 204, 21, 0.65)' : 'var(--border-strong)',
              backgroundColor: celebratingStep
                ? 'rgba(250, 204, 21, 0.16)'
                : 'color-mix(in srgb, var(--bg-surface) 84%, transparent)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase">
              <Sparkles className={`h-3 w-3 ${celebratingStep ? 'text-amber-300' : 'text-accent'}`} />
              <span className={celebratingStep ? 'text-amber-300' : 'text-accent'}>
                {celebratingStep ? 'Vitória na Etapa!' : 'Seu Companheiro'}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-snug font-semibold sm:text-[13px]">
              &ldquo;{speechText}&rdquo;
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Balão Especial de Visualização: Figurinhas do Quadro dos Sonhos mudando uma por uma */}
        {saverType === 'VISUALIZATION' && !celebratingStep && (
          <div className="flex w-full items-center justify-center gap-2.5 sm:justify-start">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentVisionItem ? currentVisionItem.id : currentFallbackDream.id}
                initial={{ opacity: 0, scale: 0.88, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88, y: -6 }}
                transition={{ duration: 0.35 }}
                className="flex items-center gap-2.5 rounded-2xl border border-amber-400/45 bg-black/45 p-2 pr-3.5 shadow-xl backdrop-blur-md"
              >
                {currentVisionItem ? (
                  <img
                    src={currentVisionItem.thumbUrl || currentVisionItem.url}
                    alt={currentVisionItem.caption || currentVisionItem.title}
                    className="h-12 w-12 rounded-xl object-cover ring-2 ring-amber-400/50"
                  />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-2xl">
                    {currentFallbackDream.emoji}
                  </span>
                )}
                <div className="min-w-0 text-left">
                  <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                    Quadro dos Sonhos · {activeVisionIdx + 1}/
                    {visionItems.length > 0 ? visionItems.length : FALLBACK_DREAM_CHIPS.length}
                  </p>
                  <p className="max-w-[190px] truncate text-xs font-bold text-white">
                    {currentVisionItem
                      ? currentVisionItem.caption || currentVisionItem.title
                      : currentFallbackDream.caption}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
