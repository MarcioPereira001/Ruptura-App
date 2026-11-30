import type {
  AvatarAccessory,
  AvatarAura,
  AvatarConfig,
  AvatarOutfitStyle,
  AvatarPet,
  AvatarVehicle,
  GoldWallet,
  VictoryCelebrationStyle,
} from '../types/miracle';

export const GOLD_REWARDS = {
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
  MEDAL_PLATINUM: 320,
} as const;

export type ShopCategoryId =
  | 'all'
  | 'consumables'
  | 'outfits'
  | 'accessories'
  | 'auras'
  | 'vehicles'
  | 'pets'
  | 'celebrations';

export type ShopRarity = 'raro' | 'epico' | 'lendario' | 'mitico';

export interface GoldShopItem {
  id: string;
  category: Exclude<ShopCategoryId, 'all'>;
  name: string;
  subtitle: string;
  priceGold: number;
  rarity: ShopRarity;
  badge: string;
  consumableKind?: 'streak_freeze';
  maxStack?: number;
  outfitId?: AvatarOutfitStyle;
  defaultOutfitColor?: string;
  accessoryId?: AvatarAccessory;
  defaultAccessoryColor?: string;
  auraId?: AvatarAura;
  vehicleId?: AvatarVehicle;
  petId?: AvatarPet;
  celebrationId?: VictoryCelebrationStyle;
}

export const SHOP_CATEGORIES: Array<{ id: ShopCategoryId; label: string; emoji: string }> = [
  { id: 'all', label: 'Todos os Itens', emoji: '✨' },
  { id: 'consumables', label: 'Escudos & Poderes', emoji: '❄️' },
  { id: 'outfits', label: 'Roupas & Fantasias', emoji: '👑' },
  { id: 'vehicles', label: 'Skates & Pranchas', emoji: '🛹' },
  { id: 'pets', label: 'Pets Companheiros', emoji: '🐾' },
  { id: 'auras', label: 'Auras Animadas', emoji: '🔥' },
  { id: 'accessories', label: 'Acessórios Especiais', emoji: '💎' },
  { id: 'celebrations', label: 'Comemorações', emoji: '🎆' },
];

export const RARITY_META: Record<
  ShopRarity,
  { label: string; textClass: string; borderClass: string; bgClass: string }
> = {
  raro: {
    label: 'Raro',
    textClass: 'text-sky-400',
    borderClass: 'border-sky-400/45',
    bgClass: 'bg-sky-500/15',
  },
  epico: {
    label: 'Épico',
    textClass: 'text-purple-400',
    borderClass: 'border-purple-400/50',
    bgClass: 'bg-purple-500/15',
  },
  lendario: {
    label: 'Lendário',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-400/55',
    bgClass: 'bg-amber-500/18',
  },
  mitico: {
    label: 'Mítico',
    textClass: 'text-rose-400',
    borderClass: 'border-rose-400/60',
    bgClass: 'bg-rose-500/18',
  },
};

export function getEffortEstimateLabel(priceGold: number): string {
  // Base média de um praticante disciplinado: ~165-175 Gold/dia
  const approxDays = Math.max(1, Math.round(priceGold / 170));
  if (approxDays <= 7) {
    return `Desafio de ~${approxDays} dias`;
  }
  if (approxDays <= 27) {
    const weeks = Math.max(1, Math.round(approxDays / 7));
    return `Jornada de ~${weeks} ${weeks === 1 ? 'semana' : 'semanas'} (${approxDays}d)`;
  }
  if (approxDays <= 42) {
    return `Conquista de ~1 mês (${approxDays}d)`;
  }
  if (approxDays <= 52) {
    return `Maestria de ~1,5 mês (${approxDays}d)`;
  }
  return `Maestria Suprema · ~2 meses (${approxDays}d)`;
}

