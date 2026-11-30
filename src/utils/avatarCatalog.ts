import type {
  AvatarAccessory,
  AvatarAura,
  AvatarBodyType,
  AvatarConfig,
  AvatarEarStyle,
  AvatarExpressionLine,
  AvatarEyebrowStyle,
  AvatarEyeStyle,
  AvatarFaceShape,
  AvatarFacialHair,
  AvatarGender,
  AvatarHairStyle,
  AvatarMouthStyle,
  AvatarNoseStyle,
  AvatarOutfitStyle,
  AvatarPet,
  AvatarShoeStyle,
  AvatarVehicle,
} from '../types/miracle';
import { DEFAULT_AVATAR } from './miracleRules';

export interface AvatarCatalogOption<T extends string> {
  id: T;
  label: string;
  genderHint?: 'male' | 'female' | 'unisex';
  shopOnly?: boolean;
}

export const AVATAR_SKIN_TONES = [
  { hex: '#FFF0E5', label: 'Marfim Suave' },
  { hex: '#FCE2D0', label: 'Porcelana' },
  { hex: '#F5D0B5', label: 'Claro Quente' },
  { hex: '#F0C4B4', label: 'Rosado' },
  { hex: '#E8B89A', label: 'Pêssego' },
  { hex: '#DDA882', label: 'Areia Dourada' },
  { hex: '#D9A077', label: 'Mel Dourado' },
  { hex: '#C6865C', label: 'Caramelo' },
  { hex: '#A96B42', label: 'Bronze' },
  { hex: '#8D5524', label: 'Castanho' },
  { hex: '#6E3F1C', label: 'Cacau' },
  { hex: '#4F2C14', label: 'Ébano' },
] as const;

export const AVATAR_EYE_COLORS = [
  { hex: '#1E293B', label: 'Ônix' },
  { hex: '#4A2C18', label: 'Castanho' },
  { hex: '#854D0E', label: 'Âmbar Mel' },
  { hex: '#A16207', label: 'Avelã Dourado' },
  { hex: '#15803D', label: 'Esmeralda' },
  { hex: '#0D9488', label: 'Turquesa Jade' },
  { hex: '#0284C7', label: 'Azul Céu' },
  { hex: '#1D4ED8', label: 'Safira' },
  { hex: '#4338CA', label: 'Índigo' },
  { hex: '#7E22CE', label: 'Violeta' },
  { hex: '#BE185D', label: 'Rubi Vibrante' },
  { hex: '#64748B', label: 'Cinza Prata' },
] as const;

export const AVATAR_HAIR_COLORS = [
  { hex: '#0B1120', label: 'Preto Meia-Noite' },
  { hex: '#111827', label: 'Preto Noite' },
  { hex: '#1E293B', label: 'Preto Azulado' },
  { hex: '#2A1810', label: 'Espresso' },
  { hex: '#3B2314', label: 'Castanho Escuro' },
  { hex: '#6D4C2F', label: 'Chocolate' },
  { hex: '#8B5A2B', label: 'Castanho Mel' },
  { hex: '#B45309', label: 'Caramelo Ruivo' },
  { hex: '#C2410C', label: 'Ruivo Cobre' },
  { hex: '#DC2626', label: 'Ruivo Cereja' },
  { hex: '#881337', label: 'Vinho Borgonha' },
  { hex: '#D97706', label: 'Loiro Mel' },
  { hex: '#EAB308', label: 'Loiro Dourado' },
  { hex: '#FDE047', label: 'Loiro Solar' },
  { hex: '#FEF3C7', label: 'Platinado' },
  { hex: '#F8FAFC', label: 'Branco Neve' },
  { hex: '#CBD5E1', label: 'Prata Luar' },
  { hex: '#F472B6', label: 'Rosa Sakura' },
  { hex: '#A78BFA', label: 'Lilás Pastel' },
  { hex: '#6D28D9', label: 'Roxo Galáxia' },
  { hex: '#38BDF8', label: 'Azul Céu' },
  { hex: '#059669', label: 'Verde Esmeralda' },
] as const;

export const AVATAR_OUTFIT_COLORS = [
  { hex: '#D97706', label: 'Âmbar' },
  { hex: '#0F766E', label: 'Esmeralda' },
  { hex: '#2563EB', label: 'Cobalto' },
  { hex: '#1E3A8A', label: 'Marinho Real' },
  { hex: '#BE123C', label: 'Carmesim' },
  { hex: '#881337', label: 'Vinho Nobre' },
  { hex: '#EC4899', label: 'Rosa Chiclete' },
  { hex: '#7C3AED', label: 'Lavanda Viva' },
  { hex: '#0EA5E9', label: 'Turquesa' },
  { hex: '#10B981', label: 'Menta' },
  { hex: '#4D7C0F', label: 'Verde Oliva' },
  { hex: '#EA580C', label: 'Terracota' },
  { hex: '#F59E0B', label: 'Girassol' },
  { hex: '#334155', label: 'Grafite' },
  { hex: '#111827', label: 'Preto Fosco' },
  { hex: '#F1F5F9', label: 'Branco Neve' },
] as const;

