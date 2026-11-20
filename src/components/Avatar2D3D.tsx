import { memo, useId } from 'react';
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
  | 'aura';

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

interface Avatar2D3DProps {
  config: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'tile';
  pose?: 'idle' | 'victory' | 'hanging';
  motionMode?: AvatarMotionMode;
  moodOverride?: 'angry';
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
  if (clean.length !== 6) return '#1f2937';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function lightenHex(hex: string, amount = 0.22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#f3f4f6';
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
      if (cfg.accessory === 'watch') return '45 148 70 70';
      if (cfg.accessory === 'scarf') return '58 84 104 72';
      return '48 16 124 114';
    }
    case 'accessory2': {
      if (cfg.accessory2 === 'watch') return '45 148 70 70';
      if (cfg.accessory2 === 'scarf') return '58 84 104 72';
      return '48 16 124 114';
    }
    case 'aura':
      return '8 10 204 260';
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
  const isAngry = moodOverride === 'angry' && !isTile;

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
  const skinLight = lightenHex(skinBase, 0.3);
  const skinDark = darkenHex(skinBase, 0.28);

  const outfitBase = config.outfitColor || '#D97706';
  const outfitLight = lightenHex(outfitBase, 0.28);
  const outfitDark = darkenHex(outfitBase, 0.38);

  const pantsBase = config.pantsColor || '#1E293B';
  const pantsLight = lightenHex(pantsBase, 0.22);
  const pantsDark = darkenHex(pantsBase, 0.36);

  const shoeBase = config.shoeColor || outfitBase;
  const shoeDark = darkenHex(shoeBase, 0.34);

  const hairBase = config.hairColor || '#1E293B';
  const hairLight = lightenHex(hairBase, 0.28);
  const hairDark = darkenHex(hairBase, 0.36);

  const eyeIris = config.eyeColor || '#1E293B';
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

