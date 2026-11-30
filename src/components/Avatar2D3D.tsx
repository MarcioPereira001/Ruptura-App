import { memo, useEffect, useId, useRef } from 'react';
import type { AvatarAccessory, AvatarConfig } from '../types/miracle';
import { clampAvatarScale, normalizeAvatarConfig } from '../utils/avatarCatalog';

export type AvatarFocusPart =
  | 'full'
  | 'face_shape'
  | 'eyes'
  | 'eyebrows'
  | 'nose'
  | 'ears'
  | 'mouth'
  | 'expression_lines'
  | 'hair'
  | 'facial_hair'
  | 'body'
  | 'outfit'
  | 'shoes'
  | 'accessory'
  | 'accessory2'
  | 'aura'
  | 'vehicle'
  | 'pet';

export type AvatarMotionMode = 'auto' | 'none' | 'float' | 'climb' | 'celebrate' | 'hang';

export function getAvatarCollarRatio(avatarScale?: number): { xRatio: number; yRatio: number } {
  const raw = clampAvatarScale(avatarScale);
  const svgScale = 0.8 + ((raw - 0.82) / 0.36) * 0.3;
  // Ponta superior beliscada da camisa está em y = 118 antes do svgScale ancorado em (110, 263)
  const collarY = 263 - (263 - 118) * svgScale;
  return {
    xRatio: 0.5,
    yRatio: collarY / 280,
  };
}

export type AvatarPose =
  | 'idle'
  | 'victory'
  | 'hanging'
  | 'flex'
  | 'journal_call'
  | 'meditate'
  | 'authority'
  | 'visualize'
  | 'exercise_stretch'
  | 'exercise_jacks'
  | 'exercise_bodybuilder_front'
  | 'exercise_bodybuilder_back'
  | 'reading'
  | 'writing';

interface Avatar2D3DProps {
  config: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'tile';
  pose?: AvatarPose;
  motionMode?: AvatarMotionMode;
  moodOverride?: 'angry' | 'sad';
  divineGlow?: boolean;
  lowerBodySwingDeg?: number;
  focusPart?: AvatarFocusPart;
  className?: string;
}

const SIZE_PX: Record<NonNullable<Avatar2D3DProps['size']>, { w: number; h: number }> = {
  xs: { w: 36, h: 46 },
  sm: { w: 50, h: 64 },
  tile: { w: 68, h: 68 },
  md: { w: 94, h: 120 },
  lg: { w: 156, h: 198 },
  xl: { w: 230, h: 290 },
};

function darkenHex(hex: string, amount = 0.28): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#1f2937';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function lightenHex(hex: string, amount = 0.22): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#f3f4f6';
  const r = Math.min(
    255,
    Math.round(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * amount)
  );
  const g = Math.min(
    255,
    Math.round(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * amount)
  );
  const b = Math.min(
    255,
    Math.round(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * amount)
  );
  return `rgb(${r}, ${g}, ${b})`;
}

function getFocusViewBox(focusPart: AvatarFocusPart, cfg: AvatarConfig): string {
  switch (focusPart) {
    case 'face_shape':
      return '58 34 104 98';
    case 'eyes':
      return '72 55 76 42';
    case 'eyebrows':
      return '72 48 76 38';
    case 'nose':
      return '88 66 44 36';
    case 'ears':
      return '50 52 120 62';
    case 'mouth':
      return '82 80 56 36';
    case 'expression_lines':
      return '68 62 84 52';
    case 'hair':
      return '44 10 132 126';
    case 'facial_hair':
      return '64 72 92 56';
    case 'body':
      return '46 106 128 156';
    case 'outfit':
      return '48 112 124 110';
    case 'shoes':
      return '62 224 96 46';
    case 'accessory': {
      if (cfg.accessory === 'watch' || cfg.accessory === 'ruptura_bracelet') return '48 152 68 62';
      if (cfg.accessory === 'scarf' || cfg.accessory === 'ruptura_necklace') return '72 104 76 58';
      if (cfg.accessory === 'king_scepter_badge') return '44 104 132 64';
      if (cfg.accessory === 'floating_crystals' || cfg.accessory === 'halo_ring') return '48 0 124 114';
      return '48 16 124 114';
    }
    case 'accessory2': {
      if (cfg.accessory2 === 'watch' || cfg.accessory2 === 'ruptura_bracelet') return '48 152 68 62';
      if (cfg.accessory2 === 'scarf' || cfg.accessory2 === 'ruptura_necklace') return '72 104 76 58';
      if (cfg.accessory2 === 'king_scepter_badge') return '44 104 132 64';
      if (cfg.accessory2 === 'floating_crystals' || cfg.accessory2 === 'halo_ring') return '48 0 124 114';
      return '48 16 124 114';
    }
    case 'aura':
      return '8 10 204 260';
    case 'vehicle':
      return '34 218 152 56';
    case 'pet': {
      if (cfg.pet === 'robo_buddy' || cfg.pet === 'bird_phoenix') {
        return '124 118 96 76';
      }
      return '124 188 96 84';
    }
    default:
      return '0 0 220 280';
  }
}