export const AVATAR_PANTS_COLORS = [
  { hex: '#1E293B', label: 'Jeans Escuro' },
  { hex: '#334155', label: 'Grafite' },
  { hex: '#1D4ED8', label: 'Denim Azul' },
  { hex: '#78350F', label: 'Caqui Café' },
  { hex: '#0F766E', label: 'Verde Musgo' },
  { hex: '#BE185D', label: 'Framboesa' },
  { hex: '#4C1D95', label: 'Uva' },
  { hex: '#E2E8F0', label: 'Off-White' },
] as const;

export const AVATAR_SHOE_COLORS = [
  { hex: '#D97706', label: 'Âmbar' },
  { hex: '#0F172A', label: 'Preto' },
  { hex: '#F8FAFC', label: 'Branco' },
  { hex: '#EF4444', label: 'Vermelho' },
  { hex: '#EC4899', label: 'Rosa' },
  { hex: '#2563EB', label: 'Azul' },
  { hex: '#10B981', label: 'Verde' },
  { hex: '#92400E', label: 'Couro Café' },
] as const;

export const AVATAR_ACCESSORY_COLORS = [
  { hex: '#F59E0B', label: 'Dourado' },
  { hex: '#334155', label: 'Grafite' },
  { hex: '#EC4899', label: 'Rosa Vibrante' },
  { hex: '#38BDF8', label: 'Azul Céu' },
  { hex: '#10B981', label: 'Esmeralda' },
  { hex: '#EF4444', label: 'Cereja' },
  { hex: '#8B5CF6', label: 'Lilás' },
  { hex: '#F8FAFC', label: 'Pérola' },
  { hex: '#111827', label: 'Ônix' },
  { hex: '#FB7185', label: 'Coral' },
] as const;

export const FACE_SHAPE_OPTIONS: AvatarCatalogOption<AvatarFaceShape>[] = [
  { id: 'round', label: 'Arredondado' },
  { id: 'chubby', label: 'Bochechudo Kawaii' },
  { id: 'oval', label: 'Oval Suave' },
  { id: 'heart', label: 'Coração Delicado' },
  { id: 'square', label: 'Marcado Jovem' },
  { id: 'diamond', label: 'Diamante Fino' },
  { id: 'long', label: 'Alongado Elegante' },
  { id: 'soft_square', label: 'Quadrado Suave' },
  { id: 'sculpted', label: 'Esculpido 3D' },
  { id: 'pear', label: 'Pera Suave' },
  { id: 'triangle', label: 'Triângulo Moderno' },
];

export const EYE_STYLE_OPTIONS: AvatarCatalogOption<AvatarEyeStyle>[] = [
  { id: 'sparkle', label: 'Brilhantes' },
  { id: 'happy', label: 'Sorridentes ^_^' },
  { id: 'calm', label: 'Serenos' },
  { id: 'cat', label: 'Gatinho Charmoso' },
  { id: 'wink', label: 'Piscadinha' },
  { id: 'sleepy', label: 'Relaxado' },
  { id: 'starry', label: 'Estrelinhas' },
  { id: 'almond', label: 'Amendoados' },
  { id: 'wide', label: 'Grandes Expressivos' },
  { id: 'focused', label: 'Foco Intenso' },
  { id: 'fox', label: 'Olhar Raposa' },
  { id: 'heart_eyes', label: 'Apaixonado ♥' },
  { id: 'cyber', label: 'Cibernético Brilho' },
];

export const EYEBROW_STYLE_OPTIONS: AvatarCatalogOption<AvatarEyebrowStyle>[] = [
  { id: 'soft', label: 'Suaves' },
  { id: 'arched', label: 'Arqueadas' },
  { id: 'thick', label: 'Cheias' },
  { id: 'straight', label: 'Retas Modernas' },
  { id: 'cheerful', label: 'Alegres' },
  { id: 'determined', label: 'Determinadas' },
  { id: 'flat', label: 'Minimal Retas' },
  { id: 'high_arch', label: 'Arco Alto' },
  { id: 'slit', label: 'Com Risco Urbano' },
  { id: 'feathered', label: 'Plumadas Naturais' },
  { id: 'bushy', label: 'Volumosas' },
];

