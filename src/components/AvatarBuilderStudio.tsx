import { memo, useState } from 'react';
import { DynamicColorPicker } from './DynamicColorPicker';
import {
  ArrowRight,
  Check,
  Crown,
  Eye,
  Heart,
  Palette,
  Ruler,
  Scissors,
  Shirt,
  Shuffle,
  Smile,
  Sparkles,
  User,
} from 'lucide-react';
import type { AvatarConfig, AvatarGender } from '../types/miracle';
import {
  ACCESSORY_OPTIONS,
  AURA_OPTIONS,
  AVATAR_ACCESSORY_COLORS,
  AVATAR_EYE_COLORS,
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_PANTS_COLORS,
  AVATAR_SHOE_COLORS,
  AVATAR_SKIN_TONES,
  BODY_TYPE_OPTIONS,
  EAR_STYLE_OPTIONS,
  EXPRESSION_LINE_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  EYE_STYLE_OPTIONS,
  FACE_SHAPE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  MOUTH_STYLE_OPTIONS,
  NOSE_STYLE_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PET_OPTIONS,
  SECONDARY_ACCESSORY_OPTIONS,
  SHOE_STYLE_OPTIONS,
  VEHICLE_OPTIONS,
  clampAvatarScale,
  normalizeAvatarConfig,
  randomizeAvatarConfig,
} from '../utils/avatarCatalog';
import { GOLD_SHOP_ITEMS } from '../utils/goldShopCatalog';
import { Avatar2D3D, type AvatarFocusPart } from './Avatar2D3D';

type StudioTab =
  | 'rosto'
  | 'olhos'
  | 'boca'
  | 'cabelo'
  | 'roupas'
  | 'acessorios'
  | 'corpo';

interface AvatarBuilderStudioProps {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
  ownedShopItemIds?: string[];
  username?: string;
  userFullName?: string;
  userLevel?: number;
  userXp?: number;
  userStreak?: number;
  onboardingMode?: boolean;
  saving?: boolean;
  onCompleteOnboarding?: () => Promise<void>;
}