export const GOLD_SHOP_ITEMS: GoldShopItem[] = [
  // 0. ESCUDO DE GELO — CONGELAMENTO DE OFENSIVA (CONSUMÍVEL, ATÉ 3 NO INVENTÁRIO)
  {
    id: 'shop-shield-ice-freeze',
    category: 'consumables',
    name: 'Escudo de Gelo (Congelar Ofensiva)',
    subtitle:
      'Protege automaticamente sua ofensiva por 1 dia de imprevisto sem zerar sua sequência (estoque máximo: 3 escudos).',
    priceGold: 85,
    rarity: 'epico',
    badge: '❄️ Protege 1 Dia',
    consumableKind: 'streak_freeze',
    maxStack: 3,
  },
  // 1. ROUPAS ESTILOSAS, FIGURINOS & FANTASIAS COM BRILHO E EFEITOS
  {
    id: 'shop-outfit-neon-overlord',
    category: 'outfits',
    name: 'Jaqueta Cyber LED Neon',
    subtitle: 'Traje futurista com circuitos luminosos pulsantes e gola holográfica',
    priceGold: 1950,
    rarity: 'epico',
    badge: 'Efeito LED Neon',
    outfitId: 'neon_overlord',
    defaultOutfitColor: '#0EA5E9',
  },
  {
    id: 'shop-outfit-superhero',
    category: 'outfits',
    name: 'Fantasia Super-Herói Solar',
    subtitle: 'Traje heroico com capa esvoaçante, emblema de raio dourado e cinto tático',
    priceGold: 2850,
    rarity: 'epico',
    badge: 'Fantasia Heroica',
    outfitId: 'superhero_suit',
    defaultOutfitColor: '#DC2626',
  },
  {
    id: 'shop-outfit-wizard-robe',
    category: 'outfits',
    name: 'Manto Mago Arcano Estelar',
    subtitle: 'Figurino místico bordado com constelações douradas e runas brilhantes',
    priceGold: 4100,
    rarity: 'lendario',
    badge: 'Brilho Astral',
    outfitId: 'wizard_robe',
    defaultOutfitColor: '#4C1D95',
  },
  {
    id: 'shop-outfit-diamond-suit',
    category: 'outfits',
    name: 'Traje Diamante Holográfico',
    subtitle: 'Alfaiataria cristalina com reflexos prismáticos e lapela cravejada',
    priceGold: 5450,
    rarity: 'lendario',
    badge: 'Reflexo Cristal',
    outfitId: 'diamond_suit',
    defaultOutfitColor: '#38BDF8',
  },
  {
    id: 'shop-outfit-golden-armor',
    category: 'outfits',
    name: 'Armadura Real de Ouro',
    subtitle: 'Peitoral forjado em ouro polido com ombreiras imperiais e brilho solar',
    priceGold: 8200,
    rarity: 'mitico',
    badge: 'Ouro Reluzente',
    outfitId: 'golden_armor',
    defaultOutfitColor: '#F59E0B',
  },
  {
    id: 'shop-outfit-dragon-king',
    category: 'outfits',
    name: 'Armadura Soberano Dragão',
    subtitle: 'Fantasia lendária com escamas dracônicas, brasão de fogo e acabamento real',
    priceGold: 10500,
    rarity: 'mitico',
    badge: 'Fantasia Mítica',
    outfitId: 'dragon_king',
    defaultOutfitColor: '#991B1B',
  },

  // 2. SKATES, PATINS, PRANCHAS & VEÍCULOS VOADORES
  {
    id: 'shop-vehicle-skateboard',
    category: 'vehicles',
    name: 'Skate Street Pro',
    subtitle: 'Shape maple com rodas neon de alta rotação sob os pés do Avatar',
    priceGold: 520,
    rarity: 'raro',
    badge: 'Radical',
    vehicleId: 'skateboard',
  },
  {
    id: 'shop-vehicle-rollerblades',
    category: 'vehicles',
    name: 'Patins Inline Neon',
    subtitle: 'Rodas luminosas LED acopladas aos pés com rastro de velocidade',
    priceGold: 760,
    rarity: 'raro',
    badge: 'Rodas LED',
    vehicleId: 'rollerblades',
  },
  {
    id: 'shop-vehicle-scooter',
    category: 'vehicles',
    name: 'Patinete Elétrico Turbo',
    subtitle: 'Deck metálico com guidão esportivo e farol frontal de LED',
    priceGold: 1450,
    rarity: 'epico',
    badge: 'Elétrico',
    vehicleId: 'scooter',
  },
  {
    id: 'shop-vehicle-surfboard',
    category: 'vehicles',
    name: 'Prancha de Surf Tropical',
    subtitle: 'Prancha aerodinâmica com ondas cristalinas e espuma do mar na base',
    priceGold: 1780,
    rarity: 'epico',
    badge: 'Onda & Mar',
    vehicleId: 'surfboard',
  },
  {
    id: 'shop-vehicle-hoverboard',
    category: 'vehicles',
    name: 'Prancha Voadora Hoverboard',
    subtitle: 'Flutua acima do chão com propulsores antigravidade e anéis de plasma',
    priceGold: 4350,
    rarity: 'lendario',
    badge: 'Antigravidade',
    vehicleId: 'hoverboard',
  },
  {
    id: 'shop-vehicle-skyboard',
    category: 'vehicles',
    name: 'Skyboard Jato Cósmico',
    subtitle: 'Asa voadora supersônica com turbinas duplas e trilha de luz estelar',
    priceGold: 5600,
    rarity: 'lendario',
    badge: 'Voo Turbo',
    vehicleId: 'skyboard',
  },
  {
    id: 'shop-vehicle-flame-board',
    category: 'vehicles',
    name: 'Prancha de Chamas Solares',
    subtitle: 'Prancha vulcânica envolta em labaredas vivas e brasas douradas',
    priceGold: 7400,
    rarity: 'mitico',
    badge: 'Fogo Vivo',
    vehicleId: 'flame_board',
  },
  {
    id: 'shop-vehicle-golden-cloud',
    category: 'vehicles',
    name: 'Nuvem Voadora Dourada',
    subtitle: 'Nuvem mística reluzente que levita seu Avatar com faíscas celestiais',
    priceGold: 9500,
    rarity: 'mitico',
    badge: 'Levitação Mítica',
    vehicleId: 'golden_cloud',
  },

  // 3. PETS COMPANHEIROS (AO LADO DO AVATAR)
  {
    id: 'shop-pet-cat-mystic',
    category: 'pets',
    name: 'Gatinho Místico Estelar',
    subtitle: 'Gato místico com olhos brilhantes e pingente de lua crescente',
    priceGold: 980,
    rarity: 'raro',
    badge: 'Místico Lunar',
    petId: 'cat_mystic',
  },
  {
    id: 'shop-pet-dog-golden',
    category: 'pets',
    name: 'Dog Golden Retriever',
    subtitle: 'Cãozinho fiel sorridente com coleira dourada ao lado do seu Avatar',
    priceGold: 1120,
    rarity: 'raro',
    badge: 'Melhor Amigo',
    petId: 'dog_golden',
  },
  {
    id: 'shop-pet-panda-zen',
    category: 'pets',
    name: 'Mini Panda Zen',
    subtitle: 'Ursinho panda carismático com bambu da sorte ao lado do Avatar',
    priceGold: 2680,
    rarity: 'epico',
    badge: 'Mestre Zen',
    petId: 'panda_zen',
  },
  {
    id: 'shop-pet-dino-rex',
    category: 'pets',
    name: 'Mini Dino T-Rex',
    subtitle: 'Dinossauro baby escamoso super simpático e cheio de energia',
    priceGold: 3150,
    rarity: 'epico',
    badge: 'Jurássico',
    petId: 'dino_rex',
  },
  {
    id: 'shop-pet-fox-spirit',
    category: 'pets',
    name: 'Raposinha de Fogo',
    subtitle: 'Raposa espiritual com cauda flamejante e aura acolhedora',
    priceGold: 4600,
    rarity: 'lendario',
    badge: 'Espírito Solar',
    petId: 'fox_spirit',
  },
  {
    id: 'shop-pet-robo-buddy',
    category: 'pets',
    name: 'Robôzinho Flutuante IA',
    subtitle: 'Drone companheiro inteligente que levita ao lado do seu ombro',
    priceGold: 5280,
    rarity: 'lendario',
    badge: 'Drone IA',
    petId: 'robo_buddy',
  },
  {
    id: 'shop-pet-bird-phoenix',
    category: 'pets',
    name: 'Pássaro Fênix Dourado',
    subtitle: 'Ave lendária de penas reluzentes voando ao lado do seu Avatar',
    priceGold: 8650,
    rarity: 'mitico',
    badge: 'Voo Lendário',
    petId: 'bird_phoenix',
  },
  {
    id: 'shop-pet-dragon-baby',
    category: 'pets',
    name: 'Bebê Dragão Esmeralda',
    subtitle: 'Guardião dracônico alado com chifrinhos dourados e sopro de luz',
    priceGold: 9850,
    rarity: 'mitico',
    badge: 'Guardião Mítico',
    petId: 'dragon_baby',
  },

  // 4. AURAS ANIMADAS COM EFEITOS ESPECIAIS
  {
    id: 'shop-aura-crystal-prism',
    category: 'auras',
    name: 'Tempestade de Cristais',
    subtitle: 'Fragmentos de diamante e prismas orbitando seu Avatar em 3D',
    priceGold: 2350,
    rarity: 'epico',
    badge: 'Prisma 3D',
    auraId: 'crystal_prism',
  },
  {
    id: 'shop-aura-quantum-portal',
    category: 'auras',
    name: 'Portal Quântico',
    subtitle: 'Anéis concêntricos de energia multidimensional e partículas neon',
    priceGold: 2980,
    rarity: 'epico',
    badge: 'Multidimensional',
    auraId: 'quantum_portal',
  },
  {
    id: 'shop-aura-thunder-god',
    category: 'auras',
    name: 'Relâmpagos & Orbes de Plasma',
    subtitle: 'Arcos voltaicos intensos e esferas de eletricidade pura ao redor do corpo',
    priceGold: 5150,
    rarity: 'lendario',
    badge: 'Alta Voltagem',
    auraId: 'thunder_god',
  },
  {
    id: 'shop-aura-dragon-flame',
    category: 'auras',
    name: 'Espiral de Fogo Dracônico',
    subtitle: 'Chamas ascendentes carmesim e ouro envoltas em energia de batalha',
    priceGold: 5850,
    rarity: 'lendario',
    badge: 'Chama Suprema',
    auraId: 'dragon_flame',
  },
  {
    id: 'shop-aura-celestial-wings',
    category: 'auras',
    name: 'Asas Celestiais & Plumas de Luz',
    subtitle: 'Grandes asas luminosas douradas abertas atrás do seu Avatar',
    priceGold: 9100,
    rarity: 'mitico',
    badge: 'Asas de Luz',
    auraId: 'celestial_wings',
  },
  {
    id: 'shop-aura-supernova-gold',
    category: 'auras',
    name: 'Supernova de Pepitas de Ouro',
    subtitle: 'Explosão contínua de pepitas de ouro, raios solares e poeira estelar',
    priceGold: 10200,
    rarity: 'mitico',
    badge: 'Aura Mítica Gold',
    auraId: 'supernova_gold',
  },

  // 5. ACESSÓRIOS ELEVADOS COM DIFERENCIAIS E EFEITOS
  {
    id: 'shop-acc-ruptura-bracelet',
    category: 'accessories',
    name: 'Pulseira Metálica Pingente "R"',
    subtitle: 'Pulseira de aço cromado com medalhão "R" de Ruptura reluzente no pulso (Marco de 4 dias de Ofensiva)',
    priceGold: 540,
    rarity: 'raro',
    badge: 'Insígnia Ruptura',
    accessoryId: 'ruptura_bracelet',
    defaultAccessoryColor: '#F59E0B',
  },
  {
    id: 'shop-acc-ruptura-necklace',
    category: 'accessories',
    name: 'Colar Metálico Pingente "R"',
    subtitle: 'Corrente metálica polida com pingente "R" de Ruptura gravado em ouro (Marco da 2ª Semana de Ofensiva)',
    priceGold: 920,
    rarity: 'raro',
    badge: 'Colar Ruptura',
    accessoryId: 'ruptura_necklace',
    defaultAccessoryColor: '#F59E0B',
  },
  {
    id: 'shop-acc-cyber-wings-visor',
    category: 'accessories',
    name: 'Visor Laser Holográfico',
    subtitle: 'Óculos sci-fi translúcido com HUD luminoso e aletas laterais de energia',
    priceGold: 580,
    rarity: 'raro',
    badge: 'HUD Laser',
    accessoryId: 'cyber_wings_visor',
    defaultAccessoryColor: '#38BDF8',
  },
  {
    id: 'shop-acc-neon-halo-headphones',
    category: 'accessories',
    name: 'Headset DJ Holográfico',
    subtitle: 'Fones studio com anéis de LED equalizadores e ondas sonoras flutuantes',
    priceGold: 1600,
    rarity: 'epico',
    badge: 'Ondas de Som',
    accessoryId: 'neon_halo_headphones',
    defaultAccessoryColor: '#A855F7',
  },
  {
    id: 'shop-acc-golden-laurel',
    category: 'accessories',
    name: 'Coroa de Louros Imperador',
    subtitle: 'Folhas de ouro maciço entrelaçadas com brilho de vitória clássica',
    priceGold: 2500,
    rarity: 'epico',
    badge: 'Imperador',
    accessoryId: 'golden_laurel',
    defaultAccessoryColor: '#F59E0B',
  },
  {
    id: 'shop-acc-floating-crystals',
    category: 'accessories',
    name: 'Cristais Orbitais Flutuantes',
    subtitle: 'Três gemas de poder que levitam ao redor da cabeça com brilho próprio',
    priceGold: 3750,
    rarity: 'lendario',
    badge: 'Levitação',
    accessoryId: 'floating_crystals',
    defaultAccessoryColor: '#06B6D4',
  },
  {
    id: 'shop-acc-king-scepter-badge',
    category: 'accessories',
    name: 'Insígnia & Ombreiras Reais',
    subtitle: 'Ombreiras douradas de comandante com medalhão de rubi no peito',
    priceGold: 4980,
    rarity: 'lendario',
    badge: 'Realeza',
    accessoryId: 'king_scepter_badge',
    defaultAccessoryColor: '#F59E0B',
  },
  {
    id: 'shop-acc-flame-crown',
    category: 'accessories',
    name: 'Coroa de Fogo Solar',
    subtitle: 'Coroa lendária forjada em chamas vivas e rubis incandescentes',
    priceGold: 6900,
    rarity: 'mitico',
    badge: 'Coroa Mítica',
    accessoryId: 'flame_crown',
    defaultAccessoryColor: '#F97316',
  },

  // 6. COMEMORAÇÕES NOVAS APÓS VITÓRIAS
  {
    id: 'shop-cel-gold-rain',
    category: 'celebrations',
    name: 'Chuva de Pepitas de Ouro',
    subtitle: 'Substitui o confete comum por pepitas de ouro reluzentes e faíscas douradas',
    priceGold: 680,
    rarity: 'raro',
    badge: 'Efeito de Vitória',
    celebrationId: 'gold_rain',
  },
  {
    id: 'shop-cel-fireworks',
    category: 'celebrations',
    name: 'Show de Fogos de Artifício',
    subtitle: 'Múltiplas explosões estelares multicoloridas a cada tarefa e meta vencida',
    priceGold: 2150,
    rarity: 'epico',
    badge: 'Festival',
    celebrationId: 'fireworks_festival',
  },
  {
    id: 'shop-cel-lightning-storm',
    category: 'celebrations',
    name: 'Tempestade Elétrica de Poder',
    subtitle: 'Raios dourados e azuis com ondas de choque energéticas nas suas conquistas',
    priceGold: 3450,
    rarity: 'lendario',
    badge: 'Impacto Elétrico',
    celebrationId: 'lightning_storm',
  },
  {
    id: 'shop-cel-cosmic-supernova',
    category: 'celebrations',
    name: 'Supernova Galáctica & Cristais',
    subtitle: 'Explosão estelar neon com anéis cósmicos e diamantes flutuantes',
    priceGold: 4850,
    rarity: 'lendario',
    badge: 'Cósmico',
    celebrationId: 'cosmic_supernova',
  },
  {
    id: 'shop-cel-champion-trophy',
    category: 'celebrations',
    name: 'Chuva Imperial de Troféus & Coroas',
    subtitle: 'Comemoração suprema com estrelas reais, partículas de ouro e aura de campeão',
    priceGold: 6400,
    rarity: 'mitico',
    badge: 'Supremo Campeão',
    celebrationId: 'champion_trophy',
  },
];

