export type SaverType =
  | 'SILENCE'
  | 'AFFIRMATIONS'
  | 'VISUALIZATION'
  | 'EXERCISE'
  | 'READING'
  | 'SCRIBING'
  | 'CUSTOM';

export type FieeDimension = 'FISICA' | 'INTELECTUAL' | 'EMOCIONAL' | 'ESPIRITUAL';

export type LifeArea =
  | 'SAUDE'
  | 'FINANCAS'
  | 'CARREIRA'
  | 'RELACIONAMENTOS'
  | 'MENTALIDADE'
  | 'ESPIRITUALIDADE';

export type ThemePreset = 'auroral-dark' | 'obsidiana' | 'alvorada-clara' | 'sandalo';
export type AccentPreset = 'amber' | 'emerald' | 'cobalt' | 'terracotta';

export type WidgetId =
  | 'nma_wake'
  | 'savers_progress'
  | 'challenge_30d'
  | 'motivational_coach'
  | 'reading_pace'
  | 'weekly_consistency';

export type AvatarGender = 'male' | 'female';
export type AvatarBodyType = 'petite' | 'slim' | 'athletic' | 'executive' | 'curvy' | 'broad';
export type AvatarFaceShape =
  | 'round'
  | 'oval'
  | 'heart'
  | 'chubby'
  | 'square'
  | 'diamond'
  | 'long'
  | 'soft_square'
  | 'sculpted'
  | 'pear'
  | 'triangle';
export type AvatarEyeStyle =
  | 'sparkle'
  | 'happy'
  | 'calm'
  | 'cat'
  | 'wink'
  | 'sleepy'
  | 'starry'
  | 'almond'
  | 'wide'
  | 'focused'
  | 'fox'
  | 'heart_eyes'
  | 'cyber';
export type AvatarEyebrowStyle =
  | 'soft'
  | 'arched'
  | 'thick'
  | 'straight'
  | 'cheerful'
  | 'determined'
  | 'flat'
  | 'high_arch'
  | 'slit'
  | 'feathered'
  | 'bushy';
export type AvatarNoseStyle =
  | 'button'
  | 'round'
  | 'pointed'
  | 'wide'
  | 'upturned'
  | 'minimal'
  | 'roman'
  | 'long'
  | 'cute_dot'
  | 'curved'
  | 'bridge';
export type AvatarEarStyle =
  | 'round'
  | 'small'
  | 'pointed'
  | 'elf'
  | 'wide'
  | 'pierced'
  | 'double_pierced'
  | 'gauged'
  | 'rounded_big'
  | 'pointed_long'
  | 'ear_cuff';
export type AvatarMouthStyle =
  | 'smile'
  | 'big_grin'
  | 'cat_smile'
  | 'gentle'
  | 'smirk'
  | 'open_happy'
  | 'pout'
  | 'kiss'
  | 'whistle'
  | 'laugh'
  | 'cheeky'
  | 'lip_gloss'
  | 'fang';
export type AvatarExpressionLine =
  | 'none'
  | 'blush'
  | 'freckles'
  | 'rosy_freckles'
  | 'dimples'
  | 'laugh_lines'
  | 'mole'
  | 'anime_shine'
  | 'scar'
  | 'star_sticker'
  | 'bandaid'
  | 'vitiligo'
  | 'heart_stamp';
export type AvatarHairStyle =
  | 'short'
  | 'fade'
  | 'pompadour'
  | 'undercut'
  | 'curtains'
  | 'buzz'
  | 'spiky'
  | 'side_part'
  | 'wavy'
  | 'curly'
  | 'afro'
  | 'bob'
  | 'pixie'
  | 'wolf_cut'
  | 'bun'
  | 'twin_buns'
  | 'ponytail'
  | 'high_ponytail'
  | 'pigtails'
  | 'braids'
  | 'long'
  | 'bald'
  | 'dreads'
  | 'french_braid'
  | 'mohawk'
  | 'slick_back'
  | 'hime_cut';
export type AvatarFacialHair =
  | 'none'
  | 'stubble'
  | 'mustache'
  | 'goatee'
  | 'anchor'
  | 'short_boxed'
  | 'van_dyke'
  | 'beard'
  | 'full_fluffy'
  | 'viking'
  | 'imperial'
  | 'soul_patch'
  | 'mutton_chops'
  | 'handlebar'
  | 'chin_curtain';