  const auraPalette =
    config.aura === 'master'
      ? '#f59e0b'
      : config.aura === 'vital'
        ? '#10b981'
        : config.aura === 'dawn'
          ? '#38bdf8'
          : config.aura === 'sakura'
            ? '#f472b6'
            : config.aura === 'cosmos'
              ? '#8b5cf6'
              : null;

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
      default:
        return null;
    }
  };

  return (
    <svg
      width={dims.w}
      height={dims.h}
      viewBox={getFocusViewBox(focusPart, config)}
      className={`select-none overflow-visible ${className}`}
      role="img"
      aria-label={`Avatar jovem ${isFemale ? 'feminino' : 'masculino'} ${isVictory ? 'em comemoração de vitória' : 'de corpo inteiro'}`}
    >
      <defs>
        <radialGradient id={`skin-${uid}`} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="56%" stopColor={skinBase} />
          <stop offset="100%" stopColor={skinDark} />
        </radialGradient>

        <radialGradient id={`blush-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb7185" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`outfit-${uid}`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={outfitLight} />
          <stop offset="48%" stopColor={outfitBase} />
          <stop offset="100%" stopColor={outfitDark} />
        </linearGradient>

        <linearGradient id={`pants-${uid}`} x1="12%" y1="0%" x2="88%" y2="0%">
          <stop offset="0%" stopColor={pantsLight} />
          <stop offset="48%" stopColor={pantsBase} />
          <stop offset="100%" stopColor={pantsDark} />
        </linearGradient>

        <radialGradient id={`hair-${uid}`} cx="35%" cy="22%" r="78%">
          <stop offset="0%" stopColor={hairLight} />
          <stop offset="55%" stopColor={hairBase} />
          <stop offset="100%" stopColor={hairDark} />
        </radialGradient>

        <radialGradient id={`floor-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.44)" />
          <stop offset="65%" stopColor="rgba(0,0,0,0.16)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>

        {auraPalette && (
          <radialGradient id={`aura-${uid}`} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor={auraPalette} stopOpacity="0.38" />
            <stop offset="58%" stopColor={auraPalette} stopOpacity="0.12" />
            <stop offset="100%" stopColor={auraPalette} stopOpacity="0" />
          </radialGradient>
        )}

        {!isTile && size !== 'xs' && size !== 'sm' && (
          <filter id={`drop3d-${uid}`} x="-25%" y="-15%" width="150%" height="140%">
            <feDropShadow dx="3" dy="7" stdDeviation="5" floodColor="#000000" floodOpacity="0.28" />
          </filter>
        )}
      </defs>

      {/* Level Aura Glow + Sparkles */}
      {auraPalette && (
        <g className={resolvedMotion !== 'none' ? 'avatar-aura-pulse' : undefined}>
          <ellipse cx={cx} cy="144" rx="92" ry="120" fill={`url(#aura-${uid})`} />
          {(config.aura === 'sakura' || config.aura === 'cosmos' || config.aura === 'master') && (
            <g fill={auraPalette} opacity="0.75">
              <circle cx="42" cy="82" r="3.4" />
              <circle cx="176" cy="96" r="2.8" />
              <circle cx="52" cy="188" r="2.5" />
              <circle cx="172" cy="196" r="3.2" />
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
        filter={!isTile && size !== 'xs' && size !== 'sm' ? `url(#drop3d-${uid})` : undefined}
      >
        <g className={bodyMotionClass}>
        {/* BACK HAIR VOLUMES */}
        {(config.hairStyle === 'long' || (isFemale && config.hairStyle === 'wavy')) && (
          <path
            d="M 66 60 C 54 96, 58 138, 70 150 Q 110 158 150 150 C 162 138, 166 96, 154 60 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'wavy' && !isFemale && (
          <path
            d="M 68 62 C 62 90, 66 112, 75 120 L 145 120 C 154 112, 158 90, 152 62 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'bob' && (
          <path
            d="M 65 62 C 59 88, 63 114, 79 119 L 141 119 C 157 114, 161 88, 155 62 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {isFemale && config.hairStyle === 'short' && (
          <path
            d="M 67 66 C 60 88, 63 110, 77 117 L 143 117 C 157 110, 160 88, 153 66 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'afro' && (
          <circle cx={cx} cy="64" r="49" fill={`url(#hair-${uid})`} />
        )}
        {config.hairStyle === 'curly' && (
          <g fill={`url(#hair-${uid})`}>
            <circle cx="72" cy="70" r="14" />
            <circle cx="148" cy="70" r="14" />
            <circle cx="72" cy="92" r="12" />
            <circle cx="148" cy="92" r="12" />
          </g>
        )}
        {config.hairStyle === 'bun' && (
          <g>
            <circle cx={cx} cy="25" r="16" fill={`url(#hair-${uid})`} />
            <ellipse cx={cx} cy="36" rx="13" ry="4" fill={outfitBase} />
          </g>
        )}
        {config.hairStyle === 'twin_buns' && (
          <g>
            <circle cx="74" cy="34" r="14" fill={`url(#hair-${uid})`} />
            <circle cx="146" cy="34" r="14" fill={`url(#hair-${uid})`} />
            <ellipse cx="77" cy="43" rx="10" ry="3.2" transform="rotate(-25 77 43)" fill={outfitBase} />
            <ellipse cx="143" cy="43" rx="10" ry="3.2" transform="rotate(25 143 43)" fill={outfitBase} />
          </g>
        )}
        {config.hairStyle === 'ponytail' && (
          <path
            d="M 136 45 C 166 42, 174 84, 158 126 C 148 118, 146 88, 142 66 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'pigtails' && (
          <g>
            <path d="M 73 58 C 50 66, 48 110, 62 136 C 72 128, 72 94, 74 74 Z" fill={`url(#hair-${uid})`} />
            <path d="M 147 58 C 170 66, 172 110, 158 136 C 148 128, 148 94, 146 74 Z" fill={`url(#hair-${uid})`} />
            <circle cx="71" cy="60" r="4.5" fill={outfitBase} />
            <circle cx="149" cy="60" r="4.5" fill={outfitBase} />
          </g>
        )}

        <g
          transform={
            isHanging && lowerBodySwingDeg !== 0
              ? `rotate(${lowerBodySwingDeg.toFixed(2)}, ${cx}, 118)`
              : undefined
          }
        >
        {/* LEGS (Skin for dress/sandals/barefoot, pants otherwise) */}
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

        {/* LEFT ARM */}
        {isHanging ? (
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
        {isHanging ? (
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

        {/* TORSO & OUTFITS */}
        {config.outfit === 'dress' ? (
          <g>
            <path
              d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 3} 148, ${waistR - 3} 158, ${waistR + 16} 206 Q ${cx} 216 ${waistL - 16} 206 C ${waistL + 3} 158, ${shoulderL + 3} 148, ${shoulderL} 126 Z`}
              fill={`url(#outfit-${uid})`}
            />
            <path d="M 96 123 Q 110 135 124 123" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="3" strokeLinecap="round" />
            <rect x={waistL - 1} y="156" width={waistWidth + 2} height="5" rx="2.5" fill={outfitDark} />
          </g>
        ) : isFemale ? (
          <path
            d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 C ${shoulderR - 2} 148, ${waistR - 3} 164, ${hipR} 188 Q ${cx} 195 ${hipL} 188 C ${waistL + 3} 164, ${shoulderL + 2} 148, ${shoulderL} 126 Z`}
            fill={`url(#outfit-${uid})`}
          />
        ) : (
          <path
            d={`M ${shoulderL} 126 Q ${cx} 116 ${shoulderR} 126 L ${hipR} 188 Q ${cx} 194 ${hipL} 188 Z`}
            fill={`url(#outfit-${uid})`}
          />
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
        {(config.earStyle === 'round' || config.earStyle === 'pierced') && (
          <g>
            <ellipse cx="72.5" cy="80" rx="6.2" ry="8.8" fill={`url(#skin-${uid})`} />
            <ellipse cx="73.5" cy="80" rx="2.5" ry="4.2" fill={skinDark} opacity="0.3" />
            <ellipse cx="147.5" cy="80" rx="6.2" ry="8.8" fill={`url(#skin-${uid})`} />
            <ellipse cx="146.5" cy="80" rx="2.5" ry="4.2" fill={skinDark} opacity="0.3" />
            {config.earStyle === 'pierced' && (
              <g>
                <circle cx="71" cy="87" r="2.3" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.7" />
                <circle cx="149" cy="87" r="2.3" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.7" />
                <circle cx="70" cy="75" r="1.5" fill="#e2e8f0" />
              </g>
            )}
          </g>
        )}

        {/* HEAD / FACE SHAPE */}
        <path d={facePath} fill={`url(#skin-${uid})`} />

        {/* Forehead Soft 3D Highlight */}
        <ellipse cx="99" cy="56" rx="12" ry="5.5" fill="rgba(255,255,255,0.22)" />

        {/* EXPRESSION LINES / CHEEK DETAILS (8 options) */}
        {(config.expressionLines === 'blush' || config.expressionLines === 'rosy_freckles') && (
          <>
            <ellipse cx="85" cy="88" rx="9.5" ry="5.8" fill={`url(#blush-${uid})`} />
            <ellipse cx="135" cy="88" rx="9.5" ry="5.8" fill={`url(#blush-${uid})`} />
          </>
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

        {/* FACIAL HAIR (7 styles) */}
        {config.facialHair === 'stubble' && (
          <path
            d="M 76 86 C 78 106, 92 115, 110 115 C 128 115, 142 106, 144 86 C 138 97, 125 102, 110 102 C 95 102, 82 97, 76 86 Z"
            fill={hairDark}
            opacity="0.26"
          />
        )}
        {config.facialHair === 'mustache' && (
          <path
            d="M 94 92 Q 103 86 110 90 Q 117 86 126 92 Q 119 95 110 92 Q 101 95 94 92 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.facialHair === 'goatee' && (
          <path
            d="M 101 101 Q 110 104 119 101 L 116 116 Q 110 119 104 116 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.facialHair === 'anchor' && (
          <g fill={`url(#hair-${uid})`}>
            <path d="M 96 92 Q 104 87 110 90 Q 116 87 124 92 Q 117 94 110 92 Q 103 94 96 92 Z" />
            <path d="M 94 106 Q 110 118 126 106 L 122 114 Q 110 120 98 114 Z" />
            <rect x="108" y="102" width="4" height="12" rx="2" />
          </g>
        )}
        {config.facialHair === 'beard' && (
          <path
            d="M 74 84 C 75 108, 90 118, 110 118 C 130 118, 145 108, 146 84 C 140 96, 127 101, 110 101 C 93 101, 80 96, 74 84 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.facialHair === 'full_fluffy' && (
          <path
            d="M 72 80 C 70 112, 87 126, 110 126 C 133 126, 150 112, 148 80 C 142 92, 128 96, 110 96 C 92 96, 78 92, 72 80 Z"
            fill={`url(#hair-${uid})`}
          />
        )}

        {/* EYES (8 cute styles) */}
        <g>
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
              <ellipse cx="96" cy="77" rx="5.8" ry="6.8" fill={eyeIris} />
              <ellipse cx="96" cy="79.2" rx="4.2" ry="3.2" fill={lightenHex(eyeIris, 0.25)} opacity="0.65" />
              <circle cx="94" cy="74.4" r="2.3" fill="#ffffff" />
              <circle cx="98.2" cy="79.5" r="1" fill="#ffffff" opacity="0.9" />

              <ellipse cx="124" cy="77" rx="5.8" ry="6.8" fill={eyeIris} />
              <ellipse cx="124" cy="79.2" rx="4.2" ry="3.2" fill={lightenHex(eyeIris, 0.25)} opacity="0.65" />
              <circle cx="122" cy="74.4" r="2.3" fill="#ffffff" />
              <circle cx="126.2" cy="79.5" r="1" fill="#ffffff" opacity="0.9" />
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
        </g>

        {/* EYEBROWS (6 styles + angry override) */}
        <g fill="none" stroke={isAngry ? '#7f1d1d' : hairDark} strokeLinecap="round">
          {isAngry ? (
            <>
              <path d="M 85 61.5 L 103.5 70" strokeWidth="3.2" />
              <path d="M 135 61.5 L 116.5 70" strokeWidth="3.2" />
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
          {(!config.eyebrowStyle || config.eyebrowStyle === 'soft') && (
            <>
              <path d="M 88 66 Q 96 62 102 65.5" strokeWidth="2.3" />
              <path d="M 118 65.5 Q 124 62 132 66" strokeWidth="2.3" />
            </>
          )}
            </>
          )}
        </g>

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
          {(!config.mouthStyle || config.mouthStyle === 'smile') && (
            <path d="M 101 94.5 Q 110 102 119 94.5" fill="none" stroke="#6b2b1e" strokeWidth="2.3" strokeLinecap="round" />
          )}
            </>
          )}
        </g>

        {/* FRONT HAIR LAYERS (14 styles) */}
        {config.hairStyle === 'short' && (
          <g>
            <path
              d="M 72 72 C 69 40, 89 32, 110 32 C 131 32, 151 40, 148 72 C 141 56, 128 50, 114 55 C 104 58, 97 50, 88 56 C 80 61, 75 66, 72 72 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 88 42 Q 110 36 130 43" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'fade' && (
          <g>
            <path
              d="M 74 68 C 74 36, 92 28, 110 28 C 128 28, 146 36, 146 68 C 141 52, 130 46, 110 47 C 90 46, 79 52, 74 68 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 92 38 Q 110 32 128 38" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'spiky' && (
          <path
            d="M 71 70 C 68 50, 74 34, 86 30 L 94 18 L 106 28 L 116 15 L 125 28 L 138 22 L 139 36 C 149 44, 151 58, 149 70 C 142 54, 129 48, 110 52 C 91 48, 78 54, 71 70 Z"
            fill={`url(#hair-${uid})`}
          />
        )}
        {config.hairStyle === 'side_part' && (
          <g>
            <path
              d="M 71 74 C 69 38, 88 30, 110 30 C 134 30, 151 40, 149 74 C 142 58, 132 50, 118 54 C 98 62, 82 58, 71 74 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 80 46 Q 108 38 134 45" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {config.hairStyle === 'curly' && (
          <g fill={`url(#hair-${uid})`}>
            <circle cx="84" cy="48" r="14" />
            <circle cx="101" cy="41" r="15" />
            <circle cx="119" cy="41" r="15" />
            <circle cx="136" cy="48" r="14" />
            <circle cx="75" cy="59" r="10" />
            <circle cx="145" cy="59" r="10" />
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
            />
            <path d="M 70 64 C 66 86, 68 106, 76 116 C 78 102, 77 84, 78 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 150 64 C 154 86, 152 106, 144 116 C 142 102, 143 84, 142 68 Z" fill={`url(#hair-${uid})`} />
          </g>
        )}
        {config.hairStyle === 'bob' && (
          <g>
            <path
              d="M 69 74 C 68 38, 88 30, 110 30 C 132 30, 152 38, 151 74 C 140 53, 124 51, 110 53 C 96 51, 80 53, 69 74 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 88 41 Q 110 35 132 41" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {(config.hairStyle === 'bun' ||
          config.hairStyle === 'twin_buns' ||
          config.hairStyle === 'ponytail' ||
          config.hairStyle === 'pigtails' ||
          config.hairStyle === 'long') && (
          <g>
            <path
              d="M 71 73 C 70 39, 89 31, 110 31 C 131 31, 150 39, 149 73 C 139 54, 122 50, 110 56 C 98 50, 81 54, 71 73 Z"
              fill={`url(#hair-${uid})`}
            />
            <path d="M 72 64 C 68 85, 70 105, 77 113 C 78 99, 77 84, 78 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 148 64 C 152 85, 150 105, 143 113 C 142 99, 143 84, 142 68 Z" fill={`url(#hair-${uid})`} />
            <path d="M 88 41 Q 110 35 132 41" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {/* ACCESSORIES (Primary + Optional Secondary, each independently colored) */}
        {renderAccessoryLayer(config.accessory, acc1Color, acc1Dark)}
        {config.accessory2 &&
          config.accessory2 !== 'none' &&
          config.accessory2 !== config.accessory &&
          renderAccessoryLayer(config.accessory2, acc2Color, acc2Dark)}
        </g>
      </g>
    </svg>
  );
};

export const Avatar2D3D = memo(Avatar2D3DInner);