export interface StreakCalendarDaySpec {
  cycleDay: number; // 1..14
  weekNumber: 1 | 2;
  dayOfWeekNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  goldAmount: number;
  bonusItemId?: string;
  bonusItemName?: string;
  bonusItemFallbackGold?: number;
  label: string;
  shortBadge: string;
  rarity: ShopRarity;
}

export const STREAK_CALENDAR_REWARDS: StreakCalendarDaySpec[] = [
  // SEMANA 1 (Dias 1 a 7)
  {
    cycleDay: 1,
    weekNumber: 1,
    dayOfWeekNumber: 1,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 2,
    weekNumber: 1,
    dayOfWeekNumber: 2,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 3,
    weekNumber: 1,
    dayOfWeekNumber: 3,
    goldAmount: 160,
    label: 'Bônus Dobrado · +160 Gold',
    shortBadge: '+160 Gold',
    rarity: 'epico',
  },
  {
    cycleDay: 4,
    weekNumber: 1,
    dayOfWeekNumber: 4,
    goldAmount: 80,
    bonusItemId: 'shop-acc-ruptura-bracelet',
    bonusItemName: 'Pulseira Metálica Pingente "R"',
    bonusItemFallbackGold: 160,
    label: 'Pulseira Metálica com Pingente "R" de Ruptura',
    shortBadge: 'Pulseira "R"',
    rarity: 'epico',
  },
  {
    cycleDay: 5,
    weekNumber: 1,
    dayOfWeekNumber: 5,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 6,
    weekNumber: 1,
    dayOfWeekNumber: 6,
    goldAmount: 180,
    label: 'Super Ofensiva · +180 Gold',
    shortBadge: '+180 Gold',
    rarity: 'epico',
  },
  {
    cycleDay: 7,
    weekNumber: 1,
    dayOfWeekNumber: 7,
    goldAmount: 80,
    bonusItemId: 'shop-cel-gold-rain',
    bonusItemName: 'Chuva de Pepitas de Ouro',
    bonusItemFallbackGold: 240,
    label: 'Item Raro · Chuva de Pepitas de Ouro',
    shortBadge: 'Chuva Gold',
    rarity: 'lendario',
  },

  // SEMANA 2 (Dias 8 a 14)
  {
    cycleDay: 8,
    weekNumber: 2,
    dayOfWeekNumber: 1,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 9,
    weekNumber: 2,
    dayOfWeekNumber: 2,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 10,
    weekNumber: 2,
    dayOfWeekNumber: 3,
    goldAmount: 160,
    label: 'Bônus Dobrado · +160 Gold',
    shortBadge: '+160 Gold',
    rarity: 'epico',
  },
  {
    cycleDay: 11,
    weekNumber: 2,
    dayOfWeekNumber: 4,
    goldAmount: 80,
    bonusItemId: 'shop-acc-ruptura-necklace',
    bonusItemName: 'Colar Metálico Pingente "R"',
    bonusItemFallbackGold: 180,
    label: 'Colar Metálico com Pingente "R" de Ruptura',
    shortBadge: 'Colar "R"',
    rarity: 'epico',
  },
  {
    cycleDay: 12,
    weekNumber: 2,
    dayOfWeekNumber: 5,
    goldAmount: 80,
    label: '+80 Gold de Ofensiva',
    shortBadge: '+80 Gold',
    rarity: 'raro',
  },
  {
    cycleDay: 13,
    weekNumber: 2,
    dayOfWeekNumber: 6,
    goldAmount: 180,
    label: 'Super Ofensiva · +180 Gold',
    shortBadge: '+180 Gold',
    rarity: 'epico',
  },
  {
    cycleDay: 14,
    weekNumber: 2,
    dayOfWeekNumber: 7,
    goldAmount: 80,
    bonusItemId: 'shop-pet-dog-golden',
    bonusItemName: 'Dog Golden Retriever',
    bonusItemFallbackGold: 320,
    label: 'Item Raro · Pet Golden Retriever',
    shortBadge: 'Golden Dog',
    rarity: 'mitico',
  },
];

