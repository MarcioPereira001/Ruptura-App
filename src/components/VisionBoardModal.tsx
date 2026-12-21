import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Edit3,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { VisionBoardConfig, VisionBoardItem } from '../types/miracle';
import {
  deleteVisionBoardUpload,
  fetchDailyVisionPhrase,
  searchVisionBoardLibrary,
  uploadVisionBoardImage,
} from '../lib/api';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { getLocalIsoDate } from '../utils/miracleRules';
import {
  CURATED_VISION_IMAGES,
  VISION_CATEGORIES,
  searchCuratedVisionImages,
  type VisionCategoryId,
  type VisionLibraryImage,
} from '../utils/visionBoardCatalog';

interface VisionBoardModalProps {
  open: boolean;
  visionBoard: VisionBoardConfig;
  introMode?: boolean;
  initialEditMode?: boolean;
  userFirstName: string;
  onClose: () => void;
  onContinueIntro?: () => void;
  onSaveVisionBoard: (nextBoard: VisionBoardConfig) => Promise<void>;
}

const PIN_COLORS = [
  '#f59e0b',
  '#ef4444',
  '#38bdf8',
  '#10b981',
  '#ec4899',
  '#a855f7',
  '#f97316',
  '#14b8a6',
  '#eab308',
  '#6366f1',
];

const POLAROID_TILTS = [-2.2, 1.8, -1.4, 2.4, -1.9, 1.5, -2.1, 1.6, -1.3, 2.0];

function getEditCollageGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1 max-w-md mx-auto';
  if (count === 2) return 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto';
  if (count === 3) return 'grid-cols-2 sm:grid-cols-3';
  if (count === 4) return 'grid-cols-2 sm:grid-cols-2 max-w-2xl mx-auto';
  if (count <= 6) return 'grid-cols-2 sm:grid-cols-3';
  if (count <= 8) return 'grid-cols-2 sm:grid-cols-4';
  return 'grid-cols-2 sm:grid-cols-5';
}

function getWidescreenGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1 grid-rows-1';
  if (count === 2) return 'grid-cols-2 grid-rows-1';
  if (count === 3) return 'grid-cols-3 grid-rows-1';
  if (count === 4) return 'grid-cols-2 grid-rows-2';
  if (count <= 6) return 'grid-cols-3 grid-rows-2';
  if (count <= 8) return 'grid-cols-4 grid-rows-2';
  return 'grid-cols-5 grid-rows-2';
}