export const NOSE_STYLE_OPTIONS: AvatarCatalogOption<AvatarNoseStyle>[] = [
  { id: 'button', label: 'Botãozinho' },
  { id: 'round', label: 'Arredondado' },
  { id: 'upturned', label: 'Arrebitado' },
  { id: 'pointed', label: 'Delicado' },
  { id: 'wide', label: 'Larguinho' },
  { id: 'minimal', label: 'Pontinho Minimal' },
  { id: 'roman', label: 'Romano Clássico' },
  { id: 'long', label: 'Fino Alongado' },
  { id: 'cute_dot', label: 'Mini Brilho' },
  { id: 'curved', label: 'Curvado Suave' },
  { id: 'bridge', label: 'Ponte Marcada' },
];

export const EAR_STYLE_OPTIONS: AvatarCatalogOption<AvatarEarStyle>[] = [
  { id: 'round', label: 'Redondinha' },
  { id: 'small', label: 'Pequena' },
  { id: 'wide', label: 'Expressiva' },
  { id: 'pointed', label: 'Pontudinha' },
  { id: 'elf', label: 'Elfo Fantasia' },
  { id: 'pierced', label: 'Com Piercing' },
  { id: 'double_pierced', label: 'Piercing Duplo' },
  { id: 'gauged', label: 'Alargador Estiloso' },
  { id: 'rounded_big', label: 'Redonda Destaque' },
  { id: 'pointed_long', label: 'Elfo Longo' },
  { id: 'ear_cuff', label: 'Com Ear Cuff' },
];

export const MOUTH_STYLE_OPTIONS: AvatarCatalogOption<AvatarMouthStyle>[] = [
  { id: 'smile', label: 'Sorriso Doce' },
  { id: 'big_grin', label: 'Sorridente Aberto' },
  { id: 'cat_smile', label: 'Boquinha :3' },
  { id: 'gentle', label: 'Leve Sereno' },
  { id: 'open_happy', label: 'Alegre D' },
  { id: 'smirk', label: 'Confiante' },
  { id: 'pout', label: 'Sutil' },
  { id: 'kiss', label: 'Beijinho' },
  { id: 'whistle', label: 'Assobiando' },
  { id: 'laugh', label: 'Gargalhada Feliz' },
  { id: 'cheeky', label: 'Linguinha Brincalhona' },
  { id: 'lip_gloss', label: 'Lábios com Gloss' },
  { id: 'fang', label: 'Sorriso Presinha' },
];

export const EXPRESSION_LINE_OPTIONS: AvatarCatalogOption<AvatarExpressionLine>[] = [
  { id: 'blush', label: 'Bochechas Rosadas' },
  { id: 'freckles', label: 'Sardinhas' },
  { id: 'rosy_freckles', label: 'Sardas + Rubor' },
  { id: 'dimples', label: 'Covinhas' },
  { id: 'laugh_lines', label: 'Linhas de Sorriso' },
  { id: 'anime_shine', label: 'Brilho Kawaii' },
  { id: 'mole', label: 'Pinta Charmosa' },
  { id: 'none', label: 'Pele Lisa' },
  { id: 'scar', label: 'Cicatriz Heroica' },
  { id: 'star_sticker', label: 'Estrelinha Facial' },
  { id: 'bandaid', label: 'Curativo Estiloso' },
  { id: 'vitiligo', label: 'Vitiligo Artístico' },
  { id: 'heart_stamp', label: 'Coração na Bochecha' },
];