export function getStreakCalendarRewardForDay(streakDay: number): StreakCalendarDaySpec {
  const safeDay = Math.max(1, Math.floor(Number(streakDay) || 1));
  const cycleIndex = (safeDay - 1) % STREAK_CALENDAR_REWARDS.length;
  return STREAK_CALENDAR_REWARDS[cycleIndex];
}

export function getStreakCalendarClaimKey(cycleNumber: number, cycleDay: number): string {
  return `calendar_claim:c${Math.max(1, Math.floor(cycleNumber))}:d${Math.max(1, Math.min(14, Math.floor(cycleDay)))}`;
}

export function getStreakCalendarCycleState(params: {
  streak: number;
  totalCompletedDays?: number;
  rewardedKeys?: readonly string[];
}): {
  effectiveDays: number;
  cycleNumber: number;
  completedInCycle: number;
  claimedDays: Set<number>;
  claimableDays: number[];
} {
  const streak = Math.max(0, Math.floor(Number(params.streak) || 0));
  const totalDays = Math.max(0, Math.floor(Number(params.totalCompletedDays) || 0));
  const effectiveDays = Math.max(streak, totalDays);
  const latestCycleNumber = effectiveDays > 0 ? Math.floor((effectiveDays - 1) / 14) + 1 : 1;
  const latestCompletedInCycle = effectiveDays > 0 ? ((effectiveDays - 1) % 14) + 1 : 0;

  const keySet = new Set(Array.isArray(params.rewardedKeys) ? params.rewardedKeys : []);

  // Se houver ciclo anterior completo com recompensas ainda não sacadas (ex.: virou Dia 14 -> Dia 15
  // antes de clicar em "Receber"), mantém aquele ciclo acessível para saque sem perder prêmios.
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

  const claimedDays = new Set<number>();
  const claimableDays: number[] = [];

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
    claimableDays,
  };
}

