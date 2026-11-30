import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Crown,
  Eye,
  Flame,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type {
  AvatarAccessory,
  AvatarConfig,
  GoldWallet,
  UserProfile,
  VictoryCelebrationStyle,
} from '../types/miracle';
import {
  GOLD_REWARDS,
  GOLD_SHOP_ITEMS,
  RARITY_META,
  SHOP_CATEGORIES,
  getEffortEstimateLabel,
  getItemVisualEffectDescription,
  normalizeGoldWallet,
  type GoldShopItem,
  type ShopCategoryId,
} from '../utils/goldShopCatalog';
import { playNotificationSound } from '../utils/soundEngine';
import { Avatar2D3D, type AvatarFocusPart } from './Avatar2D3D';
import { GoldNuggetIcon } from './CelebrationOverlay';
import { acquireBodyScrollLock } from '../utils/scrollLock';

const WRIST_ACCESSORIES = new Set<AvatarAccessory>(['watch', 'ruptura_bracelet']);
const NECK_ACCESSORIES = new Set<AvatarAccessory>(['scarf', 'ruptura_necklace']);

function CelebrationStageFx({
  style,
  compact = false,
}: {
  style: VictoryCelebrationStyle;
  compact?: boolean;
}) {
  const count = compact ? 9 : 16;
  const items = Array.from({ length: count }, (_, i) => i);

  if (style === 'gold_rain' || style === 'champion_trophy') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {style === 'champion_trophy' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/25 px-2.5 py-0.5 text-[10px] font-black text-amber-200 shadow-lg">
            <span>🏆</span>
            <span>CAMPEÃO</span>
          </div>
        )}
        {items.map((i) => (
          <span
            key={i}
            className="absolute animate-bounce"
            style={{
              left: `${6 + ((i * 19) % 88)}%`,
              top: `${8 + ((i * 23) % 74)}%`,
              animationDelay: `${(i % 5) * 0.22}s`,
              animationDuration: `${1.35 + (i % 4) * 0.3}s`,
            }}
          >
            <GoldNuggetIcon className={compact ? 'h-3.5 w-3.5 opacity-90' : 'h-4.5 w-4.5'} />
          </span>
        ))}
      </div>
    );
  }

  if (style === 'fireworks_festival') {
    const colors = ['#f43f5e', '#f59e0b', '#38bdf8', '#a855f7', '#34d399', '#fde047'];
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {[
          { left: '18%', top: '22%', color: '#f43f5e' },
          { left: '80%', top: '20%', color: '#38bdf8' },
          { left: '22%', top: '72%', color: '#fde047' },
          { left: '78%', top: '68%', color: '#a855f7' },
        ].map((burst, bIdx) => (
          <div
            key={bIdx}
            className="absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 opacity-65"
            style={{
              left: burst.left,
              top: burst.top,
              borderColor: burst.color,
              animationDuration: `${1.6 + bIdx * 0.35}s`,
            }}
          />
        ))}
        {items.map((i) => (
          <span
            key={i}
            className="absolute h-2 w-2 animate-pulse rounded-full shadow"
            style={{
              left: `${8 + ((i * 17) % 84)}%`,
              top: `${10 + ((i * 29) % 78)}%`,
              backgroundColor: colors[i % colors.length],
              boxShadow: `0 0 10px ${colors[i % colors.length]}`,
              animationDelay: `${(i % 6) * 0.18}s`,
            }}
          />
        ))}
      </div>
    );
  }

  if (style === 'cosmic_supernova') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border border-purple-400/60"
          style={{ animationDuration: '9s' }}
        />
        <div
          className="absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border border-dashed border-sky-400/50"
          style={{ animationDuration: '14s', animationDirection: 'reverse' }}
        />
        {items.map((i) => (
          <span
            key={i}
            className="absolute animate-pulse text-xs"
            style={{
              left: `${7 + ((i * 21) % 86)}%`,
              top: `${8 + ((i * 19) % 80)}%`,
              color: i % 2 === 0 ? '#c084fc' : '#38bdf8',
              animationDelay: `${(i % 5) * 0.25}s`,
            }}
          >
            ✦
          </span>
        ))}
      </div>
    );
  }

  if (style === 'lightning_storm') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {items.slice(0, compact ? 5 : 8).map((i) => (
          <span
            key={i}
            className="absolute animate-pulse font-black text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]"
            style={{
              left: `${10 + ((i * 23) % 80)}%`,
              top: `${10 + ((i * 27) % 72)}%`,
              fontSize: compact ? '14px' : '18px',
              animationDelay: `${(i % 4) * 0.2}s`,
            }}
          >
            ⚡
          </span>
        ))}
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {items.map((i) => (
        <span
          key={i}
          className="absolute h-1.5 w-2.5 animate-bounce rounded-sm"
          style={{
            left: `${8 + ((i * 17) % 84)}%`,
            top: `${10 + ((i * 25) % 76)}%`,
            backgroundColor: ['#f59e0b', '#38bdf8', '#34d399', '#f472b6'][i % 4],
            animationDelay: `${(i % 5) * 0.2}s`,
          }}
        />
      ))}
    </div>
  );
}