export const HAIR_STYLE_OPTIONS: AvatarCatalogOption<AvatarHairStyle>[] = [
  { id: 'short', label: 'Curto Clássico', genderHint: 'male' },
  { id: 'fade', label: 'Degradê Topete', genderHint: 'male' },
  { id: 'pompadour', label: 'Topete Clássico 3D', genderHint: 'male' },
  { id: 'undercut', label: 'Undercut Moderno', genderHint: 'male' },
  { id: 'curtains', label: 'Repartido K-Pop', genderHint: 'unisex' },
  { id: 'buzz', label: 'Raspado Navalhado', genderHint: 'male' },
  { id: 'spiky', label: 'Espetado Jovem', genderHint: 'male' },
  { id: 'side_part', label: 'Franja Lateral', genderHint: 'unisex' },
  { id: 'curly', label: 'Cacheado', genderHint: 'unisex' },
  { id: 'afro', label: 'Black Power', genderHint: 'unisex' },
  { id: 'wavy', label: 'Ondulado Médio', genderHint: 'female' },
  { id: 'wolf_cut', label: 'Wolf Cut Repicado', genderHint: 'unisex' },
  { id: 'pixie', label: 'Pixie Moderno', genderHint: 'female' },
  { id: 'bob', label: 'Channel Clássico', genderHint: 'female' },
  { id: 'bun', label: 'Coque Alto', genderHint: 'female' },
  { id: 'twin_buns', label: 'Dois Coques', genderHint: 'female' },
  { id: 'ponytail', label: 'Rabo de Cavalo', genderHint: 'female' },
  { id: 'high_ponytail', label: 'Rabo Alto Volumoso', genderHint: 'female' },
  { id: 'pigtails', label: 'Maria-Chiquinha', genderHint: 'female' },
  { id: 'braids', label: 'Tranças Duplas', genderHint: 'female' },
  { id: 'long', label: 'Longo Fluido', genderHint: 'female' },
  { id: 'bald', label: 'Careca Brilhante', genderHint: 'unisex' },
  { id: 'dreads', label: 'Dreads Estilosos', genderHint: 'unisex' },
  { id: 'french_braid', label: 'Trança Lateral', genderHint: 'female' },
  { id: 'mohawk', label: 'Moicano Punk', genderHint: 'male' },
  { id: 'slick_back', label: 'Penteado Pra Trás', genderHint: 'male' },
  { id: 'hime_cut', label: 'Corte Hime Japonês', genderHint: 'female' },
];

export const FACIAL_HAIR_OPTIONS: AvatarCatalogOption<AvatarFacialHair>[] = [
  { id: 'none', label: 'Rosto Limpo' },
  { id: 'stubble', label: 'Por Fazer' },
  { id: 'mustache', label: 'Bigode Clássico' },
  { id: 'goatee', label: 'Cavanhaque' },
  { id: 'anchor', label: 'Âncora' },
  { id: 'short_boxed', label: 'Barba Desenhada' },
  { id: 'van_dyke', label: 'Van Dyke Estiloso' },
  { id: 'beard', label: 'Barba Cheia' },
  { id: 'full_fluffy', label: 'Barba Lenhador' },
  { id: 'viking', label: 'Barba Épica' },
  { id: 'imperial', label: 'Bigode Imperial' },
  { id: 'soul_patch', label: 'Mosquinha' },
  { id: 'mutton_chops', label: 'Costeletas Fortes' },
  { id: 'handlebar', label: 'Bigode Clássico' },
  { id: 'chin_curtain', label: 'Barba Contorno' },
];

export const BODY_TYPE_OPTIONS: AvatarCatalogOption<AvatarBodyType>[] = [
  { id: 'petite', label: 'Compacto / Leve' },
  { id: 'slim', label: 'Esguio' },
  { id: 'athletic', label: 'Atlético' },
  { id: 'executive', label: 'Equilibrado' },
  { id: 'curvy', label: 'Curvilíneo' },
  { id: 'broad', label: 'Robusto' },
];

export const OUTFIT_STYLE_OPTIONS: AvatarCatalogOption<AvatarOutfitStyle>[] = [
  { id: 'hoodie', label: 'Moletom Urbano', genderHint: 'unisex' },
  { id: 'leather_jacket', label: 'Jaqueta de Couro', genderHint: 'unisex' },
  { id: 'denim_jacket', label: 'Jaqueta Jeans', genderHint: 'unisex' },
  { id: 'cyber_tech', label: 'Techwear Neon', genderHint: 'unisex' },
  { id: 'royal_cape', label: 'Manto de Ápice', genderHint: 'unisex' },
  { id: 'sweater', label: 'Suéter Tricô', genderHint: 'unisex' },
  { id: 'sport_jersey', label: 'Camisa Esportiva', genderHint: 'unisex' },
  { id: 'athlete', label: 'Treino Matinal', genderHint: 'unisex' },
  { id: 'executive', label: 'Blazer & Gravata', genderHint: 'unisex' },
  { id: 'cardigan', label: 'Cardigã Aconchego', genderHint: 'unisex' },
  { id: 'varsity', label: 'Jaqueta College', genderHint: 'unisex' },
  { id: 'overalls', label: 'Jardineira', genderHint: 'unisex' },
  { id: 'dress', label: 'Vestido Casual', genderHint: 'female' },
  { id: 'zen', label: 'Túnica Zen', genderHint: 'unisex' },
  { id: 'explorer', label: 'Explorador', genderHint: 'unisex' },
  { id: 'kimono', label: 'Quimono Leve', genderHint: 'unisex' },
  { id: 'trench_coat', label: 'Sobretudo Detetive', genderHint: 'unisex' },
  { id: 'astronaut', label: 'Traje Astronauta', genderHint: 'unisex' },
  { id: 'streetwear', label: 'Streetwear Oversized', genderHint: 'unisex' },
  { id: 'polo', label: 'Polo Premium', genderHint: 'unisex' },
  { id: 'samurai', label: 'Armadura Samurai', genderHint: 'unisex' },
  { id: 'diamond_suit', label: 'Traje Diamante Holográfico ✨', genderHint: 'unisex', shopOnly: true },
  { id: 'golden_armor', label: 'Armadura Real de Ouro 👑', genderHint: 'unisex', shopOnly: true },
  { id: 'neon_overlord', label: 'Jaqueta Cyber LED Neon ⚡', genderHint: 'unisex', shopOnly: true },
  { id: 'superhero_suit', label: 'Fantasia Super-Herói 🦸', genderHint: 'unisex', shopOnly: true },
  { id: 'wizard_robe', label: 'Manto Mago Arcano 🔮', genderHint: 'unisex', shopOnly: true },
  { id: 'dragon_king', label: 'Armadura Soberano Dragão 🐉', genderHint: 'unisex', shopOnly: true },
];