export function getItemVisualEffectDescription(item: GoldShopItem): {
  tierLevel: number;
  tierTitle: string;
  effectTitle: string;
  effectDetail: string;
  primaryColor: string;
  secondaryColor: string;
} {
  switch (item.rarity) {
    case 'raro':
      return {
        tierLevel: 1,
        tierTitle: 'Nível 1 · Brilho Metálico & Reflexo Vivo',
        effectTitle: `Efeito ${item.badge}`,
        effectDetail:
          'Brilho especular metálico pulsante, partículas sutis de luz e reação sonora harmônica.',
        primaryColor: '#38BDF8',
        secondaryColor: '#FDE047',
      };
    case 'epico':
      return {
        tierLevel: 2,
        tierTitle: 'Nível 2 · Ondas Holográficas & Energia',
        effectTitle: `Efeito Épico · ${item.badge}`,
        effectDetail:
          'Anéis de energia pulsantes, ondas luminosas sincronizadas e rastro visual animado no Avatar.',
        primaryColor: '#A855F7',
        secondaryColor: '#38BDF8',
      };
    case 'lendario':
      return {
        tierLevel: 3,
        tierTitle: 'Nível 3 · Campo de Plasma & Levitação',
        effectTitle: `Efeito Lendário · ${item.badge}`,
        effectDetail:
          'Órbita contínua de partículas de alta voltagem, chamas ou cristais levitando em 3D.',
        primaryColor: '#F59E0B',
        secondaryColor: '#FDE047',
      };
    case 'mitico':
    default:
      return {
        tierLevel: 4,
        tierTitle: 'Nível 4 · Aura Suprema & Explosão Solar',
        effectTitle: `Efeito Mítico Supremo · ${item.badge}`,
        effectDetail:
          'Resplendor máximo com raios celestiais, pepitas orbitais, chamas reais e presença soberana.',
        primaryColor: '#F43F5E',
        secondaryColor: '#FDE047',
      };
  }
}