function ColorSwatchRow({
  label,
  selectedHex,
  colors,
  onSelect,
  defaultOpenDynamic = false,
}: {
  label: string;
  selectedHex?: string;
  colors: ReadonlyArray<{ hex: string; label: string }>;
  onSelect: (hex: string) => void;
  defaultOpenDynamic?: boolean;
}) {
  const [showDynamic, setShowDynamic] = useState(defaultOpenDynamic);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold opacity-85">
          <Palette className="h-3.5 w-3.5 text-accent" />
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono-tabular text-[11px] opacity-65">
            {colors.find((c) => c.hex.toLowerCase() === (selectedHex || '').toLowerCase())?.label ??
              (selectedHex || 'Personalizado')}
          </span>
          <button
            type="button"
            onClick={() => setShowDynamic((v) => !v)}
            className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
              showDynamic
                ? 'border-accent bg-accent/20 text-accent'
                : 'opacity-80 hover:border-accent hover:opacity-100'
            }`}
            style={!showDynamic ? { borderColor: 'var(--border-subtle)' } : undefined}
          >
            {showDynamic ? 'Fechar RGB' : 'RGB Dinâmico'}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => {
          const active = (selectedHex || '').toLowerCase() === c.hex.toLowerCase();
          return (
            <button
              key={c.hex}
              type="button"
              title={c.label}
              aria-label={`${label}: ${c.label}`}
              aria-pressed={active}
              onClick={() => onSelect(c.hex)}
              className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                active
                  ? 'scale-110 border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
                  : 'border-white/25 hover:scale-105'
              }`}
              style={{ backgroundColor: c.hex }}
            >
              {active && (
                <Check
                  className="h-3.5 w-3.5 drop-shadow"
                  style={{
                    color:
                      c.hex === '#F8FAFC' || c.hex === '#E2E8F0' || c.hex === '#FDE047' || c.hex === '#FCE2D0'
                        ? '#0f172a'
                        : '#ffffff',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      {showDynamic && (
        <DynamicColorPicker
          label={`Tom personalizado · ${label}`}
          value={selectedHex || colors[0]?.hex || '#F59E0B'}
          onChange={onSelect}
          compact
        />
      )}
    </div>
  );
}

const VisualPartTile = memo(function VisualPartTile({
  label,
  active,
  onClick,
  previewConfig,
  focusPart,
  groupLabel,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  previewConfig: AvatarConfig;
  focusPart: AvatarFocusPart;
  groupLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${groupLabel}: ${label}`}
      aria-pressed={active}
      className={`group relative flex flex-col items-center justify-between gap-1.5 rounded-2xl border p-2 text-center transition ${
        active
          ? 'border-accent-glow bg-accent-soft shadow-sm'
          : 'hover:border-[var(--border-strong)] hover:bg-white/5'
      }`}
      style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)]"
        >
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </span>
      )}
      <div
        className="flex h-16 w-full items-center justify-center overflow-hidden rounded-xl"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <Avatar2D3D config={previewConfig} size="tile" focusPart={focusPart} />
      </div>
      <span className={`line-clamp-2 text-[11px] leading-tight font-semibold ${active ? 'text-accent' : 'opacity-85'}`}>
        {label}
      </span>
    </button>
  );
});

const STUDIO_TABS: Array<{ id: StudioTab; label: string; Icon: typeof User }> = [
  { id: 'rosto', label: 'Rosto', Icon: Heart },
  { id: 'olhos', label: 'Olhos', Icon: Eye },
  { id: 'boca', label: 'Nariz & Boca', Icon: Smile },
  { id: 'cabelo', label: 'Cabelo & Barba', Icon: Scissors },
  { id: 'roupas', label: 'Roupas & Sapatos', Icon: Shirt },
  { id: 'acessorios', label: 'Acessórios', Icon: Crown },
  { id: 'corpo', label: 'Corpo & Tamanho', Icon: Ruler },
];

export function AvatarBuilderStudio({
  value,
  onChange,
  ownedShopItemIds,
  username,
  userFullName,
  userLevel,
  userXp,
  userStreak,
  onboardingMode = false,
  saving = false,
  onCompleteOnboarding,
}: AvatarBuilderStudioProps) {
  const avatar = normalizeAvatarConfig(value);
  const [activeTab, setActiveTab] = useState<StudioTab>('rosto');
  const [previewPose, setPreviewPose] = useState<'victory' | 'idle'>('victory');
  const [styleFilter, setStyleFilter] = useState<'all' | 'male' | 'female'>('all');

  const ownedSet = new Set(ownedShopItemIds ?? []);
  const isShopOutfitUnlocked = (id: string, shopOnly?: boolean) =>
    !shopOnly ||
    avatar.outfit === id ||
    GOLD_SHOP_ITEMS.some((i) => i.outfitId === id && ownedSet.has(i.id));
  const isShopAccessoryUnlocked = (id: string, shopOnly?: boolean) =>
    !shopOnly ||
    avatar.accessory === id ||
    avatar.accessory2 === id ||
    GOLD_SHOP_ITEMS.some((i) => i.accessoryId === id && ownedSet.has(i.id));
  const isShopAuraUnlocked = (id: string, shopOnly?: boolean) =>
    !shopOnly ||
    avatar.aura === id ||
    GOLD_SHOP_ITEMS.some((i) => i.auraId === id && ownedSet.has(i.id));
  const isShopVehicleUnlocked = (id: string, shopOnly?: boolean) =>
    !shopOnly ||
    avatar.vehicle === id ||
    GOLD_SHOP_ITEMS.some((i) => i.vehicleId === id && ownedSet.has(i.id));
  const isShopPetUnlocked = (id: string, shopOnly?: boolean) =>
    !shopOnly ||
    avatar.pet === id ||
    GOLD_SHOP_ITEMS.some((i) => i.petId === id && ownedSet.has(i.id));

  const scalePct = Math.round((avatar.avatarScale ?? 1) * 100);
  const scaleLabel =
    scalePct <= 91 ? 'Compacto' : scalePct >= 109 ? 'Alto' : 'Padrão';

  function updateAvatar(patch: Partial<AvatarConfig>) {
    onChange(normalizeAvatarConfig({ ...avatar, ...patch }));
  }

  function handleGenderSwitch(gender: AvatarGender) {
    updateAvatar({
      gender,
      facialHair: gender === 'female' ? 'none' : avatar.facialHair,
    });
  }

  function handleRandomize() {
    onChange(randomizeAvatarConfig(avatar.gender));
  }

  const filteredHair = HAIR_STYLE_OPTIONS.filter(
    (h) => styleFilter === 'all' || h.genderHint === 'unisex' || h.genderHint === styleFilter
  );
  const filteredOutfits = OUTFIT_STYLE_OPTIONS.filter((o) =>
    isShopOutfitUnlocked(o.id, o.shopOnly)
  );
  const filteredAccessories = ACCESSORY_OPTIONS.filter(
    (a) =>
      isShopAccessoryUnlocked(a.id, a.shopOnly) &&
      (styleFilter === 'all' || a.genderHint === 'unisex' || a.genderHint === styleFilter)
  );
  const filteredSecondaryAccessories = SECONDARY_ACCESSORY_OPTIONS.filter((a) =>
    isShopAccessoryUnlocked(a.id, a.shopOnly)
  );
  const filteredAuras = AURA_OPTIONS.filter((a) => isShopAuraUnlocked(a.id, a.shopOnly));
  const filteredVehicles = VEHICLE_OPTIONS.filter((v) => isShopVehicleUnlocked(v.id, v.shopOnly));
  const filteredPets = PET_OPTIONS.filter((p) => isShopPetUnlocked(p.id, p.shopOnly));

  return (
    <div className={onboardingMode ? 'mx-auto w-full max-w-6xl px-3.5 py-6 sm:px-6 sm:py-10' : 'space-y-4'}>
      {onboardingMode && (
        <header className="mb-6 space-y-2 text-center">
          <p className="font-mono-tabular text-xs font-semibold tracking-[0.14em] text-accent uppercase">
            Primeiro Passo · Personalização Inicial
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
            Monte seu Avatar antes de iniciar, {userFullName?.split(' ')[0] || 'Praticante'}!
          </h1>
          <p className="mx-auto max-w-2xl text-xs leading-relaxed opacity-80 sm:text-sm">
            Escolha formato de rosto, olhos, nariz, orelhas, boca, linhas de expressão, cabelo, barba, roupas, sapatos, acessórios coloridos e até o tamanho do seu personagem.
          </p>
        </header>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Live Stage */}
        <div className="surface-elevated space-y-4 rounded-3xl p-4 sm:p-5 lg:sticky lg:top-20 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold">
                {onboardingMode ? 'Prévia do Seu Personagem' : 'Estúdio Fofo de Avatar'}
              </h2>
              {typeof userLevel === 'number' && (
                <p className="font-mono-tabular text-[11px] text-accent">
                  Nível {userLevel} · {userXp ?? 0} XP · {userStreak ?? 0}d ofensiva
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Shuffle className="h-3.5 w-3.5 text-accent" />
              Surpresa Fofa
            </button>
          </div>

          {/* Gender + Pose Switches */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="flex rounded-xl border p-1" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => handleGenderSwitch('male')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  avatar.gender !== 'female' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Masculino
              </button>
              <button
                type="button"
                onClick={() => handleGenderSwitch('female')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  avatar.gender === 'female' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Feminino
              </button>
            </div>

            <div className="flex rounded-xl border p-1" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setPreviewPose('victory')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  previewPose === 'victory' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Pose Vitória
              </button>
              <button
                type="button"
                onClick={() => setPreviewPose('idle')}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  previewPose === 'idle' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Pose Padrão
              </button>
            </div>
          </div>

          {/* Live Character Stage */}
          <div
            className="relative flex min-h-[250px] flex-col items-center justify-end overflow-hidden rounded-2xl border px-4 pt-3 pb-2.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <Avatar2D3D config={avatar} size="xl" pose={previewPose} />
            {username && (
              <p className="mt-1 font-mono-tabular text-xs opacity-75">@{username}</p>
            )}
          </div>

          {/* Always-Accessible Quick Avatar Size Slider */}
          <div
            className="space-y-2 rounded-2xl border p-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold">
                <Ruler className="h-3.5 w-3.5 text-accent" />
                Tamanho do Avatar
              </span>
              <span className="font-mono-tabular font-semibold text-accent">
                {scaleLabel} · {scalePct}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Tamanho do avatar"
              min={82}
              max={118}
              step={1}
              value={scalePct}
              onChange={(e) =>
                updateAvatar({ avatarScale: clampAvatarScale(Number(e.target.value) / 100) })
              }
              className="w-full accent-[var(--accent)]"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'Compacto', val: 0.85 },
                { label: 'Padrão', val: 1.0 },
                { label: 'Alto', val: 1.15 },
              ].map((preset) => {
                const isPreset = Math.abs((avatar.avatarScale ?? 1) - preset.val) <= 0.02;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateAvatar({ avatarScale: preset.val })}
                    className={`min-h-[32px] rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      isPreset ? 'border-accent-glow bg-accent-soft text-accent' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={!isPreset ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {onboardingMode && onCompleteOnboarding && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void onCompleteOnboarding()}
              className="accent-glow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {saving ? 'Salvando seu avatar...' : 'Salvar Avatar e Iniciar Minha Jornada'}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Right Visual Catalog Picker */}
        <div className="surface-card space-y-5 rounded-3xl p-4 sm:p-5 lg:col-span-7">
          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Categorias de personalização do avatar"
            className="no-scrollbar flex gap-1.5 overflow-x-auto border-b pb-3 sm:flex-wrap sm:overflow-visible"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {STUDIO_TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    active ? 'accent-glow-btn border-transparent' : 'opacity-80 hover:bg-white/5 hover:opacity-100'
                  }`}
                  style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* 1. ROSTO, ORELHAS, LINHAS DE EXPRESSÃO & PELE */}
          {activeTab === 'rosto' && (
            <div className="space-y-6">
              <ColorSwatchRow
                label="Tom de Pele"
                selectedHex={avatar.skinTone}
                colors={AVATAR_SKIN_TONES}
                onSelect={(hex) => updateAvatar({ skinTone: hex })}
              />

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Formato do Rosto ({FACE_SHAPE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {FACE_SHAPE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Formato do rosto"
                      active={avatar.faceShape === opt.id}
                      onClick={() => updateAvatar({ faceShape: opt.id })}
                      previewConfig={{
                        ...avatar,
                        faceShape: opt.id,
                        hairStyle: 'bald',
                        accessory: 'none',
                        accessory2: 'none',
                        facialHair: 'none',
                      }}
                      focusPart="face_shape"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Orelhas ({EAR_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {EAR_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Orelhas"
                      active={avatar.earStyle === opt.id}
                      onClick={() => updateAvatar({ earStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        earStyle: opt.id,
                        hairStyle: 'bald',
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="ears"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Linhas de Expressão & Rubor ({EXPRESSION_LINE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {EXPRESSION_LINE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Linhas de expressão"
                      active={avatar.expressionLines === opt.id}
                      onClick={() => updateAvatar({ expressionLines: opt.id })}
                      previewConfig={{
                        ...avatar,
                        expressionLines: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                        facialHair: 'none',
                      }}
                      focusPart="expression_lines"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. OLHOS, COR DOS OLHOS & SOBRANCELHAS */}
          {activeTab === 'olhos' && (
            <div className="space-y-6">
              <ColorSwatchRow
                label="Cor dos Olhos"
                selectedHex={avatar.eyeColor}
                colors={AVATAR_EYE_COLORS}
                onSelect={(hex) => updateAvatar({ eyeColor: hex })}
              />

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Olhos ({EYE_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {EYE_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Olhos"
                      active={avatar.eyeStyle === opt.id}
                      onClick={() => updateAvatar({ eyeStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        eyeStyle: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="eyes"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Sobrancelhas ({EYEBROW_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {EYEBROW_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Sobrancelhas"
                      active={avatar.eyebrowStyle === opt.id}
                      onClick={() => updateAvatar({ eyebrowStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        eyebrowStyle: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="eyebrows"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. NARIZ & BOCAS */}
          {activeTab === 'boca' && (
            <div className="space-y-6">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Nariz ({NOSE_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {NOSE_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Nariz"
                      active={avatar.noseStyle === opt.id}
                      onClick={() => updateAvatar({ noseStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        noseStyle: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="nose"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Boca ({MOUTH_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {MOUTH_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Boca"
                      active={avatar.mouthStyle === opt.id}
                      onClick={() => updateAvatar({ mouthStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        mouthStyle: opt.id,
                        facialHair: 'none',
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="mouth"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. CABELO & BARBA */}
          {activeTab === 'cabelo' && (
            <div className="space-y-6">
              <ColorSwatchRow
                label="Cor do Cabelo & Barba"
                selectedHex={avatar.hairColor}
                colors={AVATAR_HAIR_COLORS}
                onSelect={(hex) => updateAvatar({ hairColor: hex })}
                defaultOpenDynamic
              />

              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wide uppercase opacity-75">
                    Tipos de Cabelo ({filteredHair.length})
                  </h3>
                  <div className="flex rounded-lg border p-0.5 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'male', label: 'Masc' },
                        { id: 'female', label: 'Fem' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStyleFilter(f.id)}
                        className={`rounded-md px-2 py-0.5 font-semibold transition ${
                          styleFilter === f.id ? 'accent-glow-btn' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {filteredHair.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Cabelo"
                      active={avatar.hairStyle === opt.id}
                      onClick={() => updateAvatar({ hairStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        hairStyle: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="hair"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Barba & Bigode ({FACIAL_HAIR_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {FACIAL_HAIR_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Barba"
                      active={avatar.facialHair === opt.id}
                      onClick={() => updateAvatar({ facialHair: opt.id })}
                      previewConfig={{
                        ...avatar,
                        facialHair: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="facial_hair"
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. ROUPAS & SAPATOS */}
          {activeTab === 'roupas' && (
            <div className="space-y-6">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Estilos de Roupas ({filteredOutfits.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {filteredOutfits.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Roupa"
                      active={avatar.outfit === opt.id}
                      onClick={() => updateAvatar({ outfit: opt.id })}
                      previewConfig={{
                        ...avatar,
                        outfit: opt.id,
                        accessory: 'none',
                        accessory2: 'none',
                      }}
                      focusPart="outfit"
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <ColorSwatchRow
                  label="Cor da Roupa"
                  selectedHex={avatar.outfitColor}
                  colors={AVATAR_OUTFIT_COLORS}
                  onSelect={(hex) => updateAvatar({ outfitColor: hex })}
                />
                <ColorSwatchRow
                  label="Cor da Calça / Jardineira"
                  selectedHex={avatar.pantsColor}
                  colors={AVATAR_PANTS_COLORS}
                  onSelect={(hex) => updateAvatar({ pantsColor: hex })}
                />
              </div>

              <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Tipos de Sapatos ({SHOE_STYLE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {SHOE_STYLE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Sapato"
                      active={avatar.shoeStyle === opt.id}
                      onClick={() => updateAvatar({ shoeStyle: opt.id })}
                      previewConfig={{
                        ...avatar,
                        shoeStyle: opt.id,
                      }}
                      focusPart="shoes"
                    />
                  ))}
                </div>
              </div>

              <ColorSwatchRow
                label="Cor dos Sapatos"
                selectedHex={avatar.shoeColor}
                colors={AVATAR_SHOE_COLORS}
                onSelect={(hex) => updateAvatar({ shoeColor: hex })}
              />
            </div>
          )}

          {/* 6. ACESSÓRIOS (MASC & FEM) COM CORES INDIVIDUAIS */}
          {activeTab === 'acessorios' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wide uppercase opacity-75">
                    Acessório Principal ({filteredAccessories.length})
                  </h3>
                  <div className="flex rounded-lg border p-0.5 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                    {(
                      [
                        { id: 'all', label: 'Todos' },
                        { id: 'female', label: 'Fem' },
                        { id: 'male', label: 'Masc' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStyleFilter(f.id)}
                        className={`rounded-md px-2 py-0.5 font-semibold transition ${
                          styleFilter === f.id ? 'accent-glow-btn' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {filteredAccessories.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Acessório principal"
                      active={avatar.accessory === opt.id}
                      onClick={() => updateAvatar({ accessory: opt.id })}
                      previewConfig={{
                        ...avatar,
                        accessory: opt.id,
                        accessory2: 'none',
                      }}
                      focusPart="accessory"
                    />
                  ))}
                </div>
              </div>

              {avatar.accessory !== 'none' && (
                <ColorSwatchRow
                  label="Cor do Acessório Principal"
                  selectedHex={avatar.accessoryColor}
                  colors={AVATAR_ACCESSORY_COLORS}
                  onSelect={(hex) => updateAvatar({ accessoryColor: hex })}
                />
              )}

              <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Acessório Extra (Combinável · {filteredSecondaryAccessories.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {filteredSecondaryAccessories.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Acessório extra"
                      active={avatar.accessory2 === opt.id}
                      onClick={() => updateAvatar({ accessory2: opt.id })}
                      previewConfig={{
                        ...avatar,
                        accessory: opt.id,
                        accessoryColor: avatar.accessory2Color,
                        accessory2: 'none',
                      }}
                      focusPart="accessory"
                    />
                  ))}
                </div>
              </div>

              {avatar.accessory2 && avatar.accessory2 !== 'none' && (
                <ColorSwatchRow
                  label="Cor do Acessório Extra"
                  selectedHex={avatar.accessory2Color}
                  colors={AVATAR_ACCESSORY_COLORS}
                  onSelect={(hex) => updateAvatar({ accessory2Color: hex })}
                />
              )}
            </div>
          )}

          {/* 7. CORPO, TAMANHO & AURA */}
          {activeTab === 'corpo' && (
            <div className="space-y-6">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Silhueta / Biotipo ({BODY_TYPE_OPTIONS.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
                  {BODY_TYPE_OPTIONS.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Silhueta"
                      active={avatar.bodyType === opt.id}
                      onClick={() => updateAvatar({ bodyType: opt.id })}
                      previewConfig={{
                        ...avatar,
                        bodyType: opt.id,
                      }}
                      focusPart="body"
                    />
                  ))}
                </div>
              </div>

              <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  Aura Luminosa ({filteredAuras.length})
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
                  {filteredAuras.map((opt) => (
                    <VisualPartTile
                      key={opt.id}
                      label={opt.label}
                      groupLabel="Aura"
                      active={avatar.aura === opt.id}
                      onClick={() => updateAvatar({ aura: opt.id })}
                      previewConfig={{
                        ...avatar,
                        aura: opt.id,
                      }}
                      focusPart="aura"
                    />
                  ))}
                </div>
              </div>

              {filteredVehicles.length > 1 && (
                <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                    Boards & Veículos Desbloqueados ({filteredVehicles.length})
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
                    {filteredVehicles.map((opt) => (
                      <VisualPartTile
                        key={opt.id}
                        label={opt.label}
                        groupLabel="Board / Veículo"
                        active={(avatar.vehicle ?? 'none') === opt.id}
                        onClick={() => updateAvatar({ vehicle: opt.id })}
                        previewConfig={{
                          ...avatar,
                          vehicle: opt.id,
                        }}
                        focusPart="vehicle"
                      />
                    ))}
                  </div>
                </div>
              )}

              {filteredPets.length > 1 && (
                <div className="border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                  <h3 className="mb-2.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                    Pets Companheiros Desbloqueados ({filteredPets.length})
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
                    {filteredPets.map((opt) => (
                      <VisualPartTile
                        key={opt.id}
                        label={opt.label}
                        groupLabel="Pet companheiro"
                        active={(avatar.pet ?? 'none') === opt.id}
                        onClick={() => updateAvatar({ pet: opt.id })}
                        previewConfig={{
                          ...avatar,
                          pet: opt.id,
                        }}
                        focusPart="pet"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