export const SHOE_STYLE_OPTIONS: AvatarCatalogOption<AvatarShoeStyle>[] = [
  { id: 'sneakers', label: 'Tênis Chunky' },
  { id: 'high_tops', label: 'Cano Alto' },
  { id: 'boots', label: 'Bota Urbana' },
  { id: 'loafers', label: 'Mocassim' },
  { id: 'mary_jane', label: 'Sapatilha Clássica' },
  { id: 'sandals', label: 'Sandália Leve' },
  { id: 'barefoot', label: 'Pés Descalços' },
  { id: 'combat_boots', label: 'Coturno Tratorado' },
  { id: 'heels', label: 'Salto Elegante' },
  { id: 'slip_ons', label: 'Slip-On Casual' },
  { id: 'running_pro', label: 'Tênis Corrida Pro' },
  { id: 'oxfords', label: 'Sapato Social Oxford' },
];

export const ACCESSORY_OPTIONS: AvatarCatalogOption<AvatarAccessory>[] = [
  { id: 'none', label: 'Nenhum', genderHint: 'unisex' },
  { id: 'glasses', label: 'Óculos Retangular', genderHint: 'unisex' },
  { id: 'round_glasses', label: 'Óculos Redondo', genderHint: 'unisex' },
  { id: 'sunglasses', label: 'Óculos de Sol', genderHint: 'unisex' },
  { id: 'headphones', label: 'Headphone Foco', genderHint: 'unisex' },
  { id: 'headband', label: 'Faixa Esportiva', genderHint: 'unisex' },
  { id: 'cap', label: 'Boné Urbano', genderHint: 'male' },
  { id: 'beanie', label: 'Gorro Quentinho', genderHint: 'unisex' },
  { id: 'bow', label: 'Laço Grande', genderHint: 'female' },
  { id: 'flower', label: 'Flor Delicada', genderHint: 'female' },
  { id: 'crown', label: 'Coroa de Ápice', genderHint: 'unisex' },
  { id: 'cat_ears', label: 'Tiara Gatinho', genderHint: 'female' },
  { id: 'earrings', label: 'Brincos Brilho', genderHint: 'female' },
  { id: 'scarf', label: 'Cachecol Clássico', genderHint: 'unisex' },
  { id: 'watch', label: 'Relógio Smart', genderHint: 'male' },
  { id: 'monocle', label: 'Monóculo Dourado', genderHint: 'unisex' },
  { id: 'visor', label: 'Visor Futurista', genderHint: 'unisex' },
  { id: 'flower_crown', label: 'Coroa de Flores', genderHint: 'female' },
  { id: 'halo_ring', label: 'Auréola Dourada', genderHint: 'unisex' },
  { id: 'tiara', label: 'Tiara de Cristal', genderHint: 'female' },
  { id: 'cyber_wings_visor', label: 'Visor Laser Holográfico ⚡', genderHint: 'unisex', shopOnly: true },
  { id: 'golden_laurel', label: 'Coroa de Louros Imperador 👑', genderHint: 'unisex', shopOnly: true },
  { id: 'floating_crystals', label: 'Cristais Orbitais Flutuantes 💎', genderHint: 'unisex', shopOnly: true },
  { id: 'flame_crown', label: 'Coroa de Fogo Solar 🔥', genderHint: 'unisex', shopOnly: true },
  { id: 'neon_halo_headphones', label: 'Headset DJ Holográfico 🎧', genderHint: 'unisex', shopOnly: true },
  { id: 'king_scepter_badge', label: 'Insígnia & Ombreiras Reais 🛡️', genderHint: 'unisex', shopOnly: true },
  { id: 'ruptura_bracelet', label: 'Pulseira Metálica "R" Ruptura ⛓️', genderHint: 'unisex', shopOnly: true },
  { id: 'ruptura_necklace', label: 'Colar Pingente "R" Ruptura 🏅', genderHint: 'unisex', shopOnly: true },
];