export function computeGoalGoldReward(
  goal: {
    targetDate?: string;
    frequencyLabel?: string;
    title?: string;
  },
  referenceIsoDate?: string
): { gold: number; months: number } {
  const text = `${goal.title || ''} ${goal.frequencyLabel || ''}`.toLowerCase();

  // 1) Detect explicit duration horizon in goal title or frequency label (evita falsos positivos como "15 anos de idade")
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

  // 2) Calculate from future targetDate horizon if valid (datas no passado não geram bônus retroativo)
  if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) {
    const refMs =
      referenceIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(referenceIsoDate)
        ? Date.parse(`${referenceIsoDate}T12:00:00Z`)
        : Date.now();
    const targetMs = Date.parse(`${goal.targetDate}T12:00:00Z`);
    if (Number.isFinite(targetMs) && Number.isFinite(refMs) && targetMs > refMs) {
      const diffDays = (targetMs - refMs) / (1000 * 60 * 60 * 24);
      const months = Math.max(1, Math.min(24, Math.round(diffDays / 30) || 1));
      return { gold: months * GOLD_REWARDS.GOAL_BASE_PER_MONTH, months };
    }
  }

  return { gold: GOLD_REWARDS.GOAL_BASE_PER_MONTH, months: 1 };
}

const PERMANENT_REWARD_KEY_PREFIXES = [
  'medal:',
  'goal:',
  'share:',
  'calendar_claim:',
  'streak_item:',
  'pact_milestone_7:',
  'league_reward:',
  'onboarding_ftue',
];