export type AvatarExpression = 'serene' | 'focused' | 'determined' | 'radiant';
export type AvatarOutfitStyle =
  | 'executive'
  | 'athlete'
  | 'zen'
  | 'explorer'
  | 'hoodie'
  | 'cardigan'
  | 'varsity'
  | 'overalls'
  | 'dress'
  | 'kimono'
  | 'leather_jacket'
  | 'cyber_tech'
  | 'royal_cape'
  | 'denim_jacket'
  | 'sweater'
  | 'sport_jersey'
  | 'trench_coat'
  | 'astronaut'
  | 'streetwear'
  | 'polo'
  | 'samurai'
  | 'diamond_suit'
  | 'golden_armor'
  | 'neon_overlord'
  | 'superhero_suit'
  | 'wizard_robe'
  | 'dragon_king';
export type AvatarShoeStyle =
  | 'sneakers'
  | 'high_tops'
  | 'boots'
  | 'loafers'
  | 'mary_jane'
  | 'sandals'
  | 'barefoot'
  | 'combat_boots'
  | 'heels'
  | 'slip_ons'
  | 'running_pro'
  | 'oxfords';
export type AvatarAccessory =
  | 'none'
  | 'glasses'
  | 'round_glasses'
  | 'sunglasses'
  | 'headphones'
  | 'headband'
  | 'bow'
  | 'flower'
  | 'crown'
  | 'cat_ears'
  | 'cap'
  | 'beanie'
  | 'earrings'
  | 'scarf'
  | 'watch'
  | 'monocle'
  | 'visor'
  | 'flower_crown'
  | 'halo_ring'
  | 'tiara'
  | 'cyber_wings_visor'
  | 'golden_laurel'
  | 'floating_crystals'
  | 'flame_crown'
  | 'neon_halo_headphones'
  | 'king_scepter_badge'
  | 'ruptura_bracelet'
  | 'ruptura_necklace';
export type AvatarAura =
  | 'none'
  | 'dawn'
  | 'vital'
  | 'master'
  | 'sakura'
  | 'cosmos'
  | 'phoenix'
  | 'frost'
  | 'lightning'
  | 'rainbow'
  | 'angel'
  | 'galaxy'
  | 'emerald_mist'
  | 'blood_moon'
  | 'gold_sparks'
  | 'neon_cyber'
  | 'supernova_gold'
  | 'dragon_flame'
  | 'quantum_portal'
  | 'crystal_prism'
  | 'thunder_god'
  | 'celestial_wings';

export type AvatarVehicle =
  | 'none'
  | 'skateboard'
  | 'rollerblades'
  | 'surfboard'
  | 'hoverboard'
  | 'scooter'
  | 'skyboard'
  | 'flame_board'
  | 'golden_cloud';

export type AvatarPet =
  | 'none'
  | 'dog_golden'
  | 'cat_mystic'
  | 'dino_rex'
  | 'bird_phoenix'
  | 'dragon_baby'
  | 'fox_spirit'
  | 'panda_zen'
  | 'robo_buddy';

export type VictoryCelebrationStyle =
  | 'classic'
  | 'gold_rain'
  | 'fireworks_festival'
  | 'lightning_storm'
  | 'cosmic_supernova'
  | 'champion_trophy';

export interface AvatarConfig {
  gender?: AvatarGender;
  bodyType: AvatarBodyType;
  avatarScale?: number; // 0.82 .. 1.18
  skinTone: string;
  faceShape?: AvatarFaceShape;
  eyeStyle?: AvatarEyeStyle;
  eyeColor?: string;
  eyebrowStyle?: AvatarEyebrowStyle;
  noseStyle?: AvatarNoseStyle;
  earStyle?: AvatarEarStyle;
  mouthStyle?: AvatarMouthStyle;
  expressionLines?: AvatarExpressionLine;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  facialHair: AvatarFacialHair;
  expression: AvatarExpression;
  outfit: AvatarOutfitStyle;
  outfitColor: string;
  pantsColor?: string;
  shoeStyle?: AvatarShoeStyle;
  shoeColor?: string;
  accessory: AvatarAccessory;
  accessoryColor?: string;
  accessory2?: AvatarAccessory;
  accessory2Color?: string;
  aura: AvatarAura;
  vehicle?: AvatarVehicle;
  pet?: AvatarPet;
}

export type LovedOneRelationship =
  | 'filha'
  | 'filho'
  | 'mae'
  | 'pai'
  | 'parceiro'
  | 'irmao'
  | 'amigo'
  | 'pet'
  | 'outro';