export const SECONDARY_ACCESSORY_OPTIONS: AvatarCatalogOption<AvatarAccessory>[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'earrings', label: 'Brincos' },
  { id: 'watch', label: 'Relógio' },
  { id: 'scarf', label: 'Cachecol' },
  { id: 'bow', label: 'Laço' },
  { id: 'flower', label: 'Flor' },
  { id: 'glasses', label: 'Óculos' },
  { id: 'round_glasses', label: 'Redondo' },
  { id: 'sunglasses', label: 'Sol' },
  { id: 'headphones', label: 'Fones' },
  { id: 'monocle', label: 'Monóculo' },
  { id: 'visor', label: 'Visor' },
  { id: 'flower_crown', label: 'Coroa Flores' },
  { id: 'halo_ring', label: 'Auréola' },
  { id: 'tiara', label: 'Tiara' },
  { id: 'cyber_wings_visor', label: 'Visor Laser ⚡', shopOnly: true },
  { id: 'golden_laurel', label: 'Louros Ouro 👑', shopOnly: true },
  { id: 'floating_crystals', label: 'Cristais 💎', shopOnly: true },
  { id: 'flame_crown', label: 'Coroa Fogo 🔥', shopOnly: true },
  { id: 'neon_halo_headphones', label: 'Headset DJ 🎧', shopOnly: true },
  { id: 'king_scepter_badge', label: 'Ombreiras Reais 🛡️', shopOnly: true },
  { id: 'ruptura_bracelet', label: 'Pulseira "R" ⛓️', shopOnly: true },
  { id: 'ruptura_necklace', label: 'Colar "R" 🏅', shopOnly: true },
];

export const AURA_OPTIONS: AvatarCatalogOption<AvatarAura>[] = [
  { id: 'none', label: 'Sem Aura' },
  { id: 'dawn', label: 'Alvorada Azul' },
  { id: 'vital', label: 'Vitalidade Verde' },
  { id: 'master', label: 'Ouro Supremo' },
  { id: 'sakura', label: 'Pétalas Sakura' },
  { id: 'cosmos', label: 'Cosmos Violeta' },
  { id: 'phoenix', label: 'Chama Fênix' },
  { id: 'frost', label: 'Cristal Glacial' },
  { id: 'lightning', label: 'Raio Elétrico' },
  { id: 'rainbow', label: 'Prisma Arco-Íris' },
  { id: 'angel', label: 'Halo Celestial' },
  { id: 'galaxy', label: 'Galáxia Nebulosa' },
  { id: 'emerald_mist', label: 'Névoa Esmeralda' },
  { id: 'blood_moon', label: 'Lua Rubi' },
  { id: 'gold_sparks', label: 'Faíscas de Ouro' },
  { id: 'neon_cyber', label: 'Circuito Neon' },
  { id: 'supernova_gold', label: 'Supernova de Pepitas de Ouro ✨', shopOnly: true },
  { id: 'dragon_flame', label: 'Espiral de Fogo Dracônico 🔥', shopOnly: true },
  { id: 'quantum_portal', label: 'Portal Quântico Multidimensional 🌀', shopOnly: true },
  { id: 'crystal_prism', label: 'Tempestade de Cristais Estelares 💎', shopOnly: true },
  { id: 'thunder_god', label: 'Relâmpagos & Orbes de Plasma ⚡', shopOnly: true },
  { id: 'celestial_wings', label: 'Asas Celestiais & Plumas de Luz 🪽', shopOnly: true },
];

export const VEHICLE_OPTIONS: AvatarCatalogOption<AvatarVehicle>[] = [
  { id: 'none', label: 'Sem Veículo' },
  { id: 'skateboard', label: 'Skate Street Pro 🛹', shopOnly: true },
  { id: 'rollerblades', label: 'Patins Inline Neon 🛼', shopOnly: true },
  { id: 'scooter', label: 'Patinete Elétrico Turbo 🛴', shopOnly: true },
  { id: 'surfboard', label: 'Prancha de Surf Tropical 🏄', shopOnly: true },
  { id: 'hoverboard', label: 'Prancha Voadora Hoverboard ⚡', shopOnly: true },
  { id: 'skyboard', label: 'Skyboard Jato Cósmico 🚀', shopOnly: true },
  { id: 'flame_board', label: 'Prancha de Chamas Solares 🔥', shopOnly: true },
  { id: 'golden_cloud', label: 'Nuvem Voadora Dourada ☁️', shopOnly: true },
];