function compactRewardedKeys(keys: string[]): string[] {
  const unique = Array.from(new Set(keys.filter((k): k is string => typeof k === 'string')));
  const permanent = unique.filter((k) =>
    PERMANENT_REWARD_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))
  );
  const transient = unique
    .filter((k) => !PERMANENT_REWARD_KEY_PREFIXES.some((prefix) => k.startsWith(prefix)))
    .slice(-2000);
  return [...permanent, ...transient];
}

export function sanitizeAvatarAgainstWallet(
  candidate: AvatarConfig,
  fallback: AvatarConfig,
  ownedItemIds: readonly string[]
): AvatarConfig {
  const ownedSet = new Set(ownedItemIds);
  const next = { ...candidate };

  const outfitItem = GOLD_SHOP_ITEMS.find((i) => i.outfitId && i.outfitId === next.outfit);
  if (outfitItem && !ownedSet.has(outfitItem.id)) {
    const fbItem = GOLD_SHOP_ITEMS.find((i) => i.outfitId && i.outfitId === fallback.outfit);
    next.outfit = fbItem && !ownedSet.has(fbItem.id) ? 'hoodie' : fallback.outfit;
  }

  const acc1Item = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === next.accessory);
  if (acc1Item && !ownedSet.has(acc1Item.id)) {
    const fbAcc1 = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === fallback.accessory);
    next.accessory = fbAcc1 && !ownedSet.has(fbAcc1.id) ? 'none' : fallback.accessory;
  }

  const acc2Item = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === next.accessory2);
  if (acc2Item && !ownedSet.has(acc2Item.id)) {
    const fbAcc2 = GOLD_SHOP_ITEMS.find((i) => i.accessoryId && i.accessoryId === fallback.accessory2);
    next.accessory2 = fbAcc2 && !ownedSet.has(fbAcc2.id) ? 'none' : (fallback.accessory2 ?? 'none');
  }

  const auraItem = GOLD_SHOP_ITEMS.find((i) => i.auraId && i.auraId === next.aura);
  if (auraItem && !ownedSet.has(auraItem.id)) {
    const fbAura = GOLD_SHOP_ITEMS.find((i) => i.auraId && i.auraId === fallback.aura);
    next.aura = fbAura && !ownedSet.has(fbAura.id) ? 'none' : fallback.aura;
  }

  const vehicleItem = GOLD_SHOP_ITEMS.find((i) => i.vehicleId && i.vehicleId === next.vehicle);
  if (vehicleItem && !ownedSet.has(vehicleItem.id)) {
    const fbVeh = GOLD_SHOP_ITEMS.find((i) => i.vehicleId && i.vehicleId === fallback.vehicle);
    next.vehicle = fbVeh && !ownedSet.has(fbVeh.id) ? 'none' : (fallback.vehicle ?? 'none');
  }

  const petItem = GOLD_SHOP_ITEMS.find((i) => i.petId && i.petId === next.pet);
  if (petItem && !ownedSet.has(petItem.id)) {
    const fbPet = GOLD_SHOP_ITEMS.find((i) => i.petId && i.petId === fallback.pet);
    next.pet = fbPet && !ownedSet.has(fbPet.id) ? 'none' : (fallback.pet ?? 'none');
  }

  return next;
}