export interface LovedOne {
  id: string;
  name: string;
  nickname: string;
  relationship: LovedOneRelationship;
  birthday?: string; // YYYY-MM-DD ou MM-DD
  note?: string;
  isPublic?: boolean; // Privado por padrão (false); se true, aparece no perfil público
}

export type NotificationSoundPreset =
  | 'brisa_suave'
  | 'gota_cristal'
  | 'harpa_amanhecer'
  | 'sino_zen'
  | 'passaros_manha'
  | 'pulso_calmo';

export type AlarmSoundPreset =
  | 'despertar_suave'
  | 'pulso_matinal'
  | 'energia_crescente'
  | 'alarme_classico'
  | 'sino_firme'
  | 'sirene_militar'
  | 'despertador_metal'
  | 'buzina_navio'
  | 'turbo_eletrico'
  | 'tambores_guerra'
  | 'gongo_imperial'
  | 'sino_igreja'
  | 'laser_futurista'
  | 'gaita_festa'
  | 'despertador_galo'
  | 'sirene_bombeiro'
  | 'sino_boxe'
  | 'corneta_exercito'
  | 'radar_submarino'
  | 'alarme_banco'
  | 'guitarra_rock'
  | 'batida_eletronica'
  | 'cristal_tibetano'
  | 'chuva_trovao';

export type SmartAlarmCategory = 'wake' | 'medication' | 'routine' | 'hydration' | 'custom';

export type DailyMessagePreferenceId =
  | 'deus_fe'
  | 'espiritismo'
  | 'budismo_zen'
  | 'matriz_africana_natureza'
  | 'judaismo_cabala'
  | 'lei_atracao_cocriacao'
  | 'fisica_quantica'
  | 'horoscopo_astrologia'
  | 'numerologia'
  | 'gratidao'
  | 'reflexoes_vida'
  | 'estoicismo'
  | 'psicologia_positiva'
  | 'ciencia_neurociencia'
  | 'autoajuda_desenvolvimento'
  | 'livros_sabedoria'
  | 'atividades_fisicas'
  | 'lideranca_prosperidade';

export interface SmartAlarm {
  id: string;
  label: string;
  time: string; // HH:MM
  daysOfWeek: number[]; // 0=Dom..6=Sab
  enabled: boolean;
  sound: AlarmSoundPreset;
  nativeSoundUri?: string;
  nativeSoundTitle?: string;
  triggersMorningGuide?: boolean;
  angryPhrase: string;
  category: SmartAlarmCategory;
  antiSnoozeEnabled: boolean;
}

export interface CareProfile {
  careSetupDone: boolean;
  careSetupVersion?: number;
  userNickname?: string;
  userBirthday?: string; // YYYY-MM-DD
  city?: string;
  region?: string;
  country?: string;
  lovedOnes: LovedOne[];
  wakeUpStartTime: string; // Horário inicial que quer começar a acordar agora
  wakeUpGoalTime: string; // Horário objetivo futuro
  notificationSound: NotificationSoundPreset;
  alarmSound: AlarmSoundPreset;
  nativeAlarmSoundUri?: string;
  nativeAlarmSoundTitle?: string;
  aiNudgesEnabled: boolean;
  aiCheckInFrequency: 'suave' | 'equilibrado' | 'ativo';
  quietHoursStart?: string;
  quietHoursEnd?: string;
  alarms: SmartAlarm[];
  lastActiveAt?: string;
  showBirthdayPublic?: boolean;
  showCityPublic?: boolean;
  showPublicGroups?: boolean;
  messagePreferences?: DailyMessagePreferenceId[];
  customBeliefTopic?: string;
}

export interface VisionBoardItem {
  id: string;
  url: string;
  thumbUrl?: string;
  title: string;
  category: string;
  caption?: string;
  source?: 'curated' | 'wikimedia' | 'openverse' | 'upload';
  storagePath?: string | null;
}

export interface VisionBoardConfig {
  configured: boolean;
  title?: string;
  items: VisionBoardItem[];
}

export interface GoldWallet {
  initialized?: boolean;
  balance: number;
  lifetimeEarned: number;
  ownedItemIds: string[];
  rewardedKeys: string[];
  equippedCelebration?: VictoryCelebrationStyle;
  streakFreezeCount?: number;
  streakFreezeUsedDates?: string[];
}