export const PET_OPTIONS: AvatarCatalogOption<AvatarPet>[] = [
  { id: 'none', label: 'Sem Pet' },
  { id: 'dog_golden', label: 'Dog Golden Retriever 🐶', shopOnly: true },
  { id: 'cat_mystic', label: 'Gatinho Místico Estelar 🐱', shopOnly: true },
  { id: 'dino_rex', label: 'Mini Dino T-Rex 🦖', shopOnly: true },
  { id: 'bird_phoenix', label: 'Pássaro Fênix Dourado 🦅', shopOnly: true },
  { id: 'panda_zen', label: 'Mini Panda Zen 🐼', shopOnly: true },
  { id: 'fox_spirit', label: 'Raposinha de Fogo 🦊', shopOnly: true },
  { id: 'dragon_baby', label: 'Bebê Dragão Esmeralda 🐉', shopOnly: true },
  { id: 'robo_buddy', label: 'Robôzinho Flutuante IA 🤖', shopOnly: true },
];

export function clampAvatarScale(scale?: number): number {
  if (typeof scale !== 'number' || !Number.isFinite(scale)) return 1;
  return Math.min(1.18, Math.max(0.82, Math.round(scale * 100) / 100));
}

export function mapExpressionToMouth(expr?: AvatarConfig['expression']): AvatarMouthStyle {
  if (expr === 'radiant') return 'big_grin';
  if (expr === 'determined') return 'smirk';
  if (expr === 'focused') return 'gentle';
  return 'smile';
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
function validHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
}
function validEnum<T extends string>(val: unknown, allowed: ReadonlyArray<{ id: T }>, fallback: T): T {
  return typeof val === 'string' && allowed.some((item) => item.id === val) ? (val as T) : fallback;
}