export function VisionBoardModal({
  open,
  visionBoard,
  introMode = false,
  initialEditMode = false,
  userFirstName,
  onClose,
  onContinueIntro,
  onSaveVisionBoard,
}: VisionBoardModalProps) {
  const [editMode, setEditMode] = useState(initialEditMode || visionBoard.items.length === 0);
  const [boardTitle, setBoardTitle] = useState(visionBoard.title || 'Meu Quadro dos Sonhos');
  const [items, setItems] = useState<VisionBoardItem[]>(visionBoard.items);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const pendingUploadsRef = useRef<
    Map<string, Promise<{ url: string; storagePath: string | null } | null>>
  >(new Map());
  const draftUploadedPathsRef = useRef<Set<string>>(new Set());

  // Daily AI motivational phrase
  const [dailyPhrase, setDailyPhrase] = useState<string | null>(null);
  const [phraseLoading, setPhraseLoading] = useState(false);

  // Library picker modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [replacingSlotIdx, setReplacingSlotIdx] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<VisionCategoryId>('all');
  const [libraryResults, setLibraryResults] = useState<VisionLibraryImage[]>(CURATED_VISION_IMAGES);
  const [searchingLibrary, setSearchingLibrary] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevOpenRef = useRef(false);
  const [brokenImgIds, setBrokenImgIds] = useState<Set<string>>(new Set());
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [introSpotlightIdx, setIntroSpotlightIdx] = useState<number | null>(null);
  const enteredNativeFsRef = useRef(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  useEffect(() => {
    if (!fullscreenMode) return;
    const syncOrientation = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
    };
    const onFsChange = () => {
      if (enteredNativeFsRef.current && !document.fullscreenElement) {
        enteredNativeFsRef.current = false;
        setFullscreenMode(false);
        try {
          const orient = screen.orientation as { unlock?: () => void } | undefined;
          orient?.unlock?.();
        } catch {
          // ignore
        }
      }
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [fullscreenMode]);

  useEffect(() => {
    if (open) return;
    if (draftUploadedPathsRef.current.size > 0) {
      const orphans = Array.from(draftUploadedPathsRef.current);
      draftUploadedPathsRef.current.clear();
      for (const sp of orphans) {
        void deleteVisionBoardUpload(sp).catch(() => {});
      }
    }
    setFullscreenMode(false);
    enteredNativeFsRef.current = false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
      const orient = screen.orientation as { unlock?: () => void } | undefined;
      orient?.unlock?.();
    } catch {
      // ignore
    }
  }, [open]);

  useEffect(() => {
    return () => {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        }
        const orient = screen.orientation as { unlock?: () => void } | undefined;
        orient?.unlock?.();
      } catch {
        // ignore
      }
    };
  }, []);

  function enterFullscreenLandscape() {
    setFullscreenMode(true);
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        void el
          .requestFullscreen()
          .then(() => {
            enteredNativeFsRef.current = true;
          })
          .catch(() => {});
      }
      const orient = screen.orientation as { lock?: (o: string) => Promise<void> } | undefined;
      if (orient?.lock) {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Fallback CSS 90deg landscape rotation handles iOS/unsupported browsers
    }
  }

  function exitFullscreenLandscape() {
    enteredNativeFsRef.current = false;
    setFullscreenMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
      const orient = screen.orientation as { unlock?: () => void } | undefined;
      if (orient?.unlock) {
        orient.unlock();
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    setItems(visionBoard.items);
    setBoardTitle(visionBoard.title || 'Meu Quadro dos Sonhos');
    setEditMode(introMode ? false : initialEditMode || visionBoard.items.length === 0);
    setSaveError(null);
    setSaveNotice(null);
    setPickerOpen(false);
    setFullscreenMode(false);
    setBrokenImgIds(new Set());
    setIntroSpotlightIdx(introMode && visionBoard.items.length > 0 ? 0 : null);
  }, [open, visionBoard, introMode, initialEditMode]);

  // Sequência automática de destaque no introMode: abre e fecha 1 foto por vez (até 10 fotos) de 3 em 3 segundos
  const introSequenceItems = useMemo(() => items.slice(0, 10), [items]);
  useEffect(() => {
    if (!open || !introMode || introSpotlightIdx === null || fullscreenMode) return;
    if (introSequenceItems.length === 0) {
      setIntroSpotlightIdx(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setIntroSpotlightIdx((prev) => {
        if (prev === null) return null;
        return prev + 1 < introSequenceItems.length ? prev + 1 : null;
      });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [open, introMode, introSpotlightIdx, introSequenceItems.length, fullscreenMode]);

  // Fetch personalized daily AI phrase when modal opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    setPhraseLoading(true);
    fetchDailyVisionPhrase(getLocalIsoDate())
      .then((res) => {
        if (active) {
          const phrase = typeof res?.phrase === 'string' && res.phrase.trim() ? res.phrase.trim() : null;
          setDailyPhrase(
            phrase ||
              `${userFirstName}, cada passo firme de hoje transforma seus sonhos deste quadro em realidade.`
          );
        }
      })
      .catch(() => {
        if (active) {
          setDailyPhrase(
            `${userFirstName}, cada passo firme de hoje transforma seus sonhos deste quadro em realidade.`
          );
        }
      })
      .finally(() => {
        if (active) setPhraseLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, userFirstName]);

  // Debounced hybrid library search (Curated + Wikimedia Commons)
  useEffect(() => {
    if (!pickerOpen) return;
    let active = true;
    const handle = window.setTimeout(async () => {
      setSearchingLibrary(true);
      try {
        const res = await searchVisionBoardLibrary(searchQuery, selectedCategory);
        if (active && Array.isArray(res.items)) {
          setLibraryResults(res.items as VisionLibraryImage[]);
        }
      } catch {
        // Fallback local curated filter if offline (com normalização NFD de acentos)
        if (active) {
          setLibraryResults(searchCuratedVisionImages(searchQuery, selectedCategory));
        }
      } finally {
        if (active) setSearchingLibrary(false);
      }
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [pickerOpen, searchQuery, selectedCategory]);

  // Body scroll lock & Escape key (capture phase para não fechar modal pai abaixo)
  useEffect(() => {
    if (!open) return;
    const releaseScrollLock = acquireBodyScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        if (fullscreenMode) exitFullscreenLandscape();
        else if (introSpotlightIdx !== null) setIntroSpotlightIdx(null);
        else if (pickerOpen) setPickerOpen(false);
        else if (introMode && onContinueIntro) onContinueIntro();
        else onClose();
      }
    };
    const onCloseTopModal = (ev: Event) => {
      if (fullscreenMode) {
        ev.preventDefault();
        exitFullscreenLandscape();
        return;
      }
      if (introSpotlightIdx !== null) {
        ev.preventDefault();
        setIntroSpotlightIdx(null);
        return;
      }
      if (pickerOpen) {
        ev.preventDefault();
        setPickerOpen(false);
        return;
      }
      if (!introMode) {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => {
      releaseScrollLock();
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
    };
  }, [open, fullscreenMode, introSpotlightIdx, pickerOpen, introMode, onContinueIntro, onClose]);

  const editGridClass = useMemo(
    () => getEditCollageGridClass(items.length + (editMode && items.length < 10 ? 1 : 0)),
    [items.length, editMode]
  );
  const widescreenGridClass = useMemo(() => getWidescreenGridClass(items.length), [items.length]);

  if (!open) return null;

  function openPickerForSlot(slotIdx: number | null) {
    setReplacingSlotIdx(slotIdx);
    setPickerOpen(true);
  }

  function handleSelectLibraryImage(img: VisionLibraryImage) {
    const newItem: VisionBoardItem = {
      id: `vb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: img.url,
      thumbUrl: img.thumbUrl || img.url,
      title: img.title,
      category: img.category,
      caption: img.title,
      source: img.source,
    };
    setItems((prev) => {
      if (replacingSlotIdx !== null && replacingSlotIdx >= 0 && replacingSlotIdx < prev.length) {
        return prev.map((it, i) => (i === replacingSlotIdx ? newItem : it));
      }
      if (prev.length >= 10) return prev;
      return [...prev, newItem];
    });
    setPickerOpen(false);
    setReplacingSlotIdx(null);
  }

  function handleLocalFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSaveError('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setSaveError('A imagem selecionada é muito grande (máximo 15 MB).');
      return;
    }
    setSaveError(null);
    const targetSlot = replacingSlotIdx;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 560;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSaveError('Não foi possível processar a imagem neste navegador.');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let quality = 0.76;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        while (compressed.length > 140_000 && quality > 0.4) {
          quality -= 0.12;
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        const newItemId = `vb-up-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const newItem: VisionBoardItem = {
          id: newItemId,
          url: compressed,
          thumbUrl: '',
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 50) || 'Minha Foto',
          category: 'lifestyle',
          caption: 'Meu Sonho',
          source: 'upload',
        };
        setItems((prev) => {
          if (targetSlot !== null && targetSlot >= 0 && targetSlot < prev.length) {
            return prev.map((it, i) => (i === targetSlot ? newItem : it));
          }
          if (prev.length >= 10) return prev;
          return [...prev, newItem];
        });
        setPickerOpen(false);
        setReplacingSlotIdx(null);

        // Fase 4: Envia para o bucket privado 'vision-board' no Supabase Storage e rastreia a promise
        // para que handleSave aguarde a Signed URL + storagePath antes de gravar no perfil
        const uploadPromise = uploadVisionBoardImage(compressed)
          .then((uploaded) => {
            if (uploaded.storedInCloud && uploaded.url) {
              if (uploaded.storagePath) {
                draftUploadedPathsRef.current.add(uploaded.storagePath);
              }
              setItems((prev) =>
                prev.map((it) =>
                  it.id === newItemId
                    ? {
                        ...it,
                        url: uploaded.url,
                        thumbUrl: uploaded.url,
                        storagePath: uploaded.storagePath ?? it.storagePath,
                      }
                    : it
                )
              );
              return { url: uploaded.url, storagePath: uploaded.storagePath };
            }
            return null;
          })
          .catch(() => null)
          .finally(() => {
            pendingUploadsRef.current.delete(newItemId);
          });
        pendingUploadsRef.current.set(newItemId, uploadPromise);
      } catch {
        setSaveError('Não foi possível comprimir esta foto. Tente outra imagem JPG ou PNG.');
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setSaveError('Formato de imagem não suportado pelo navegador. Converta para JPG ou PNG.');
    };
    img.src = objectUrl;
  }

  function handleRemoveItem(idx: number) {
    const target = items[idx];
    if (target?.storagePath && draftUploadedPathsRef.current.has(target.storagePath)) {
      draftUploadedPathsRef.current.delete(target.storagePath);
      void deleteVisionBoardUpload(target.storagePath).catch(() => {});
    }
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleCaptionChange(idx: number, value: string) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, caption: value.slice(0, 80) } : it)));
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      // Aguarda eventuais uploads em andamento para salvar Signed URLs + storagePath (não Base64)
      const resolvedUploads = new Map<string, { url: string; storagePath: string | null }>();
      const pendingEntries = Array.from(pendingUploadsRef.current.entries());
      if (pendingEntries.length > 0) {
        const results = await Promise.allSettled(
          pendingEntries.map(async ([id, p]) => ({ id, data: await p }))
        );
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value.data) {
            resolvedUploads.set(r.value.id, r.value.data);
          }
        }
      }
      const finalItems = items.slice(0, 10).map((it) => {
        const cloud = resolvedUploads.get(it.id);
        return cloud
          ? { ...it, url: cloud.url, thumbUrl: cloud.url, storagePath: cloud.storagePath ?? it.storagePath }
          : it;
      });
      await onSaveVisionBoard({
        configured: finalItems.length > 0,
        title: boardTitle.trim() || 'Meu Quadro dos Sonhos',
        items: finalItems,
      });
      // Limpa quaisquer uploads de rascunho que foram substituídos ou removidos antes de salvar
      const keptPaths = new Set(
        finalItems.map((it) => it.storagePath).filter((sp): sp is string => typeof sp === 'string' && sp.length > 0)
      );
      for (const sp of Array.from(draftUploadedPathsRef.current)) {
        if (!keptPaths.has(sp)) {
          void deleteVisionBoardUpload(sp).catch(() => {});
        }
      }
      draftUploadedPathsRef.current.clear();
      setSaveNotice('Quadro dos Sonhos salvo e sincronizado na nuvem!');
      setEditMode(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao salvar Quadro dos Sonhos.');
    } finally {
      setSaving(false);
    }
  }

  const fullscreenOverlayNode = fullscreenMode && items.length > 0 && (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quadro de Visualizações em Tela Cheia Horizontal"
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-[#060504]"
    >
      <div
        className="relative flex shrink-0 items-center justify-center transition-transform duration-300"
        style={
          isPortraitViewport
            ? {
                width: 'calc(100dvh - max(16px, env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px)))',
                height: 'calc(100dvw - max(16px, env(safe-area-inset-left, 0px) + env(safe-area-inset-right, 0px)))',
                transform: 'rotate(90deg)',
                transformOrigin: 'center center',
              }
            : {
                width: 'calc(100dvw - max(24px, env(safe-area-inset-left, 0px) + env(safe-area-inset-right, 0px)))',
                height: 'calc(100dvh - max(24px, env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px)))',
              }
        }
      >
        {/* Fullscreen 16:9 Wooden Frame */}
        <div
          className="relative aspect-[16/9] max-h-full max-w-full rounded-2xl p-2.5 shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_2px_6px_rgba(255,255,255,0.2)] sm:rounded-3xl sm:p-4"
          style={{
            width: isPortraitViewport
              ? 'min(100%, calc((100dvw - 16px) * 16 / 9))'
              : 'min(100%, calc((100dvh - 24px) * 16 / 9))',
            background:
              'linear-gradient(145deg, #784826 0%, #522e16 45%, #3d210f 100%)',
            border: '3px solid #965d34',
          }}
        >
          {/* Discreet Exit Fullscreen Button inside the rotated horizontal frame */}
          <button
            type="button"
            onClick={exitFullscreenLandscape}
            aria-label="Sair da tela cheia"
            className="absolute top-2.5 right-2.5 z-30 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/70 px-3 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-black/90 sm:top-3.5 sm:right-3.5"
          >
            <Minimize2 className="h-3.5 w-3.5 text-amber-300" />
            <span>Sair</span>
          </button>

          <div
            className="relative h-full w-full overflow-hidden rounded-xl p-2 shadow-[inset_0_6px_22px_rgba(0,0,0,0.55)] sm:rounded-2xl sm:p-3.5"
            style={{
              background:
                'radial-gradient(circle at 25% 20%, rgba(217, 169, 114, 0.22), transparent 55%), radial-gradient(circle at 80% 75%, rgba(161, 111, 61, 0.18), transparent 55%), linear-gradient(160deg, #2d2219 0%, #1f1712 100%)',
            }}
          >
            <div className={`grid h-full w-full gap-2 sm:gap-3 ${widescreenGridClass}`}>
              {items.map((item, idx) => {
                const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length] * 0.45;
                const pinColor = PIN_COLORS[idx % PIN_COLORS.length];
                return (
                  <div
                    key={`fs-${item.id}`}
                    style={{ transform: `rotate(${tilt}deg)` }}
                    className="relative flex min-h-0 flex-col rounded-md bg-[#faf7f2] p-1 pb-1 text-slate-900 shadow-[0_8px_18px_rgba(0,0,0,0.5)] sm:rounded-lg sm:p-1.5"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1 left-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.5)] sm:-top-1.5 sm:h-3.5 sm:w-3.5"
                      style={{
                        background: `radial-gradient(circle at 35% 30%, #ffffff, ${pinColor} 45%, #111827 120%)`,
                      }}
                    />
                    <div className="relative min-h-0 flex-1 overflow-hidden rounded bg-slate-200 sm:rounded-md">
                      {brokenImgIds.has(item.id) ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-slate-800/90 p-1 text-center text-slate-300">
                          <ImagePlus className="h-4 w-4 opacity-70" />
                          <span className="line-clamp-1 text-[9px] font-medium">
                            {item.caption || item.title}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={item.url || item.thumbUrl}
                          alt={item.caption || item.title}
                          onError={() =>
                            setBrokenImgIds((prev) => {
                              const next = new Set(prev);
                              next.add(item.id);
                              return next;
                            })
                          }
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-center font-display text-[9px] font-bold leading-tight text-slate-800 sm:mt-1 sm:text-[11px]">
                      {item.caption || item.title}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // FRAMELESS STARTUP INTRO MODE (No modal menu, no card background — floating text above, board in middle, 2 buttons below)
  if (introMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Abertura diária do Quadro dos Sonhos"
        className="fixed inset-0 z-[85] flex flex-col items-center justify-center overflow-x-hidden overflow-y-auto px-4 py-6 text-white select-none"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          backgroundColor: '#060812',
          backgroundImage:
            'radial-gradient(circle at 50% 24%, rgba(245, 158, 11, 0.28) 0%, transparent 52%), radial-gradient(circle at 15% 84%, rgba(168, 85, 247, 0.22) 0%, transparent 48%), radial-gradient(circle at 85% 74%, rgba(234, 88, 12, 0.20) 0%, transparent 48%), linear-gradient(160deg, #16100b 0%, #101326 52%, #060812 100%)',
        }}
      >
        <div className="relative z-10 my-auto flex w-full max-w-4xl flex-col items-center text-center">
          {/* Floating Text Above (No menu, no box background) */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 max-w-2xl space-y-1.5 px-2"
          >
            <p className="font-mono-tabular inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.18em] text-amber-300 uppercase drop-shadow">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {boardTitle}
            </p>
            <h2 className="font-display text-base font-bold leading-snug text-white drop-shadow-md sm:text-xl">
              {phraseLoading
                ? `${userFirstName}, mentalize seus sonhos antes de iniciar o dia...`
                : `“${dailyPhrase}”`}
            </h2>
          </motion.div>

          {/* Center 16:9 Widescreen 3D Board (Frameless in space) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            className="relative aspect-[16/9] w-full rounded-2xl p-2 shadow-[0_24px_60px_rgba(0,0,0,0.68),inset_0_2px_6px_rgba(255,255,255,0.22)] sm:rounded-3xl sm:p-4"
            style={{
              background: 'linear-gradient(145deg, #784826 0%, #522e16 45%, #3d210f 100%)',
              border: '3px solid #965d34',
            }}
          >
            <div
              className="relative h-full w-full overflow-hidden rounded-xl p-2 shadow-[inset_0_6px_22px_rgba(0,0,0,0.55)] sm:rounded-2xl sm:p-3.5"
              style={{
                background:
                  'radial-gradient(circle at 25% 20%, rgba(217, 169, 114, 0.22), transparent 55%), radial-gradient(circle at 80% 75%, rgba(161, 111, 61, 0.18), transparent 55%), linear-gradient(160deg, #2d2219 0%, #1f1712 100%)',
              }}
            >
              <div className={`grid h-full w-full gap-1.5 sm:gap-2.5 ${widescreenGridClass}`}>
                {items.map((item, idx) => {
                  const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length] * 0.55;
                  const pinColor = PIN_COLORS[idx % PIN_COLORS.length];
                  const isSpotlit = introSpotlightIdx === idx;
                  return (
                    <div
                      key={item.id}
                      style={{ transform: `rotate(${tilt}deg)` }}
                      className={`relative flex min-h-0 flex-col rounded-md bg-[#faf7f2] p-1 pb-1 text-slate-900 shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition-all duration-300 sm:rounded-lg sm:p-1.5 ${
                        isSpotlit ? 'ring-2 ring-amber-300 scale-105 z-10' : introSpotlightIdx !== null ? 'opacity-35' : ''
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-1 left-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.5)] sm:-top-1.5 sm:h-3.5 sm:w-3.5"
                        style={{
                          background: `radial-gradient(circle at 35% 30%, #ffffff, ${pinColor} 45%, #111827 120%)`,
                        }}
                      />
                      <div className="relative min-h-0 flex-1 overflow-hidden rounded bg-slate-200 sm:rounded-md">
                        {brokenImgIds.has(item.id) ? (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-slate-800/90 p-1 text-center text-slate-300">
                            <ImagePlus className="h-3.5 w-3.5 opacity-70" />
                            <span className="line-clamp-1 text-[8px] font-medium">
                              {item.caption || item.title}
                            </span>
                          </div>
                        ) : (
                          <img
                            src={item.url || item.thumbUrl}
                            alt={item.caption || item.title}
                            loading="eager"
                            onError={() =>
                              setBrokenImgIds((prev) => {
                                const next = new Set(prev);
                                next.add(item.id);
                                return next;
                              })
                            }
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-center font-display text-[8px] font-bold leading-tight text-slate-800 sm:mt-1 sm:text-[10px]">
                        {item.caption || item.title}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Two Buttons Below: "Ver em tela cheia" and "Avançar" */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-6 flex w-full max-w-md flex-wrap items-center justify-center gap-3"
          >
            {items.length > 0 && (
              <button
                type="button"
                onClick={enterFullscreenLandscape}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-amber-300/45 bg-white/10 px-5 py-3 font-display text-sm font-bold text-amber-100 backdrop-blur-md transition hover:bg-white/20 active:scale-95"
              >
                <Maximize2 className="h-4 w-4 text-amber-300" />
                Ver em tela cheia
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (onContinueIntro) onContinueIntro();
                else onClose();
              }}
              className="accent-glow-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl px-6 py-3 font-display text-sm font-extrabold tracking-wide shadow-[0_12px_36px_rgba(245,158,11,0.4)] transition active:scale-95"
            >
              Avançar
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
        </div>

        {/* Destaque sequencial em TELA INTEIRA sobrepondo o quadro e tudo atrás (1 foto por vez, até 10 fotos, 3 em 3s) */}
        <AnimatePresence>
          {introSpotlightIdx !== null && introSequenceItems[introSpotlightIdx] && !fullscreenMode && (
            <motion.div
              key="vision-spotlight-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-[120] flex flex-col items-center justify-between bg-black/88 px-4 py-5 backdrop-blur-md sm:px-8 sm:py-7"
              style={{
                paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
                paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
              }}
            >
              {/* Barra superior: contador + botão Pular */}
              <div className="flex w-full max-w-3xl items-center justify-between gap-3">
                <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  Foto {introSpotlightIdx + 1} de {introSequenceItems.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIntroSpotlightIdx(null)}
                  className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white/90 transition hover:bg-white/20 active:scale-95"
                >
                  Pular
                </button>
              </div>

              {/* Palco central: imagem inteira em destaque abrindo e fechando */}
              <div className="relative my-3 flex w-full max-w-3xl flex-1 items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`spotlight-photo-${introSequenceItems[introSpotlightIdx].id}-${introSpotlightIdx}`}
                    initial={{ opacity: 0, scale: 0.68, y: 28 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.72, y: -22 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="flex w-full flex-col items-center"
                  >
                    <div className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-300/45 bg-black/75 p-2 shadow-[0_28px_80px_rgba(0,0,0,0.92)] sm:rounded-3xl sm:p-3">
                      {brokenImgIds.has(introSequenceItems[introSpotlightIdx].id) ? (
                        <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-xl bg-slate-900 p-6 text-center text-slate-300">
                          <ImagePlus className="h-10 w-10 opacity-70" />
                          <span className="text-sm font-semibold">
                            {introSequenceItems[introSpotlightIdx].caption ||
                              introSequenceItems[introSpotlightIdx].title}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={
                            introSequenceItems[introSpotlightIdx].url ||
                            introSequenceItems[introSpotlightIdx].thumbUrl
                          }
                          alt={
                            introSequenceItems[introSpotlightIdx].caption ||
                            introSequenceItems[introSpotlightIdx].title
                          }
                          onError={() => {
                            const badId = introSequenceItems[introSpotlightIdx]?.id;
                            if (!badId) return;
                            setBrokenImgIds((prev) => {
                              const next = new Set(prev);
                              next.add(badId);
                              return next;
                            });
                          }}
                          className="max-h-[60dvh] w-full rounded-xl object-contain sm:max-h-[66dvh] sm:rounded-2xl"
                        />
                      )}
                    </div>

                    {/* Nome/Legenda da foto em destaque */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.14, duration: 0.3 }}
                      className="mt-4 w-full max-w-2xl text-center"
                    >
                      <h3 className="font-display text-lg font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:text-2xl">
                        {introSequenceItems[introSpotlightIdx].caption ||
                          introSequenceItems[introSpotlightIdx].title}
                      </h3>
                    </motion.div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Barra inferior: progresso de 3s + bolinhas clicáveis */}
              <div className="flex w-full max-w-md flex-col items-center gap-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <motion.div
                    key={`bar-${introSpotlightIdx}-${fullscreenMode ? 'fs' : 'norm'}`}
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{ duration: 2.95, ease: 'linear' }}
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-200"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {introSequenceItems.map((it, dotIdx) => (
                    <button
                      key={`dot-${it.id}`}
                      type="button"
                      onClick={() => setIntroSpotlightIdx(dotIdx)}
                      aria-label={`Ver foto ${dotIdx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        dotIdx === introSpotlightIdx
                          ? 'w-6 bg-amber-300'
                          : dotIdx < introSpotlightIdx
                            ? 'w-2.5 bg-amber-400/60'
                            : 'w-2 bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {fullscreenOverlayNode}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quadro de Visualizações dos Sonhos"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/82 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="mobile-sheet-pad relative flex max-h-[95dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <p className="font-mono-tabular flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-accent uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {introMode ? 'Inspiração do Dia · Quadro de Visualizações' : 'Quadro de Visualizações 3D'}
            </p>
            {editMode ? (
              <input
                type="text"
                value={boardTitle}
                onChange={(e) => setBoardTitle(e.target.value.slice(0, 60))}
                className="font-display mt-1 w-full max-w-xs rounded-lg border bg-transparent px-2.5 py-1 text-base font-bold outline-none focus:border-[var(--accent)] sm:text-lg"
                style={{ borderColor: 'var(--border-strong)' }}
                placeholder="Nome do seu quadro..."
              />
            ) : (
              <h2 className="font-display truncate text-lg font-bold sm:text-2xl">{boardTitle}</h2>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!editMode && items.length > 0 && (
              <button
                type="button"
                onClick={enterFullscreenLandscape}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
                title="Ver quadro inteiro em tela cheia na horizontal"
              >
                <Maximize2 className="h-3.5 w-3.5 text-accent" />
                <span>Tela Cheia</span>
              </button>
            )}
            {!introMode && (
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <Edit3 className="h-3.5 w-3.5 text-accent" />
                {editMode ? 'Visualizar' : 'Configurar'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (introMode && onContinueIntro) onContinueIntro();
                else onClose();
              }}
              aria-label="Fechar Quadro de Visualizações"
              className="rounded-xl border p-2 opacity-80 transition hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Daily AI Motivational Phrase Banner */}
        <div
          className="border-b px-4 py-3 sm:px-6"
          style={{
            borderColor: 'var(--border-subtle)',
            background:
              'linear-gradient(90deg, color-mix(in srgb, var(--accent) 16%, transparent), color-mix(in srgb, var(--accent) 5%, transparent))',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-accent-glow bg-accent-soft text-accent">
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="text-xs font-medium leading-relaxed sm:text-sm">
              {phraseLoading ? (
                <span className="opacity-70">Preparando sua frase motivacional do dia...</span>
              ) : (
                <>“{dailyPhrase}”</>
              )}
            </p>
          </div>
        </div>

        {/* 3D School / Corkboard Framed Collage Area */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
          {saveError && (
            <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300">
              {saveError}
            </div>
          )}
          {saveNotice && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300">
              {saveNotice}
            </div>
          )}

          {/* 3D Wooden Frame + Corkboard Inner Surface */}
          {!editMode && items.length > 0 ? (
            <div className="mx-auto w-full max-w-4xl space-y-2.5">
              <div
                className="relative aspect-[16/9] w-full rounded-2xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.48),inset_0_2px_6px_rgba(255,255,255,0.2)] sm:rounded-3xl sm:p-4"
                style={{
                  background:
                    'linear-gradient(145deg, #784826 0%, #522e16 45%, #3d210f 100%)',
                  border: '3px solid #965d34',
                }}
              >
                <div
                  className="relative h-full w-full overflow-hidden rounded-xl p-2 shadow-[inset_0_6px_22px_rgba(0,0,0,0.55)] sm:rounded-2xl sm:p-3.5"
                  style={{
                    background:
                      'radial-gradient(circle at 25% 20%, rgba(217, 169, 114, 0.22), transparent 55%), radial-gradient(circle at 80% 75%, rgba(161, 111, 61, 0.18), transparent 55%), linear-gradient(160deg, #2d2219 0%, #1f1712 100%)',
                  }}
                >
                  <div className={`grid h-full w-full gap-1.5 sm:gap-2.5 ${widescreenGridClass}`}>
                    {items.map((item, idx) => {
                      const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length] * 0.55;
                      const pinColor = PIN_COLORS[idx % PIN_COLORS.length];
                      return (
                        <div
                          key={item.id}
                          style={{ transform: `rotate(${tilt}deg)` }}
                          className="group relative flex min-h-0 flex-col rounded-md bg-[#faf7f2] p-1 pb-1 text-slate-900 shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:z-10 hover:scale-[1.03] sm:rounded-lg sm:p-1.5"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-1 left-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.5)] sm:-top-1.5 sm:h-3.5 sm:w-3.5"
                            style={{
                              background: `radial-gradient(circle at 35% 30%, #ffffff, ${pinColor} 45%, #111827 120%)`,
                            }}
                          />
                          <div className="relative min-h-0 flex-1 overflow-hidden rounded bg-slate-200 sm:rounded-md">
                            {brokenImgIds.has(item.id) ? (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 bg-slate-800/90 p-1 text-center text-slate-300">
                                <ImagePlus className="h-3.5 w-3.5 opacity-70" />
                                <span className="line-clamp-1 text-[8px] font-medium">
                                  {item.caption || item.title}
                                </span>
                              </div>
                            ) : (
                              <img
                                src={item.url || item.thumbUrl}
                                alt={item.caption || item.title}
                                loading="eager"
                                onError={() =>
                                  setBrokenImgIds((prev) => {
                                    const next = new Set(prev);
                                    next.add(item.id);
                                    return next;
                                  })
                                }
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-center font-display text-[8px] font-bold leading-tight text-slate-800 sm:mt-1 sm:text-[10px]">
                            {item.caption || item.title}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-[11px] opacity-70">
                  Visualização panorâmica 16:9 · quadro completo sem cortes
                </p>
                <button
                  type="button"
                  onClick={enterFullscreenLandscape}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Tela Cheia Horizontal
                </button>
              </div>
            </div>
          ) : (
            <div
              className="relative rounded-3xl p-3 shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_2px_6px_rgba(255,255,255,0.2)] sm:p-5"
              style={{
                background:
                  'linear-gradient(145deg, #784826 0%, #522e16 45%, #3d210f 100%)',
                border: '3px solid #965d34',
              }}
            >
              {/* Corkboard / Slate Board Texture */}
              <div
                className="relative min-h-[290px] rounded-2xl p-3.5 shadow-[inset_0_6px_22px_rgba(0,0,0,0.55)] sm:min-h-[340px] sm:p-5"
                style={{
                  background:
                    'radial-gradient(circle at 25% 20%, rgba(217, 169, 114, 0.22), transparent 55%), radial-gradient(circle at 80% 75%, rgba(161, 111, 61, 0.18), transparent 55%), linear-gradient(160deg, #2d2219 0%, #1f1712 100%)',
                }}
              >
                {items.length === 0 && !editMode ? (
                  <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center text-amber-100">
                    <ImagePlus className="h-12 w-12 text-amber-400 opacity-85" />
                    <p className="font-display text-lg font-bold">Monte seu Quadro dos Sonhos</p>
                    <p className="max-w-md text-xs opacity-80">
                      Adicione até 10 fotos dos seus objetivos, lugares que quer conhecer, casa, carro, família, saúde e estilo de vida.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode(true);
                        openPickerForSlot(null);
                      }}
                      className="accent-glow-btn mt-1 flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
                    >
                      <Plus className="h-4 w-4" />
                      Escolher Imagens na Biblioteca
                    </button>
                  </div>
                ) : (
                  <div className={`grid gap-3.5 sm:gap-4 ${editGridClass}`}>
                    {items.map((item, idx) => {
                      const tilt = POLAROID_TILTS[idx % POLAROID_TILTS.length];
                      const pinColor = PIN_COLORS[idx % PIN_COLORS.length];
                      return (
                        <motion.div
                          key={item.id}
                          layout
                          whileHover={{ scale: 1.03, rotate: 0, zIndex: 10 }}
                          style={{ transform: `rotate(${tilt}deg)` }}
                          className="group relative flex flex-col rounded-xl bg-[#faf7f2] p-2 pb-2.5 text-slate-900 shadow-[0_10px_22px_rgba(0,0,0,0.45)] transition-shadow hover:shadow-[0_16px_30px_rgba(0,0,0,0.6)]"
                        >
                          {/* 3D Pushpin */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-2 left-1/2 z-10 h-4 w-4 -translate-x-1/2 rounded-full shadow-[0_3px_5px_rgba(0,0,0,0.5)]"
                            style={{
                              background: `radial-gradient(circle at 35% 30%, #ffffff, ${pinColor} 45%, #111827 120%)`,
                            }}
                          />

                          <div
                            onClick={() => {
                              if (editMode) openPickerForSlot(idx);
                            }}
                            className={`relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-200 ${
                              editMode ? 'cursor-pointer' : ''
                            }`}
                          >
                            {brokenImgIds.has(item.id) ? (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-800/90 p-2 text-center text-slate-300">
                                <ImagePlus className="h-5 w-5 opacity-70" />
                                <span className="line-clamp-2 text-[10px] font-medium">{item.caption || item.title}</span>
                              </div>
                            ) : (
                              <img
                                src={item.thumbUrl || item.url}
                                alt={item.caption || item.title}
                                loading="lazy"
                                onError={() =>
                                  setBrokenImgIds((prev) => {
                                    const next = new Set(prev);
                                    next.add(item.id);
                                    return next;
                                  })
                                }
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            )}
                            {editMode && (
                              <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-100 transition sm:bg-black/45 sm:opacity-0 sm:group-hover:opacity-100">
                                <span className="rounded-lg bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-900">
                                  Trocar Foto
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="mt-1.5 flex items-center gap-1">
                            <input
                              type="text"
                              value={item.caption ?? item.title}
                              onChange={(e) => handleCaptionChange(idx, e.target.value)}
                              placeholder="Legenda do sonho..."
                              className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 outline-none focus:border-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              aria-label="Remover foto"
                              className="rounded p-1 text-rose-600 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}

                    {/* Add Slot Card when in Edit Mode & < 10 photos */}
                    {editMode && items.length < 10 && (
                      <button
                        type="button"
                        onClick={() => openPickerForSlot(null)}
                        className="flex aspect-[4/3] min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber-300/45 bg-black/25 p-3 text-amber-100 transition hover:border-amber-300 hover:bg-black/40"
                      >
                        <ImagePlus className="h-7 w-7 text-amber-400" />
                        <span className="text-xs font-bold">Adicionar Foto ({items.length}/10)</span>
                        <span className="text-[10px] opacity-75">Abrir Biblioteca</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 border-t px-4 py-3.5 sm:px-6"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <p className="font-mono-tabular text-[11px] opacity-70">
            {items.length} de 10 imagens no quadro
          </p>

          <div className="flex items-center gap-2">
            {editMode ? (
              <>
                <button
                  type="button"
                  onClick={() => openPickerForSlot(null)}
                  disabled={items.length >= 10}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-40"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Plus className="h-4 w-4 text-accent" />
                  Biblioteca
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="accent-glow-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {saving ? 'Salvando...' : 'Salvar Quadro'}
                </button>
              </>
            ) : introMode && onContinueIntro ? (
              <button
                type="button"
                onClick={onContinueIntro}
                className="accent-glow-btn flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                Avançar
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="accent-glow-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold"
              >
                Fechar Quadro
              </button>
            )}
          </div>
        </div>

        {/* Nested Image Library Picker Overlay */}
        <AnimatePresence>
          {pickerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                className="flex items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-6"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h3 className="font-display text-base font-bold sm:text-lg">
                    Biblioteca de Imagens dos Sonhos
                  </h3>
                  <p className="text-[11px] opacity-70">
                    Pesquise qualquer lugar, cidade turística, imóvel, carro, pet, casal, família, avião, passaporte, finanças e muito mais
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="rounded-xl border p-2 opacity-80 hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Search + Upload Bar */}
              <div className="space-y-2.5 border-b px-4 py-3 sm:px-6" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-60" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar: Paris, Maldivas, Gramado, casa moderna, Porsche, família, pets, passaporte..."
                      className="w-full rounded-xl border bg-transparent py-2.5 pr-9 pl-9 text-sm outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    {searchingLibrary && (
                      <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-accent" />
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLocalFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:bg-white/5"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <Upload className="h-4 w-4 text-accent" />
                    Foto da Galeria
                  </button>
                </div>

                {saveError && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                    {saveError}
                  </p>
                )}

                {/* Categories horizontal scroll */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {VISION_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        selectedCategory === cat.id
                          ? 'accent-glow-btn border-transparent'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={selectedCategory !== cat.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      {cat.emoji} {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Image Grid Results */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                {libraryResults.length === 0 ? (
                  <div className="py-16 text-center text-xs opacity-70">
                    Nenhuma imagem encontrada para “{searchQuery}”. Tente outro termo ou clique em “Foto da Galeria”.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {libraryResults.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => handleSelectLibraryImage(img)}
                        className="group relative overflow-hidden rounded-2xl border text-left transition hover:scale-[1.02] hover:border-[var(--accent)]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-black/20">
                          <img
                            src={img.thumbUrl || img.url}
                            alt={img.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="p-2">
                          <p className="truncate text-xs font-semibold">{img.title}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Fullscreen Landscape-Only Board Overlay */}
      {fullscreenOverlayNode}
    </div>
  );
}