export interface UserPreferences {
  theme: ThemePreset;
  accent: AccentPreset;
  widgets: WidgetId[];
  routineMode: 'full' | 'six_min';
  wakeUpTarget: string;
  reminderEnabled: boolean;
  reminderTime: string;
  shareAchievements: boolean;
  avatarSetupDone?: boolean;
  onboardingCompleted?: boolean;
  primaryFocus?: 'energy' | 'focus' | 'peace' | 'discipline';
  careProfile?: CareProfile;
  visionBoard?: VisionBoardConfig;
  goldWallet?: GoldWallet;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  bio: string;
  xp: number;
  gold?: number;
  streak: number;
  bestStreak: number;
  totalCompletedDays: number;
  totalPagesRead: number;
  totalJournalEntries: number;
  avatar: AvatarConfig;
  preferences: UserPreferences;
  createdAt: string;
}

export type RoutineScope = 'morning' | 'daily';

export type TaskFormat =
  | 'standard'
  | 'timer_exercise'
  | 'video_youtube'
  | 'reading'
  | 'writing'
  | 'affirmation'
  | 'checklist';

export interface SubtaskItem {
  id: string;
  label: string;
  done: boolean;
}

export interface MorningTask {
  id: string;
  userId: string;
  title: string;
  description: string;
  saverType: SaverType;
  fiee: FieeDimension;
  lifeArea: LifeArea;
  goalId: string | null;
  durationMinutes: number;
  sixMinDurationSeconds: number;
  scheduledTime: string;
  priority: 'alta' | 'media' | 'essencial';
  targetMetricLabel: string;
  targetMetricValue: number;
  daysOfWeek: number[]; // 0=Dom .. 6=Sab
  subtasks: SubtaskItem[];
  sortOrder: number;
  isDefaultBookTask: boolean;
  active: boolean;
  routineScope?: RoutineScope;
  taskFormat?: TaskFormat;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  reminderEnabled?: boolean;
  reminderTime?: string;
}

export interface GoalLevel10 {
  id: string;
  userId: string;
  title: string;
  lifeArea: LifeArea;
  currentScore: number; // 1..10
  targetScore: number; // default 10
  deepWhy: string;
  identityCommitment: string;
  committedAction: string;
  frequencyLabel: string;
  targetDate: string;
  progressPct: number;
  status: 'active' | 'achieved';
  achievedAt?: string;
  createdAt?: string;
}

export interface AffirmationItem {
  id: string;
  userId: string;
  lifeArea: LifeArea;
  whatIWant: string;
  whyIWantIt: string;
  whoICommitToBe: string;
  whatICommitToDo: string;
  inspiringQuote: string;
  active: boolean;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  completedTaskIds: string[];
  wakeStepsCompleted: number[]; // indices 1..5
  nmaScore: number; // 1..6
  minutesFocused: number;
  pagesReadToday: number;
  routineCompleted: boolean;
}

export interface MorningJournalCheckIn {
  dominantFeeling?: string;
  moodScore?: number; // 1..10
  energyScore?: number; // 1..10
  sleepQuality?: 'otimo' | 'razoavel' | 'agitado';
  sleepNotes?: string;
  somethingBetter?: 'sim' | 'em_processo' | 'dificil';
  badFeelingCalmed?: 'sim' | 'parcialmente' | 'nao';
  thankedForWaking?: boolean;
  restedAndReady?: 'disposto' | 'mais_ou_menos' | 'cansado';
  morningNote?: string;
  completedAt?: string;
  eveningCompleted?: boolean;
}

export interface JournalEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  gratitude: string;
  accomplishments: string;
  improvements: string;
  commitments: string;
  dailySynopsis: string;
  dominantFeeling: string;
  whatIDid: string;
  likedMost: string;
  dislikedMost: string;
  feelingsNotes: string;
  privateDiaryText: string;
  moodScore: number; // 1..10
  energyScore: number; // 1..10
  pagesRead: number;
  bookTitle: string;
  readingInsights?: string;
  morningCheckIn?: MorningJournalCheckIn;
  sharedToFeed: boolean;
  updatedAt: string;
}

export interface AchievementMedal {
  id: string;
  code: string;
  title: string;
  description: string;
  tier: 'bronze' | 'prata' | 'ouro' | 'platina';
  iconName: string;
  unlockedAt: string | null;
}

export interface FeedPost {
  id: string;
  userId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: AvatarConfig;
  authorLevel: number;
  authorStreak: number;
  postType: 'routine_completed' | 'medal_unlocked' | 'journal_milestone' | 'goal_achieved' | 'custom_win';
  title: string;
  message: string;
  badgeLabel: string;
  likesCount: number;
  likedByMe: boolean;
  createdAt: string;
}

export type GroupVisibility = 'open' | 'private';