export function normalizeAvatarConfig(raw?: Partial<AvatarConfig> | null): AvatarConfig {
  const merged = { ...DEFAULT_AVATAR, ...(raw || {}) };
  const resolvedMouth = raw?.mouthStyle
    ? validEnum(raw.mouthStyle, MOUTH_STYLE_OPTIONS, DEFAULT_AVATAR.mouthStyle ?? 'smile')
    : raw?.expression
      ? mapExpressionToMouth(raw.expression)
      : (DEFAULT_AVATAR.mouthStyle ?? 'smile');
  const accessory = validEnum(merged.accessory, ACCESSORY_OPTIONS, 'none');
  const rawAccessory2 = validEnum(merged.accessory2, SECONDARY_ACCESSORY_OPTIONS, 'none');
  return {
    gender: merged.gender === 'female' ? 'female' : 'male',
    bodyType: validEnum(merged.bodyType, BODY_TYPE_OPTIONS, DEFAULT_AVATAR.bodyType),
    hairStyle: validEnum(merged.hairStyle, HAIR_STYLE_OPTIONS, DEFAULT_AVATAR.hairStyle),
    facialHair: validEnum(merged.facialHair, FACIAL_HAIR_OPTIONS, DEFAULT_AVATAR.facialHair),
    outfit: validEnum(merged.outfit, OUTFIT_STYLE_OPTIONS, DEFAULT_AVATAR.outfit),
    aura: validEnum(merged.aura, AURA_OPTIONS, DEFAULT_AVATAR.aura),
    expression:
      merged.expression === 'serene' ||
      merged.expression === 'focused' ||
      merged.expression === 'radiant' ||
      merged.expression === 'determined'
        ? merged.expression
        : DEFAULT_AVATAR.expression,
    avatarScale: clampAvatarScale(merged.avatarScale),
    skinTone: validHex(merged.skinTone, DEFAULT_AVATAR.skinTone),
    faceShape: validEnum(merged.faceShape, FACE_SHAPE_OPTIONS, 'round'),
    eyeStyle: validEnum(merged.eyeStyle, EYE_STYLE_OPTIONS, 'sparkle'),
    eyeColor: validHex(merged.eyeColor, '#1E293B'),
    eyebrowStyle: validEnum(merged.eyebrowStyle, EYEBROW_STYLE_OPTIONS, 'soft'),
    noseStyle: validEnum(merged.noseStyle, NOSE_STYLE_OPTIONS, 'button'),
    earStyle: validEnum(merged.earStyle, EAR_STYLE_OPTIONS, 'round'),
    mouthStyle: resolvedMouth,
    expressionLines: validEnum(merged.expressionLines, EXPRESSION_LINE_OPTIONS, 'blush'),
    hairColor: validHex(merged.hairColor, DEFAULT_AVATAR.hairColor),
    outfitColor: validHex(merged.outfitColor, DEFAULT_AVATAR.outfitColor),
    pantsColor: validHex(merged.pantsColor, '#1E293B'),
    shoeStyle: validEnum(merged.shoeStyle, SHOE_STYLE_OPTIONS, 'sneakers'),
    shoeColor: validHex(raw?.shoeColor, validHex(raw?.outfitColor, validHex(merged.shoeColor, '#D97706'))),
    accessory,
    accessoryColor: validHex(merged.accessoryColor, '#F59E0B'),
    accessory2: rawAccessory2 === accessory ? 'none' : rawAccessory2,
    accessory2Color: validHex(merged.accessory2Color, DEFAULT_AVATAR.accessory2Color ?? '#38BDF8'),
    vehicle: validEnum(merged.vehicle, VEHICLE_OPTIONS, 'none'),
    pet: validEnum(merged.pet, PET_OPTIONS, 'none'),
  };
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomizeAvatarConfig(genderOverride?: AvatarGender): AvatarConfig {
  const gender: AvatarGender = genderOverride ?? (Math.random() > 0.5 ? 'female' : 'male');
  const hairPool = HAIR_STYLE_OPTIONS.filter(
    (h) => !h.shopOnly && h.id !== 'bald' && (h.genderHint === 'unisex' || h.genderHint === gender)
  );
  const accPool = ACCESSORY_OPTIONS.filter(
    (a) => !a.shopOnly && a.id !== 'none' && (a.genderHint === 'unisex' || a.genderHint === gender)
  );
  const outfitPool = OUTFIT_STYLE_OPTIONS.filter(
    (o) => !o.shopOnly && (o.genderHint === 'unisex' || o.genderHint === gender)
  );
  const auraPool = AURA_OPTIONS.filter((a) => !a.shopOnly);

  const outfitColor = pickRandom(AVATAR_OUTFIT_COLORS).hex;
  const chosenAccessory = pickRandom(accPool).id;
  const secondaryPool = SECONDARY_ACCESSORY_OPTIONS.filter(
    (s) => !s.shopOnly && s.id !== 'none' && s.id !== chosenAccessory
  );
  return {
    gender,
    bodyType: pickRandom(BODY_TYPE_OPTIONS).id,
    avatarScale: Number((0.92 + Math.random() * 0.2).toFixed(2)),
    skinTone: pickRandom(AVATAR_SKIN_TONES).hex,
    faceShape: pickRandom(FACE_SHAPE_OPTIONS).id,
    eyeStyle: pickRandom(EYE_STYLE_OPTIONS).id,
    eyeColor: pickRandom(AVATAR_EYE_COLORS).hex,
    eyebrowStyle: pickRandom(EYEBROW_STYLE_OPTIONS).id,
    noseStyle: pickRandom(NOSE_STYLE_OPTIONS).id,
    earStyle: pickRandom(EAR_STYLE_OPTIONS).id,
    mouthStyle: pickRandom(MOUTH_STYLE_OPTIONS).id,
    expressionLines: pickRandom(EXPRESSION_LINE_OPTIONS).id,
    hairStyle: pickRandom(hairPool).id,
    hairColor: pickRandom(AVATAR_HAIR_COLORS).hex,
    facialHair:
      gender === 'male' && Math.random() > 0.55
        ? pickRandom(FACIAL_HAIR_OPTIONS.filter((f) => f.id !== 'none')).id
        : 'none',
    expression: 'radiant',
    outfit: pickRandom(outfitPool).id,
    outfitColor,
    pantsColor: pickRandom(AVATAR_PANTS_COLORS).hex,
    shoeStyle: pickRandom(SHOE_STYLE_OPTIONS.filter((s) => s.id !== 'barefoot')).id,
    shoeColor: Math.random() > 0.4 ? outfitColor : pickRandom(AVATAR_SHOE_COLORS).hex,
    accessory: chosenAccessory,
    accessoryColor: pickRandom(AVATAR_ACCESSORY_COLORS).hex,
    accessory2:
      Math.random() > 0.45 && secondaryPool.length > 0
        ? pickRandom(secondaryPool).id
        : 'none',
    accessory2Color: pickRandom(AVATAR_ACCESSORY_COLORS).hex,
    aura: pickRandom(auraPool).id,
    vehicle: 'none',
    pet: 'none',
  };
}
