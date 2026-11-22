import { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Eye,
  Flame,
  Lock,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type {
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
import { Avatar2D3D } from './Avatar2D3D';
import { GoldNuggetIcon } from './CelebrationOverlay';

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
  const [tryOnPose, setTryOnPose] = useState<'victory' | 'flex' | 'idle'>('victory');
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [effectPulseTick, setEffectPulseTick] = useState(0);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
      if (onlyOwned && !ownedSet.has(item.id)) return false;
      return true;
    });
  }, [selectedCategory, onlyOwned, ownedSet]);

  function applyItemToAvatar(base: AvatarConfig, item: GoldShopItem): AvatarConfig {
    const next = { ...base };
    if (item.outfitId) {
      next.outfit = item.outfitId;
      if (item.defaultOutfitColor) next.outfitColor = item.defaultOutfitColor;
    }
    if (item.accessoryId) {
      next.accessory = item.accessoryId;
      if (item.defaultAccessoryColor) next.accessoryColor = item.defaultAccessoryColor;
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
    setPreviewItem(item);
    setTryOnModalItem(item);
    setCompareOriginal(false);
    setTryOnPose('victory');
    setEffectPulseTick((t) => t + 1);
    playRarityPreviewSound(item.rarity);
    if (item.celebrationId) {
      onPreviewCelebration(item.celebrationId, `Efeito: ${item.name}`);
    }
  }

  async function handleBuy(item: GoldShopItem) {
    if (wallet.balance < item.priceGold) {
      setFeedback({
        type: 'err',
        text: `Faltam ${item.priceGold - wallet.balance} Gold para desbloquear "${item.name}". Conclua tarefas, metas ou dias de ofensiva!`,
      });
      return;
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
        text: `"${item.name}" adquirido e equipado com sucesso no seu Avatar!`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível concluir a compra.',
      });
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
                        <Avatar2D3D
                          config={itemPreviewConfig}
                          size="md"
                          pose="victory"
                          divineGlow={item.rarity === 'mitico'}
                          motionMode="float"
                        />
                        {isTryingNow && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-500/90 px-2 py-0.5 text-[9px] font-black text-slate-950 uppercase shadow">
                            Provando Agora
                          </span>
                        )}
                        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/75 px-2.5 py-1 text-[10px] font-bold text-amber-200 transition group-hover:border-amber-300 group-hover:bg-amber-400 group-hover:text-slate-950">
                          <Eye className="h-3 w-3" />
                          {item.celebrationId ? 'Ver Efeito' : 'Provar'}
                        </span>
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
                          disabled={isBusy}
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
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Live Try-On & Effect Showcase Modal (Works on Mobile & Desktop without scrolling) */}
      {tryOnModalItem && (() => {
        const item = tryOnModalItem;
        const rarity = RARITY_META[item.rarity];
        const fxMeta = getItemVisualEffectDescription(item);
        const owned = ownedSet.has(item.id);
        const equipped = isItemEquipped(item);
        const canAfford = wallet.balance >= item.priceGold;
        const isBusy = busyItemId === item.id;
        const previewCfg = compareOriginal ? user.avatar : applyItemToAvatar(user.avatar, item);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Provador Ao Vivo: ${item.name}`}
            onClick={() => setTryOnModalItem(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-3.5 backdrop-blur-md sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="surface-elevated relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-4 shadow-2xl sm:p-6"
              style={{ borderColor: fxMeta.primaryColor }}
            >
              {/* Top Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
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
                  <h2 className="font-display mt-1.5 text-xl font-extrabold sm:text-2xl">
                    {item.name}
                  </h2>
                  <p className="mt-0.5 text-xs opacity-80">{item.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTryOnModalItem(null)}
                  aria-label="Fechar provador"
                  className="rounded-xl border p-2 opacity-80 transition hover:bg-white/10 hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Animated 2D/3D Showcase Stage with Tier FX */}
              <div
                key={`stage-${item.id}-${effectPulseTick}`}
                className="relative mt-4 flex min-h-[280px] flex-col items-center justify-center overflow-hidden rounded-2xl border p-4"
                style={{
                  borderColor: `${fxMeta.primaryColor}66`,
                  background: `radial-gradient(circle at 50% 42%, ${fxMeta.primaryColor}40 0%, ${fxMeta.secondaryColor}1f 45%, rgba(8, 12, 24, 0.92) 85%)`,
                }}
              >
                {/* Animated Orbital Energy Rings Proportional to Rarity Level */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-52 w-52 animate-spin rounded-full border-2 border-dashed opacity-45"
                  style={{
                    borderColor: fxMeta.primaryColor,
                    animationDuration: item.rarity === 'mitico' ? '8s' : item.rarity === 'lendario' ? '12s' : '18s',
                  }}
                />
                {fxMeta.tierLevel >= 2 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute h-64 w-64 animate-pulse rounded-full border opacity-35"
                    style={{ borderColor: fxMeta.secondaryColor }}
                  />
                )}

                <Avatar2D3D
                  config={previewCfg}
                  size="xl"
                  pose={tryOnPose}
                  divineGlow={!compareOriginal && fxMeta.tierLevel >= 3}
                  motionMode="celebrate"
                />

                {/* Stage Bottom Controls: Pose + Before/After + Trigger Burst */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  {(
                    [
                      { id: 'victory', label: 'Pose Vitória' },
                      { id: 'flex', label: 'Pose Força' },
                      { id: 'idle', label: 'Pose Padrão' },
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
                    onClick={() => setCompareOriginal((v) => !v)}
                    className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                      compareOriginal
                        ? 'border-sky-400 bg-sky-500/30 text-sky-200'
                        : 'border-white/20 bg-black/55 text-white/85 hover:bg-black/75'
                    }`}
                  >
                    {compareOriginal ? 'Vendo: Original (Sem Item)' : 'Comparar c/ Atual'}
                  </button>
                </div>
              </div>

              {/* Effect Details Box + Fire Live Celebration Button */}
              <div
                className="mt-3.5 flex flex-col justify-between gap-2.5 rounded-2xl border p-3 sm:flex-row sm:items-center"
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
                  Disparar Efeito de Vitória
                </button>
              </div>

              {/* Buy or Equip Button inside Modal */}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs">
                  <GoldNuggetIcon className="h-4 w-4" />
                  <span>
                    Seu saldo: <strong className="font-mono-tabular text-amber-400">{wallet.balance.toLocaleString('pt-BR')} Gold</strong>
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
                        await handleBuy(item);
                        if (canAfford) setTryOnModalItem(null);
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
      })()}
    </div>
  );
}