export type GroupMessageType = 'checkin' | 'encouragement' | 'goal_update' | 'milestone';

export interface AccountabilityGroup {
  id: string;
  creatorId?: string | null;
  name: string;
  focusArea: string;
  description: string;
  wakeUpWindow: string;
  visibility: GroupVisibility;
  inviteCode?: string | null;
  memberCount: number;
  collectiveStreak: number;
  joinedByMe: boolean;
  membersPreview: Array<{
    id: string;
    fullName: string;
    username: string;
    streak: number;
    avatar: AvatarConfig;
  }>;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  userId: string;
  fullName: string;
  username: string;
  streak: number;
  avatar: AvatarConfig;
  messageType: GroupMessageType;
  content: string;
  createdAt: string;
}

export interface GroupBoardData {
  group: AccountabilityGroup;
  members: Array<{
    userId: string;
    fullName: string;
    username: string;
    bio: string;
    xp: number;
    level: number;
    streak: number;
    bestStreak: number;
    totalCompletedDays: number;
    joinedAt: string;
    avatar: AvatarConfig;
  }>;
  messages: GroupMessage[];
  challenges: CommunityChallenge[];
}

export interface SocialConnection {
  userId: string;
  fullName: string;
  username: string;
  bio: string;
  xp: number;
  level: number;
  streak: number;
  totalCompletedDays: number;
  avatar: AvatarConfig;
  isFollowing: boolean;
  followsMe: boolean;
  isMutualFriend: boolean;
  sharedStreak: number;
  combinedStreak: number;
}

export interface ContactInputItem {
  name?: string;
  email: string;
}

export interface ContactFriendMatch extends SocialConnection {
  matchedEmail: string;
  contactName?: string;
}

export interface ContactMatchResponse {
  checkedCount: number;
  matches: ContactFriendMatch[];
  unmatchedContacts: ContactInputItem[];
}

export type ChallengeType = 'streak_squad' | 'shared_goal' | 'reading_sprint' | 'savers_30d' | 'morning_pact_1v1';

export interface CommunityChallengeParticipant {
  userId: string;
  fullName: string;
  username: string;
  streak: number;
  contributionValue: number;
  avatar: AvatarConfig;
}

export interface CommunityChallenge {
  id: string;
  creatorId: string | null;
  groupId?: string | null;
  groupName?: string | null;
  title: string;
  description: string;
  challengeType: ChallengeType;
  lifeArea: LifeArea;
  targetValue: number;
  metricLabel: string;
  targetDate: string;
  createdAt: string;
  joinedByMe: boolean;
  myContribution: number;
  totalProgress: number;
  progressPct: number;
  collectiveStreak: number;
  participantCount: number;
  participants: CommunityChallengeParticipant[];
}

export interface PublicProfileData {
  id: string;
  username: string;
  fullName: string;
  bio: string;
  xp: number;
  level: number;
  levelTitle: string;
  streak: number;
  bestStreak: number;
  totalCompletedDays: number;
  totalPagesRead: number;
  avatar: AvatarConfig;
  medals: AchievementMedal[];
  recentPosts: FeedPost[];
  followersCount?: number;
  followingCount?: number;
  isFollowedByMe?: boolean;
  followsMe?: boolean;
  sharedStreakWithMe?: number;
  publicBirthday?: string | null;
  publicCity?: string | null;
  publicLovedOnes?: Array<{
    id: string;
    name: string;
    nickname?: string;
    relationship: LovedOneRelationship;
    birthday?: string;
  }>;
  publicGroups?: Array<{
    id: string;
    name: string;
    focusArea: LifeArea;
    membersCount: number;
  }>;
}

export interface ShareableAchievement {
  key: string;
  source: 'profile' | 'tasks';
  postType: FeedPost['postType'];
  title: string;
  message: string;
  badgeLabel: string;
  achievedDate: string;
  monthKey: string;
  alreadyShared: boolean;
  medalCode?: string;
  taskId?: string;
  goalId?: string;
}

export type FeedbackCategory = 'sugestao' | 'elogio' | 'bug' | 'duvida' | 'outro';
export type FeedbackStatus = 'novo' | 'lido' | 'resolvido';