export function mergeGoldWallets(
  localWallet?: Partial<GoldWallet> | null,
  remoteWallet?: Partial<GoldWallet> | null,
  userStats?: { xp?: number; totalCompletedDays?: number; streak?: number; bestStreak?: number }
): GoldWallet {
  const normLocal = normalizeGoldWallet(localWallet, userStats);
  const normRemote = normalizeGoldWallet(remoteWallet, userStats);
  if (!localWallet?.initialized && remoteWallet?.initialized) return normRemote;
  if (localWallet?.initialized && !remoteWallet?.initialized) return normLocal;

  const mergedOwned = Array.from(new Set([...normLocal.ownedItemIds, ...normRemote.ownedItemIds]));
  const mergedKeys = compactRewardedKeys([...normLocal.rewardedKeys, ...normRemote.rewardedKeys]);
  const mergedFreezeDates = Array.from(
    new Set([...(normLocal.streakFreezeUsedDates ?? []), ...(normRemote.streakFreezeUsedDates ?? [])])
  ).slice(-60);
  const localFreezeUsed = normLocal.streakFreezeUsedDates?.length ?? 0;
  const remoteFreezeUsed = normRemote.streakFreezeUsedDates?.length ?? 0;
  let primary: GoldWallet;
  let secondary: GoldWallet;
  if (remoteFreezeUsed > localFreezeUsed) {
    primary = normRemote;
    secondary = normLocal;
  } else if (localFreezeUsed > remoteFreezeUsed) {
    primary = normLocal;
    secondary = normRemote;
  } else if (normRemote.ownedItemIds.length !== normLocal.ownedItemIds.length) {
    // Prioriza a carteira que registrou compras mais recentes para evitar duplicação de Gold
    primary = normRemote.ownedItemIds.length > normLocal.ownedItemIds.length ? normRemote : normLocal;
    secondary = primary === normRemote ? normLocal : normRemote;
  } else {
    primary =
      normLocal.lifetimeEarned > normRemote.lifetimeEarned ||
      normLocal.rewardedKeys.length > normRemote.rewardedKeys.length
        ? normLocal
        : normRemote;
    secondary = primary === normLocal ? normRemote : normLocal;
  }

  // Reconciliação conservadora: desconta custo de itens comprados apenas em `secondary`
  // limitado ao gasto real registrado em `secondary` (lifetimeEarned - balance), evitando itens grátis em conflito multi-dispositivo.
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
    streakFreezeUsedDates: mergedFreezeDates,
  };
}

export function normalizeGoldWallet(
  raw?: Partial<GoldWallet> | null,
  userStats?: { xp?: number; totalCompletedDays?: number; streak?: number; bestStreak?: number }
): GoldWallet {
  const validCelebrations: VictoryCelebrationStyle[] = [
    'classic',
    'gold_rain',
    'fireworks_festival',
    'lightning_storm',
    'cosmic_supernova',
    'champion_trophy',
  ];

  const ownedItemIds = Array.from(
    new Set(
      Array.isArray(raw?.ownedItemIds)
        ? raw.ownedItemIds.filter((id): id is string => typeof id === 'string')
        : []
    )
  );
  const rewardedKeys = Array.isArray(raw?.rewardedKeys)
    ? compactRewardedKeys(raw.rewardedKeys)
    : [];
  const equippedCelebration =
    raw?.equippedCelebration && validCelebrations.includes(raw.equippedCelebration)
      ? raw.equippedCelebration
      : 'classic';

  const streakFreezeCount = Math.max(0, Math.min(3, Math.floor(Number(raw?.streakFreezeCount ?? 0))));
  const streakFreezeUsedDates = Array.isArray(raw?.streakFreezeUsedDates)
    ? Array.from(
        new Set(
          raw.streakFreezeUsedDates.filter(
            (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        )
      ).slice(-60)
    : [];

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
      streakFreezeUsedDates,
    };
  }

  // Retroactive bootstrap for existing users based on their real completed days & XP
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
    streakFreezeUsedDates,
  };
}

export function awardGoldOnce(
  wallet: GoldWallet,
  rewardKey: string,
  amount: number
): { wallet: GoldWallet; awarded: number } {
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
      rewardedKeys: nextKeys,
    },
  };
}

export function unlockStreakMilestoneItemOnce(
  wallet: GoldWallet,
  rewardKey: string,
  itemId: string,
  fallbackGold = 160
): { wallet: GoldWallet; unlockedItemId: string | null; bonusGold: number } {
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
        rewardedKeys: nextKeys,
      },
    };
  }
  return {
    unlockedItemId: itemId,
    bonusGold: 0,
    wallet: {
      ...wallet,
      initialized: true,
      ownedItemIds: Array.from(new Set([...wallet.ownedItemIds, itemId])),
      rewardedKeys: nextKeys,
    },
  };
}