const Avatar2D3DInner = ({
  config: rawConfig,
  size = 'lg',
  pose = 'idle',
  motionMode = 'auto',
  moodOverride,
  divineGlow = false,
  lowerBodySwingDeg = 0,
  focusPart = 'full',
  className = '',
}: Avatar2D3DProps) => {
  const uid = useId().replace(/:/g, '');
  const config = normalizeAvatarConfig(rawConfig);
  const dims = SIZE_PX[size];
  const isTile = focusPart !== 'full';
  const isFemale = config.gender === 'female';
  const isHanging = pose === 'hanging' && !isTile;
  const isVictory = pose === 'victory' && !isTile;
  const isFlex = (pose === 'flex' || pose === 'exercise_bodybuilder_front') && !isTile;
  const isBodyBack = pose === 'exercise_bodybuilder_back' && !isTile;
  const isMeditate = pose === 'meditate' && !isTile;
  const isAuthority = pose === 'authority' && !isTile;
  const isVisualize = pose === 'visualize' && !isTile;
  const isStretch = pose === 'exercise_stretch' && !isTile;
  const isJacks = pose === 'exercise_jacks' && !isTile;
  const isReading = pose === 'reading' && !isTile;
  const isWriting = pose === 'writing' && !isTile;
  const isSeatedPose = isMeditate || isReading;
  const isEyesClosedPose = isMeditate || isVisualize;
  const isJournalCall = pose === 'journal_call' && !isTile;
  const isAngry = moodOverride === 'angry' && !isTile;
  const isSad = moodOverride === 'sad' && !isTile;

  const resolvedMotion =
    isTile || motionMode === 'none'
      ? 'none'
      : isHanging
        ? motionMode === 'auto'
          ? 'hang'
          : motionMode
        : motionMode === 'auto'
          ? isVictory || size === 'md' || size === 'lg' || size === 'xl'
            ? 'float'
            : 'none'
          : motionMode;

  const bodyMotionClass =
    resolvedMotion === 'celebrate'
      ? 'avatar-anim-celebrate'
      : resolvedMotion === 'climb'
        ? 'avatar-anim-climb'
        : resolvedMotion === 'hang'
          ? 'avatar-anim-hang'
          : resolvedMotion === 'float'
            ? 'avatar-anim-float'
            : undefined;

  // Map user avatarScale (0.82..1.18) smoothly into SVG height range (0.80..1.10) anchored at feet (110, 263)
  const rawScale = config.avatarScale ?? 1;
  const svgScale = isTile ? 1 : 0.8 + ((rawScale - 0.82) / 0.36) * 0.3;

  const skinBase = config.skinTone || '#F5D0B5';
  const skinLight = lightenHex(skinBase, 0.34);
  const skinMidShadow = darkenHex(skinBase, 0.12);
  const skinDark = darkenHex(skinBase, 0.32);

  const outfitBase = config.outfitColor || '#D97706';
  const outfitLight = lightenHex(outfitBase, 0.32);
  const outfitDark = darkenHex(outfitBase, 0.4);

  const pantsBase = config.pantsColor || '#1E293B';
  const pantsLight = lightenHex(pantsBase, 0.26);
  const pantsDark = darkenHex(pantsBase, 0.4);

  const shoeBase = config.shoeColor || outfitBase;
  const shoeLight = lightenHex(shoeBase, 0.28);
  const shoeDark = darkenHex(shoeBase, 0.36);

  const hairBase = config.hairColor || '#1E293B';
  const hairSpec = lightenHex(hairBase, 0.52);
  const hairLight = lightenHex(hairBase, 0.26);
  const hairDark = darkenHex(hairBase, 0.38);
  const hairDeep = darkenHex(hairBase, 0.54);

  const eyeIris = config.eyeColor || '#1E293B';
  const eyeIrisDark = darkenHex(eyeIris, 0.42);
  const eyeIrisLight = lightenHex(eyeIris, 0.36);
  const acc1Color = config.accessoryColor || '#F59E0B';
  const acc1Dark = darkenHex(acc1Color, 0.32);
  const acc2Color = config.accessory2Color || '#EC4899';
  const acc2Dark = darkenHex(acc2Color, 0.32);

  // Cute torso proportions from bodyType & gender
  const baseShoulder =
    config.bodyType === 'broad'
      ? 60
      : config.bodyType === 'athletic'
        ? 53
        : config.bodyType === 'executive'
          ? 50
          : config.bodyType === 'curvy'
            ? 47
            : config.bodyType === 'petite'
              ? 40
              : 44;

  const torsoWidth = isFemale ? Math.max(38, baseShoulder - 5) : baseShoulder;
  const waistWidth =
    config.bodyType === 'curvy'
      ? Math.max(36, torsoWidth - 10)
      : isFemale
        ? Math.max(34, torsoWidth - 8)
        : config.bodyType === 'broad'
          ? 52
          : Math.max(36, torsoWidth - 6);
  const hipWidth =
    config.bodyType === 'curvy'
      ? waistWidth + 14
      : isFemale
        ? waistWidth + 8
        : waistWidth;

  const cx = 110;
  const shoulderL = cx - torsoWidth / 2;
  const shoulderR = cx + torsoWidth / 2;
  const waistL = cx - waistWidth / 2;
  const waistR = cx + waistWidth / 2;
  const hipL = cx - hipWidth / 2;
  const hipR = cx + hipWidth / 2;

  const auraMeta = (() => {
    switch (config.aura) {
      case 'master':
        return { primary: '#f59e0b', secondary: '#fef08a' };
      case 'vital':
        return { primary: '#10b981', secondary: '#6ee7b7' };
      case 'dawn':
        return { primary: '#38bdf8', secondary: '#bae6fd' };
      case 'sakura':
        return { primary: '#f472b6', secondary: '#fbcfe8' };
      case 'cosmos':
        return { primary: '#8b5cf6', secondary: '#c4b5fd' };
      case 'phoenix':
        return { primary: '#f97316', secondary: '#fde047' };
      case 'frost':
        return { primary: '#06b6d4', secondary: '#e0f2fe' };
      case 'lightning':
        return { primary: '#eab308', secondary: '#38bdf8' };
      case 'rainbow':
        return { primary: '#ec4899', secondary: '#38bdf8' };
      case 'angel':
        return { primary: '#fbbf24', secondary: '#ffffff' };
      case 'galaxy':
        return { primary: '#6366f1', secondary: '#e879f9' };
      case 'emerald_mist':
        return { primary: '#059669', secondary: '#6ee7b7' };
      case 'blood_moon':
        return { primary: '#dc2626', secondary: '#fca5a5' };
      case 'gold_sparks':
        return { primary: '#d97706', secondary: '#fef08a' };
      case 'neon_cyber':
        return { primary: '#06b6d4', secondary: '#f43f5e' };
      case 'supernova_gold':
        return { primary: '#f59e0b', secondary: '#fef08a' };
      case 'dragon_flame':
        return { primary: '#dc2626', secondary: '#fb923c' };
      case 'quantum_portal':
        return { primary: '#06b6d4', secondary: '#a855f7' };
      case 'crystal_prism':
        return { primary: '#38bdf8', secondary: '#f0f9ff' };
      case 'thunder_god':
        return { primary: '#eab308', secondary: '#38bdf8' };
      case 'celestial_wings':
        return { primary: '#fbbf24', secondary: '#ffffff' };
      default:
        return null;
    }
  })();

  const facePath = (() => {
    switch (config.faceShape) {
      case 'chubby':
        return 'M 71 75 C 71 42, 149 42, 149 75 C 151 102, 134 117, 110 117 C 86 117, 69 102, 71 75 Z';
      case 'oval':
        return 'M 76 74 C 76 41, 144 41, 144 74 C 144 99, 129 116, 110 117 C 91 116, 76 99, 76 74 Z';
      case 'heart':
        return 'M 73 71 C 73 41, 147 41, 147 71 C 147 93, 127 113, 110 117 C 93 113, 73 93, 73 71 Z';
      case 'square':
        return 'M 74 73 C 74 42, 146 42, 146 73 L 144 98 C 143 110, 128 115, 110 115 C 92 115, 77 110, 76 98 Z';
      case 'diamond':
        return 'M 76 74 C 75 42, 145 42, 144 74 C 148 86, 129 112, 110 117 C 91 112, 72 86, 76 74 Z';
      case 'long':
        return 'M 78 72 C 78 39, 142 39, 142 72 C 142 103, 128 119, 110 120 C 92 119, 78 103, 78 72 Z';
      case 'soft_square':
        return 'M 73 73 C 73 42, 147 42, 147 73 C 147 100, 138 114, 110 115 C 82 114, 73 100, 73 73 Z';
      case 'sculpted':
        return 'M 75 73 C 75 42, 145 42, 145 73 L 142 93 C 138 106, 124 115, 110 117 C 96 115, 82 106, 78 93 Z';
      case 'pear':
        return 'M 77 72 C 77 43, 143 43, 143 72 C 150 96, 137 116, 110 116 C 83 116, 70 96, 77 72 Z';
      case 'triangle':
        return 'M 72 68 C 72 41, 148 41, 148 68 C 144 92, 126 113, 110 117 C 94 113, 76 92, 72 68 Z';
      case 'round':
      default:
        return 'M 73 75 C 73 42, 147 42, 147 75 C 147 101, 132 115, 110 116 C 88 115, 73 101, 73 75 Z';
    }
  })();

  const renderAccessoryLayer = (acc: AvatarAccessory | undefined, color: string, dark: string) => {
    if (!acc || acc === 'none') return null;

    switch (acc) {
      case 'glasses':
        return (
          <g stroke={color} strokeWidth="2.4" fill="rgba(255,255,255,0.16)">
            <rect x="83" y="68" width="22" height="16" rx="5.5" />
            <rect x="115" y="68" width="22" height="16" rx="5.5" />
            <line x1="105" y1="75" x2="115" y2="75" />
            <line x1="74" y1="74" x2="83" y2="74" />
            <line x1="137" y1="74" x2="146" y2="74" />
          </g>
        );
      case 'round_glasses':
        return (
          <g stroke={color} strokeWidth="2.2" fill="rgba(255,255,255,0.16)">
            <circle cx="95" cy="76" r="10.5" />
            <circle cx="125" cy="76" r="10.5" />
            <path d="M 105.5 76 Q 110 73 114.5 76" fill="none" />
            <line x1="74" y1="75" x2="84.5" y2="75" />
            <line x1="135.5" y1="75" x2="146" y2="75" />
          </g>
        );
      case 'sunglasses':
        return (
          <g>
            <rect x="82" y="67.5" width="24" height="16" rx="6" fill={dark} stroke={color} strokeWidth="2" />
            <rect x="114" y="67.5" width="24" height="16" rx="6" fill={dark} stroke={color} strokeWidth="2" />
            <line x1="106" y1="73" x2="114" y2="73" stroke={color} strokeWidth="2.4" />
            <line x1="87" y1="71" x2="94" y2="79" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" />
            <line x1="119" y1="71" x2="126" y2="79" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'headphones':
        return (
          <g>
            <path d="M 70 76 C 70 30, 150 30, 150 76" fill="none" stroke={dark} strokeWidth="4.8" />
            <rect x="64" y="66" width="10" height="24" rx="5" fill={color} stroke="#0f172a" strokeWidth="1.4" />
            <rect x="146" y="66" width="10" height="24" rx="5" fill={color} stroke="#0f172a" strokeWidth="1.4" />
          </g>
        );
      case 'headband':
        return (
          <path
            d="M 73 53 Q 110 47 147 53 L 147 60 Q 110 54 73 60 Z"
            fill={color}
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="1.2"
          />
        );
      case 'bow':
        return (
          <g transform="translate(133, 40) rotate(-14)">
            <path d="M 0 0 L -13 -8 Q -16 0 -13 8 Z" fill={color} stroke={dark} strokeWidth="1.2" />
            <path d="M 0 0 L 13 -8 Q 16 0 13 8 Z" fill={color} stroke={dark} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="4" fill={lightenHex(color, 0.25)} stroke={dark} strokeWidth="1" />
          </g>
        );
      case 'flower':
        return (
          <g transform="translate(138, 49)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-6"
                rx="4.5"
                ry="5.5"
                fill={color}
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="3.8" fill="#fef08a" stroke={dark} strokeWidth="0.9" />
          </g>
        );
      case 'crown':
        return (
          <g transform="translate(110, 32)">
            <path
              d="M -18 8 L -21 -8 L -9 0 L 0 -13 L 9 0 L 21 -8 L 18 8 Z"
              fill={color}
              stroke={dark}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="-2" r="2.3" fill="#ffffff" />
            <circle cx="-11" cy="2" r="1.8" fill="#ffffff" opacity="0.85" />
            <circle cx="11" cy="2" r="1.8" fill="#ffffff" opacity="0.85" />
          </g>
        );
      case 'cat_ears':
        return (
          <g>
            <path d="M 74 44 C 74 34, 146 34, 146 44" fill="none" stroke={dark} strokeWidth="3" />
            <path d="M 75 43 L 69 20 L 92 35 Z" fill={color} stroke={dark} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M 77 40 L 74 26 L 87 35 Z" fill="#fda4af" />
            <path d="M 145 43 L 151 20 L 128 35 Z" fill={color} stroke={dark} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M 143 40 L 146 26 L 133 35 Z" fill="#fda4af" />
          </g>
        );
      case 'cap':
        return (
          <g>
            <path d="M 71 54 C 71 25, 149 25, 149 54 Z" fill={color} stroke={dark} strokeWidth="1.5" />
            <path d="M 71 53 Q 116 46 164 56 Q 134 61 71 55 Z" fill={dark} />
            <circle cx="110" cy="30" r="3" fill={lightenHex(color, 0.35)} />
          </g>
        );
      case 'beanie':
        return (
          <g>
            <path d="M 70 55 C 70 24, 150 24, 150 55 Z" fill={color} />
            <circle cx="110" cy="24" r="7" fill={lightenHex(color, 0.25)} />
            <rect x="68" y="48" width="84" height="12" rx="6" fill={dark} />
          </g>
        );
      case 'earrings':
        return (
          <g>
            <circle cx="71" cy="89" r="3.4" fill={color} stroke={dark} strokeWidth="1" />
            <circle cx="149" cy="89" r="3.4" fill={color} stroke={dark} strokeWidth="1" />
          </g>
        );
      case 'scarf':
        return (
          <g>
            <path
              d="M 88 112 Q 110 123 132 112 C 136 121, 134 128, 128 130 Q 110 135 92 130 C 86 128, 84 121, 88 112 Z"
              fill={color}
              stroke={dark}
              strokeWidth="1.2"
            />
            <path d="M 116 126 L 127 126 L 130 156 Q 121 160 115 154 Z" fill={dark} />
          </g>
        );
      case 'watch':
        return isHanging ? (
          <rect
            x={shoulderL - 16}
            y="186"
            width="12"
            height="6.2"
            rx="2.5"
            fill={color}
            stroke="#0f172a"
            strokeWidth="1"
            transform={`rotate(12 ${shoulderL - 10} 189)`}
          />
        ) : isFlex ? (
          <rect
            x={shoulderL - 27}
            y="102"
            width="12"
            height="5.8"
            rx="2.4"
            fill={color}
            stroke="#0f172a"
            strokeWidth="1"
            transform={`rotate(-18 ${shoulderL - 21} 105)`}
          />
        ) : isVictory ? (
          <rect
            x={shoulderL - 15}
            y="167"
            width="13"
            height="6.5"
            rx="2.5"
            fill={color}
            stroke="#0f172a"
            strokeWidth="1"
          />
        ) : (
          <rect
            x={shoulderL - 8}
            y="179"
            width="13"
            height="6.5"
            rx="2.5"
            fill={color}
            stroke="#0f172a"
            strokeWidth="1"
          />
        );
      case 'monocle':
        return (
          <g>
            <circle cx="124" cy="76" r="10" fill="rgba(255,255,255,0.18)" stroke={color} strokeWidth="2.2" />
            <path d="M 134 78 Q 138 98 130 116" fill="none" stroke={color} strokeWidth="1.2" strokeDasharray="2 2" />
          </g>
        );
      case 'visor':
        return (
          <g>
            <path d="M 79 68 Q 110 64 141 68 L 138 83 Q 110 86 82 83 Z" fill={color} fillOpacity="0.65" stroke={dark} strokeWidth="1.6" />
            <path d="M 86 72 L 134 72" stroke="#ffffff" strokeWidth="1.6" opacity="0.6" strokeLinecap="round" />
          </g>
        );
      case 'flower_crown':
        return (
          <g>
            <path d="M 76 47 Q 110 38 144 47" fill="none" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" />
            {[84, 97, 110, 123, 136].map((fx, i) => (
              <g key={fx} transform={`translate(${fx}, ${i === 2 ? 41 : i === 1 || i === 3 ? 43 : 46})`}>
                <circle cx="0" cy="-3" r="3" fill={i % 2 === 0 ? color : '#f472b6'} />
                <circle cx="3" cy="1" r="3" fill={i % 2 === 0 ? color : '#f472b6'} />
                <circle cx="-3" cy="1" r="3" fill={i % 2 === 0 ? color : '#f472b6'} />
                <circle cx="0" cy="0" r="2.2" fill="#fde047" />
              </g>
            ))}
          </g>
        );
      case 'halo_ring':
        return (
          <g>
            <ellipse cx="110" cy="21" rx="22" ry="5" fill="none" stroke={color} strokeWidth="3.2" />
            <ellipse cx="110" cy="21" rx="22" ry="5" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.85" />
          </g>
        );
      case 'tiara':
        return (
          <g>
            <path d="M 86 46 Q 110 34 134 46 L 128 36 L 118 42 L 110 29 L 102 42 L 92 36 Z" fill={color} stroke={dark} strokeWidth="1" />
            <circle cx="110" cy="36" r="2.6" fill="#e0f2fe" />
            <circle cx="98" cy="41" r="1.8" fill="#ffffff" />
            <circle cx="122" cy="41" r="1.8" fill="#ffffff" />
          </g>
        );
      case 'cyber_wings_visor':
        return (
          <g>
            <path d="M 66 64 L 80 70 L 76 80 Z" fill="#38bdf8" opacity="0.85" />
            <path d="M 154 64 L 140 70 L 144 80 Z" fill="#38bdf8" opacity="0.85" />
            <path
              d="M 76 67 Q 110 61 144 67 L 140 83 Q 110 88 80 83 Z"
              fill={color}
              fillOpacity="0.72"
              stroke="#e0f2fe"
              strokeWidth="1.6"
            />
            <path d="M 84 72 L 136 72" stroke="#ffffff" strokeWidth="2" opacity="0.85" strokeLinecap="round" />
            <circle cx="92" cy="76" r="2" fill="#fde047" />
            <circle cx="128" cy="76" r="2" fill="#fde047" />
          </g>
        );
      case 'golden_laurel':
        return (
          <g fill={color} stroke={dark} strokeWidth="0.9">
            <path d="M 74 58 C 70 46, 78 36, 92 34 C 84 42, 80 50, 78 58 Z" />
            <path d="M 146 58 C 150 46, 142 36, 128 34 C 136 42, 140 50, 142 58 Z" />
            <ellipse cx="82" cy="46" rx="5" ry="2.4" transform="rotate(-35 82 46)" fill={lightenHex(color, 0.25)} />
            <ellipse cx="92" cy="39" rx="5" ry="2.4" transform="rotate(-20 92 39)" fill={lightenHex(color, 0.25)} />
            <ellipse cx="138" cy="46" rx="5" ry="2.4" transform="rotate(35 138 46)" fill={lightenHex(color, 0.25)} />
            <ellipse cx="128" cy="39" rx="5" ry="2.4" transform="rotate(20 128 39)" fill={lightenHex(color, 0.25)} />
            <circle cx="110" cy="34" r="3.8" fill="#fef08a" stroke={dark} strokeWidth="1.1">
              <animate attributeName="r" values="3.4;4.6;3.4" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <path d="M 110 22 L 111.5 27 L 116 28.5 L 111.5 30 L 110 35 L 108.5 30 L 104 28.5 L 108.5 27 Z" fill="#fef08a" stroke="none">
              <animate attributeName="opacity" values="0.45;1;0.45" dur="1.6s" repeatCount="indefinite" />
            </path>
          </g>
        );
      case 'floating_crystals':
        return (
          <g>
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 0,-4.5; 0,0"
                dur="2.1s"
                repeatCount="indefinite"
              />
              <polygon points="64,34 70,22 76,34 70,44" fill={color} stroke="#e0f2fe" strokeWidth="1.3" />
              <polygon points="110,16 116,4 122,16 116,26" fill={lightenHex(color, 0.2)} stroke="#f3e8ff" strokeWidth="1.3" transform="translate(-6,0)" />
              <polygon points="144,34 150,22 156,34 150,44" fill={dark} stroke="#fef08a" strokeWidth="1.3" />
              <circle cx="70" cy="33" r="2.2" fill="#ffffff" />
              <circle cx="110" cy="15" r="2.5" fill="#ffffff" />
              <circle cx="150" cy="33" r="2.2" fill="#ffffff" />
              <ellipse cx="110" cy="26" rx="46" ry="7" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 4" opacity="0.7" />
            </g>
          </g>
        );
      case 'flame_crown':
        return (
          <g transform="translate(110, 31)">
            <ellipse cx="0" cy="-2" rx="28" ry="12" fill="#f97316" opacity="0.28">
              <animate attributeName="rx" values="25;31;25" dur="1.4s" repeatCount="indefinite" />
            </ellipse>
            <path
              d="M -22 10 L -25 -10 L -13 -1 L -7 -16 L 0 -3 L 7 -18 L 13 -1 L 25 -10 L 22 10 Z"
              fill={color}
              stroke="#fde047"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M -14 8 L -12 -5 L -4 2 L 0 -10 L 4 2 L 12 -5 L 14 8 Z"
              fill="#fde047"
            />
            <circle cx="0" cy="3" r="3.2" fill="#ffffff">
              <animate attributeName="r" values="2.5;3.8;2.5" dur="1.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="-18" cy="-12" r="2" fill="#fef08a">
              <animate attributeName="cy" values="-10;-18;-10" dur="1.3s" repeatCount="indefinite" />
            </circle>
            <circle cx="18" cy="-12" r="2" fill="#fef08a">
              <animate attributeName="cy" values="-18;-10;-18" dur="1.3s" repeatCount="indefinite" />
            </circle>
          </g>
        );
      case 'neon_halo_headphones':
        return (
          <g>
            <path d="M 68 76 C 68 26, 152 26, 152 76" fill="none" stroke={color} strokeWidth="5.2" />
            <path d="M 70 74 C 70 29, 150 29, 150 74" fill="none" stroke={lightenHex(color, 0.35)} strokeWidth="1.6" />
            <rect x="61" y="64" width="12" height="26" rx="6" fill={dark} stroke="#38bdf8" strokeWidth="1.8" />
            <rect x="147" y="64" width="12" height="26" rx="6" fill={dark} stroke="#38bdf8" strokeWidth="1.8" />
            <circle cx="67" cy="77" r="3" fill={color}>
              <animate attributeName="r" values="2.4;4;2.4" dur="1.1s" repeatCount="indefinite" />
            </circle>
            <circle cx="153" cy="77" r="3" fill={color}>
              <animate attributeName="r" values="2.4;4;2.4" dur="1.1s" repeatCount="indefinite" />
            </circle>
            {/* Animated Equalizer Sound Waves */}
            <path d="M 55 69 Q 50 77 55 85" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.2s" repeatCount="indefinite" />
            </path>
            <path d="M 165 69 Q 170 77 165 85" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.25;0.95;0.25" dur="1.2s" repeatCount="indefinite" />
            </path>
          </g>
        );
      case 'king_scepter_badge':
        return (
          <g>
            {/* Golden Royal Pauldrons on Shoulders */}
            <path d={`M ${shoulderL - 10} 129 Q ${shoulderL + 2} 112 ${shoulderL + 13} 126 Z`} fill={color} stroke="#fef08a" strokeWidth="1.6" />
            <path d={`M ${shoulderR + 10} 129 Q ${shoulderR - 2} 112 ${shoulderR - 13} 126 Z`} fill={color} stroke="#fef08a" strokeWidth="1.6" />
            {/* Ruby Star Medallion on Chest with Pulse */}
            <circle cx="110" cy="138" r="8.5" fill="#fde047" opacity="0.32">
              <animate attributeName="r" values="7;11;7" dur="1.6s" repeatCount="indefinite" />
            </circle>
            <circle cx="110" cy="138" r="6.8" fill={color} stroke={dark} strokeWidth="1.4" />
            <circle cx="110" cy="138" r="3.6" fill="#e11d48" />
            <circle cx="109" cy="137" r="1.2" fill="#ffffff" />
          </g>
        );
      case 'ruptura_bracelet': {
        // Encaixe anatômico preciso no pulso esquerdo acompanhando o ângulo do antebraço em cada pose
        const bx = isHanging
          ? shoulderL - 7.5
          : isFlex
            ? shoulderL - 23.5
            : isVictory
              ? shoulderL - 7.5
              : shoulderL - 0.5;
        const by = isHanging ? 188 : isFlex ? 105 : isVictory ? 170 : 181;
        const wristAngle = isHanging ? 16 : isFlex ? 18 : isVictory ? 20 : -8;
        const pendantFill = color || '#f59e0b';
        return (
          <g transform={`translate(${bx}, ${by}) rotate(${wristAngle})`}>
            {/* Sombra anatômica sobre a pele do pulso */}
            <ellipse cx="0" cy="2.6" rx="7.6" ry="2.2" fill="rgba(15,23,42,0.42)" />

            {/* Pulseira Metálica Articulada (Elos Prata/Titânio 3D envoltos no braço) */}
            <path
              d="M -7.6 -1.4 Q 0 -3.4 7.6 -1.4 L 7.2 2.5 Q 0 4.2 -7.2 2.5 Z"
              fill="#cbd5e1"
              stroke="#334155"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            {/* Faixa interna cromada de alto brilho */}
            <path
              d="M -6.4 -0.6 Q 0 -2.2 6.4 -0.6 L 6.1 1.4 Q 0 2.8 -6.1 1.4 Z"
              fill="#f8fafc"
              opacity="0.92"
            />
            {/* Divisórias de elos metálicos detalhados */}
            <line x1="-4.2" y1="-2.1" x2="-4" y2="2.6" stroke="#64748b" strokeWidth="0.7" />
            <line x1="-1.4" y1="-2.4" x2="-1.4" y2="2.9" stroke="#64748b" strokeWidth="0.7" />
            <line x1="1.4" y1="-2.4" x2="1.4" y2="2.9" stroke="#64748b" strokeWidth="0.7" />
            <line x1="4.2" y1="-2.1" x2="4" y2="2.6" stroke="#64748b" strokeWidth="0.7" />
            {/* Friso dourado central da pulseira */}
            <path
              d="M -6.6 0.4 Q 0 1.8 6.6 0.4"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.05"
              strokeLinecap="round"
            />
            {/* Brilho especular superior */}
            <path
              d="M -5.2 -1.2 Q 0 -2.5 5.2 -1.2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.9"
              strokeLinecap="round"
            />

            {/* Argola de conexão + Pingente Medalhão "R" pendente sempre alinhado pela gravidade */}
            <g transform={`rotate(${-wristAngle} 0 2.6)`}>
              <ellipse
                cx="0"
                cy="4.4"
                rx="1.6"
                ry="2.2"
                fill="none"
                stroke="#fde047"
                strokeWidth="1.15"
              />
              {/* Halo dourado suave pulsando */}
              <circle cx="0" cy="10.2" r="6.4" fill="#fde047" opacity="0.26">
                <animate attributeName="r" values="5.4;7.6;5.4" dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.18;0.34;0.18" dur="2s" repeatCount="indefinite" />
              </circle>
              {/* Aro externo biselado do medalhão */}
              <circle
                cx="0"
                cy="10.2"
                r="5.6"
                fill="#78350f"
                stroke="#fef08a"
                strokeWidth="1.35"
              />
              {/* Face dourada polida */}
              <circle cx="0" cy="10.2" r="4.6" fill={pendantFill} stroke="#fde68a" strokeWidth="0.6" />
              {/* Reflexo diagonal de joia */}
              <path d="M -3.2 7.8 Q -1.2 6.2 1.6 7.0" fill="none" stroke="#ffffff" strokeWidth="0.9" opacity="0.85" strokeLinecap="round" />
              {/* Monograma "R" em alto relevo */}
              <text
                x="0"
                y="12.7"
                textAnchor="middle"
                fontSize="7.2"
                fontWeight="900"
                fill="#0f172a"
                fontFamily="sans-serif"
              >
                R
              </text>
              {/* Estrelinha de brilho metálico */}
              <path
                d="M 4.5 6.3 L 5.1 7.6 L 6.4 8.2 L 5.1 8.8 L 4.5 10.1 L 3.9 8.8 L 2.6 8.2 L 3.9 7.6 Z"
                fill="#ffffff"
              >
                <animate attributeName="opacity" values="0.25;1;0.25" dur="1.6s" repeatCount="indefinite" />
              </path>
            </g>
          </g>
        );
      }
      case 'ruptura_necklace': {
        const pendantFill = color || '#f59e0b';
        return (
          <g>
            {/* Sombra suave da corrente no pescoço/colo */}
            <path
              d="M 94 116 C 98 128, 104 134, 110 135 C 116 134, 122 128, 126 116"
              fill="none"
              stroke="rgba(15,23,42,0.42)"
              strokeWidth="3.6"
              strokeLinecap="round"
              transform="translate(0, 1.3)"
            />
            {/* Corrente Metálica Prata/Ouro Branco com caimento anatômico em V suave */}
            <path
              d="M 94 115.5 C 98 127.5, 104 133.5, 110 134.5 C 116 133.5, 122 127.5, 126 115.5"
              fill="none"
              stroke="#475569"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M 94 115.5 C 98 127.5, 104 133.5, 110 134.5 C 116 133.5, 122 127.5, 126 115.5"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Textura de elos finos dourados entrelaçados */}
            <path
              d="M 95 116.5 C 99 127.5, 104.5 133, 110 134 C 115.5 133, 121 127.5, 125 116.5"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.2"
              strokeDasharray="1.8 2.2"
              strokeLinecap="round"
            />
            {/* Brilho especular na corrente */}
            <path
              d="M 96 118 C 99 125, 103 129, 107 132"
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.85"
              opacity="0.85"
              strokeLinecap="round"
            />

            {/* Argola / Bail cravejado que segura o pingente */}
            <path
              d="M 108.2 133.2 L 111.8 133.2 L 111.1 137.4 L 108.9 137.4 Z"
              fill="#f8fafc"
              stroke="#64748b"
              strokeWidth="0.8"
            />
            <circle cx="110" cy="135.2" r="0.9" fill="#fde047" />

            {/* Halo radiante atrás do medalhão */}
            <circle cx="110" cy="142.8" r="9.8" fill="#fde047" opacity="0.28">
              <animate attributeName="r" values="8.4;11.8;8.4" dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.18;0.36;0.18" dur="1.8s" repeatCount="indefinite" />
            </circle>

            {/* Medalhão "R" em formato escudo circular de joalheria com dupla borda */}
            <circle
              cx="110"
              cy="142.8"
              r="7.4"
              fill="#78350f"
              stroke="#fef08a"
              strokeWidth="1.4"
            />
            <circle
              cx="110"
              cy="142.8"
              r="6.2"
              fill={pendantFill}
              stroke="#fde68a"
              strokeWidth="0.75"
            />
            {/* Aro interno gravado */}
            <circle
              cx="110"
              cy="142.8"
              r="5.1"
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="0.6"
              strokeDasharray="1.4 1.2"
            />
            {/* Brilho diagonal polido */}
            <path
              d="M 105.6 139.6 Q 108.5 137.4 112.4 138.4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.05"
              opacity="0.85"
              strokeLinecap="round"
            />
            {/* Letra "R" central em destaque */}
            <text
              x="110"
              y="146.1"
              textAnchor="middle"
              fontSize="9.4"
              fontWeight="900"
              fill="#0f172a"
              fontFamily="sans-serif"
            >
              R
            </text>
            {/* Estrela de brilho animado na borda do pingente */}
            <path
              d="M 116.8 135.2 L 117.7 137.4 L 119.9 138.3 L 117.7 139.2 L 116.8 141.4 L 115.9 139.2 L 113.7 138.3 L 115.9 137.4 Z"
              fill="#ffffff"
            >
              <animate attributeName="opacity" values="0.3;1;0.3" dur="1.4s" repeatCount="indefinite" />
            </path>
          </g>
        );
      }
      default:
        return null;
    }
  };

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pauseSmil = resolvedMotion === 'none';

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      if (pauseSmil || reduced) {
        svg.pauseAnimations?.();
      } else {
        svg.unpauseAnimations?.();
      }
    } catch {
      // ignore unsupported SVG SMIL controls
    }
  }, [pauseSmil]);

  return (
    <svg
      ref={svgRef}
      width={dims.w}
      height={dims.h}
      viewBox={getFocusViewBox(focusPart, config)}
      className={`select-none overflow-visible ${className}`}
      role="img"
      aria-label={`Avatar jovem ${isFemale ? 'feminino' : 'masculino'} ${isVictory ? 'em comemoração de vitória' : 'de corpo inteiro'}`}
    >
      <defs>
        <radialGradient id={`skin-${uid}`} cx="36%" cy="26%" r="74%">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="46%" stopColor={skinBase} />
          <stop offset="78%" stopColor={skinMidShadow} />
          <stop offset="100%" stopColor={skinDark} />
        </radialGradient>

        <radialGradient id={`blush-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb7185" stopOpacity="0.52" />
          <stop offset="65%" stopColor="#fb7185" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`outfit-${uid}`} x1="14%" y1="6%" x2="86%" y2="94%">
          <stop offset="0%" stopColor={outfitLight} />
          <stop offset="42%" stopColor={outfitBase} />
          <stop offset="100%" stopColor={outfitDark} />
        </linearGradient>

        <linearGradient id={`outfitCyl-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.22)" />
          <stop offset="22%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="52%" stopColor="rgba(255,255,255,0)" />
          <stop offset="84%" stopColor="rgba(0,0,0,0.12)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
        </linearGradient>

        <linearGradient id={`pants-${uid}`} x1="10%" y1="0%" x2="90%" y2="0%">
          <stop offset="0%" stopColor={pantsLight} />
          <stop offset="46%" stopColor={pantsBase} />
          <stop offset="100%" stopColor={pantsDark} />
        </linearGradient>

        <linearGradient id={`shoe-${uid}`} x1="18%" y1="0%" x2="82%" y2="100%">
          <stop offset="0%" stopColor={shoeLight} />
          <stop offset="52%" stopColor={shoeBase} />
          <stop offset="100%" stopColor={shoeDark} />
        </linearGradient>

        <radialGradient id={`hair-${uid}`} cx="34%" cy="20%" r="80%">
          <stop offset="0%" stopColor={hairSpec} />
          <stop offset="26%" stopColor={hairLight} />
          <stop offset="62%" stopColor={hairBase} />
          <stop offset="100%" stopColor={hairDark} />
        </radialGradient>

        <linearGradient id={`hairBack-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={hairBase} />
          <stop offset="65%" stopColor={hairDark} />
          <stop offset="100%" stopColor={hairDeep} />
        </linearGradient>

        <linearGradient id={`iris-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={eyeIrisDark} />
          <stop offset="54%" stopColor={eyeIris} />
          <stop offset="100%" stopColor={eyeIrisLight} />
        </linearGradient>

        <radialGradient id={`floor-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.48)" />
          <stop offset="62%" stopColor="rgba(0,0,0,0.18)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>

        {auraMeta && (
          <>
            <radialGradient id={`aura-${uid}`} cx="50%" cy="48%" r="50%">
              <stop offset="0%" stopColor={auraMeta.secondary} stopOpacity="0.46" />
              <stop offset="42%" stopColor={auraMeta.primary} stopOpacity="0.24" />
              <stop offset="76%" stopColor={auraMeta.primary} stopOpacity="0.08" />
              <stop offset="100%" stopColor={auraMeta.primary} stopOpacity="0" />
            </radialGradient>
            {config.aura === 'rainbow' && (
              <linearGradient id={`rainbow-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" />
                <stop offset="25%" stopColor="#f59e0b" />
                <stop offset="50%" stopColor="#10b981" />
                <stop offset="75%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            )}
          </>
        )}

        {!isTile && size !== 'xs' && size !== 'sm' && (
          <filter id={`drop3d-${uid}`} x="-25%" y="-15%" width="150%" height="140%">
            <feDropShadow dx="2" dy="8" stdDeviation="5.5" floodColor="#000000" floodOpacity="0.32" />
          </filter>
        )}
      </defs>

      {/* Divine Super Glow Overlay (Daily Streak Power Animation) */}
      {divineGlow && !isTile && (
        <g className="avatar-aura-pulse">
          <ellipse cx={cx} cy="138" rx="105" ry="132" fill="#fbbf24" opacity="0.26" />
          <ellipse cx={cx} cy="138" rx="84" ry="110" fill="#fef08a" opacity="0.22" />
          <ellipse
            cx={cx}
            cy="138"
            rx="92"
            ry="118"
            fill="none"
            stroke="#fde047"
            strokeWidth="2.4"
            strokeDasharray="10 8"
            opacity="0.72"
          />
          <g fill="#fef08a" opacity="0.92">
            <path d="M 32 68 L 35 76 L 43 79 L 35 82 L 32 90 L 29 82 L 21 79 L 29 76 Z" />
            <path d="M 188 74 L 190.5 80 L 197 82.5 L 190.5 85 L 188 91 L 185.5 85 L 179 82.5 L 185.5 80 Z" />
            <path d="M 38 192 L 40 197 L 45 199 L 40 201 L 38 206 L 36 201 L 31 199 L 36 197 Z" />
            <path d="M 182 186 L 184 191 L 189 193 L 184 195 L 182 200 L 180 195 L 175 193 L 180 191 Z" />
          </g>
        </g>
      )}

      {/* Level Aura Glow + Game-Grade FX */}
      {auraMeta && (
        <g className={resolvedMotion !== 'none' ? 'avatar-aura-pulse' : undefined}>
          <ellipse cx={cx} cy="144" rx="94" ry="122" fill={`url(#aura-${uid})`} />
          {/* Subtle outer energy ring */}
          <ellipse
            cx={cx}
            cy="144"
            rx="78"
            ry="104"
            fill="none"
            stroke={config.aura === 'rainbow' ? `url(#rainbow-${uid})` : auraMeta.secondary}
            strokeWidth={config.aura === 'rainbow' ? '2.4' : '1.4'}
            strokeDasharray={config.aura === 'cosmos' || config.aura === 'frost' ? '6 8' : undefined}
            opacity="0.42"
          />

          {/* Angel Wings + Floating Golden Halo */}
          {config.aura === 'angel' && (
            <g opacity="0.82">
              <path
                d="M 78 136 C 46 112, 30 132, 36 160 C 44 178, 66 176, 82 162 Z"
                fill="rgba(255,255,255,0.28)"
                stroke="#fef08a"
                strokeWidth="1.2"
              />
              <path
                d="M 142 136 C 174 112, 190 132, 184 160 C 176 178, 154 176, 138 162 Z"
                fill="rgba(255,255,255,0.28)"
                stroke="#fef08a"
                strokeWidth="1.2"
              />
              <ellipse
                cx={cx}
                cy="16"
                rx="24"
                ry="5.5"
                fill="none"
                stroke="#fde047"
                strokeWidth="3.2"
              />
              <ellipse
                cx={cx}
                cy="16"
                rx="24"
                ry="5.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.2"
                opacity="0.9"
              />
            </g>
          )}

          {/* Phoenix Rising Embers */}
          {config.aura === 'phoenix' && (
            <g>
              <path d="M 46 210 Q 34 172 52 140 Q 44 168 58 192 Z" fill="#f97316" opacity="0.52" />
              <path d="M 174 210 Q 186 172 168 140 Q 176 168 162 192 Z" fill="#f97316" opacity="0.52" />
              <circle cx="48" cy="112" r="3.2" fill="#fde047" opacity="0.88" />
              <circle cx="174" cy="96" r="2.8" fill="#fb923c" opacity="0.85" />
              <circle cx="62" cy="64" r="2.2" fill="#fef08a" opacity="0.8" />
              <circle cx="164" cy="166" r="3" fill="#fde047" opacity="0.78" />
            </g>
          )}

          {/* Frost Ice Crystals */}
          {config.aura === 'frost' && (
            <g stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
              <path d="M 42 86 L 42 98 M 36 92 L 48 92 M 38 88 L 46 96 M 46 88 L 38 96" />
              <path d="M 176 108 L 176 120 M 170 114 L 182 114 M 172 110 L 180 118 M 180 110 L 172 118" />
              <polygon points="50,188 55,196 50,204 45,196" fill="#bae6fd" stroke="none" opacity="0.8" />
              <polygon points="170,182 174,189 170,196 166,189" fill="#bae6fd" stroke="none" opacity="0.8" />
            </g>
          )}

          {/* Lightning Bolts */}
          {config.aura === 'lightning' && (
            <g fill="none" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.85">
              <path d="M 48 76 L 38 100 L 48 100 L 39 124" />
              <path d="M 172 86 L 182 108 L 172 108 L 180 132" stroke="#38bdf8" />
              <path d="M 52 178 L 44 196 L 52 196 L 46 212" stroke="#38bdf8" strokeWidth="1.8" />
            </g>
          )}

          {/* Sakura Petals */}
          {config.aura === 'sakura' && (
            <g fill="#f9a8d4" opacity="0.86">
              <ellipse cx="42" cy="84" rx="5" ry="2.6" transform="rotate(-32 42 84)" />
              <ellipse cx="176" cy="96" rx="4.5" ry="2.4" transform="rotate(28 176 96)" />
              <ellipse cx="52" cy="186" rx="4.2" ry="2.2" transform="rotate(40 52 186)" />
              <ellipse cx="172" cy="192" rx="5" ry="2.5" transform="rotate(-24 172 192)" />
            </g>
          )}

          {/* Shop Special Animated Auras */}
          {config.aura === 'supernova_gold' && (
            <g>
              <ellipse cx={cx} cy="142" rx="90" ry="118" fill="none" stroke="#fde047" strokeWidth="2.6" strokeDasharray="12 6" opacity="0.85" />
              <g fill="#fbbf24" stroke="#fef08a" strokeWidth="0.9">
                <polygon points="36,74 44,68 48,76 42,84 34,80" />
                <polygon points="182,82 190,76 194,84 188,92 180,88" />
                <polygon points="40,188 48,182 52,190 46,198 38,194" />
                <polygon points="178,184 186,178 190,186 184,194 176,190" />
              </g>
              <g fill="#fef08a">
                <path d="M 56 46 L 58 53 L 65 55 L 58 57 L 56 64 L 54 57 L 47 55 L 54 53 Z" />
                <path d="M 164 46 L 166 53 L 173 55 L 166 57 L 164 64 L 162 57 L 155 55 L 162 53 Z" />
              </g>
            </g>
          )}

          {config.aura === 'dragon_flame' && (
            <g>
              <path d="M 38 228 C 18 180, 28 120, 54 78 C 40 124, 44 176, 62 216 Z" fill="#ef4444" opacity="0.65" />
              <path d="M 182 228 C 202 180, 192 120, 166 78 C 180 124, 176 176, 158 216 Z" fill="#ef4444" opacity="0.65" />
              <path d="M 48 216 C 32 174, 40 126, 62 94 C 50 132, 54 174, 68 206 Z" fill="#fde047" opacity="0.75" />
              <path d="M 172 216 C 188 174, 180 126, 158 94 C 170 132, 166 174, 152 206 Z" fill="#fde047" opacity="0.75" />
            </g>
          )}

          {config.aura === 'quantum_portal' && (
            <g fill="none">
              <ellipse cx={cx} cy="144" rx="88" ry="112" stroke="#06b6d4" strokeWidth="2.4" strokeDasharray="16 8" opacity="0.8" />
              <ellipse cx={cx} cy="144" rx="72" ry="94" stroke="#a855f7" strokeWidth="2.2" strokeDasharray="10 10" opacity="0.75" />
              <circle cx="34" cy="110" r="4" fill="#38bdf8" />
              <circle cx="186" cy="110" r="4" fill="#e879f9" />
              <circle cx="42" cy="184" r="3.5" fill="#a855f7" />
              <circle cx="178" cy="184" r="3.5" fill="#06b6d4" />
            </g>
          )}

          {config.aura === 'crystal_prism' && (
            <g stroke="#e0f2fe" strokeWidth="1.2">
              <polygon points="36,92 43,78 50,92 43,106" fill="#38bdf8" opacity="0.88" />
              <polygon points="170,88 177,74 184,88 177,102" fill="#ec4899" opacity="0.88" />
              <polygon points="40,182 46,170 52,182 46,194" fill="#a855f7" opacity="0.88" />
              <polygon points="168,184 174,172 180,184 174,196" fill="#fbbf24" opacity="0.88" />
            </g>
          )}

          {config.aura === 'thunder_god' && (
            <g>
              <g fill="none" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M 42 58 L 28 92 L 44 92 L 30 128" />
                <path d="M 178 58 L 192 92 L 176 92 L 190 128" />
                <path d="M 46 162 L 32 190 L 46 190 L 36 218" stroke="#38bdf8" />
                <path d="M 174 162 L 188 190 L 174 190 L 184 218" stroke="#38bdf8" />
              </g>
              <circle cx="36" cy="144" r="5" fill="#fde047" stroke="#ffffff" strokeWidth="1.5" />
              <circle cx="184" cy="144" r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          )}

          {config.aura === 'celestial_wings' && (
            <g opacity="0.92">
              <path
                d="M 76 126 C 28 84, 12 118, 24 162 C 32 188, 58 190, 82 168 Z"
                fill="rgba(254,240,138,0.34)"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <path
                d="M 74 138 C 38 110, 26 136, 36 168 C 44 184, 62 184, 80 166 Z"
                fill="rgba(255,255,255,0.45)"
                stroke="#fef08a"
                strokeWidth="1.2"
              />
              <path
                d="M 144 126 C 192 84, 208 118, 196 162 C 188 188, 162 190, 138 168 Z"
                fill="rgba(254,240,138,0.34)"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <path
                d="M 146 138 C 182 110, 194 136, 184 168 C 176 184, 158 184, 140 166 Z"
                fill="rgba(255,255,255,0.45)"
                stroke="#fef08a"
                strokeWidth="1.2"
              />
            </g>
          )}

          {/* Star Sparkles for Master, Cosmos, Dawn, Vital & Rainbow */}
          {(config.aura === 'cosmos' ||
            config.aura === 'master' ||
            config.aura === 'rainbow' ||
            config.aura === 'dawn' ||
            config.aura === 'vital' ||
            config.aura === 'galaxy' ||
            config.aura === 'emerald_mist' ||
            config.aura === 'blood_moon' ||
            config.aura === 'gold_sparks' ||
            config.aura === 'neon_cyber') && (
            <g fill={auraMeta.secondary} opacity="0.85">
              <path d="M 42 78 L 44 83 L 49 85 L 44 87 L 42 92 L 40 87 L 35 85 L 40 83 Z" />
              <path d="M 176 92 L 177.8 96 L 182 97.5 L 177.8 99 L 176 103 L 174.2 99 L 170 97.5 L 174.2 96 Z" />
              <circle cx="52" cy="188" r="2.6" />
              <circle cx="172" cy="196" r="3" />
            </g>
          )}
        </g>
      )}

      {/* Ground Cast Shadow (hidden when grabbed/hanging mid-air) */}
      {!isTile && !isHanging && (
        <ellipse
          cx={cx}
          cy="264"
          rx={Math.round(46 * svgScale)}
          ry={Math.round(9.5 * svgScale)}
          fill={`url(#floor-${uid})`}
          className={resolvedMotion !== 'none' ? 'avatar-shadow-breathe' : undefined}
        />
      )}

      <g
        transform={`translate(${cx}, 263) scale(${svgScale}) translate(${-cx}, -263)`}
        filter={!isTile && resolvedMotion === 'none' && size !== 'xs' && size !== 'sm' ? `url(#drop3d-${uid})` : undefined}
      >
        <g className={bodyMotionClass}>
        {/* BACK HAIR VOLUMES (with deeper 3D shading + new styles) */}
        {(config.hairStyle === 'long' || (isFemale && config.hairStyle === 'wavy')) && (
          <g>
            <path
              d="M 65 58 C 52 96, 56 140, 70 154 Q 110 163 150 154 C 164 140, 168 96, 155 58 Z"
              fill={`url(#hairBack-${uid})`}
            />
            <path d="M 76 112 C 74 130, 76 144, 80 152" fill="none" stroke={hairDeep} strokeWidth="1.6" opacity="0.55" />
            <path d="M 144 112 C 146 130, 144 144, 140 152" fill="none" stroke={hairDeep} strokeWidth="1.6" opacity="0.55" />
          </g>
        )}
        {config.hairStyle === 'dreads' && (
          <g fill={`url(#hairBack-${uid})`} stroke={hairDeep} strokeWidth="0.8">
            {[62, 72, 84, 96, 108, 120, 132, 144, 152].map((dx) => (
              <rect key={dx} x={dx} y="54" width="8" height="86" rx="4" />
            ))}
          </g>
        )}
        {config.hairStyle === 'wolf_cut' && (
          <g fill={`url(#hairBack-${uid})`}>
            <path d="M 64 58 C 54 88, 56 116, 65 132 L 76 124 L 82 138 Q 110 144 138 138 L 144 124 L 155 132 C 164 116, 166 88, 156 58 Z" />
          </g>
        )}
        {config.hairStyle === 'wavy' && !isFemale && (
          <path
            d="M 68 62 C 62 90, 66 112, 75 120 L 145 120 C 154 112, 158 90, 152 62 Z"
            fill={`url(#hairBack-${uid})`}
          />
        )}
        {config.hairStyle === 'bob' && (
          <path
            d="M 65 62 C 58 88, 62 115, 79 120 L 141 120 C 158 115, 162 88, 155 62 Z"
            fill={`url(#hairBack-${uid})`}
          />
        )}
        {(isFemale && config.hairStyle === 'short') || config.hairStyle === 'pixie' ? (
          <path
            d="M 67 66 C 61 86, 65 106, 77 113 L 143 113 C 155 106, 159 86, 153 66 Z"
            fill={`url(#hairBack-${uid})`}
          />
        ) : null}
        {config.hairStyle === 'afro' && (
          <g>
            <circle cx={cx} cy="64" r="50" fill={`url(#hairBack-${uid})`} />
            <circle cx="76" cy="46" r="14" fill={`url(#hair-${uid})`} opacity="0.55" />
            <circle cx="144" cy="46" r="14" fill={`url(#hair-${uid})`} opacity="0.55" />
          </g>
        )}
        {config.hairStyle === 'curly' && (
          <g fill={`url(#hairBack-${uid})`}>
            <circle cx="72" cy="70" r="14.5" />
            <circle cx="148" cy="70" r="14.5" />
            <circle cx="72" cy="92" r="12.5" />
            <circle cx="148" cy="92" r="12.5" />
          </g>
        )}
        {config.hairStyle === 'bun' && (
          <g>
            <circle cx={cx} cy="24" r="16.5" fill={`url(#hair-${uid})`} />
            <path d="M 100 18 Q 110 13 120 19" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx={cx} cy="36" rx="13.5" ry="4" fill={outfitBase} stroke={outfitDark} strokeWidth="0.9" />
          </g>
        )}
        {config.hairStyle === 'twin_buns' && (
          <g>
            <circle cx="74" cy="34" r="14.5" fill={`url(#hair-${uid})`} />
            <circle cx="146" cy="34" r="14.5" fill={`url(#hair-${uid})`} />
            <ellipse cx="77" cy="43" rx="10" ry="3.2" transform="rotate(-25 77 43)" fill={outfitBase} />
            <ellipse cx="143" cy="43" rx="10" ry="3.2" transform="rotate(25 143 43)" fill={outfitBase} />
          </g>
        )}
        {config.hairStyle === 'ponytail' && (
          <path
            d="M 136 45 C 168 42, 176 86, 158 130 C 148 122, 146 88, 142 66 Z"
            fill={`url(#hairBack-${uid})`}
          />
        )}
        {config.hairStyle === 'high_ponytail' && (
          <g>
            <path
              d="M 110 24 C 144 12, 174 44, 166 106 C 156 98, 152 62, 134 44 Z"
              fill={`url(#hairBack-${uid})`}
            />
            <path
              d="M 114 26 C 140 20, 162 46, 159 88"
              fill="none"
              stroke="rgba(255,255,255,0.25)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <ellipse cx="122" cy="31" rx="8" ry="3.5" transform="rotate(-28 122 31)" fill={outfitBase} />
          </g>
        )}
        {config.hairStyle === 'pigtails' && (
          <g>
            <path d="M 73 58 C 48 66, 46 112, 62 138 C 72 130, 72 94, 74 74 Z" fill={`url(#hairBack-${uid})`} />
            <path d="M 147 58 C 172 66, 174 112, 158 138 C 148 130, 148 94, 146 74 Z" fill={`url(#hairBack-${uid})`} />
            <circle cx="71" cy="60" r="4.5" fill={outfitBase} />
            <circle cx="149" cy="60" r="4.5" fill={outfitBase} />
          </g>
        )}
        {config.hairStyle === 'braids' && (
          <g>
            {/* Left Braid */}
            <g fill={`url(#hairBack-${uid})`} stroke={hairDeep} strokeWidth="0.9">
              <ellipse cx="70" cy="84" rx="7.5" ry="9" />
              <ellipse cx="68" cy="100" rx="7.2" ry="8.5" />
              <ellipse cx="67" cy="116" rx="6.6" ry="8" />
              <ellipse cx="67" cy="131" rx="5.8" ry="7.2" />
              <path d="M 63 139 L 71 139 L 67 151 Z" />
            </g>
            <rect x="62" y="136" width="10" height="3.8" rx="1.9" fill={outfitBase} />
            {/* Right Braid */}
            <g fill={`url(#hairBack-${uid})`} stroke={hairDeep} strokeWidth="0.9">
              <ellipse cx="150" cy="84" rx="7.5" ry="9" />
              <ellipse cx="152" cy="100" rx="7.2" ry="8.5" />
              <ellipse cx="153" cy="116" rx="6.6" ry="8" />
              <ellipse cx="153" cy="131" rx="5.8" ry="7.2" />
              <path d="M 149 139 L 157 139 L 153 151 Z" />
            </g>
            <rect x="148" y="136" width="10" height="3.8" rx="1.9" fill={outfitBase} />
          </g>
        )}

        <g
          transform={
            isHanging && lowerBodySwingDeg !== 0
              ? `rotate(${lowerBodySwingDeg.toFixed(2)}, ${cx}, 118)`
              : undefined
          }
        >
        {/* BACK CAPES FOR SUPERHERO, WIZARD, GOLDEN ARMOR & DRAGON KING */}
        {(config.outfit === 'superhero_suit' ||
          config.outfit === 'wizard_robe' ||
          config.outfit === 'golden_armor' ||
          config.outfit === 'dragon_king' ||
          config.outfit === 'royal_cape') && (
          <path
            d={`M ${shoulderL - 2} 128 L ${hipL - 18} 236 Q ${cx} 246 ${hipR + 18} 236 L ${shoulderR + 2} 128 Z`}
            fill={
              config.outfit === 'superhero_suit'
                ? '#dc2626'
                : config.outfit === 'wizard_robe'
                  ? '#3b0764'
                  : config.outfit === 'dragon_king'
                    ? '#7f1d1d'
                    : '#b45309'
            }
            stroke="#fbbf24"
            strokeWidth="1.3"
            opacity="0.92"
          />
        )}

        {/* LEGS (Seated Lotus/Reading OR Jumping Jacks OR Standard Standing) */}
        {isSeatedPose ? (
          <g>
            {/* Almofada zen / assento confortável */}
            <ellipse cx="110" cy="240" rx="56" ry="12" fill="var(--accent)" opacity="0.22" />
            <ellipse cx="110" cy="234" rx="46" ry="10" fill="#1e293b" stroke="var(--accent)" strokeWidth="1.6" opacity="0.85" />
            {/* Pernas cruzadas integradas ao corpo do avatar */}
            <path
              d="M 68 220 C 74 196, 98 194, 110 212 C 122 194, 146 196, 152 220 C 142 232, 122 230, 110 224 C 98 230, 78 232, 68 220 Z"
              fill={config.outfit === 'dress' ? `url(#skin-${uid})` : `url(#pants-${uid})`}
              stroke="rgba(15,23,42,0.35)"
              strokeWidth="1.2"
            />
            {/* Pés/sapatos dobrados em lótus */}
            <ellipse cx="86" cy="226" rx="11" ry="5.5" fill={config.shoeStyle === 'barefoot' ? `url(#skin-${uid})` : shoeBase} />
            <ellipse cx="134" cy="226" rx="11" ry="5.5" fill={config.shoeStyle === 'barefoot' ? `url(#skin-${uid})` : shoeBase} />
            {isMeditate && (
              <g opacity="0.55">
                <circle cx="110" cy="172" r="54" fill="none" stroke="var(--accent)" strokeWidth="1.4" strokeDasharray="6 6">
                  <animate attributeName="r" values="48;62;48" dur="3.4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.18;0.58;0.18" dur="3.4s" repeatCount="indefinite" />
                </circle>
              </g>
            )}
          </g>
        ) : isJacks ? (
          <g>
            {/* Perna esquerda abrindo e fechando no polichinelo */}
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="0 100 188; 22 100 188; 0 100 188"
                dur="0.72s"
                repeatCount="indefinite"
              />
              <path
                d={`M ${hipL + 3} 184 L ${Math.max(82, hipL + 1)} 244 C ${Math.max(82, hipL + 1)} 250, 102 250, 102 244 L 106 190 Z`}
                fill={config.outfit === 'dress' ? `url(#skin-${uid})` : `url(#pants-${uid})`}
              />
              <rect x="78" y="245" width="27" height="11" rx="5.5" fill={shoeBase} />
              <rect x="77" y="253" width="29" height="4.5" rx="2" fill="#f8fafc" />
            </g>
            {/* Perna direita abrindo e fechando no polichinelo */}
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="0 120 188; -22 120 188; 0 120 188"
                dur="0.72s"
                repeatCount="indefinite"
              />
              <path
                d={`M 114 190 L 118 244 C 118 250, ${Math.min(138, hipR - 1)} 250, ${Math.min(138, hipR - 1)} 244 L ${hipR - 3} 184 Z`}
                fill={config.outfit === 'dress' ? `url(#skin-${uid})` : `url(#pants-${uid})`}
              />
              <rect x="115" y="245" width="27" height="11" rx="5.5" fill={shoeBase} />
              <rect x="114" y="253" width="29" height="4.5" rx="2" fill="#f8fafc" />
            </g>
          </g>
        ) : (
        <>
        {config.outfit === 'dress' ? (
          <g>
            <path d="M 92 192 L 90 245 C 90 250, 102 250, 102 245 L 105 192 Z" fill={`url(#skin-${uid})`} />
            <path d="M 115 192 L 118 245 C 118 250, 130 250, 130 245 L 128 192 Z" fill={`url(#skin-${uid})`} />
          </g>
        ) : (
          <g>
            <path
              d={`M ${hipL + 3} 184 L ${Math.max(82, hipL + 1)} 244 C ${Math.max(82, hipL + 1)} 250, 102 250, 102 244 L 106 190 Z`}
              fill={`url(#pants-${uid})`}
            />
            <path
              d={`M 114 190 L 118 244 C 118 250, ${Math.min(138, hipR - 1)} 250, ${Math.min(138, hipR - 1)} 244 L ${hipR - 3} 184 Z`}
              fill={`url(#pants-${uid})`}
            />
          </g>
        )}

        {/* CUTE SHOES */}
        {config.shoeStyle === 'barefoot' && (
          <g fill={`url(#skin-${uid})`}>
            <ellipse cx="94" cy="252" rx="10.5" ry="5.5" />
            <ellipse cx="126" cy="252" rx="10.5" ry="5.5" />
          </g>
        )}
        {config.shoeStyle === 'sneakers' && (
          <g>
            <rect x="78" y="245" width="27" height="12" rx="6" fill={shoeBase} />
            <rect x="77" y="253" width="29" height="5" rx="2.5" fill="#f8fafc" />
            <ellipse cx="87" cy="248.5" rx="6.5" ry="2" fill="rgba(255,255,255,0.3)" />

            <rect x="115" y="245" width="27" height="12" rx="6" fill={shoeBase} />
            <rect x="114" y="253" width="29" height="5" rx="2.5" fill="#f8fafc" />
            <ellipse cx="124" cy="248.5" rx="6.5" ry="2" fill="rgba(255,255,255,0.3)" />
          </g>
        )}
        {config.shoeStyle === 'high_tops' && (
          <g>
            <path d="M 83 235 L 103 235 L 105 256 L 78 256 C 78 249, 82 246, 83 243 Z" fill={shoeBase} />
            <rect x="77" y="253" width="29" height="5" rx="2.5" fill="#f8fafc" />
            <circle cx="92" cy="242" r="2.6" fill="#f8fafc" />

            <path d="M 117 235 L 137 235 L 138 243 C 139 246, 142 249, 142 256 L 115 256 Z" fill={shoeBase} />
            <rect x="114" y="253" width="29" height="5" rx="2.5" fill="#f8fafc" />
            <circle cx="128" cy="242" r="2.6" fill="#f8fafc" />
          </g>
        )}
        {config.shoeStyle === 'boots' && (
          <g>
            <path d="M 82 230 L 104 230 L 105 255 L 77 255 C 77 248, 81 245, 82 240 Z" fill={shoeBase} />
            <rect x="76" y="252" width="30" height="6" rx="2" fill={shoeDark} />
            <rect x="82" y="230" width="22" height="5" rx="2" fill={lightenHex(shoeBase, 0.25)} />

            <path d="M 116 230 L 138 230 L 139 240 C 140 245, 143 248, 143 255 L 115 255 Z" fill={shoeBase} />
            <rect x="114" y="252" width="30" height="6" rx="2" fill={shoeDark} />
            <rect x="116" y="230" width="22" height="5" rx="2" fill={lightenHex(shoeBase, 0.25)} />
          </g>
        )}
        {config.shoeStyle === 'loafers' && (
          <g>
            <rect x="79" y="246" width="26" height="10" rx="5" fill={shoeBase} />
            <rect x="87" y="248" width="9" height="3" rx="1.5" fill="#fef08a" />
            <rect x="78" y="253" width="27" height="4" rx="2" fill={shoeDark} />

            <rect x="115" y="246" width="26" height="10" rx="5" fill={shoeBase} />
            <rect x="124" y="248" width="9" height="3" rx="1.5" fill="#fef08a" />
            <rect x="115" y="253" width="27" height="4" rx="2" fill={shoeDark} />
          </g>
        )}
        {config.shoeStyle === 'mary_jane' && (
          <g>
            <ellipse cx="95" cy="249" rx="7" ry="4" fill={`url(#skin-${uid})`} />
            <path d="M 79 250 C 79 244, 105 244, 105 252 L 105 256 L 79 256 Z" fill={shoeBase} />
            <rect x="86" y="245.5" width="14" height="3" rx="1.5" fill={shoeDark} />

            <ellipse cx="125" cy="249" rx="7" ry="4" fill={`url(#skin-${uid})`} />
            <path d="M 115 252 C 115 244, 141 244, 141 250 L 141 256 L 115 256 Z" fill={shoeBase} />
            <rect x="120" y="245.5" width="14" height="3" rx="1.5" fill={shoeDark} />
          </g>
        )}
        {config.shoeStyle === 'sandals' && (
          <g>
            <ellipse cx="93" cy="251" rx="11" ry="5" fill={`url(#skin-${uid})`} />
            <rect x="79" y="254" width="27" height="4" rx="2" fill={shoeDark} />
            <path d="M 85 248 L 101 251" stroke={shoeBase} strokeWidth="3.2" strokeLinecap="round" />

            <ellipse cx="127" cy="251" rx="11" ry="5" fill={`url(#skin-${uid})`} />
            <rect x="114" y="254" width="27" height="4" rx="2" fill={shoeDark} />
            <path d="M 119 251 L 135 248" stroke={shoeBase} strokeWidth="3.2" strokeLinecap="round" />
          </g>
        )}
        {config.shoeStyle === 'combat_boots' && (
          <g>
            <rect x="81" y="232" width="25" height="23" rx="6" fill={shoeBase} stroke={shoeDark} strokeWidth="1.2" />
            <rect x="78" y="252" width="30" height="6.5" rx="2.5" fill="#0f172a" />
            <line x1="87" y1="238" x2="99" y2="238" stroke="#e2e8f0" strokeWidth="1.4" />
            <line x1="87" y1="244" x2="99" y2="244" stroke="#e2e8f0" strokeWidth="1.4" />
            <rect x="114" y="232" width="25" height="23" rx="6" fill={shoeBase} stroke={shoeDark} strokeWidth="1.2" />
            <rect x="112" y="252" width="30" height="6.5" rx="2.5" fill="#0f172a" />
            <line x1="121" y1="238" x2="133" y2="238" stroke="#e2e8f0" strokeWidth="1.4" />
            <line x1="121" y1="244" x2="133" y2="244" stroke="#e2e8f0" strokeWidth="1.4" />
          </g>
        )}
        {config.shoeStyle === 'heels' && (
          <g>
            <path d="M 81 247 Q 92 252 106 249 L 106 257 L 99 257 L 97 253 L 84 257 L 80 257 Z" fill={shoeBase} stroke={shoeDark} strokeWidth="1" />
            <path d="M 114 249 Q 128 252 139 247 L 140 257 L 136 257 L 123 253 L 121 257 L 114 257 Z" fill={shoeBase} stroke={shoeDark} strokeWidth="1" />
          </g>
        )}
        {(config.shoeStyle === 'slip_ons' || config.shoeStyle === 'running_pro' || config.shoeStyle === 'oxfords') && (
          <g>
            <rect x="78" y="245" width="30" height="11" rx="5.5" fill={shoeBase} stroke={shoeDark} strokeWidth="1" />
            <rect x="78" y="253" width="30" height="4.5" rx="2" fill={config.shoeStyle === 'oxfords' ? '#1e293b' : '#f8fafc'} />
            {config.shoeStyle === 'running_pro' && <path d="M 84 250 L 98 248" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />}
            {config.shoeStyle === 'oxfords' && <path d="M 86 247 L 98 247" stroke={shoeLight} strokeWidth="1.6" strokeLinecap="round" />}
            <rect x="112" y="245" width="30" height="11" rx="5.5" fill={shoeBase} stroke={shoeDark} strokeWidth="1" />
            <rect x="112" y="253" width="30" height="4.5" rx="2" fill={config.shoeStyle === 'oxfords' ? '#1e293b' : '#f8fafc'} />
            {config.shoeStyle === 'running_pro' && <path d="M 122 248 L 136 250" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />}
            {config.shoeStyle === 'oxfords' && <path d="M 122 247 L 134 247" stroke={shoeLight} strokeWidth="1.6" strokeLinecap="round" />}
          </g>
        )}
        </>
        )}

        {/* SHOP VEHICLES, BOARDS & SKATES UNDER FEET (WITH ANIMATED RARITY FX) */}
        {config.vehicle === 'skateboard' && (
          <g>
            {/* Raro: Street speed lines & glowing wheels */}
            <line x1="48" y1="264" x2="62" y2="264" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.2;0.9;0.2" dur="0.9s" repeatCount="indefinite" />
            </line>
            <rect x="64" y="255" width="92" height="7" rx="3.5" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.6" />
            <line x1="74" y1="258.5" x2="146" y2="258.5" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="80" cy="265" r="4.8" fill="#f97316" stroke="#fde047" strokeWidth="1.4" />
            <circle cx="140" cy="265" r="4.8" fill="#f97316" stroke="#fde047" strokeWidth="1.4" />
          </g>
        )}
        {config.vehicle === 'rollerblades' && (
          <g>
            {/* Raro: Pulsing Neon LED inline wheels */}
            <ellipse cx="91" cy="263" rx="16" ry="3.5" fill="#38bdf8" opacity="0.35">
              <animate attributeName="opacity" values="0.2;0.65;0.2" dur="1.1s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="129" cy="263" rx="16" ry="3.5" fill="#ec4899" opacity="0.35">
              <animate attributeName="opacity" values="0.65;0.2;0.65" dur="1.1s" repeatCount="indefinite" />
            </ellipse>
            <circle cx="82" cy="261" r="3.6" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
            <circle cx="91" cy="261" r="3.6" fill="#ec4899" stroke="#0f172a" strokeWidth="1" />
            <circle cx="100" cy="261" r="3.6" fill="#fde047" stroke="#0f172a" strokeWidth="1" />
            <circle cx="120" cy="261" r="3.6" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
            <circle cx="129" cy="261" r="3.6" fill="#ec4899" stroke="#0f172a" strokeWidth="1" />
            <circle cx="138" cy="261" r="3.6" fill="#fde047" stroke="#0f172a" strokeWidth="1" />
          </g>
        )}
        {config.vehicle === 'scooter' && (
          <g>
            {/* Épico: Turbo LED underglow + front headlight beam */}
            <ellipse cx="110" cy="266" rx="44" ry="4" fill="#38bdf8" opacity="0.45">
              <animate attributeName="rx" values="38;48;38" dur="1.4s" repeatCount="indefinite" />
            </ellipse>
            <rect x="66" y="256" width="88" height="6" rx="3" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="74" cy="264" r="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
            <circle cx="146" cy="264" r="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
            <line x1="142" y1="256" x2="148" y2="178" stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="136" y1="178" x2="158" y2="178" stroke="#0ea5e9" strokeWidth="4" strokeLinecap="round" />
            <polygon points="150,182 178,174 178,192" fill="#38bdf8" opacity="0.35">
              <animate attributeName="opacity" values="0.2;0.55;0.2" dur="1.2s" repeatCount="indefinite" />
            </polygon>
          </g>
        )}
        {config.vehicle === 'surfboard' && (
          <g>
            {/* Épico: Animated ocean wave & water spray */}
            <ellipse cx="110" cy="264" rx="58" ry="8" fill="#38bdf8" opacity="0.42">
              <animate attributeName="rx" values="52;62;52" dur="1.8s" repeatCount="indefinite" />
            </ellipse>
            <path d="M 48 264 Q 78 256 110 264 Q 142 272 172 264" fill="none" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round">
              <animate attributeName="opacity" values="0.4;0.95;0.4" dur="1.5s" repeatCount="indefinite" />
            </path>
            <path d="M 52 258 Q 110 248 168 258 Q 110 268 52 258 Z" fill="#fef08a" stroke="#0284c7" strokeWidth="1.8" />
            <line x1="64" y1="258" x2="156" y2="258" stroke="#f97316" strokeWidth="2.2" />
          </g>
        )}
        {config.vehicle === 'hoverboard' && (
          <g>
            {/* Lendário: Levitating antigravity plasma rings */}
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 0,-3.5; 0,0"
                dur="1.6s"
                repeatCount="indefinite"
              />
              <ellipse cx="110" cy="267" rx="50" ry="6" fill="#06b6d4" opacity="0.5">
                <animate attributeName="rx" values="42;54;42" dur="1.4s" repeatCount="indefinite" />
              </ellipse>
              <rect x="62" y="254" width="96" height="8" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
              <ellipse cx="78" cy="263" rx="10" ry="3.5" fill="#38bdf8" />
              <ellipse cx="142" cy="263" rx="10" ry="3.5" fill="#38bdf8" />
            </g>
          </g>
        )}
        {config.vehicle === 'skyboard' && (
          <g>
            {/* Lendário: Supersonic dual jet afterburners & starlight trail */}
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 0,-4; 0,0"
                dur="1.4s"
                repeatCount="indefinite"
              />
              <polygon points="48,258 110,250 172,258 154,265 66,265" fill="#1e1b4b" stroke="#a855f7" strokeWidth="2" />
              <circle cx="80" cy="262" r="4.5" fill="#38bdf8">
                <animate attributeName="r" values="3.6;5.2;3.6" dur="0.9s" repeatCount="indefinite" />
              </circle>
              <circle cx="140" cy="262" r="4.5" fill="#38bdf8">
                <animate attributeName="r" values="3.6;5.2;3.6" dur="0.9s" repeatCount="indefinite" />
              </circle>
              <path d="M 54 261 L 32 266 M 166 261 L 188 266" stroke="#fde047" strokeWidth="2.8" strokeLinecap="round">
                <animate attributeName="opacity" values="0.35;1;0.35" dur="0.8s" repeatCount="indefinite" />
              </path>
            </g>
          </g>
        )}
        {config.vehicle === 'flame_board' && (
          <g>
            {/* Mítico: Erupting solar magma flames & embers */}
            <ellipse cx="110" cy="265" rx="56" ry="8" fill="#ef4444" opacity="0.45">
              <animate attributeName="rx" values="48;60;48" dur="1.1s" repeatCount="indefinite" />
            </ellipse>
            <path d="M 52 264 Q 68 242 82 264 Q 98 240 110 264 Q 124 240 138 264 Q 152 242 168 264" fill="#f97316" opacity="0.78">
              <animate attributeName="opacity" values="0.5;0.95;0.5" dur="0.9s" repeatCount="indefinite" />
            </path>
            <rect x="60" y="254" width="100" height="8" rx="4" fill="#7f1d1d" stroke="#fde047" strokeWidth="2" />
            <path d="M 72 258 L 148 258" stroke="#fde047" strokeWidth="2.2" strokeDasharray="6 4" />
          </g>
        )}
        {config.vehicle === 'golden_cloud' && (
          <g>
            {/* Mítico: Levitating divine golden cloud with celestial lightning sparks */}
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0,0; 0,-4.5; 0,0"
                dur="1.8s"
                repeatCount="indefinite"
              />
              <ellipse cx="110" cy="262" rx="54" ry="11" fill="#fde047" opacity="0.32" />
              <g fill="#fde047" stroke="#d97706" strokeWidth="1.4">
                <ellipse cx="110" cy="260" rx="44" ry="9.5" />
                <circle cx="76" cy="258" r="10.5" />
                <circle cx="95" cy="255" r="12.5" />
                <circle cx="123" cy="255" r="12.5" />
                <circle cx="144" cy="258" r="10.5" />
              </g>
              <path d="M 64 265 L 58 273 L 65 273 L 60 280 M 156 265 L 162 273 L 155 273 L 160 280" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round">
                <animate attributeName="opacity" values="0.2;1;0.2" dur="1.1s" repeatCount="indefinite" />
              </path>
            </g>
          </g>
        )}

        {/* LEFT ARM */}
        {isMeditate ? (
          <g>
            {/* Braço esquerdo apoiado no joelho em mudra de meditação */}
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 16} 152, ${shoulderL - 22} 186, 70 212 L 80 216 C ${shoulderL - 10} 190, ${shoulderL - 4} 158, ${shoulderL + 9} 141 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 127 C ${shoulderL - 14} 136, ${shoulderL - 18} 156, ${shoulderL - 14} 168 L ${shoulderL - 2} 164 L ${shoulderL + 9} 139 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="72" cy="214" r="7.4" fill={`url(#skin-${uid})`} />
            <circle cx="72" cy="214" r="11" fill="none" stroke="var(--accent)" strokeWidth="1.2" opacity="0.6">
              <animate attributeName="r" values="9;14;9" dur="2.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.25;0.75;0.25" dur="2.8s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : isAuthority || isBodyBack ? (
          <g>
            {/* Pose de Autoridade / Dorsal: cotovelo aberto para fora e mão firme na cintura */}
            <path
              d={`M ${shoulderL + 2} 130 C ${shoulderL - 22} 138, ${shoulderL - 28} 158, ${shoulderL - 18} 172 L ${hipL + 6} 178 L ${hipL + 9} 167 L ${shoulderL - 8} 161 C ${shoulderL - 12} 153, ${shoulderL - 6} 143, ${shoulderL + 8} 139 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.5"
            />
            <path
              d={`M ${shoulderL + 3} 126 C ${shoulderL - 16} 132, ${shoulderL - 22} 146, ${shoulderL - 16} 156 L ${shoulderL - 4} 152 L ${shoulderL + 8} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={hipL + 6} cy="173" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isStretch ? (
          <g>
            {/* Alongamento: braço esquerdo estendido acima da cabeça em arco */}
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-7 110 140; 7 110 140; -7 110 140"
              dur="3.2s"
              repeatCount="indefinite"
            />
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 14} 108, ${shoulderL - 4} 78, 96 60 L 106 66 C ${shoulderL + 6} 84, ${shoulderL + 2} 110, ${shoulderL + 10} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 127 C ${shoulderL - 10} 118, ${shoulderL - 10} 102, ${shoulderL - 4} 95 L ${shoulderL + 8} 101 L ${shoulderL + 10} 135 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="101" cy="61" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isJacks ? (
          <g>
            {/* Polichinelo: braço esquerdo abre e sobe acima da cabeça em 0.72s */}
            <animateTransform
              attributeName="transform"
              type="rotate"
              values={`0 ${shoulderL + 4} 134; 138 ${shoulderL + 4} 134; 0 ${shoulderL + 4} 134`}
              dur="0.72s"
              repeatCount="indefinite"
            />
            <path
              d={`M ${shoulderL + 2} 129 C ${shoulderL - 12} 148, ${shoulderL - 12} 172, ${shoulderL - 6} 188 L ${shoulderL + 6} 186 C ${shoulderL + 2} 170, ${shoulderL + 4} 150, ${shoulderL + 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 126 C ${shoulderL - 11} 134, ${shoulderL - 12} 154, ${shoulderL - 8} 164 L ${shoulderL + 5} 162 L ${shoulderL + 9} 137 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderL - 1} cy="190" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isReading || isWriting ? (
          <g>
            {/* Braço esquerdo dobrado à frente segurando livro/caderno */}
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 12} 148, ${shoulderL - 8} 168, 92 174 L 96 163 C 86 158, ${shoulderL + 2} 148, ${shoulderL + 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 127 C ${shoulderL - 10} 136, ${shoulderL - 10} 152, ${shoulderL - 4} 160 L ${shoulderL + 7} 157 L ${shoulderL + 9} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="93" cy="170" r="6.8" fill={`url(#skin-${uid})`} />
          </g>
        ) : isFlex ? (
          <g>
            {/* Upper flexed bicep + forearm raised */}
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 12} 126, ${shoulderL - 28} 124, ${shoulderL - 32} 138 C ${shoulderL - 36} 148, ${shoulderL - 26} 152, ${shoulderL - 18} 145 C ${shoulderL - 10} 144, ${shoulderL - 2} 145, ${shoulderL + 6} 142 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.6"
            />
            {/* Raised forearm + fist */}
            <path
              d={`M ${shoulderL - 32} 140 C ${shoulderL - 38} 122, ${shoulderL - 34} 102, ${shoulderL - 24} 96 L ${shoulderL - 14} 102 C ${shoulderL - 20} 112, ${shoulderL - 22} 126, ${shoulderL - 18} 140 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.6"
            />
            {/* Bicep peak highlight */}
            <ellipse cx={shoulderL - 16} cy="133" rx="6.5" ry="4.8" fill={`url(#skin-${uid})`} />
            <path d={`M ${shoulderL - 20} 131 Q ${shoulderL - 16} 128 ${shoulderL - 12} 131`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
            {/* Short sleeve */}
            <path
              d={`M ${shoulderL + 3} 126 C ${shoulderL - 8} 124, ${shoulderL - 16} 129, ${shoulderL - 14} 141 L ${shoulderL + 6} 141 Z`}
              fill={`url(#outfit-${uid})`}
            />
            {/* Clenched fist */}
            <circle cx={shoulderL - 20} cy="96" r="8.2" fill={`url(#skin-${uid})`} stroke={skinDark} strokeWidth="0.7" />
          </g>
        ) : isHanging ? (
          <g>
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 18} 152, ${shoulderL - 20} 178, ${shoulderL - 12} 197 L ${shoulderL - 1} 194 C ${shoulderL - 7} 176, ${shoulderL - 5} 156, ${shoulderL + 9} 141 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 127 C ${shoulderL - 15} 135, ${shoulderL - 18} 154, ${shoulderL - 14} 164 L ${shoulderL - 2} 161 L ${shoulderL + 8} 139 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderL - 7} cy="197" r="7.4" fill={`url(#skin-${uid})`} />
          </g>
        ) : isVictory ? (
          <g>
            <path
              d={`M ${shoulderL + 2} 131 C ${shoulderL - 18} 145, ${shoulderL - 22} 166, ${shoulderL - 12} 178 L ${shoulderL - 1} 173 C ${shoulderL - 8} 162, ${shoulderL - 6} 148, ${shoulderL + 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 127 C ${shoulderL - 14} 134, ${shoulderL - 18} 150, ${shoulderL - 15} 158 L ${shoulderL - 3} 155 L ${shoulderL + 8} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderL - 8} cy="178" r="7.5" fill={`url(#skin-${uid})`} />
          </g>
        ) : (
          <g>
            <path
              d={`M ${shoulderL + 2} 129 C ${shoulderL - 12} 148, ${shoulderL - 12} 172, ${shoulderL - 6} 188 L ${shoulderL + 6} 186 C ${shoulderL + 2} 170, ${shoulderL + 4} 150, ${shoulderL + 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderL + 3} 126 C ${shoulderL - 11} 134, ${shoulderL - 12} 154, ${shoulderL - 8} 164 L ${shoulderL + 5} 162 L ${shoulderL + 9} 137 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderL - 1} cy="190" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        )}

        {/* RIGHT ARM */}
        {isMeditate ? (
          <g>
            {/* Braço direito apoiado no joelho em mudra de meditação */}
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 16} 152, ${shoulderR + 22} 186, 150 212 L 140 216 C ${shoulderR + 10} 190, ${shoulderR + 4} 158, ${shoulderR - 9} 141 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 127 C ${shoulderR + 14} 136, ${shoulderR + 18} 156, ${shoulderR + 14} 168 L ${shoulderR + 2} 164 L ${shoulderR - 9} 139 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="148" cy="214" r="7.4" fill={`url(#skin-${uid})`} />
            <circle cx="148" cy="214" r="11" fill="none" stroke="var(--accent)" strokeWidth="1.2" opacity="0.6">
              <animate attributeName="r" values="9;14;9" dur="2.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.25;0.75;0.25" dur="2.8s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : isAuthority || isBodyBack ? (
          <g>
            {/* Pose de Autoridade / Dorsal: cotovelo aberto para fora e mão firme na cintura */}
            <path
              d={`M ${shoulderR - 2} 130 C ${shoulderR + 22} 138, ${shoulderR + 28} 158, ${shoulderR + 18} 172 L ${hipR - 6} 178 L ${hipR - 9} 167 L ${shoulderR + 8} 161 C ${shoulderR + 12} 153, ${shoulderR + 6} 143, ${shoulderR - 8} 139 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.5"
            />
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 16} 132, ${shoulderR + 22} 146, ${shoulderR + 16} 156 L ${shoulderR + 4} 152 L ${shoulderR - 8} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={hipR - 6} cy="173" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isStretch ? (
          <g>
            {/* Alongamento: braço direito estendido acima da cabeça em arco */}
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-7 110 140; 7 110 140; -7 110 140"
              dur="3.2s"
              repeatCount="indefinite"
            />
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 14} 108, ${shoulderR + 4} 78, 124 60 L 114 66 C ${shoulderR - 6} 84, ${shoulderR - 2} 110, ${shoulderR - 10} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 127 C ${shoulderR + 10} 118, ${shoulderR + 10} 102, ${shoulderR + 4} 95 L ${shoulderR - 8} 101 L ${shoulderR - 10} 135 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="119" cy="61" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isJacks ? (
          <g>
            {/* Polichinelo: braço direito abre e sobe acima da cabeça em 0.72s */}
            <animateTransform
              attributeName="transform"
              type="rotate"
              values={`0 ${shoulderR - 4} 134; -138 ${shoulderR - 4} 134; 0 ${shoulderR - 4} 134`}
              dur="0.72s"
              repeatCount="indefinite"
            />
            <path
              d={`M ${shoulderR - 2} 129 C ${shoulderR + 12} 148, ${shoulderR + 12} 172, ${shoulderR + 6} 188 L ${shoulderR - 6} 186 C ${shoulderR - 2} 170, ${shoulderR - 4} 150, ${shoulderR - 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 11} 134, ${shoulderR + 12} 154, ${shoulderR + 8} 164 L ${shoulderR - 5} 162 L ${shoulderR - 9} 137 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderR + 1} cy="190" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        ) : isReading ? (
          <g>
            {/* Braço direito segurando livro aberto */}
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 12} 148, ${shoulderR + 8} 168, 128 174 L 124 163 C 134 158, ${shoulderR - 2} 148, ${shoulderR - 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 127 C ${shoulderR + 10} 136, ${shoulderR + 10} 152, ${shoulderR + 4} 160 L ${shoulderR - 7} 157 L ${shoulderR - 9} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx="127" cy="170" r="6.8" fill={`url(#skin-${uid})`} />
          </g>
        ) : isWriting ? (
          <g>
            {/* Braço direito animado escrevendo com caneta */}
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 12} 148, ${shoulderR + 8} 168, 126 172 L 122 162 C 132 157, ${shoulderR - 2} 148, ${shoulderR - 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 127 C ${shoulderR + 10} 136, ${shoulderR + 10} 152, ${shoulderR + 4} 160 L ${shoulderR - 7} 157 L ${shoulderR - 9} 138 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-3,0; 4,-2; -2,2; 3,1; -3,0"
                dur="1.4s"
                repeatCount="indefinite"
              />
              <circle cx="123" cy="168" r="6.6" fill={`url(#skin-${uid})`} />
              {/* Caneta elegante */}
              <line x1="122" y1="168" x2="112" y2="177" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="111.5" cy="177.5" r="1.4" fill="#0f172a" />
            </g>
          </g>
        ) : isFlex ? (
          <g>
            {/* Upper flexed bicep + forearm raised */}
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 12} 126, ${shoulderR + 28} 124, ${shoulderR + 32} 138 C ${shoulderR + 36} 148, ${shoulderR + 26} 152, ${shoulderR + 18} 145 C ${shoulderR + 10} 144, ${shoulderR + 2} 145, ${shoulderR - 6} 142 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.6"
            />
            {/* Raised forearm + fist */}
            <path
              d={`M ${shoulderR + 32} 140 C ${shoulderR + 38} 122, ${shoulderR + 34} 102, ${shoulderR + 24} 96 L ${shoulderR + 14} 102 C ${shoulderR + 20} 112, ${shoulderR + 22} 126, ${shoulderR + 18} 140 Z`}
              fill={`url(#skin-${uid})`}
              stroke={skinDark}
              strokeWidth="0.6"
            />
            {/* Bicep peak highlight */}
            <ellipse cx={shoulderR + 16} cy="133" rx="6.5" ry="4.8" fill={`url(#skin-${uid})`} />
            <path d={`M ${shoulderR + 12} 131 Q ${shoulderR + 16} 128 ${shoulderR + 20} 131`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
            {/* Short sleeve */}
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 8} 124, ${shoulderR + 16} 129, ${shoulderR + 14} 141 L ${shoulderR - 6} 141 Z`}
              fill={`url(#outfit-${uid})`}
            />
            {/* Clenched fist */}
            <circle cx={shoulderR + 20} cy="96" r="8.2" fill={`url(#skin-${uid})`} stroke={skinDark} strokeWidth="0.7" />
          </g>
        ) : isHanging ? (
          <g>
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 18} 152, ${shoulderR + 20} 178, ${shoulderR + 12} 197 L ${shoulderR + 1} 194 C ${shoulderR + 7} 176, ${shoulderR + 5} 156, ${shoulderR - 9} 141 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 127 C ${shoulderR + 15} 135, ${shoulderR + 18} 154, ${shoulderR + 14} 164 L ${shoulderR + 2} 161 L ${shoulderR - 8} 139 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderR + 7} cy="197" r="7.4" fill={`url(#skin-${uid})`} />
          </g>
        ) : isJournalCall ? (
          <g>
            {/* Braço direito estendido para o lado/cima chamando para o diário */}
            <path
              d={`M ${shoulderR - 2} 131 C ${shoulderR + 16} 122, ${shoulderR + 34} 106, ${shoulderR + 46} 90 L ${shoulderR + 38} 82 C ${shoulderR + 26} 96, ${shoulderR + 12} 110, ${shoulderR - 7} 120 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 13} 120, ${shoulderR + 23} 112, ${shoulderR + 27} 104 L ${shoulderR + 18} 96 C ${shoulderR + 12} 104, ${shoulderR + 4} 112, ${shoulderR - 8} 119 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <g transform={`translate(${shoulderR + 45}, 82)`}>
              <circle cx="0" cy="3" r="7.8" fill={`url(#skin-${uid})`} />
              <rect x="-7" y="-3" width="3.8" height="8" rx="1.9" transform="rotate(-24 -5 2)" fill={`url(#skin-${uid})`} />
              <rect x="-3" y="-9" width="3.8" height="11" rx="1.9" transform="rotate(-6 -1 -3)" fill={`url(#skin-${uid})`} />
              <rect x="1.2" y="-10" width="3.8" height="12" rx="1.9" transform="rotate(8 3 -3)" fill={`url(#skin-${uid})`} />
              <rect x="5" y="-6" width="3.5" height="9" rx="1.7" transform="rotate(20 6.5 -1)" fill={`url(#skin-${uid})`} />
            </g>
          </g>
        ) : isVictory ? (
          <g>
            <path
              d={`M ${shoulderR - 2} 132 C ${shoulderR + 22} 118, ${shoulderR + 30} 84, ${shoulderR + 25} 52 L ${shoulderR + 13} 54 C ${shoulderR + 16} 82, ${shoulderR + 10} 108, ${shoulderR - 8} 122 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 17} 118, ${shoulderR + 24} 100, ${shoulderR + 24} 86 L ${shoulderR + 11} 88 C ${shoulderR + 10} 100, ${shoulderR + 4} 112, ${shoulderR - 8} 120 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <g transform={`translate(${shoulderR + 19}, 44)`}>
              <circle cx="0" cy="4" r="8.2" fill={`url(#skin-${uid})`} />
              <rect x="-8" y="-3" width="4.2" height="9" rx="2.1" transform="rotate(-24 -6 2)" fill={`url(#skin-${uid})`} />
              <rect x="-4" y="-10" width="4" height="12" rx="2" transform="rotate(-8 -2 -4)" fill={`url(#skin-${uid})`} />
              <rect x="1" y="-11" width="4" height="13" rx="2" transform="rotate(6 3 -4)" fill={`url(#skin-${uid})`} />
              <rect x="5.2" y="-7" width="3.8" height="10" rx="1.9" transform="rotate(18 7 -2)" fill={`url(#skin-${uid})`} />
            </g>
            <g fill="#fbbf24">
              <path
                d={`M ${shoulderR + 36} 24 L ${shoulderR + 38} 30 L ${shoulderR + 44} 32 L ${shoulderR + 38} 34 L ${shoulderR + 36} 40 L ${shoulderR + 34} 34 L ${shoulderR + 28} 32 L ${shoulderR + 34} 30 Z`}
              />
              <path
                d={`M ${shoulderR - 2} 18 L ${shoulderR} 22 L ${shoulderR + 4} 24 L ${shoulderR} 26 L ${shoulderR - 2} 30 L ${shoulderR - 4} 26 L ${shoulderR - 8} 24 L ${shoulderR - 4} 22 Z`}
                opacity="0.88"
              />
            </g>
          </g>
        ) : (
          <g>
            <path
              d={`M ${shoulderR - 2} 129 C ${shoulderR + 12} 148, ${shoulderR + 12} 172, ${shoulderR + 6} 188 L ${shoulderR - 6} 186 C ${shoulderR - 2} 170, ${shoulderR - 4} 150, ${shoulderR - 9} 139 Z`}
              fill={`url(#skin-${uid})`}
            />
            <path
              d={`M ${shoulderR - 3} 126 C ${shoulderR + 11} 134, ${shoulderR + 12} 154, ${shoulderR + 8} 164 L ${shoulderR - 5} 162 L ${shoulderR - 9} 137 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <circle cx={shoulderR + 1} cy="190" r="7.2" fill={`url(#skin-${uid})`} />
          </g>
        )}

        {/* TORSO & OUTFITS (with 3D cylindrical volume shading) */}
        {config.outfit === 'dress' ? (
          <g>
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 3} 148, ${waistR - 3} 158, ${waistR + 16} 206 Q ${cx} 216 ${waistL - 16} 206 C ${waistL + 3} 158, ${shoulderL + 3} 148, ${shoulderL} 126 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 3} 148, ${waistR - 3} 158, ${waistR + 16} 206 Q ${cx} 216 ${waistL - 16} 206 C ${waistL + 3} 158, ${shoulderL + 3} 148, ${shoulderL} 126 Z`}
              fill={`url(#outfitCyl-${uid})`}
            />
            <path d="M 96 123 Q 110 135 124 123" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="3" strokeLinecap="round" />
            <rect x={waistL - 1} y="156" width={waistWidth + 2} height="5" rx="2.5" fill={outfitDark} />
            <path d={`M ${cx - 8} 165 L ${cx - 12} 206 M ${cx + 8} 165 L ${cx + 12} 206`} stroke="rgba(0,0,0,0.12)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ) : isFemale ? (
          <g>
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 2} 148, ${waistR - 3} 164, ${hipR} 188 Q ${cx} 195 ${hipL} 188 C ${waistL + 3} 164, ${shoulderL + 2} 148, ${shoulderL} 126 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 2} 148, ${waistR - 3} 164, ${hipR} 188 Q ${cx} 195 ${hipL} 188 C ${waistL + 3} 164, ${shoulderL + 2} 148, ${shoulderL} 126 Z`}
              fill={`url(#outfitCyl-${uid})`}
            />
          </g>
        ) : (
          <g>
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 L ${hipR} 188 Q ${cx} 194 ${hipL} 188 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 L ${hipR} 188 Q ${cx} 194 ${hipL} 188 Z`}
              fill={`url(#outfitCyl-${uid})`}
            />
          </g>
        )}

        {/* OUTFIT DETAILS */}
        {config.outfit === 'executive' && (
          <>
            <path d="M 98 121 L 110 144 L 122 121 Z" fill="#f8fafc" />
            <path d="M 108 128 L 112 128 L 113 156 L 110 161 L 107 156 Z" fill={darkenHex(outfitBase, 0.52)} />
            <path d="M 94 122 L 105 150 L 98 152 Z" fill={outfitDark} opacity="0.45" />
            <path d="M 126 122 L 115 150 L 122 152 Z" fill={outfitDark} opacity="0.45" />
          </>
        )}
        {config.outfit === 'athlete' && (
          <>
            <path d="M 96 122 Q 110 134 124 122" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="3" strokeLinecap="round" />
            <line x1="110" y1="130" x2="110" y2="188" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
            <line x1="103" y1="131" x2="103" y2="145" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="117" y1="131" x2="117" y2="145" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {config.outfit === 'zen' && (
          <path d="M 95 123 L 112 152 L 125 123" fill="none" stroke="rgba(255,255,255,0.52)" strokeWidth="3" strokeLinecap="round" />
        )}
        {config.outfit === 'explorer' && (
          <>
            <rect x="89" y="146" width="14" height="13" rx="3" fill={outfitDark} opacity="0.42" />
            <rect x="117" y="146" width="14" height="13" rx="3" fill={outfitDark} opacity="0.42" />
            <rect x={waistL + 1} y="177" width={waistWidth - 2} height="6" rx="3" fill="#1e293b" />
          </>
        )}
        {config.outfit === 'hoodie' && (
          <>
            <path d="M 92 121 Q 110 138 128 121 Q 124 114 110 116 Q 96 114 92 121 Z" fill={outfitDark} opacity="0.55" />
            <line x1="103" y1="128" x2="102" y2="148" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
            <line x1="117" y1="128" x2="118" y2="148" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
            <path d="M 94 166 L 126 166 L 130 183 L 90 183 Z" fill={outfitDark} opacity="0.34" />
          </>
        )}
        {config.outfit === 'cardigan' && (
          <>
            <path d="M 98 122 L 106 188 L 114 188 L 122 122 Z" fill="#f8fafc" />
            <circle cx="110" cy="145" r="2" fill={outfitDark} />
            <circle cx="110" cy="159" r="2" fill={outfitDark} />
            <circle cx="110" cy="173" r="2" fill={outfitDark} />
          </>
        )}
        {config.outfit === 'varsity' && (
          <>
            <path d="M 103 122 L 103 189 L 117 189 L 117 122 Z" fill="#f8fafc" opacity="0.92" />
            <line x1="110" y1="125" x2="110" y2="189" stroke={outfitDark} strokeWidth="2" />
            <circle cx="95" cy="140" r="5" fill="#fef08a" />
          </>
        )}
        {config.outfit === 'overalls' && (
          <>
            <rect x={waistL + 2} y="144" width={waistWidth - 4} height="44" rx="4" fill={`url(#pants-${uid})`} />
            <rect x={shoulderL + 7} y="124" width="6" height="24" rx="2" fill={`url(#pants-${uid})`} />
            <rect x={shoulderR - 13} y="124" width="6" height="24" rx="2" fill={`url(#pants-${uid})`} />
            <circle cx={shoulderL + 10} cy="146" r="2.2" fill="#fef08a" />
            <circle cx={shoulderR - 10} cy="146" r="2.2" fill="#fef08a" />
            <rect x="102" y="156" width="16" height="14" rx="3" fill="rgba(255,255,255,0.16)" />
          </>
        )}
        {config.outfit === 'kimono' && (
          <>
            <path d="M 95 121 L 118 158 L 125 121" fill="none" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
            <path d="M 125 121 L 103 158" fill="none" stroke={outfitDark} strokeWidth="3.2" strokeLinecap="round" />
            <rect x={waistL} y="164" width={waistWidth} height="13" rx="3" fill={outfitDark} />
            <rect x="103" y="163" width="14" height="15" rx="3" fill="#fef08a" opacity="0.88" />
          </>
        )}
        {config.outfit === 'leather_jacket' && (
          <g>
            {/* Inner white tee */}
            <path d="M 101 122 L 103 189 L 117 189 L 119 122 Z" fill="#f8fafc" />
            {/* Structured leather lapels */}
            <path d="M 92 122 L 104 148 L 94 150 Z" fill={outfitDark} stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
            <path d="M 128 122 L 116 148 L 126 150 Z" fill={outfitDark} stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
            {/* Metallic zipper & glossy highlight */}
            <line x1="103" y1="146" x2="103" y2="188" stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="2.5 2" />
            <line x1="117" y1="146" x2="117" y2="188" stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="2.5 2" />
            <circle cx="96" cy="133" r="1.7" fill="#e2e8f0" />
            <circle cx="124" cy="133" r="1.7" fill="#e2e8f0" />
            <path d={`M ${shoulderL + 6} 135 Q ${shoulderL + 10} 152 ${shoulderL + 8} 170`} fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {config.outfit === 'denim_jacket' && (
          <g>
            <path d="M 102 122 L 104 189 L 116 189 L 118 122 Z" fill="#f1f5f9" />
            {/* Collar & contrast amber topstitching */}
            <path d="M 93 122 L 103 136 L 97 139 Z" fill={outfitLight} />
            <path d="M 127 122 L 117 136 L 123 139 Z" fill={outfitLight} />
            <line x1="101" y1="136" x2="101" y2="188" stroke="#fbbf24" strokeWidth="1" strokeDasharray="2.5 2" opacity="0.8" />
            <line x1="119" y1="136" x2="119" y2="188" stroke="#fbbf24" strokeWidth="1" strokeDasharray="2.5 2" opacity="0.8" />
            {/* Twin chest pockets with brass buttons */}
            <rect x="89" y="146" width="11" height="10" rx="2" fill={outfitDark} opacity="0.45" stroke="#fbbf24" strokeWidth="0.7" />
            <rect x="120" y="146" width="11" height="10" rx="2" fill={outfitDark} opacity="0.45" stroke="#fbbf24" strokeWidth="0.7" />
            <circle cx="94.5" cy="149" r="1.4" fill="#fde047" />
            <circle cx="125.5" cy="149" r="1.4" fill="#fde047" />
          </g>
        )}
        {config.outfit === 'cyber_tech' && (
          <g>
            {/* High tech collar */}
            <path d="M 95 119 Q 110 127 125 119 L 123 133 Q 110 139 97 133 Z" fill={outfitDark} />
            {/* Neon light strips */}
            <path d="M 97 134 L 110 144 L 123 134" fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="110" y1="144" x2="110" y2="188" stroke="#38bdf8" strokeWidth="1.6" opacity="0.85" />
            <rect x="91" y="156" width="12" height="5" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.9" />
            <rect x="117" y="156" width="12" height="5" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.9" />
          </g>
        )}
        {config.outfit === 'royal_cape' && (
          <g>
            {/* Draped mantle across shoulders */}
            <path
              d={`M ${shoulderL - 2} 126 Q ${cx} 118 ${shoulderR + 2} 126 L ${shoulderR + 6} 145 Q ${cx} 154 ${shoulderL - 6} 145 Z`}
              fill={outfitDark}
              stroke="#fbbf24"
              strokeWidth="1.4"
            />
            {/* Golden crest clasp */}
            <circle cx={cx} cy="134" r="5.2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.4" />
            <circle cx={cx} cy="134" r="2" fill="#ffffff" opacity="0.9" />
            {/* Vertical gold trim */}
            <line x1={cx} y1="140" x2={cx} y2="190" stroke="#fbbf24" strokeWidth="2" opacity="0.85" />
            <rect x={waistL} y="168" width={waistWidth} height="6" rx="2.5" fill="#f59e0b" />
          </g>
        )}
        {config.outfit === 'sweater' && (
          <g>
            {/* Ribbed cozy turtleneck collar */}
            <rect x="97" y="117" width="26" height="12" rx="6" fill={outfitLight} stroke={outfitDark} strokeWidth="0.9" />
            {/* Knit chevron texture */}
            <path d="M 90 144 L 96 140 L 102 144 L 110 140 L 118 144 L 124 140 L 130 144" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 90 156 L 96 152 L 102 156 L 110 152 L 118 156 L 124 152 L 130 156" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Ribbed hem */}
            <rect x={hipL + 1} y="182" width={hipWidth - 2} height="6" rx="3" fill={outfitDark} opacity="0.55" />
          </g>
        )}
        {config.outfit === 'trench_coat' && (
          <g>
            <path d="M 94 122 L 106 146 L 96 150 Z" fill={outfitDark} />
            <path d="M 126 122 L 114 146 L 124 150 Z" fill={outfitDark} />
            <rect x={waistL} y="164" width={waistWidth} height="6" rx="2" fill={outfitDark} />
            <rect x="106" y="163" width="8" height="8" rx="1.5" fill="#fbbf24" />
            <circle cx="101" cy="148" r="1.8" fill={outfitDark} />
            <circle cx="119" cy="148" r="1.8" fill={outfitDark} />
          </g>
        )}
        {config.outfit === 'astronaut' && (
          <g>
            <rect x="96" y="138" width="28" height="18" rx="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.4" />
            <circle cx="103" cy="147" r="2.6" fill="#38bdf8" />
            <circle cx="111" cy="147" r="2.6" fill="#ef4444" />
            <rect x="116" y="144" width="5" height="6" rx="1" fill="#22c55e" />
            <rect x={waistL} y="166" width={waistWidth} height="6" rx="2.5" fill="#cbd5e1" />
          </g>
        )}
        {config.outfit === 'streetwear' && (
          <g>
            <path d="M 97 121 Q 110 130 123 121" fill="none" stroke="#ffffff" strokeWidth="2.6" />
            <rect x="92" y="140" width="36" height="14" rx="4" fill="#0f172a" opacity="0.6" />
            <path d="M 98 147 L 122 147" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {config.outfit === 'polo' && (
          <g>
            <path d="M 97 120 L 106 132 L 110 126 L 114 132 L 123 120" fill={outfitLight} stroke={outfitDark} strokeWidth="0.9" />
            <line x1="110" y1="126" x2="110" y2="146" stroke={outfitDark} strokeWidth="1.6" />
            <circle cx="110" cy="133" r="1.4" fill="#ffffff" />
            <circle cx="110" cy="140" r="1.4" fill="#ffffff" />
          </g>
        )}
        {config.outfit === 'samurai' && (
          <g>
            <path d={`M ${shoulderL} 126 L ${shoulderR} 126 L ${waistR} 150 L ${waistL} 150 Z`} fill={outfitDark} stroke="#fbbf24" strokeWidth="1.2" />
            <line x1={waistL + 2} y1="158" x2={waistR - 2} y2="158" stroke="#fbbf24" strokeWidth="2" />
            <line x1={waistL + 2} y1="166" x2={waistR - 2} y2="166" stroke="#fbbf24" strokeWidth="2" />
            <circle cx="110" cy="138" r="5" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
          </g>
        )}
        {config.outfit === 'sport_jersey' && (
          <g>
            {/* V-neck athletic trim */}
            <path d="M 98 122 L 110 137 L 122 122" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Shoulder speed stripes */}
            <line x1={shoulderL + 4} y1="127" x2={shoulderL + 14} y2="123" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
            <line x1={shoulderR - 4} y1="127" x2={shoulderR - 14} y2="123" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
            {/* Chest emblem & number bar */}
            <circle cx="96" cy="144" r="4.5" fill="#fef08a" stroke={outfitDark} strokeWidth="1" />
            <text x="110" y="164" textAnchor="middle" fontSize="14" fontWeight="800" fill="rgba(255,255,255,0.9)" fontFamily="sans-serif">
              10
            </text>
          </g>
        )}
        {config.outfit === 'diamond_suit' && (
          <g>
            <polygon points="98,121 110,148 122,121" fill="#e0f2fe" />
            <polygon points="110,132 115,142 110,154 105,142" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.2" />
            <path d="M 92 122 L 106 152 L 96 154 Z" fill="rgba(255,255,255,0.42)" stroke="#bae6fd" strokeWidth="1" />
            <path d="M 128 122 L 114 152 L 124 154 Z" fill="rgba(255,255,255,0.42)" stroke="#bae6fd" strokeWidth="1" />
            <path d="M 92 142 L 94 146 L 98 147 L 94 148 L 92 152 L 90 148 L 86 147 L 90 146 Z" fill="#ffffff">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="1.4s" repeatCount="indefinite" />
            </path>
            <path d="M 128 158 L 129.5 161 L 133 162 L 129.5 163 L 128 166 L 126.5 163 L 123 162 L 126.5 161 Z" fill="#e0f2fe">
              <animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" />
            </path>
          </g>
        )}
        {config.outfit === 'golden_armor' && (
          <g>
            <ellipse cx="110" cy="148" rx="34" ry="26" fill="#fde047" opacity="0.22">
              <animate attributeName="rx" values="30;38;30" dur="1.8s" repeatCount="indefinite" />
            </ellipse>
            <path d={`M ${shoulderL - 4} 124 L ${shoulderR + 4} 124 L ${waistR} 156 L 110 166 L ${waistL} 156 Z`} fill="#f59e0b" stroke="#fef08a" strokeWidth="1.6" />
            <polygon points="110,131 117,144 110,157 103,144" fill="#fef08a" stroke="#b45309" strokeWidth="1" />
            <rect x={waistL} y="168" width={waistWidth} height="7" rx="3" fill="#b45309" stroke="#fde047" strokeWidth="1.2" />
            <path d="M 88 134 L 90 139 L 95 140 L 90 141 L 88 146 L 86 141 L 81 140 L 86 139 Z" fill="#fef08a">
              <animate attributeName="opacity" values="0.35;1;0.35" dur="1.3s" repeatCount="indefinite" />
            </path>
          </g>
        )}
        {config.outfit === 'neon_overlord' && (
          <g>
            <path d="M 93 118 L 104 136 L 116 136 L 127 118" fill="none" stroke="#38bdf8" strokeWidth="2.8">
              <animate attributeName="opacity" values="0.55;1;0.55" dur="1.1s" repeatCount="indefinite" />
            </path>
            <path d="M 94 144 L 110 156 L 126 144" fill="none" stroke="#ec4899" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 96 160 L 110 172 L 124 160" fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="110" cy="142" r="5" fill="#0f172a" stroke="#fde047" strokeWidth="1.6">
              <animate attributeName="r" values="4.2;5.8;4.2" dur="1.2s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {config.outfit === 'superhero_suit' && (
          <g>
            <circle cx="110" cy="148" r="18" fill="#fde047" opacity="0.22">
              <animate attributeName="r" values="15;21;15" dur="1.5s" repeatCount="indefinite" />
            </circle>
            <polygon points="97,136 123,136 119,156 110,164 101,156" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.4" />
            <path d="M 112 139 L 106 149 L 112 149 L 108 159" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x={waistL} y="172" width={waistWidth} height="7" rx="3" fill="#fbbf24" stroke="#b45309" strokeWidth="1" />
          </g>
        )}
        {config.outfit === 'wizard_robe' && (
          <g>
            <line x1="110" y1="122" x2="110" y2="188" stroke="#fde047" strokeWidth="2.4" />
            <path d="M 98 142 L 100 146 L 104 147 L 100 148 L 98 152 L 96 148 L 92 147 L 96 146 Z" fill="#fde047">
              <animate attributeName="opacity" values="0.35;1;0.35" dur="1.5s" repeatCount="indefinite" />
            </path>
            <path d="M 122 158 L 123.5 161 L 127 162 L 123.5 163 L 122 166 L 120.5 163 L 117 162 L 120.5 161 Z" fill="#38bdf8">
              <animate attributeName="opacity" values="1;0.35;1" dur="1.5s" repeatCount="indefinite" />
            </path>
            <circle cx="97" cy="168" r="2.4" fill="#fde047" />
            <circle cx="122" cy="138" r="2.4" fill="#e879f9" />
          </g>
        )}
        {config.outfit === 'dragon_king' && (
          <g>
            <ellipse cx="110" cy="146" rx="36" ry="26" fill="#ef4444" opacity="0.28">
              <animate attributeName="rx" values="32;40;32" dur="1.3s" repeatCount="indefinite" />
            </ellipse>
            <path d={`M ${shoulderL - 6} 125 L ${shoulderL + 10} 116 L ${shoulderL + 14} 134 Z`} fill="#fbbf24" stroke="#7f1d1d" strokeWidth="1.3" />
            <path d={`M ${shoulderR + 6} 125 L ${shoulderR - 10} 116 L ${shoulderR - 14} 134 Z`} fill="#fbbf24" stroke="#7f1d1d" strokeWidth="1.3" />
            <polygon points="110,130 122,145 110,162 98,145" fill="#991b1b" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="110" cy="146" r="4.8" fill="#fde047">
              <animate attributeName="r" values="4.2;5.8;4.2" dur="1.1s" repeatCount="indefinite" />
            </circle>
            <rect x={waistL} y="170" width={waistWidth} height="7" rx="3" fill="#fbbf24" />
          </g>
        )}

        {/* Specular Chest Highlight */}
        <path
          d={`M ${shoulderL + 10} 128 Q 106 123 116 128`}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Pinched Shirt Peak (exact anchor point where finger/cursor grabs the shirt) */}
        {isHanging && (
          <g>
            <path
              d="M 101 128 Q 107 122 110 116 Q 113 122 119 128 Q 110 132 101 128 Z"
              fill={outfitLight}
              stroke={outfitDark}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M 106 127 L 110 118 L 114 127"
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>
        )}
        </g>

        {/* NECK */}
        <rect x="101" y="106" width="18" height="18" rx="8" fill={`url(#skin-${uid})`} />
        <ellipse cx={cx} cy="112" rx="10" ry="4" fill="rgba(0,0,0,0.16)" />

        {/* EARS (6 styles) */}
        {config.earStyle === 'small' && (
          <g>
            <ellipse cx="74" cy="80" rx="4.5" ry="6.5" fill={`url(#skin-${uid})`} />
            <ellipse cx="146" cy="80" rx="4.5" ry="6.5" fill={`url(#skin-${uid})`} />
          </g>
        )}
        {config.earStyle === 'wide' && (
          <g>
            <ellipse cx="71" cy="79" rx="8.5" ry="10.5" fill={`url(#skin-${uid})`} />
            <ellipse cx="72" cy="79" rx="3.8" ry="5" fill={skinDark} opacity="0.3" />
            <ellipse cx="149" cy="79" rx="8.5" ry="10.5" fill={`url(#skin-${uid})`} />
            <ellipse cx="148" cy="79" rx="3.8" ry="5" fill={skinDark} opacity="0.3" />
          </g>
        )}
        {config.earStyle === 'pointed' && (
          <g>
            <path d="M 75 73 L 64 70 L 73 88 Z" fill={`url(#skin-${uid})`} />
            <path d="M 145 73 L 156 70 L 147 88 Z" fill={`url(#skin-${uid})`} />
          </g>
        )}
        {config.earStyle === 'elf' && (
          <g>
            <path d="M 76 72 L 56 64 L 68 85 Q 73 88 76 85 Z" fill={`url(#skin-${uid})`} />
            <path d="M 144 72 L 164 64 L 152 85 Q 147 88 144 85 Z" fill={`url(#skin-${uid})`} />
          </g>
        )}
        {(config.earStyle === 'round' ||
          config.earStyle === 'pierced' ||
          config.earStyle === 'double_pierced' ||
          config.earStyle === 'gauged' ||
          config.earStyle === 'rounded_big' ||
          config.earStyle === 'pointed_long' ||
          config.earStyle === 'ear_cuff') && (
          <g>
            {config.earStyle === 'pointed_long' ? (
              <>
                <path d="M 76 72 L 50 58 L 66 86 Q 73 89 76 85 Z" fill={`url(#skin-${uid})`} />
                <path d="M 144 72 L 170 58 L 154 86 Q 147 89 144 85 Z" fill={`url(#skin-${uid})`} />
              </>
            ) : (
              <>
                <ellipse cx="72.5" cy="80" rx={config.earStyle === 'rounded_big' ? 8 : 6.2} ry={config.earStyle === 'rounded_big' ? 10.5 : 8.8} fill={`url(#skin-${uid})`} />
                <ellipse cx="73.5" cy="80" rx="2.5" ry="4.2" fill={skinDark} opacity="0.3" />
                <ellipse cx="147.5" cy="80" rx={config.earStyle === 'rounded_big' ? 8 : 6.2} ry={config.earStyle === 'rounded_big' ? 10.5 : 8.8} fill={`url(#skin-${uid})`} />
                <ellipse cx="146.5" cy="80" rx="2.5" ry="4.2" fill={skinDark} opacity="0.3" />
              </>
            )}
            {(config.earStyle === 'pierced' || config.earStyle === 'double_pierced') && (
              <g>
                <circle cx="71" cy="87" r="2.3" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.7" />
                <circle cx="149" cy="87" r="2.3" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.7" />
                <circle cx="70" cy="75" r="1.5" fill="#e2e8f0" />
                {config.earStyle === 'double_pierced' && (
                  <>
                    <circle cx="150" cy="75" r="1.5" fill="#e2e8f0" />
                    <circle cx="69" cy="82" r="1.5" fill="#fbbf24" />
                    <circle cx="151" cy="82" r="1.5" fill="#fbbf24" />
                  </>
                )}
              </g>
            )}
            {config.earStyle === 'gauged' && (
              <g>
                <circle cx="71.5" cy="86" r="3.4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.2" />
                <circle cx="148.5" cy="86" r="3.4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.2" />
              </g>
            )}
            {config.earStyle === 'ear_cuff' && (
              <g stroke="#fbbf24" strokeWidth="2.2" fill="none" strokeLinecap="round">
                <path d="M 67 78 Q 71 76 74 79" />
                <path d="M 146 79 Q 149 76 153 78" />
              </g>
            )}
          </g>
        )}

        {/* HEAD / FACE SHAPE (with 3D rim light & subtle hair-cast forehead shadow) */}
        <path d={facePath} fill={`url(#skin-${uid})`} stroke={skinDark} strokeWidth="0.6" strokeOpacity="0.35" />

        {/* Soft rim light along right cheekbone & forehead 3D specular */}
        <ellipse cx="98" cy="57" rx="13" ry="5.5" fill="rgba(255,255,255,0.26)" />
        <path
          d="M 139 58 C 145 70, 144 92, 134 104"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {config.hairStyle !== 'bald' && config.hairStyle !== 'buzz' && (
          <path
            d="M 75 60 Q 110 50 145 60 Q 110 56 75 60 Z"
            fill={skinDark}
            opacity="0.18"
          />
        )}

        {/* EXPRESSION LINES / CHEEK DETAILS (8 options) */}
        {(config.expressionLines === 'blush' || config.expressionLines === 'rosy_freckles') && (
          <>
            <ellipse cx="85" cy="88" rx="9.5" ry="5.8" fill={`url(#blush-${uid})`} />
            <ellipse cx="135" cy="88" rx="9.5" ry="5.8" fill={`url(#blush-${uid})`} />
          </>
        )}
        {config.expressionLines === 'scar' && (
          <path d="M 128 63 L 136 88" fill="none" stroke="#991b1b" strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
        )}
        {config.expressionLines === 'star_sticker' && (
          <path d="M 134 83 L 135.5 86.2 L 139 86.7 L 136.5 89 L 137 92.4 L 134 90.8 L 131 92.4 L 131.5 89 L 129 86.7 L 132.5 86.2 Z" fill="#fde047" stroke="#f59e0b" strokeWidth="0.6" />
        )}
        {config.expressionLines === 'bandaid' && (
          <g transform="rotate(-12 134 87)">
            <rect x="125" y="83" width="17" height="7" rx="3" fill="#fcd34d" stroke="#d97706" strokeWidth="0.8" />
            <rect x="131" y="84" width="5" height="5" rx="1" fill="#fef3c7" />
          </g>
        )}
        {config.expressionLines === 'vitiligo' && (
          <g fill={lightenHex(skinBase, 0.42)} opacity="0.65">
            <ellipse cx="86" cy="88" rx="9" ry="6" />
            <ellipse cx="132" cy="72" rx="7" ry="5" />
          </g>
        )}
        {config.expressionLines === 'heart_stamp' && (
          <path d="M 134 89 C 134 89, 129 85.5, 130.5 83.5 C 131.8 82, 134 83.8, 134 84.8 C 134 83.8, 136.2 82, 137.5 83.5 C 139 85.5, 134 89, 134 89 Z" fill="#f43f5e" />
        )}
        {(config.expressionLines === 'freckles' || config.expressionLines === 'rosy_freckles') && (
          <g fill={skinDark} opacity="0.65">
            <circle cx="83" cy="86" r="1.1" />
            <circle cx="88" cy="89" r="1.1" />
            <circle cx="92" cy="86" r="1" />
            <circle cx="137" cy="86" r="1.1" />
            <circle cx="132" cy="89" r="1.1" />
            <circle cx="128" cy="86" r="1" />
          </g>
        )}
        {config.expressionLines === 'dimples' && (
          <g stroke={skinDark} strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7">
            <path d="M 94 94 Q 91 97 94 100" />
            <path d="M 126 94 Q 129 97 126 100" />
          </g>
        )}
        {config.expressionLines === 'laugh_lines' && (
          <g stroke={skinDark} strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.58">
            <path d="M 94 87 C 90 92, 90 98, 93 102" />
            <path d="M 126 87 C 130 92, 130 98, 127 102" />
          </g>
        )}
        {config.expressionLines === 'mole' && (
          <>
            <ellipse cx="85" cy="88" rx="8" ry="4.5" fill={`url(#blush-${uid})`} opacity="0.6" />
            <ellipse cx="135" cy="88" rx="8" ry="4.5" fill={`url(#blush-${uid})`} opacity="0.6" />
            <circle cx="129" cy="86" r="1.6" fill="#3f2718" />
          </>
        )}
        {config.expressionLines === 'anime_shine' && (
          <>
            <ellipse cx="85" cy="88" rx="9" ry="5" fill={`url(#blush-${uid})`} />
            <ellipse cx="135" cy="88" rx="9" ry="5" fill={`url(#blush-${uid})`} />
            <g stroke="#fb7185" strokeWidth="1.3" strokeLinecap="round" opacity="0.72">
              <line x1="81" y1="86" x2="79" y2="90" />
              <line x1="85" y1="86" x2="83" y2="90" />
              <line x1="135" y1="86" x2="133" y2="90" />
              <line x1="139" y1="86" x2="137" y2="90" />
            </g>
          </>
        )}

        {/* FACIAL HAIR (10 sculpted styles with jawline fit & hair texture) */}
        {config.facialHair === 'stubble' && (
          <g>
            <path
              d="M 76 86 C 78 106, 92 115, 110 115 C 128 115, 142 106, 144 86 C 138 97, 125 102, 110 102 C 95 102, 82 97, 76 86 Z"
              fill={hairDark}
              opacity="0.28"
            />
            <path d="M 95 92 Q 110 88 125 92" fill="none" stroke={hairDark} strokeWidth="2.4" strokeLinecap="round" opacity="0.24" />
          </g>
        )}
        {config.facialHair === 'mustache' && (
          <g>
            <path
              d="M 93 92.5 Q 102 85.5 110 90 Q 118 85.5 127 92.5 Q 120 96 110 92.5 Q 100 96 93 92.5 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 99 90.5 Q 104 88.5 108 90.5 M 112 90.5 Q 116 88.5 121 90.5" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeLinecap="round" />
          </g>
        )}
        {config.facialHair === 'goatee' && (
          <g>
            <path
              d="M 100 101 Q 110 105 120 101 L 117 116.5 Q 110 120 103 116.5 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <line x1="110" y1="104" x2="110" y2="115" stroke={hairDeep} strokeWidth="0.9" opacity="0.45" />
          </g>
        )}
        {config.facialHair === 'anchor' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.6">
            <path d="M 95 92 Q 103 86.5 110 90 Q 117 86.5 125 92 Q 117 94.5 110 92 Q 103 94.5 95 92 Z" />
            <path d="M 93 106 Q 110 119 127 106 L 122 115 Q 110 121 98 115 Z" />
            <rect x="108" y="102" width="4" height="12" rx="2" />
          </g>
        )}
        {config.facialHair === 'short_boxed' && (
          <g>
            <path
              d="M 75 84 C 76 107, 91 116.5, 110 116.5 C 129 116.5, 144 107, 145 84 L 141 85 C 139 98, 126 104, 110 104 C 94 104, 81 98, 79 85 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path
              d="M 96 92 Q 103 87.5 110 90.5 Q 117 87.5 124 92 Q 118 94.5 110 92.5 Q 102 94.5 96 92 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 88 107 Q 110 112 132 107" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {config.facialHair === 'van_dyke' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.65">
            <path d="M 92 92 Q 101 86 110 90.5 Q 119 86 128 92 Q 123 95 110 92.5 Q 97 95 92 92 Z" />
            <path d="M 101 103 Q 110 106 119 103 L 114 119 Q 110 123 106 119 Z" />
          </g>
        )}
        {config.facialHair === 'beard' && (
          <g>
            <path
              d="M 74 83 C 75 108, 90 119, 110 119 C 130 119, 145 108, 146 83 C 140 96, 127 101, 110 101 C 93 101, 80 96, 74 83 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.75"
            />
            <path d="M 86 105 Q 110 114 134 105" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}
        {config.facialHair === 'full_fluffy' && (
          <g>
            <path
              d="M 72 79 C 70 113, 87 127, 110 127 C 133 127, 150 113, 148 79 C 142 92, 128 96, 110 96 C 92 96, 78 92, 72 79 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.8"
            />
            <path d="M 84 108 Q 110 120 136 108" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 96 116 L 98 123 M 110 118 L 110 125 M 124 116 L 122 123" stroke={hairDeep} strokeWidth="1.1" opacity="0.45" strokeLinecap="round" />
          </g>
        )}
        {config.facialHair === 'viking' && (
          <g>
            <path
              d="M 71 78 C 69 112, 82 130, 102 138 L 110 144 L 118 138 C 138 130, 151 112, 149 78 C 142 91, 128 95, 110 95 C 92 95, 78 91, 71 78 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.85"
            />
            {/* Sculpted beard strands + golden bead ring */}
            <path d="M 88 106 C 90 120, 96 128, 104 134 M 132 106 C 130 120, 124 128, 116 134" fill="none" stroke={hairDeep} strokeWidth="1.3" opacity="0.5" strokeLinecap="round" />
            <rect x="105" y="131" width="10" height="4.5" rx="2" fill="#f59e0b" stroke="#92400e" strokeWidth="0.8" />
          </g>
        )}
        {config.facialHair === 'imperial' && (
          <path d="M 88 90 Q 98 84 110 90 Q 122 84 132 90 Q 134 95 125 94 Q 116 92 110 93 Q 104 92 95 94 Q 86 95 88 90 Z" fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.6" />
        )}
        {config.facialHair === 'soul_patch' && (
          <path d="M 106 102 L 114 102 L 110 112 Z" fill={`url(#hair-${uid})`} />
        )}
        {config.facialHair === 'mutton_chops' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.6">
            <path d="M 73 79 C 72 95, 79 108, 93 111 L 94 101 C 85 98, 80 91, 79 80 Z" />
            <path d="M 147 79 C 148 95, 141 108, 127 111 L 126 101 C 135 98, 140 91, 141 80 Z" />
          </g>
        )}
        {config.facialHair === 'handlebar' && (
          <path d="M 85 88 C 82 95, 92 96, 110 92 C 128 96, 138 95, 135 88 C 132 92, 122 87, 110 90 C 98 87, 88 92, 85 88 Z" fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.6" />
        )}
        {config.facialHair === 'chin_curtain' && (
          <path d="M 74 82 C 74 108, 90 118, 110 118 C 130 118, 146 108, 146 82 L 142 84 C 140 102, 127 110, 110 110 C 93 110, 80 102, 78 84 Z" fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.65" />
        )}

        {/* EYES (8 styles + closed serene override for Meditate / Visualize) */}
        <g>
          {isEyesClosedPose ? (
            <g stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" fill="none">
              <path d="M 88 77 Q 96 82.5 104 77" />
              <path d="M 116 77 Q 124 82.5 132 77" />
              {isFemale && (
                <>
                  <path d="M 88 77 L 85.5 75.5" strokeWidth="1.6" />
                  <path d="M 132 77 L 134.5 75.5" strokeWidth="1.6" />
                </>
              )}
            </g>
          ) : (
            <>
          {config.eyeStyle === 'happy' && (
            <g stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" fill="none">
              <path d="M 89 77 Q 96 69 103 77" />
              <path d="M 117 77 Q 124 69 131 77" />
            </g>
          )}
          {config.eyeStyle === 'wink' && (
            <>
              <ellipse cx="96" cy="77" rx="5.8" ry="6.8" fill={eyeIris} />
              <ellipse cx="96" cy="79" rx="4.2" ry="3.4" fill={lightenHex(eyeIris, 0.25)} opacity="0.65" />
              <circle cx="94" cy="74.4" r="2.3" fill="#ffffff" />
              <circle cx="98.2" cy="79.5" r="1" fill="#ffffff" opacity="0.9" />
              <path d="M 117 77 Q 124 70 131 77" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </>
          )}
          {config.eyeStyle === 'sleepy' && (
            <g>
              <path d="M 89 76 Q 96 82 103 76" fill={eyeIris} />
              <path d="M 89 76 Q 96 74 103 76" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              <circle cx="94" cy="77.5" r="1.2" fill="#ffffff" />
              <path d="M 117 76 Q 124 82 131 76" fill={eyeIris} />
              <path d="M 117 76 Q 124 74 131 76" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              <circle cx="122" cy="77.5" r="1.2" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'cat' && (
            <g>
              <ellipse cx="96" cy="77" rx="5.8" ry="6.2" fill="#f8fafc" />
              <ellipse cx="96" cy="77" rx="4.6" ry="5.4" fill={eyeIris} />
              <ellipse cx="96" cy="77" rx="1.6" ry="4.4" fill="#0f172a" />
              <circle cx="94.5" cy="74.5" r="1.6" fill="#ffffff" />

              <ellipse cx="124" cy="77" rx="5.8" ry="6.2" fill="#f8fafc" />
              <ellipse cx="124" cy="77" rx="4.6" ry="5.4" fill={eyeIris} />
              <ellipse cx="124" cy="77" rx="1.6" ry="4.4" fill="#0f172a" />
              <circle cx="122.5" cy="74.5" r="1.6" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'starry' && (
            <g>
              <ellipse cx="96" cy="77" rx="6.2" ry="7.2" fill={eyeIris} />
              <path d="M 96 72 L 97.3 75.5 L 101 76.5 L 97.3 77.5 L 96 81 L 94.7 77.5 L 91 76.5 L 94.7 75.5 Z" fill="#fef08a" />
              <circle cx="93.5" cy="73.5" r="1.5" fill="#ffffff" />

              <ellipse cx="124" cy="77" rx="6.2" ry="7.2" fill={eyeIris} />
              <path d="M 124 72 L 125.3 75.5 L 129 76.5 L 125.3 77.5 L 124 81 L 122.7 77.5 L 119 76.5 L 122.7 75.5 Z" fill="#fef08a" />
              <circle cx="121.5" cy="73.5" r="1.5" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'wide' && (
            <g>
              <circle cx="96" cy="77" r="7.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
              <circle cx="96" cy="77" r="5.2" fill={eyeIris} />
              <circle cx="96" cy="77" r="2.6" fill="#0f172a" />
              <circle cx="94" cy="74.5" r="2.1" fill="#ffffff" />
              <circle cx="124" cy="77" r="7.4" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
              <circle cx="124" cy="77" r="5.2" fill={eyeIris} />
              <circle cx="124" cy="77" r="2.6" fill="#0f172a" />
              <circle cx="122" cy="74.5" r="2.1" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'focused' && (
            <g>
              <path d="M 88 74 L 104 75.5 Q 103 82 96 82 Q 89 82 88 74 Z" fill={eyeIris} />
              <circle cx="95" cy="77" r="2.2" fill="#0f172a" />
              <circle cx="93.5" cy="75.5" r="1.4" fill="#ffffff" />
              <path d="M 132 74 L 116 75.5 Q 117 82 124 82 Q 131 82 132 74 Z" fill={eyeIris} />
              <circle cx="125" cy="77" r="2.2" fill="#0f172a" />
              <circle cx="123.5" cy="75.5" r="1.4" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'fox' && (
            <g>
              <path d="M 87 74 Q 96 71 104 78 Q 96 82 87 74 Z" fill={eyeIris} />
              <circle cx="96" cy="76.5" r="1.5" fill="#ffffff" />
              <path d="M 133 74 Q 124 71 116 78 Q 124 82 133 74 Z" fill={eyeIris} />
              <circle cx="124" cy="76.5" r="1.5" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'heart_eyes' && (
            <g fill="#f43f5e">
              <path d="M 96 83 C 96 83, 88 77.5, 90.5 73.5 C 92.2 71, 96 73.5, 96 75.2 C 96 73.5, 99.8 71, 101.5 73.5 C 104 77.5, 96 83, 96 83 Z" />
              <path d="M 124 83 C 124 83, 116 77.5, 118.5 73.5 C 120.2 71, 124 73.5, 124 75.2 C 124 73.5, 127.8 71, 129.5 73.5 C 132 77.5, 124 83, 124 83 Z" />
            </g>
          )}
          {config.eyeStyle === 'cyber' && (
            <g>
              <rect x="89" y="73" width="14" height="8" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.4" />
              <line x1="92" y1="77" x2="100" y2="77" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
              <rect x="117" y="73" width="14" height="8" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.4" />
              <line x1="120" y1="77" x2="128" y2="77" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          )}
          {config.eyeStyle === 'calm' && (
            <g>
              <circle cx="96" cy="77" r="4.8" fill={eyeIris} />
              <circle cx="94.5" cy="75.3" r="1.6" fill="#ffffff" />
              <circle cx="124" cy="77" r="4.8" fill={eyeIris} />
              <circle cx="122.5" cy="75.3" r="1.6" fill="#ffffff" />
            </g>
          )}
          {config.eyeStyle === 'almond' && (
            <g>
              <path d="M 88 77 Q 96 69 104 77 Q 96 84 88 77 Z" fill="#ffffff" />
              <circle cx="96" cy="77" r="4.4" fill={eyeIris} />
              <circle cx="94.5" cy="75.4" r="1.5" fill="#ffffff" />
              <path d="M 88 77 Q 96 69 104 77" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />

              <path d="M 116 77 Q 124 69 132 77 Q 124 84 116 77 Z" fill="#ffffff" />
              <circle cx="124" cy="77" r="4.4" fill={eyeIris} />
              <circle cx="122.5" cy="75.4" r="1.5" fill="#ffffff" />
              <path d="M 116 77 Q 124 69 132 77" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          )}
          {(!config.eyeStyle || config.eyeStyle === 'sparkle') && (
            <g>
              {/* Left 3D glossy eye */}
              <ellipse cx="96" cy="77" rx="6.2" ry="7.1" fill="#f8fafc" />
              <ellipse cx="96" cy="77.2" rx="5.5" ry="6.4" fill={`url(#iris-${uid})`} />
              <circle cx="96" cy="77.2" r="2.7" fill="#0f172a" />
              <ellipse cx="96" cy="80.2" rx="3.4" ry="1.8" fill={eyeIrisLight} opacity="0.72" />
              <circle cx="93.8" cy="74.2" r="2.3" fill="#ffffff" />
              <circle cx="98.3" cy="79.8" r="1.05" fill="#ffffff" opacity="0.92" />

              {/* Right 3D glossy eye */}
              <ellipse cx="124" cy="77" rx="6.2" ry="7.1" fill="#f8fafc" />
              <ellipse cx="124" cy="77.2" rx="5.5" ry="6.4" fill={`url(#iris-${uid})`} />
              <circle cx="124" cy="77.2" r="2.7" fill="#0f172a" />
              <ellipse cx="124" cy="80.2" rx="3.4" ry="1.8" fill={eyeIrisLight} opacity="0.72" />
              <circle cx="121.8" cy="74.2" r="2.3" fill="#ffffff" />
              <circle cx="126.3" cy="79.8" r="1.05" fill="#ffffff" opacity="0.92" />
            </g>
          )}

          {/* Eyelashes for Female style */}
          {isFemale && config.eyeStyle !== 'happy' && (
            <g stroke="#0f172a" strokeWidth="1.7" strokeLinecap="round" fill="none">
              <path d="M 89 72 Q 96 68.5 102 72" />
              <path d="M 89 72 L 86 69.5" />
              <path d="M 118 72 Q 124 68.5 131 72" />
              <path d="M 131 72 L 134 69.5" />
            </g>
          )}
            </>
          )}
        </g>

        {/* PROPS INTEGRADAS NA FRENTE DO CORPO (LIVRO EM LEITURA / CADERNO EM DIÁRIO) */}
        {isReading && (
          <g>
            {/* Livro aberto estilizado com capa dura + páginas virando */}
            <path d="M 82 158 L 110 164 L 110 192 L 82 186 Z" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.2" />
            <path d="M 138 158 L 110 164 L 110 192 L 138 186 Z" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1.2" />
            <path d="M 85 156 L 109 162 L 109 188 L 85 182 Z" fill="#f8fafc" />
            <path d="M 135 156 L 111 162 L 111 188 L 135 182 Z" fill="#f1f5f9" />
            {/* Linhas sutis do texto */}
            <line x1="89" y1="164" x2="105" y2="167" stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="89" y1="170" x2="105" y2="173" stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="115" y1="167" x2="131" y2="164" stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="115" y1="173" x2="131" y2="170" stroke="#94a3b8" strokeWidth="1.2" />
            {/* Página animada virando */}
            <path d="M 110 162 Q 122 153 133 158 L 133 182 Q 122 179 110 188 Z" fill="#ffffff" opacity="0.85">
              <animate
                attributeName="d"
                values="M 110 162 Q 122 154 133 158 L 133 182 Q 122 179 110 188 Z; M 110 162 Q 110 148 110 156 L 110 184 Q 110 178 110 188 Z; M 110 162 Q 98 154 87 158 L 87 182 Q 98 179 110 188 Z; M 110 162 Q 122 154 133 158 L 133 182 Q 122 179 110 188 Z"
                dur="3.4s"
                repeatCount="indefinite"
              />
            </path>
          </g>
        )}
        {isWriting && (
          <g>
            {/* Caderno aberto na frente do tronco */}
            <path d="M 84 162 L 110 167 L 110 194 L 84 189 Z" fill="#334155" stroke="#fbbf24" strokeWidth="1.2" />
            <path d="M 134 162 L 110 167 L 110 194 L 134 189 Z" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.2" />
            <path d="M 87 160 L 109 165 L 109 190 L 87 185 Z" fill="#fefce8" />
            <path d="M 131 160 L 111 165 L 111 190 L 131 185 Z" fill="#fef9c3" />
            <line x1="90" y1="168" x2="105" y2="171" stroke="#cbd5e1" strokeWidth="1.2" />
            <line x1="90" y1="175" x2="105" y2="178" stroke="#cbd5e1" strokeWidth="1.2" />
            <line x1="114" y1="171" x2="127" y2="168" stroke="#cbd5e1" strokeWidth="1.2" />
            <line x1="114" y1="178" x2="127" y2="175" stroke="#cbd5e1" strokeWidth="1.2" />
            {/* Mão esquerda segurando o caderno + mão direita com caneta POR CIMA das páginas (z-order correto) */}
            <circle cx="85" cy="175" r="5.2" fill={`url(#skin-${uid})`} stroke={skinDark} strokeWidth="0.6" />
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="-3,0; 4,-2; -2,2; 3,1; -3,0"
                dur="1.4s"
                repeatCount="indefinite"
              />
              <circle cx="123" cy="172" r="5.5" fill={`url(#skin-${uid})`} stroke={skinDark} strokeWidth="0.6" />
              <line x1="122" y1="172" x2="112" y2="180" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="111.5" cy="180.5" r="1.4" fill="#0f172a" />
            </g>
          </g>
        )}

        {/* EYEBROWS (6 styles + angry/sad override) */}
        <g fill="none" stroke={isAngry ? '#7f1d1d' : hairDark} strokeLinecap="round">
          {isAngry ? (
            <>
              <path d="M 85 61.5 L 103.5 70" strokeWidth="3.2" />
              <path d="M 135 61.5 L 116.5 70" strokeWidth="3.2" />
            </>
          ) : isSad ? (
            <>
              <path d="M 86 68 Q 95 65 103 62" strokeWidth="2.5" />
              <path d="M 134 68 Q 125 65 117 62" strokeWidth="2.5" />
            </>
          ) : (
            <>
          {config.eyebrowStyle === 'determined' && (
            <>
              <path d="M 88 65 L 102 68" strokeWidth="2.6" />
              <path d="M 132 65 L 118 68" strokeWidth="2.6" />
            </>
          )}
          {config.eyebrowStyle === 'arched' && (
            <>
              <path d="M 87 67 Q 95 59 103 66" strokeWidth="2.1" />
              <path d="M 117 66 Q 125 59 133 67" strokeWidth="2.1" />
            </>
          )}
          {config.eyebrowStyle === 'thick' && (
            <>
              <path d="M 87 65.5 Q 95 63 103 65.5" strokeWidth="3.8" />
              <path d="M 117 65.5 Q 125 63 133 65.5" strokeWidth="3.8" />
            </>
          )}
          {config.eyebrowStyle === 'straight' && (
            <>
              <line x1="88" y1="65.5" x2="102" y2="65.5" strokeWidth="2.4" />
              <line x1="118" y1="65.5" x2="132" y2="65.5" strokeWidth="2.4" />
            </>
          )}
          {config.eyebrowStyle === 'cheerful' && (
            <>
              <path d="M 88 64 Q 95 60 102 63.5" strokeWidth="2.3" />
              <path d="M 118 63.5 Q 125 60 132 64" strokeWidth="2.3" />
            </>
          )}
          {config.eyebrowStyle === 'flat' && (
            <>
              <line x1="89" y1="66" x2="101" y2="66" strokeWidth="1.7" />
              <line x1="119" y1="66" x2="131" y2="66" strokeWidth="1.7" />
            </>
          )}
          {config.eyebrowStyle === 'high_arch' && (
            <>
              <path d="M 87 67 Q 95 57 103 65" strokeWidth="2.2" />
              <path d="M 117 65 Q 125 57 133 67" strokeWidth="2.2" />
            </>
          )}
          {config.eyebrowStyle === 'slit' && (
            <>
              <path d="M 87 65.5 Q 95 62.5 103 65.5" strokeWidth="3.2" />
              <path d="M 117 65.5 L 125 63.8 M 128 64.5 L 133 65.8" strokeWidth="3.2" />
            </>
          )}
          {config.eyebrowStyle === 'feathered' && (
            <>
              <path d="M 87 66 Q 95 62 103 65" strokeWidth="2.6" strokeDasharray="3 1" />
              <path d="M 117 65 Q 125 62 133 66" strokeWidth="2.6" strokeDasharray="3 1" />
            </>
          )}
          {config.eyebrowStyle === 'bushy' && (
            <>
              <path d="M 86 65.5 Q 95 62 104 65.5" strokeWidth="4.6" />
              <path d="M 116 65.5 Q 125 62 134 65.5" strokeWidth="4.6" />
            </>
          )}
          {(!config.eyebrowStyle || config.eyebrowStyle === 'soft') && (
            <>
              <path d="M 88 66 Q 96 62 102 65.5" strokeWidth="2.3" />
              <path d="M 118 65.5 Q 124 62 132 66" strokeWidth="2.3" />
            </>
          )}
            </>
          )}
        </g>

        {/* SAD TEARDROP CUE */}
        {isSad && (
          <g>
            <path
              d="M 134 83 C 134 83, 138 89, 134 92 C 130 89, 134 83, 134 83 Z"
              fill="#38bdf8"
              opacity="0.88"
            />
            <circle cx="133" cy="89" r="1" fill="#ffffff" opacity="0.85" />
          </g>
        )}

        {/* ANGRY CHEEK BLUSH & POP MARK */}
        {isAngry && (
          <g>
            <ellipse cx="86" cy="87" rx="7.5" ry="4" fill="#ef4444" opacity="0.34" />
            <ellipse cx="134" cy="87" rx="7.5" ry="4" fill="#ef4444" opacity="0.34" />
            <g stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M 149 44 Q 154 49 149 54" />
              <path d="M 161 44 Q 156 49 161 54" />
              <path d="M 150 43 Q 155 48 160 43" />
              <path d="M 150 55 Q 155 50 160 55" />
            </g>
          </g>
        )}

        {/* NOSE (6 cute styles) */}
        <g>
          {config.noseStyle === 'round' && (
            <ellipse cx="110" cy="83.5" rx="3.8" ry="2.6" fill={skinDark} opacity="0.45" />
          )}
          {config.noseStyle === 'pointed' && (
            <path d="M 110 78 L 113 84 L 108 85" fill="none" stroke={skinDark} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {config.noseStyle === 'upturned' && (
            <path d="M 109 79 Q 112 83 108 85" fill="none" stroke={skinDark} strokeWidth="1.9" strokeLinecap="round" />
          )}
          {config.noseStyle === 'wide' && (
            <path d="M 105.5 83 Q 110 86.5 114.5 83" fill="none" stroke={skinDark} strokeWidth="2.1" strokeLinecap="round" />
          )}
          {config.noseStyle === 'minimal' && (
            <circle cx="110" cy="83.5" r="1.4" fill={skinDark} opacity="0.7" />
          )}
          {config.noseStyle === 'roman' && (
            <path d="M 109 75 L 112 83 L 107.5 85.5" fill="none" stroke={skinDark} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {config.noseStyle === 'long' && (
            <path d="M 110 74 L 110 85 Q 108 86.5 112 86" fill="none" stroke={skinDark} strokeWidth="1.7" strokeLinecap="round" />
          )}
          {config.noseStyle === 'cute_dot' && (
            <g>
              <circle cx="110" cy="83.5" r="2.2" fill={skinDark} opacity="0.35" />
              <circle cx="109.2" cy="82.7" r="0.9" fill="#ffffff" opacity="0.8" />
            </g>
          )}
          {config.noseStyle === 'curved' && (
            <path d="M 108 79 C 113 81, 113 85, 108 86" fill="none" stroke={skinDark} strokeWidth="1.9" strokeLinecap="round" />
          )}
          {config.noseStyle === 'bridge' && (
            <g stroke={skinDark} strokeWidth="1.7" fill="none" strokeLinecap="round">
              <line x1="110" y1="74" x2="110" y2="82" opacity="0.45" />
              <path d="M 107 84 Q 110 86.5 113 84" />
            </g>
          )}
          {(!config.noseStyle || config.noseStyle === 'button') && (
            <path d="M 107.5 82.5 Q 110 85.8 112.5 82.5" fill="none" stroke={skinDark} strokeWidth="1.9" strokeLinecap="round" />
          )}
        </g>

        {/* MOUTH (8 cute styles + playful surprised 'O' when hanging + angry shout) */}
        <g>
          {isAngry ? (
            <g>
              <path
                d="M 100 100 Q 110 89.5 120 100 Q 110 106 100 100 Z"
                fill="#991b1b"
                stroke="#7f1d1d"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M 103 97.5 Q 110 93.5 117 97.5 Z" fill="#ffffff" />
              <ellipse cx="110" cy="101.2" rx="4.2" ry="1.8" fill="#fb7185" />
            </g>
          ) : isSad ? (
            <path
              d="M 101 100 Q 110 92.5 119 100"
              fill="none"
              stroke="#6b2b1e"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          ) : isFlex ? (
            <g>
              <path d="M 99 94 Q 110 107 121 94 Z" fill="#9f1239" stroke="#7c2d12" strokeWidth="1.2" strokeLinejoin="round" />
              <path d="M 101 94.5 Q 110 97.5 119 94.5 Z" fill="#ffffff" />
              <ellipse cx="110" cy="100.5" rx="4.5" ry="2.2" fill="#fb7185" />
            </g>
          ) : isHanging ? (
            <ellipse
              cx="110"
              cy="96.5"
              rx="3.6"
              ry="4.5"
              fill="#9f1239"
              stroke="#7c2d12"
              strokeWidth="1.2"
            />
          ) : (
            <>
          {config.mouthStyle === 'big_grin' && (
            <g>
              <path d="M 99 94 Q 110 107 121 94 Z" fill="#9f1239" stroke="#7c2d12" strokeWidth="1.2" strokeLinejoin="round" />
              <path d="M 101 94.5 Q 110 97.5 119 94.5 Z" fill="#ffffff" />
              <ellipse cx="110" cy="100.5" rx="4.5" ry="2.2" fill="#fb7185" />
            </g>
          )}
          {config.mouthStyle === 'cat_smile' && (
            <path d="M 102 95 Q 106 99 110 95 Q 114 99 118 95" fill="none" stroke="#6b2b1e" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {config.mouthStyle === 'gentle' && (
            <path d="M 103 96 Q 110 99 117 96" fill="none" stroke="#6b2b1e" strokeWidth="2.1" strokeLinecap="round" />
          )}
          {config.mouthStyle === 'open_happy' && (
            <g>
              <path d="M 102 94 L 118 94 C 118 104, 102 104, 102 94 Z" fill="#9f1239" stroke="#7c2d12" strokeWidth="1.2" />
              <ellipse cx="110" cy="100" rx="4" ry="2" fill="#fb7185" />
            </g>
          )}
          {config.mouthStyle === 'smirk' && (
            <path d="M 102 96.5 Q 112 99 119 93.5" fill="none" stroke="#6b2b1e" strokeWidth="2.2" strokeLinecap="round" />
          )}
          {config.mouthStyle === 'pout' && (
            <path d="M 105 97 Q 110 94.5 115 97" fill="none" stroke="#6b2b1e" strokeWidth="2.2" strokeLinecap="round" />
          )}
          {config.mouthStyle === 'kiss' && (
            <g fill="#fb7185" stroke="#9f1239" strokeWidth="1">
              <circle cx="110" cy="95" r="2.5" />
              <circle cx="110" cy="98.2" r="2.6" />
            </g>
          )}
          {config.mouthStyle === 'whistle' && (
            <circle cx="110" cy="96.5" r="3.1" fill="#9f1239" stroke="#6b2b1e" strokeWidth="1.3" />
          )}
          {config.mouthStyle === 'laugh' && (
            <g>
              <path d="M 99 93 Q 110 107 121 93 Z" fill="#9f1239" stroke="#7c2d12" strokeWidth="1.2" />
              <path d="M 101 93.8 Q 110 96.8 119 93.8 Z" fill="#ffffff" />
              <ellipse cx="110" cy="100.5" rx="4.5" ry="2.2" fill="#fb7185" />
            </g>
          )}
          {config.mouthStyle === 'cheeky' && (
            <g>
              <path d="M 101 94.5 Q 110 101 119 94.5" fill="none" stroke="#6b2b1e" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M 109 97.5 Q 113 105 117 97.5 Z" fill="#fb7185" stroke="#9f1239" strokeWidth="0.9" />
            </g>
          )}
          {config.mouthStyle === 'lip_gloss' && (
            <g>
              <path d="M 101 95.5 Q 110 102 119 95.5 Q 110 92.5 101 95.5 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="0.9" />
              <ellipse cx="108" cy="96" rx="2.8" ry="0.9" fill="#ffffff" opacity="0.7" />
            </g>
          )}
          {config.mouthStyle === 'fang' && (
            <g>
              <path d="M 101 95 Q 110 102 119 95" fill="none" stroke="#6b2b1e" strokeWidth="2.2" strokeLinecap="round" />
              <polygon points="113,97 116,96 115,100.5" fill="#ffffff" stroke="#6b2b1e" strokeWidth="0.6" />
            </g>
          )}
          {(!config.mouthStyle || config.mouthStyle === 'smile') && (
            <path d="M 101 94.5 Q 110 102 119 94.5" fill="none" stroke="#6b2b1e" strokeWidth="2.3" strokeLinecap="round" />
          )}
            </>
          )}
        </g>

        {/* FRONT HAIR LAYERS (22 fitted 3D game-grade styles with strand texture & specular angel-ring) */}
        {config.hairStyle === 'short' && (
          <g>
            <path
              d="M 71 73 C 68 39, 89 31, 110 31 C 131 31, 152 39, 149 73 C 142 56, 128 50, 114 55 C 104 59, 97 50, 88 56 C 80 61, 75 66, 71 73 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 86 42 Q 110 35 132 42" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 97 38 C 102 45, 108 50, 114 54 M 122 39 C 127 44, 132 49, 136 54" fill="none" stroke={hairDeep} strokeWidth="1" opacity="0.4" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'fade' && (
          <g>
            <path
              d="M 73 69 C 73 35, 92 27, 110 27 C 128 27, 147 35, 147 69 C 141 52, 130 46, 110 47 C 90 46, 79 52, 73 69 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 90 38 Q 110 31 130 38" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'pompadour' && (
          <g>
            {/* Tapered sides */}
            <path d="M 72 70 C 71 54, 75 46, 80 48 L 80 62 Z" fill={hairDark} opacity="0.7" />
            <path d="M 148 70 C 149 54, 145 46, 140 48 L 140 62 Z" fill={hairDark} opacity="0.7" />
            {/* Sculpted 3D pompadour wave */}
            <path
              d="M 76 58 C 72 34, 88 18, 112 20 C 136 22, 150 34, 145 58 C 138 47, 126 44, 110 46 C 94 48, 84 48, 76 58 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.8"
            />
            <path d="M 86 33 Q 112 22 134 34" fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 92 40 Q 112 33 130 41" fill="none" stroke={hairDeep} strokeWidth="1.1" opacity="0.42" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'undercut' && (
          <g>
            {/* Shaved fade temple shadow */}
            <path d="M 72 68 C 72 54, 75 48, 82 50 L 81 64 Z" fill={hairDark} opacity="0.4" />
            <path d="M 148 68 C 148 54, 145 48, 138 50 L 139 64 Z" fill={hairDark} opacity="0.4" />
            {/* Swept textured top */}
            <path
              d="M 76 56 C 74 32, 92 25, 114 26 C 136 27, 149 38, 146 60 C 136 52, 124 58, 112 52 C 98 56, 86 50, 76 56 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.75"
            />
            <path d="M 88 36 Q 112 30 134 39" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'curtains' && (
          <g>
            {/* Center-parted K-pop curtain bangs framing both temples */}
            <path
              d="M 70 76 C 67 40, 87 30, 110 31 C 133 30, 153 40, 150 76 C 146 64, 140 56, 132 62 C 122 68, 114 58, 110 47 C 106 58, 98 68, 88 62 C 80 56, 74 64, 70 76 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.75"
            />
            <path d="M 86 42 Q 98 37 107 43 M 113 43 Q 122 37 134 42" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'buzz' && (
          <g>
            <path
              d="M 73 68 C 73 39, 91 34, 110 34 C 129 34, 147 39, 147 68 C 142 54, 130 48, 110 48 C 90 48, 78 54, 73 68 Z"
              fill={`url(#hair-${uid})`}
              opacity="0.82"
            />
            <path d="M 88 42 Q 110 37 132 42" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'spiky' && (
          <g>
            <path
              d="M 71 70 C 68 50, 74 34, 86 30 L 94 17 L 106 28 L 116 14 L 125 28 L 138 21 L 139 36 C 149 44, 151 58, 149 70 C 142 54, 129 48, 110 52 C 91 48, 78 54, 71 70 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.75"
            />
            <path d="M 92 34 L 96 24 M 112 34 L 116 21 M 129 35 L 135 27" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'side_part' && (
          <g>
            <path
              d="M 71 74 C 69 38, 88 30, 110 30 C 134 30, 151 40, 149 74 C 142 58, 132 50, 118 54 C 98 62, 82 58, 71 74 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 80 45 Q 108 36 134 44" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'curly' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.65">
            <circle cx="84" cy="48" r="14" />
            <circle cx="101" cy="41" r="15" />
            <circle cx="119" cy="41" r="15" />
            <circle cx="136" cy="48" r="14" />
            <circle cx="75" cy="59" r="10" />
            <circle cx="145" cy="59" r="10" />
            <path d="M 94 36 Q 110 30 126 36" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'afro' && (
          <path
            d="M 70 64 C 76 48, 93 44, 110 46 C 127 44, 144 48, 150 64 C 144 44, 126 36, 110 37 C 94 36, 76 44, 70 64 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'wavy' && (
          <g>
            <path
              d="M 69 75 C 66 39, 86 30, 110 31 C 134 30, 154 39, 151 75 C 144 58, 132 52, 116 58 C 104 62, 92 52, 78 60 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 70 64 C 66 86, 68 106, 76 116 C 78 102, 77 84, 78 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 150 64 C 154 86, 152 106, 144 116 C 142 102, 143 84, 142 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 86 41 Q 110 34 134 41" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'wolf_cut' && (
          <g>
            <path
              d="M 68 77 C 65 38, 86 29, 110 30 C 134 29, 155 38, 152 77 C 145 60, 134 54, 124 61 L 118 53 L 110 62 L 102 53 L 96 61 C 86 54, 75 60, 68 77 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.75"
            />
            <path d="M 69 66 C 63 88, 66 106, 75 117 L 78 96 L 78 70 Z" fill={`url(#hair-${uid})`} />
            <path d="M 151 66 C 157 88, 154 106, 145 117 L 142 96 L 142 70 Z" fill={`url(#hair-${uid})`} />
            <path d="M 86 40 Q 110 33 134 40" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'pixie' && (
          <g>
            <path
              d="M 70 74 C 68 38, 88 30, 110 30 C 133 30, 151 39, 149 72 C 142 56, 130 48, 112 52 C 95 56, 82 62, 70 74 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 84 42 Q 108 35 132 42" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'bob' && (
          <g>
            <path
              d="M 69 74 C 68 38, 88 30, 110 30 C 132 30, 152 38, 151 74 C 140 53, 124 51, 110 53 C 96 51, 80 53, 69 74 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 88 41 Q 110 34 132 41" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}
        {(config.hairStyle === 'bun' ||
          config.hairStyle === 'twin_buns' ||
          config.hairStyle === 'ponytail' ||
          config.hairStyle === 'high_ponytail' ||
          config.hairStyle === 'pigtails' ||
          config.hairStyle === 'braids' ||
          config.hairStyle === 'long') && (
          <g>
            <path
              d="M 71 73 C 70 39, 89 31, 110 31 C 131 31, 150 39, 149 73 C 139 54, 122 50, 110 56 C 98 50, 81 54, 71 73 Z"
              fill={`url(#hair-${uid})`}
              stroke={hairDeep}
              strokeWidth="0.7"
            />
            <path d="M 72 64 C 68 85, 70 105, 77 113 C 78 99, 77 84, 78 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 148 64 C 152 85, 150 105, 143 113 C 142 99, 143 84, 142 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 86 41 Q 110 34 134 41" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 110 32 L 110 54" fill="none" stroke={hairDeep} strokeWidth="0.9" opacity="0.35" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'dreads' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.8">
            <path d="M 68 70 C 68 35, 89 27, 110 27 C 131 27, 152 35, 152 70 C 144 54, 130 48, 110 49 C 90 48, 76 54, 68 70 Z" />
            <rect x="65" y="54" width="7.5" height="62" rx="3.75" />
            <rect x="73" y="52" width="7" height="52" rx="3.5" />
            <rect x="140" y="52" width="7" height="52" rx="3.5" />
            <rect x="147.5" y="54" width="7.5" height="62" rx="3.75" />
            <path d="M 86 38 Q 110 31 134 38" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'french_braid' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.75">
            <path d="M 70 73 C 70 38, 89 30, 110 30 C 131 30, 150 38, 150 73 C 138 52, 122 50, 110 54 C 98 50, 82 52, 70 73 Z" />
            <circle cx="148" cy="84" r="6" />
            <circle cx="150" cy="95" r="5.5" />
            <circle cx="148" cy="106" r="5" />
            <circle cx="146" cy="116" r="4.5" />
            <rect x="142" y="119" width="8" height="3.2" rx="1.5" fill="#f43f5e" />
          </g>
        )}
        {config.hairStyle === 'mohawk' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.8">
            <path d="M 100 54 L 96 18 L 106 27 L 110 12 L 115 27 L 124 18 L 120 54 Q 110 49 100 54 Z" />
            <path d="M 105 28 L 110 18 L 115 28" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'slick_back' && (
          <g>
            <path d="M 72 70 C 69 36, 88 26, 110 26 C 132 26, 151 36, 148 70 C 143 52, 131 44, 110 43 C 89 44, 77 52, 72 70 Z" fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.7" />
            <path d="M 85 37 Q 110 29 135 37 M 90 43 Q 110 36 130 43" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'hime_cut' && (
          <g fill={`url(#hair-${uid})`} stroke={hairDeep} strokeWidth="0.75">
            <path d="M 69 72 C 69 37, 89 30, 110 30 C 131 30, 151 37, 151 72 L 146 58 L 74 58 Z" />
            <rect x="68" y="56" width="11" height="44" rx="2" />
            <rect x="141" y="56" width="11" height="44" rx="2" />
            <path d="M 84 41 Q 110 34 136 41" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}

        {/* ACCESSORIES (Primary + Optional Secondary, each independently colored) */}
        {renderAccessoryLayer(config.accessory, acc1Color, acc1Dark)}
        {config.accessory2 &&
          config.accessory2 !== 'none' &&
          config.accessory2 !== config.accessory &&
          renderAccessoryLayer(config.accessory2, acc2Color, acc2Dark)}

        {/* SHOP COMPANION PETS NEXT TO AVATAR (WITH ANIMATED RARITY FX) */}
        {config.pet && config.pet !== 'none' && (
          <g>
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0,0; 0,-3.5; 0,0"
              dur="1.7s"
              repeatCount="indefinite"
            />
            {config.pet === 'dog_golden' && (
              <g transform="translate(168, 232)">
                <circle cx="0" cy="6" r="16" fill="#fde047" opacity="0.22" />
                <ellipse cx="0" cy="14" rx="12" ry="10" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
                <circle cx="0" cy="0" r="10.5" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
                <ellipse cx="-9" cy="-1" rx="3.5" ry="6.5" transform="rotate(18 -9 -1)" fill="#d97706" />
                <ellipse cx="9" cy="-1" rx="3.5" ry="6.5" transform="rotate(-18 9 -1)" fill="#d97706" />
                <circle cx="-3.5" cy="-1.5" r="1.7" fill="#0f172a" />
                <circle cx="3.5" cy="-1.5" r="1.7" fill="#0f172a" />
                <ellipse cx="0" cy="2" rx="2.5" ry="1.8" fill="#0f172a" />
                <path d="M -2 5 Q 0 8 2 5" fill="#f43f5e" />
                <rect x="-7" y="7.5" width="14" height="3" rx="1.5" fill="#ef4444" />
                <circle cx="0" cy="10" r="2.2" fill="#fde047" />
                <path d="M 0 -15 C -2 -18, -6 -16, 0 -11 C 6 -16, 2 -18, 0 -15 Z" fill="#f43f5e">
                  <animate attributeName="opacity" values="0.35;1;0.35" dur="1.4s" repeatCount="indefinite" />
                </path>
              </g>
            )}
            {config.pet === 'cat_mystic' && (
              <g transform="translate(168, 234)">
                <circle cx="0" cy="6" r="16" fill="#818cf8" opacity="0.24" />
                <path d="M 8 16 Q 20 8 16 -2" fill="none" stroke="#6366f1" strokeWidth="3.2" strokeLinecap="round" />
                <ellipse cx="0" cy="13" rx="10" ry="9" fill="#4338ca" stroke="#312e81" strokeWidth="1.2" />
                <circle cx="0" cy="0" r="9.5" fill="#4f46e5" stroke="#312e81" strokeWidth="1.2" />
                <polygon points="-8,-5 -10,-14 -2,-8" fill="#4f46e5" stroke="#312e81" strokeWidth="1" />
                <polygon points="8,-5 10,-14 2,-8" fill="#4f46e5" stroke="#312e81" strokeWidth="1" />
                <circle cx="-3.5" cy="-1" r="1.8" fill="#fde047" />
                <circle cx="3.5" cy="-1" r="1.8" fill="#fde047" />
                <circle cx="0" cy="-4.5" r="2" fill="#fef08a">
                  <animate attributeName="opacity" values="0.4;1;0.4" dur="1.3s" repeatCount="indefinite" />
                </circle>
              </g>
            )}
            {config.pet === 'panda_zen' && (
              <g transform="translate(168, 233)">
                <circle cx="0" cy="6" r="16" fill="#22c55e" opacity="0.22" />
                <ellipse cx="0" cy="13" rx="11.5" ry="9.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.3" />
                <circle cx="-8" cy="-8" r="4" fill="#0f172a" />
                <circle cx="8" cy="-8" r="4" fill="#0f172a" />
                <circle cx="0" cy="0" r="10" fill="#ffffff" stroke="#0f172a" strokeWidth="1.3" />
                <ellipse cx="-4" cy="-1" rx="3" ry="2.4" fill="#0f172a" />
                <ellipse cx="4" cy="-1" rx="3" ry="2.4" fill="#0f172a" />
                <circle cx="-4" cy="-1.5" r="1" fill="#ffffff" />
                <circle cx="4" cy="-1.5" r="1" fill="#ffffff" />
                <ellipse cx="0" cy="2.5" rx="2" ry="1.4" fill="#0f172a" />
                <line x1="11" y1="2" x2="14" y2="20" stroke="#22c55e" strokeWidth="2.6" strokeLinecap="round" />
              </g>
            )}
            {config.pet === 'dino_rex' && (
              <g transform="translate(168, 232)">
                <circle cx="0" cy="6" r="16" fill="#10b981" opacity="0.25" />
                <path d="M 8 15 L 20 19 L 10 21 Z" fill="#10b981" stroke="#047857" strokeWidth="1" />
                <ellipse cx="0" cy="13" rx="11" ry="10" fill="#10b981" stroke="#047857" strokeWidth="1.2" />
                <ellipse cx="0" cy="14" rx="6" ry="7" fill="#a7f3d0" />
                <circle cx="-1" cy="0" r="10" fill="#10b981" stroke="#047857" strokeWidth="1.2" />
                <polygon points="1,-11 4,-16 6,-9" fill="#f59e0b" />
                <polygon points="5,-7 9,-11 9,-4" fill="#f59e0b" />
                <circle cx="-4" cy="-2" r="1.8" fill="#0f172a" />
                <circle cx="-4.5" cy="-2.5" r="0.7" fill="#ffffff" />
              </g>
            )}
            {config.pet === 'fox_spirit' && (
              <g transform="translate(168, 233)">
                <circle cx="2" cy="5" r="18" fill="#f97316" opacity="0.28">
                  <animate attributeName="r" values="15;20;15" dur="1.4s" repeatCount="indefinite" />
                </circle>
                <path d="M 8 15 C 22 10, 24 -2, 14 -6 C 14 2, 12 8, 6 12 Z" fill="#f97316" stroke="#fde047" strokeWidth="1.2" />
                <ellipse cx="0" cy="13" rx="10" ry="9" fill="#ea580c" stroke="#9a3412" strokeWidth="1.2" />
                <circle cx="0" cy="0" r="9.5" fill="#f97316" stroke="#9a3412" strokeWidth="1.2" />
                <polygon points="-8,-5 -11,-15 -2,-8" fill="#ea580c" />
                <polygon points="8,-5 11,-15 2,-8" fill="#ea580c" />
                <path d="M -7 2 Q 0 9 7 2" fill="#fff7ed" />
                <circle cx="-3.5" cy="-1" r="1.6" fill="#0f172a" />
                <circle cx="3.5" cy="-1" r="1.6" fill="#0f172a" />
              </g>
            )}
            {config.pet === 'robo_buddy' && (
              <g transform="translate(168, 152)">
                <ellipse cx="0" cy="18" rx="11" ry="3.5" fill="#38bdf8" opacity="0.55">
                  <animate attributeName="rx" values="8;13;8" dur="1.2s" repeatCount="indefinite" />
                </ellipse>
                <line x1="0" y1="-12" x2="0" y2="-18" stroke="#38bdf8" strokeWidth="2" />
                <circle cx="0" cy="-19" r="2.8" fill="#fde047">
                  <animate attributeName="opacity" values="0.35;1;0.35" dur="0.9s" repeatCount="indefinite" />
                </circle>
                <rect x="-11" y="-11" width="22" height="18" rx="6" fill="#e2e8f0" stroke="#0284c7" strokeWidth="1.5" />
                <rect x="-8" y="-7" width="16" height="9" rx="3" fill="#0f172a" />
                <circle cx="-3.5" cy="-2.5" r="2" fill="#38bdf8" />
                <circle cx="3.5" cy="-2.5" r="2" fill="#38bdf8" />
              </g>
            )}
            {config.pet === 'bird_phoenix' && (
              <g transform="translate(168, 148)">
                <circle cx="0" cy="0" r="18" fill="#f59e0b" opacity="0.32">
                  <animate attributeName="r" values="14;21;14" dur="1.1s" repeatCount="indefinite" />
                </circle>
                <path d="M -8 2 C -22 -10, -20 -20, -6 -8 Z" fill="#f59e0b" stroke="#fde047" strokeWidth="1.3" />
                <path d="M 8 2 C 22 -10, 20 -20, 6 -8 Z" fill="#f59e0b" stroke="#fde047" strokeWidth="1.3" />
                <circle cx="0" cy="0" r="8.5" fill="#f97316" stroke="#fde047" strokeWidth="1.4" />
                <polygon points="-2,1 2,1 0,5" fill="#fde047" />
                <circle cx="-3" cy="-2" r="1.5" fill="#ffffff" />
                <circle cx="3" cy="-2" r="1.5" fill="#ffffff" />
                <path d="M -3 8 L 0 20 L 3 8 Z" fill="#ef4444" />
              </g>
            )}
            {config.pet === 'dragon_baby' && (
              <g transform="translate(168, 230)">
                <circle cx="0" cy="5" r="19" fill="#10b981" opacity="0.32">
                  <animate attributeName="r" values="15;22;15" dur="1.3s" repeatCount="indefinite" />
                </circle>
                <path d="M -8 4 L -21 -8 L -12 10 Z" fill="#fbbf24" stroke="#047857" strokeWidth="1.1" />
                <path d="M 8 4 L 21 -8 L 12 10 Z" fill="#fbbf24" stroke="#047857" strokeWidth="1.1" />
                <ellipse cx="0" cy="14" rx="10.5" ry="9.5" fill="#059669" stroke="#064e3b" strokeWidth="1.2" />
                <circle cx="0" cy="0" r="9.5" fill="#10b981" stroke="#064e3b" strokeWidth="1.2" />
                <polygon points="-6,-8 -9,-16 -2,-9" fill="#fde047" />
                <polygon points="6,-8 9,-16 2,-9" fill="#fde047" />
                <circle cx="-3.5" cy="-1" r="1.8" fill="#fde047" />
                <circle cx="3.5" cy="-1" r="1.8" fill="#fde047" />
              </g>
            )}
          </g>
        )}
        </g>
      </g>
    </svg>
  );
};

export const Avatar2D3D = memo(Avatar2D3DInner);