interface GoldShopViewProps {
  user: UserProfile;
  onPurchaseItem: (itemId: string) => Promise<void>;
  onEquipAvatarConfig: (
    nextAvatar: AvatarConfig,
    nextCelebration?: VictoryCelebrationStyle
  ) => Promise<void>;
  onPreviewCelebration: (style: VictoryCelebrationStyle, title: string) => void;
}

export function GoldShopView({
  user,
  onPurchaseItem,
  onEquipAvatarConfig,
  onPreviewCelebration,
}: GoldShopViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<ShopCategoryId>('all');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [previewItem, setPreviewItem] = useState<GoldShopItem | null>(null);
  const [tryOnModalItem, setTryOnModalItem] = useState<GoldShopItem | null>(null);
  const [tryOnPose, setTryOnPose] = useState<'victory' | 'flex' | 'idle'>('idle');
  const [tryOnZoomItem, setTryOnZoomItem] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [effectPulseTick, setEffectPulseTick] = useState(0);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!tryOnModalItem) return;
    const releaseScrollLock = acquireBodyScrollLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTryOnModalItem(null);
    };
    const onCloseTopModal = (ev: Event) => {
      ev.preventDefault();
      setTryOnModalItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
      releaseScrollLock();
    };
  }, [tryOnModalItem]);

  const wallet: GoldWallet = useMemo(
    () =>
      normalizeGoldWallet(user.preferences.goldWallet, {
        xp: user.xp,
        totalCompletedDays: user.totalCompletedDays,
        streak: user.streak,
        bestStreak: user.bestStreak,
      }),
    [user.preferences.goldWallet, user.xp, user.totalCompletedDays, user.streak, user.bestStreak]
  );

  const ownedSet = useMemo(() => new Set(wallet.ownedItemIds), [wallet.ownedItemIds]);

  const filteredItems = useMemo(() => {
    return GOLD_SHOP_ITEMS.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (onlyOwned) {
        const hasItem =
          item.consumableKind === 'streak_freeze'
            ? (wallet.streakFreezeCount ?? 0) > 0
            : ownedSet.has(item.id);
        if (!hasItem) return false;
      }
      return true;
    });
  }, [selectedCategory, onlyOwned, ownedSet, wallet.streakFreezeCount]);

  function applyItemToAvatar(base: AvatarConfig, item: GoldShopItem): AvatarConfig {
    const next = { ...base };
    if (item.outfitId) {
      next.outfit = item.outfitId;
      if (item.defaultOutfitColor) next.outfitColor = item.defaultOutfitColor;
    }
    if (item.accessoryId) {
      const targetAcc = item.accessoryId;
      const isWrist = WRIST_ACCESSORIES.has(targetAcc);
      const isNeck = NECK_ACCESSORIES.has(targetAcc);
      const sameZone = (existing?: AvatarAccessory) =>
        Boolean(
          existing &&
            existing !== 'none' &&
            ((isWrist && WRIST_ACCESSORIES.has(existing)) ||
              (isNeck && NECK_ACCESSORIES.has(existing)))
        );

      if (next.accessory === targetAcc || sameZone(next.accessory)) {
        next.accessory = targetAcc;
        if (item.defaultAccessoryColor) next.accessoryColor = item.defaultAccessoryColor;
      } else if (next.accessory2 === targetAcc || sameZone(next.accessory2)) {
        next.accessory2 = targetAcc;
        if (item.defaultAccessoryColor) next.accessory2Color = item.defaultAccessoryColor;
      } else if (!next.accessory || next.accessory === 'none') {
        next.accessory = targetAcc;
        if (item.defaultAccessoryColor) next.accessoryColor = item.defaultAccessoryColor;
      } else if ((isWrist || isNeck) && (!next.accessory2 || next.accessory2 === 'none')) {
        // Permite vestir Pulseira + Colar/Acessório simultaneamente no 2º slot
        next.accessory2 = targetAcc;
        if (item.defaultAccessoryColor) next.accessory2Color = item.defaultAccessoryColor;
      } else {
        next.accessory = targetAcc;
        if (item.defaultAccessoryColor) next.accessoryColor = item.defaultAccessoryColor;
      }
    }
    if (item.auraId) {
      next.aura = item.auraId;
    }
    if (item.vehicleId) {
      next.vehicle = item.vehicleId;
    }
    if (item.petId) {
      next.pet = item.petId;
    }
    return next;
  }

  function getItemZoomFocusPart(item: GoldShopItem, previewCfg: AvatarConfig): AvatarFocusPart {
    if (item.accessoryId) {
      return previewCfg.accessory2 === item.accessoryId ? 'accessory2' : 'accessory';
    }
    if (item.petId) return 'pet';
    if (item.vehicleId) return 'vehicle';
    if (item.auraId) return 'aura';
    if (item.outfitId) return 'outfit';
    return 'full';
  }

  function isItemEquipped(item: GoldShopItem): boolean {
    const av = user.avatar;
    if (item.outfitId) return av.outfit === item.outfitId;
    if (item.accessoryId) return av.accessory === item.accessoryId || av.accessory2 === item.accessoryId;
    if (item.auraId) return av.aura === item.auraId;
    if (item.vehicleId) return av.vehicle === item.vehicleId;
    if (item.petId) return av.pet === item.petId;
    if (item.celebrationId) return (wallet.equippedCelebration ?? 'classic') === item.celebrationId;
    return false;
  }

  const liveAvatarConfig = useMemo(() => {
    if (!previewItem) return user.avatar;
    return applyItemToAvatar(user.avatar, previewItem);
  }, [user.avatar, previewItem]);

  function playRarityPreviewSound(rarity: GoldShopItem['rarity']) {
    const preset =
      rarity === 'mitico'
        ? 'harpa_amanhecer'
        : rarity === 'lendario'
          ? 'sino_zen'
          : rarity === 'epico'
            ? 'gota_cristal'
            : 'brisa_suave';
    playNotificationSound(preset);
  }

  function getRarityCelebrationStyle(item: GoldShopItem): VictoryCelebrationStyle {
    if (item.celebrationId) return item.celebrationId;
    if (item.rarity === 'mitico') return 'champion_trophy';
    if (item.rarity === 'lendario') return 'cosmic_supernova';
    if (item.rarity === 'epico') return 'fireworks_festival';
    return 'gold_rain';
  }

  function handleTryOnItem(item: GoldShopItem) {
    if (item.consumableKind) return;
    setPreviewItem(item);
    setTryOnModalItem(item);
    setCompareOriginal(false);
    setTryOnZoomItem(false);
    setTryOnPose(item.accessoryId && WRIST_ACCESSORIES.has(item.accessoryId) ? 'idle' : 'victory');
    setEffectPulseTick((t) => t + 1);
    playRarityPreviewSound(item.rarity);
    if (item.celebrationId) {
      onPreviewCelebration(item.celebrationId, `Efeito: ${item.name}`);
    }
  }

  async function handleBuy(item: GoldShopItem): Promise<boolean> {
    if (busyItemId) return false;
    if (item.category === 'consumables') {
      const currentQty = wallet.streakFreezeCount ?? 0;
      const maxStack = item.maxStack ?? 3;
      if (currentQty >= maxStack) {
        setFeedback({
          type: 'err',
          text: `Você já atingiu o estoque máximo (${maxStack}/${maxStack}) de "${item.name}".`,
        });
        return false;
      }
    } else if (ownedSet.has(item.id)) {
      setFeedback({
        type: 'ok',
        text: `Você já possui "${item.name}" no seu inventário.`,
      });
      return false;
    }
    if (wallet.balance < item.priceGold) {
      setFeedback({
        type: 'err',
        text: `Faltam ${item.priceGold - wallet.balance} Gold para desbloquear "${item.name}". Conclua tarefas, metas ou dias de ofensiva!`,
      });
      return false;
    }
    setBusyItemId(item.id);
    setFeedback(null);
    try {
      await onPurchaseItem(item.id);
      setPreviewItem(null);
      playNotificationSound(user.preferences.careProfile?.notificationSound ?? 'harpa_amanhecer');
      if (item.celebrationId) {
        onPreviewCelebration(item.celebrationId, `${item.name} Desbloqueado!`);
      }
      setFeedback({
        type: 'ok',
        text:
          item.category === 'consumables'
            ? `"${item.name}" adicionado ao seu inventário com sucesso!`
            : `"${item.name}" adquirido e equipado com sucesso no seu Avatar!`,
      });
      return true;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível concluir a compra.',
      });
      return false;
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleEquipToggle(item: GoldShopItem) {
    setBusyItemId(item.id);
    setFeedback(null);
    try {
      const currentlyEquipped = isItemEquipped(item);
      if (item.celebrationId) {
        const nextStyle: VictoryCelebrationStyle = currentlyEquipped ? 'classic' : item.celebrationId;
        await onEquipAvatarConfig(user.avatar, nextStyle);
        if (!currentlyEquipped) {
          onPreviewCelebration(nextStyle, `Comemoração: ${item.name}`);
        }
        setFeedback({
          type: 'ok',
          text: currentlyEquipped
            ? 'Comemoração padrão restaurada.'
            : `Comemoração "${item.name}" equipada!`,
        });
      } else {
        const nextAvatar = { ...user.avatar };
        if (currentlyEquipped) {
          if (item.vehicleId) nextAvatar.vehicle = 'none';
          else if (item.petId) nextAvatar.pet = 'none';
          else if (item.auraId) nextAvatar.aura = 'none';
          else if (item.accessoryId) {
            if (nextAvatar.accessory === item.accessoryId) nextAvatar.accessory = 'none';
            if (nextAvatar.accessory2 === item.accessoryId) nextAvatar.accessory2 = 'none';
          } else if (item.outfitId) {
            nextAvatar.outfit = 'hoodie';
          }
        } else {
          Object.assign(nextAvatar, applyItemToAvatar(user.avatar, item));
        }
        await onEquipAvatarConfig(nextAvatar);
        setPreviewItem(null);
        setFeedback({
          type: 'ok',
          text: currentlyEquipped
            ? `"${item.name}" removido do Avatar.`
            : `"${item.name}" equipado no seu Avatar!`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar equipamento.',
      });
    } finally {
      setBusyItemId(null);
    }
  }

  return (
    <div className="space-y-5 pb-6">
      {/* 1. Hero Banner: Saldo de Gold (Pepitas de Ouro) + Guia de Recompensas */}
      <section className="surface-card relative overflow-hidden rounded-3xl p-4 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl"
        />

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-500 dark:text-amber-300">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>LOJA GOLD · PEPITAS DE OURO</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Arsenal &amp; Estilo do Avatar
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed opacity-80 sm:text-sm">
              Troque o Gold conquistado na sua rotina por roupas com efeitos luminosos, fantasias lendárias, skates, pranchas voadoras, pets companheiros, auras animadas e comemorações de vitória.
            </p>
          </div>

          {/* Gold Balance Box */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-transparent px-4 py-3 shadow-lg">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-300/50 bg-amber-400/20 shadow-inner">
                <GoldNuggetIcon className="h-6 w-6" />
              </span>
              <div>
                <p className="font-mono-tabular text-[10px] font-bold tracking-wider text-amber-600 uppercase dark:text-amber-300">
                  Seu Saldo Disponível
                </p>
                <p className="font-mono-tabular text-2xl font-black tracking-tight text-amber-500 dark:text-amber-300">
                  {wallet.balance.toLocaleString('pt-BR')} <span className="text-sm font-extrabold">Gold</span>
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl border px-3.5 py-2.5 text-xs"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
            >
              <p className="opacity-70">Itens Desbloqueados</p>
              <p className="font-mono-tabular mt-0.5 text-base font-extrabold text-accent">
                {wallet.ownedItemIds.length} / {GOLD_SHOP_ITEMS.length}
              </p>
            </div>
          </div>
        </div>

        {/* Reward Rules Bar */}
        <div
          className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border p-3 text-[11px] sm:grid-cols-4"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2">
            <GoldNuggetIcon className="h-4 w-4" />
            <span>
              <strong>+{GOLD_REWARDS.TASK_COMPLETED} Gold</strong> por tarefa concluída
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>+{GOLD_REWARDS.STREAK_DAY_COMPLETED} Gold</strong> por dia de ofensiva
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>+{GOLD_REWARDS.GOAL_BASE_PER_MONTH} Gold/mês</strong> por meta cumprida (1m=80, 2m=160...)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong>+4 a +320 Gold</strong> em ignição, diário, alarmes e medalhas
            </span>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'ok'
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/45 bg-rose-500/15 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg px-2 py-0.5 text-[11px] opacity-75 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      )}

      {/* 2. Main Layout: Provador Ao Vivo 2D/3D (Left) + Vitrine da Loja (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Live Avatar Stage */}
        <aside className="lg:col-span-4">
          <div className="surface-card sticky top-20 space-y-4 rounded-3xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[10px] font-bold tracking-wider text-accent uppercase">
                  {previewItem ? 'Provador Ao Vivo' : 'Equipamento Atual'}
                </p>
                <h2 className="font-display text-base font-bold sm:text-lg">
                  {previewItem ? previewItem.name : user.fullName.split(' ')[0]}
                </h2>
              </div>
              {previewItem && (
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-white/5"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-accent" />
                  Original
                </button>
              )}
            </div>

            <div
              className="relative flex min-h-[290px] flex-col items-center justify-center overflow-hidden rounded-2xl border p-4"
              style={{
                borderColor: 'var(--border-subtle)',
                background:
                  'radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 72%)',
              }}
            >
              <Avatar2D3D
                config={liveAvatarConfig}
                size="xl"
                pose="victory"
                motionMode="float"
              />

              {previewItem && (
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-black/65 px-3 py-1 text-[11px] font-bold text-amber-300 backdrop-blur-md">
                  <Eye className="h-3.5 w-3.5" />
                  Experimentando: {previewItem.name}
                </span>
              )}
            </div>

            {/* Active Equipment Summary & Quick Unequip */}
            <div className="space-y-2 text-xs">
              <p className="font-mono-tabular text-[10px] font-bold tracking-wider uppercase opacity-70">
                Slots Equipados no Avatar
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
                >
                  <span className="block text-[10px] opacity-65">Veículo / Prancha</span>
                  <div className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="truncate font-bold">
                      {liveAvatarConfig.vehicle && liveAvatarConfig.vehicle !== 'none'
                        ? GOLD_SHOP_ITEMS.find((i) => i.vehicleId === liveAvatarConfig.vehicle)?.name ||
                          liveAvatarConfig.vehicle
                        : 'Nenhum'}
                    </span>
                    {user.avatar.vehicle && user.avatar.vehicle !== 'none' && (
                      <button
                        type="button"
                        disabled={Boolean(busyItemId)}
                        onClick={() => {
                          setBusyItemId('unequip-vehicle');
                          setFeedback(null);
                          void onEquipAvatarConfig({ ...user.avatar, vehicle: 'none' })
                            .catch((err) =>
                              setFeedback({
                                type: 'err',
                                text: err instanceof Error ? err.message : 'Erro ao remover veículo.',
                              })
                            )
                            .finally(() => setBusyItemId(null));
                        }}
                        className="text-[10px] font-semibold text-rose-400 hover:underline disabled:opacity-50"
                      >
                        Tirar
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
                >
                  <span className="block text-[10px] opacity-65">Pet Companheiro</span>
                  <div className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="truncate font-bold">
                      {liveAvatarConfig.pet && liveAvatarConfig.pet !== 'none'
                        ? GOLD_SHOP_ITEMS.find((i) => i.petId === liveAvatarConfig.pet)?.name ||
                          liveAvatarConfig.pet
                        : 'Nenhum'}
                    </span>
                    {user.avatar.pet && user.avatar.pet !== 'none' && (
                      <button
                        type="button"
                        disabled={Boolean(busyItemId)}
                        onClick={() => {
                          setBusyItemId('unequip-pet');
                          setFeedback(null);
                          void onEquipAvatarConfig({ ...user.avatar, pet: 'none' })
                            .catch((err) =>
                              setFeedback({
                                type: 'err',
                                text: err instanceof Error ? err.message : 'Erro ao remover pet.',
                              })
                            )
                            .finally(() => setBusyItemId(null));
                        }}
                        className="text-[10px] font-semibold text-rose-400 hover:underline disabled:opacity-50"
                      >
                        Tirar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Catalog Grid */}
        <div className="space-y-4 lg:col-span-8">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {SHOP_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`shrink-0 rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'accent-glow-btn border-transparent'
                        : 'opacity-80 hover:bg-white/5 hover:opacity-100'
                    }`}
                    style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    {cat.emoji} {cat.label}
                  </button>
                );
              })}
            </div>

            <label
              className="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <input
                type="checkbox"
                checked={onlyOwned}
                onChange={(e) => setOnlyOwned(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Meus itens ({wallet.ownedItemIds.length})</span>
            </label>
          </div>

          {filteredItems.length === 0 ? (
            <div className="surface-card rounded-3xl p-10 text-center text-sm opacity-75">
              Nenhum item encontrado neste filtro. Desmarque "Meus itens" para explorar todo o catálogo da Loja Gold!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => {
                const owned = ownedSet.has(item.id);
                const equipped = isItemEquipped(item);
                const isTryingNow = previewItem?.id === item.id;
                const rarity = RARITY_META[item.rarity];
                const fxMeta = getItemVisualEffectDescription(item);
                const canAfford = wallet.balance >= item.priceGold;
                const isBusy = busyItemId === item.id;
                const itemPreviewConfig = applyItemToAvatar(user.avatar, item);

                return (
                  <div
                    key={item.id}
                    className={`surface-card flex flex-col justify-between rounded-3xl border p-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                      isTryingNow
                        ? 'border-amber-400 ring-2 ring-amber-400/45'
                        : equipped
                          ? 'border-accent-glow ring-2 ring-[var(--accent)]/40'
                          : owned
                            ? 'border-emerald-500/40'
                            : ''
                    }`}
                  >
                    <div>
                      {/* Top Rarity & Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${rarity.textClass} ${rarity.borderClass} ${rarity.bgClass}`}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          {rarity.label} · Nv.{fxMeta.tierLevel}
                        </span>
                        <span className="font-mono-tabular text-[10px] font-bold opacity-80">
                          {item.badge}
                        </span>
                      </div>

                      {/* Visual Preview Thumbnail with User's Avatar + Animated Tier Aura */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleTryOnItem(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleTryOnItem(item);
                          }
                        }}
                        className="group relative mt-3 flex h-44 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border p-2 transition hover:border-amber-400"
                        style={{
                          borderColor: isTryingNow ? '#fbbf24' : 'var(--border-subtle)',
                          background: `radial-gradient(circle at 50% 45%, ${fxMeta.primaryColor}2e 0%, ${fxMeta.secondaryColor}14 48%, rgba(15, 23, 42, 0.45) 82%)`,
                        }}
                      >
                        {/* Animated Rarity Ring behind Avatar */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute h-28 w-28 rounded-full border border-dashed opacity-55 transition-transform duration-500 group-hover:scale-110"
                          style={{ borderColor: fxMeta.primaryColor }}
                        />
                        {item.celebrationId && (
                          <CelebrationStageFx style={item.celebrationId} compact />
                        )}
                        <Avatar2D3D
                          config={itemPreviewConfig}
                          size="md"
                          pose={
                            item.accessoryId && WRIST_ACCESSORIES.has(item.accessoryId)
                              ? 'idle'
                              : 'victory'
                          }
                          divineGlow={item.rarity === 'mitico' || item.rarity === 'lendario'}
                          motionMode="float"
                        />
                        {(item.accessoryId || item.petId || item.vehicleId) && (
                          <div
                            title={`Detalhe: ${item.name}`}
                            className="pointer-events-none absolute top-2 right-2 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-amber-300/55 bg-slate-950/90 shadow-lg"
                          >
                            <Avatar2D3D
                              config={itemPreviewConfig}
                              size="tile"
                              focusPart={getItemZoomFocusPart(item, itemPreviewConfig)}
                              className="scale-90"
                            />
                          </div>
                        )}
                        {isTryingNow && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/90 px-2 py-0.5 text-[9px] font-black text-slate-950 uppercase shadow">
                            Provando Agora
                          </span>
                        )}
                        {!item.consumableKind && (
                          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/75 px-2.5 py-1 text-[10px] font-bold text-amber-200 transition group-hover:border-amber-300 group-hover:bg-amber-400 group-hover:text-slate-950">
                            <Eye className="h-3 w-3" />
                            {item.celebrationId ? 'Ver Efeito' : 'Provar'}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display mt-3 text-base font-bold leading-snug">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed opacity-75">{item.subtitle}</p>

                      {/* Rarity Effect Level Description Pill */}
                      <div
                        className="mt-2 rounded-xl border px-2.5 py-1.5 text-[10px]"
                        style={{
                          borderColor: `${fxMeta.primaryColor}40`,
                          backgroundColor: `${fxMeta.primaryColor}12`,
                        }}
                      >
                        <p className="font-extrabold" style={{ color: fxMeta.primaryColor }}>
                          ✦ {fxMeta.tierTitle}
                        </p>
                        <p className="mt-0.5 leading-snug opacity-80">{fxMeta.effectDetail}</p>
                      </div>

                      <p className="font-mono-tabular mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-500 dark:text-amber-300">
                        {getEffortEstimateLabel(item.priceGold)}
                      </p>
                    </div>

                    {/* Action Buttons: Explicit [Provar & Ver Efeito] + [Comprar / Equipar] */}
                    <div className="mt-4 space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      {item.consumableKind === 'streak_freeze' ? (
                        <>
                          <div className="flex items-center justify-between rounded-xl border border-sky-400/40 bg-sky-500/12 px-3 py-2 text-xs font-bold text-sky-300">
                            <span>❄️ Escudos no Inventário</span>
                            <span className="font-mono-tabular">
                              {wallet.streakFreezeCount ?? 0} / {item.maxStack ?? 3}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(busyItemId) || (wallet.streakFreezeCount ?? 0) >= (item.maxStack ?? 3)}
                            onClick={() => void handleBuy(item)}
                            className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition disabled:opacity-55 ${
                              canAfford && (wallet.streakFreezeCount ?? 0) < (item.maxStack ?? 3)
                                ? 'accent-glow-btn'
                                : 'border opacity-75 hover:opacity-100'
                            }`}
                            style={
                              !canAfford || (wallet.streakFreezeCount ?? 0) >= (item.maxStack ?? 3)
                                ? { borderColor: 'var(--border-strong)' }
                                : undefined
                            }
                          >
                            {(wallet.streakFreezeCount ?? 0) >= (item.maxStack ?? 3) ? (
                              <span>Estoque Máximo ({item.maxStack ?? 3}/{item.maxStack ?? 3}) ✓</span>
                            ) : (
                              <>
                                <GoldNuggetIcon className="h-4 w-4" />
                                <span>
                                  {isBusy
                                    ? 'Comprando...'
                                    : `Comprar +1 Escudo · ${item.priceGold.toLocaleString('pt-BR')} Gold`}
                                </span>
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTryOnItem(item)}
                            className={`flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                              isTryingNow
                                ? 'border-amber-400 bg-amber-500/20 text-amber-400 dark:text-amber-200'
                                : 'hover:border-amber-400/60 hover:bg-white/5'
                            }`}
                            style={!isTryingNow ? { borderColor: 'var(--border-strong)' } : undefined}
                          >
                            <Eye className="h-3.5 w-3.5 text-amber-400" />
                            <span>Provar &amp; Testar Efeito Ao Vivo</span>
                          </button>

                          {owned ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleEquipToggle(item)}
                              className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                                equipped
                                  ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                                  : 'accent-glow-btn'
                              }`}
                            >
                              <Check className="h-4 w-4" />
                              {isBusy
                                ? 'Atualizando...'
                                : equipped
                                  ? 'Equipado ✓ (Clique p/ tirar)'
                                  : 'Equipar no Avatar'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(busyItemId)}
                              onClick={() => void handleBuy(item)}
                              className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                                canAfford
                                  ? 'accent-glow-btn'
                                  : 'border opacity-75 hover:opacity-100'
                              }`}
                              style={!canAfford ? { borderColor: 'var(--border-strong)' } : undefined}
                            >
                              {canAfford ? (
                                <GoldNuggetIcon className="h-4 w-4" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 opacity-70" />
                              )}
                              <span>
                                {isBusy
                                  ? 'Comprando...'
                                  : `Desbloquear · ${item.priceGold.toLocaleString('pt-BR')} Gold`}
                              </span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Live Try-On & Effect Showcase Modal (Rendered via Portal to document.body — always centered in viewport on Mobile & Desktop) */}
      {tryOnModalItem &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const item = tryOnModalItem;
            const rarity = RARITY_META[item.rarity];
            const fxMeta = getItemVisualEffectDescription(item);
            const owned = ownedSet.has(item.id);
            const equipped = isItemEquipped(item);
            const canAfford = wallet.balance >= item.priceGold;
            const isBusy = busyItemId === item.id;
            const previewCfg = compareOriginal ? user.avatar : applyItemToAvatar(user.avatar, item);
            const zoomFocus = getItemZoomFocusPart(item, previewCfg);
            const canZoomItem = zoomFocus !== 'full' && !compareOriginal;

            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Provador Ao Vivo: ${item.name}`}
                onClick={() => setTryOnModalItem(null)}
                className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
                style={{
                  paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
                  paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="surface-elevated relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-4 shadow-2xl sm:p-6"
                  style={{ borderColor: fxMeta.primaryColor }}
                >
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${rarity.textClass} ${rarity.borderClass} ${rarity.bgClass}`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {rarity.label} · Nível {fxMeta.tierLevel}
                        </span>
                        <span className="font-mono-tabular rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {item.badge}
                        </span>
                      </div>
                      <h2 className="font-display mt-1.5 text-lg font-extrabold sm:text-2xl">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 text-xs opacity-80">{item.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTryOnModalItem(null)}
                      aria-label="Fechar provador"
                      className="shrink-0 rounded-xl border p-2 opacity-80 transition hover:bg-white/10 hover:opacity-100"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Animated 2D/3D Showcase Stage with Tier FX & Celebration Particles */}
                  <div
                    key={`stage-${item.id}-${effectPulseTick}`}
                    className="relative mt-3.5 flex min-h-[260px] flex-col items-center justify-center overflow-hidden rounded-2xl border p-3.5 sm:min-h-[290px] sm:p-4"
                    style={{
                      borderColor: `${fxMeta.primaryColor}66`,
                      background: `radial-gradient(circle at 50% 42%, ${fxMeta.primaryColor}45 0%, ${fxMeta.secondaryColor}24 45%, rgba(8, 12, 24, 0.96) 85%)`,
                    }}
                  >
                    {/* Animated Orbital Energy Rings Proportional to Rarity Level */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute h-48 w-48 animate-spin rounded-full border-2 border-dashed opacity-50 sm:h-56 sm:w-56"
                      style={{
                        borderColor: fxMeta.primaryColor,
                        animationDuration:
                          item.rarity === 'mitico' ? '8s' : item.rarity === 'lendario' ? '12s' : '18s',
                      }}
                    />
                    {fxMeta.tierLevel >= 2 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute h-60 w-60 animate-pulse rounded-full border opacity-35 sm:h-68 sm:w-68"
                        style={{ borderColor: fxMeta.secondaryColor }}
                      />
                    )}

                    {/* Efeito visual dedicado no palco para Comemorações ou itens Épicos+ */}
                    {!compareOriginal && (item.celebrationId || fxMeta.tierLevel >= 3) && (
                      <CelebrationStageFx
                        style={item.celebrationId ?? getRarityCelebrationStyle(item)}
                      />
                    )}

                    <div className="relative z-10 flex items-center justify-center">
                      {tryOnZoomItem && canZoomItem ? (
                        <div className="flex h-[220px] w-[220px] items-center justify-center rounded-2xl border border-amber-300/45 bg-slate-950/65 p-3 shadow-inner">
                          <Avatar2D3D
                            config={previewCfg}
                            size="xl"
                            focusPart={zoomFocus}
                            pose="idle"
                            motionMode="none"
                            className="h-[190px] w-[190px]"
                          />
                        </div>
                      ) : (
                        <Avatar2D3D
                          config={previewCfg}
                          size="xl"
                          pose={tryOnPose}
                          divineGlow={!compareOriginal && fxMeta.tierLevel >= 2}
                          motionMode="celebrate"
                        />
                      )}
                    </div>

                    {/* Stage Bottom Controls: Zoom + Pose + Before/After */}
                    <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                      {canZoomItem && (
                        <button
                          type="button"
                          onClick={() => setTryOnZoomItem((z) => !z)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            tryOnZoomItem
                              ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                              : 'border-amber-300/60 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35'
                          }`}
                        >
                          {tryOnZoomItem ? (
                            <>
                              <Maximize2 className="h-3 w-3" />
                              Corpo Inteiro
                            </>
                          ) : (
                            <>
                              <ZoomIn className="h-3 w-3" />
                              Zoom no Item
                            </>
                          )}
                        </button>
                      )}

                      {!tryOnZoomItem &&
                        (
                          [
                            { id: 'idle', label: 'Padrão' },
                            { id: 'victory', label: 'Vitória' },
                            { id: 'flex', label: 'Força' },
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setTryOnPose(p.id)}
                            className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                              tryOnPose === p.id
                                ? 'border-amber-300 bg-amber-400 text-slate-950'
                                : 'border-white/20 bg-black/55 text-white/85 hover:bg-black/75'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}

                      <button
                        type="button"
                        onClick={() => {
                          setTryOnZoomItem(false);
                          setCompareOriginal((v) => !v);
                        }}
                        className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                          compareOriginal
                            ? 'border-sky-400 bg-sky-500/30 text-sky-200'
                            : 'border-white/20 bg-black/55 text-white/85 hover:bg-black/75'
                        }`}
                      >
                        {compareOriginal ? 'Sem Item' : 'Comparar'}
                      </button>
                    </div>
                  </div>

                  {/* Effect Details Box + Fire Live Celebration Button */}
                  <div
                    className="mt-3 flex flex-col justify-between gap-2 rounded-2xl border p-3 sm:flex-row sm:items-center"
                    style={{
                      borderColor: `${fxMeta.primaryColor}55`,
                      backgroundColor: `${fxMeta.primaryColor}14`,
                    }}
                  >
                    <div className="text-xs">
                      <p className="font-extrabold" style={{ color: fxMeta.primaryColor }}>
                        ✦ {fxMeta.tierTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-85">{fxMeta.effectDetail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEffectPulseTick((t) => t + 1);
                        playRarityPreviewSound(item.rarity);
                        onPreviewCelebration(
                          getRarityCelebrationStyle(item),
                          `Efeito ${rarity.label}: ${item.name}`
                        );
                      }}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-400/20 px-3 py-2 text-xs font-extrabold text-amber-300 transition hover:bg-amber-400/30"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Disparar Efeito
                    </button>
                  </div>

                  {/* Buy or Equip Button inside Modal */}
                  <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-xs">
                      <GoldNuggetIcon className="h-4 w-4" />
                      <span>
                        Saldo:{' '}
                        <strong className="font-mono-tabular text-amber-400">
                          {wallet.balance.toLocaleString('pt-BR')} Gold
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {owned ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            await handleEquipToggle(item);
                            setTryOnModalItem(null);
                          }}
                          className="accent-glow-btn flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold sm:flex-initial"
                        >
                          <Check className="h-4 w-4" />
                          {equipped ? 'Equipado ✓ (Tirar)' : 'Equipar Agora'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            const ok = await handleBuy(item);
                            if (ok) setTryOnModalItem(null);
                          }}
                          className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold transition sm:flex-initial ${
                            canAfford ? 'accent-glow-btn' : 'border opacity-80'
                          }`}
                          style={!canAfford ? { borderColor: 'var(--border-strong)' } : undefined}
                        >
                          <GoldNuggetIcon className="h-4 w-4" />
                          <span>
                            {isBusy
                              ? 'Comprando...'
                              : `Desbloquear · ${item.priceGold.toLocaleString('pt-BR')} Gold`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}