export interface UserFeedbackItem {
  id: string;
  userId: string;
  userFullName: string;
  username: string;
  userEmail: string;
  userAvatar: AvatarConfig;
  category: FeedbackCategory;
  rating: number;
  message: string;
  status: FeedbackStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export type SystemLogLevel = 'INFO' | 'WARN' | 'ERROR' | 'AUTH' | 'SYNC' | 'ADMIN' | 'DEPLOY';

export interface SystemLogEntry {
  id: string;
  level: SystemLogLevel;
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  userId: string | null;
  message: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface ValidatedReleaseInfo {
  versionTag: string;
  notes: string;
  validatedBy: string;
  validatedAt: string;
}

export interface AdminMetricsSummary {
  onlineClients: number;
  uptimeSeconds: number;
  memoryRssMb: number;
  heapUsedMb: number;
  totalRequests: number;
  errorCount: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  lastLatencyMs: number;
  supabaseConfigured: boolean;
  currentBuildId: string;
  validatedRelease: ValidatedReleaseInfo | null;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  email: string;
  fullName: string;
  bio: string;
  xp: number;
  gold?: number;
  level: number;
  streak: number;
  bestStreak: number;
  totalCompletedDays: number;
  totalPagesRead: number;
  totalJournalEntries: number;
  tasksCount: number;
  goalsCount: number;
  affirmationsCount: number;
  feedbacksCount: number;
  avatar: AvatarConfig;
  createdAt: string;
}

export interface AdminUserFullDetail {
  user: UserProfile;
  tasks: MorningTask[];
  goals: GoalLevel10[];
  affirmations: AffirmationItem[];
  logs: DailyLog[];
  journals: JournalEntry[];
  medals: AchievementMedal[];
  feedbacks: UserFeedbackItem[];
  pushDevices?: Array<{
    id: string;
    timezoneOffsetMinutes: number;
    lastSentDate: string | null;
    updatedAt: string;
  }>;
}

export interface InAppNotificationToast {
  id: string;
  title: string;
  body: string;
  category: 'medal' | 'motivation' | 'social' | 'update' | 'goal' | 'care';
  createdAt: string;
  actionLabel?: string;
  versionTag?: string;
  alarmId?: string;
}

export type CelebrationKind =
  | 'task_done'
  | 'wake_step'
  | 'victory_day'
  | 'medal'
  | 'goal_achieved'
  | 'streak_milestone'
  | 'duo_achievement'
  | 'group_achievement';

export interface CelebrationAvatarBadge {
  name: string;
  avatar: AvatarConfig;
  streak?: number;
}

export interface CelebrationEvent {
  id: string;
  kind: CelebrationKind;
  title: string;
  subtitle: string;
  badgeText?: string;
  xpReward?: number;
  goldReward?: number;
  celebrationStyle?: VictoryCelebrationStyle;
  confetti?: boolean;
  avatars?: CelebrationAvatarBadge[];
  medalTier?: AchievementMedal['tier'];
  durationMs?: number;
}

export type LeagueTier =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'sapphire'
  | 'ruby'
  | 'emerald'
  | 'obsidian'
  | 'apex';

export interface WeeklyLeagueStandingEntry {
  userId: string;
  name: string;
  avatar: AvatarConfig;
  level: number;
  streakDays: number;
  weeklyXp: number;
  rank: number;
  zone: 'promotion' | 'safe' | 'relegation';
  isCurrentUser: boolean;
}

export interface PreviousWeekLeagueReward {
  weekKey: string;
  tier: LeagueTier;
  rank: number;
  promoted: boolean;
  relegated: boolean;
  rewardGold: number;
  claimed: boolean;
}

export interface WeeklyLeagueBoard {
  weekKey: string;
  tier: LeagueTier;
  bucketIndex: number;
  remainingMs: number;
  promotionCutoff: number;
  relegationStartRank: number | null;
  myRank: number | null;
  myZone: 'promotion' | 'safe' | 'relegation';
  myWeeklyXp: number;
  xpToPromotion: number;
  xpToSafety: number;
  standings: WeeklyLeagueStandingEntry[];
  previousReward: PreviousWeekLeagueReward | null;
}

export interface MorningPactPartner {
  id: string;
  name: string;
  avatar: AvatarConfig;
  level: number;
  streakDays: number;
  completedToday: boolean;
}

export interface MorningPactItem {
  id: string;
  inviteCode: string;
  status: 'pending' | 'active' | 'ended';
  isCreator: boolean;
  duoStreak: number;
  bestDuoStreak: number;
  lastBothCompletedDate: string | null;
  myCompletedToday: boolean;
  partner: MorningPactPartner | null;
  canNudgeToday: boolean;
  nudgedTodayByMe: boolean;
  nudgedTodayByPartner: boolean;
  milestone7Eligible: boolean;
  milestone7Claimed: boolean;
  createdAt: string;
}


