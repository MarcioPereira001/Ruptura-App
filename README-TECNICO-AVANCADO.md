# README Técnico Avançado — Ruptura (*Ritual Matinal, Hábitos & Performance*)

Documento oficial de arquitetura, engenharia de dados, segurança, notificações Web Push, PWA mobile-first e implantação em produção do sistema **Ruptura**, desenvolvido com metodologia autoral de **Ritual Matinal e Protocolo de Ativação (Mente e Corpo)** para operação em nuvem com **Render** + **Supabase (PostgreSQL, Auth, Realtime & RLS)** + **WebSockets (`ws`)** + **Web Push (VAPID)**.

---

## 1. Visão Geral & Objetivos da Arquitetura

O sistema integra **diário matinal estruturado + diário íntimo 100% privado**, **arena interativa estilo jogo com linha do tempo ascendente**, **guia cronometrado do Protocolo de Ativação (Mente e Corpo)**, **gestão avançada de tarefas e Metas de Ápice**, **motor de notificações motivacionais em tempo real e em segundo plano (Web Push)**, **App Instalável (PWA)** e **Hub Comunitário em tempo real**.

### Pilares Não Negociáveis
1. **Privacidade Estrita & Conformidade LGPD**: Tarefas matinais, Metas de Ápice, afirmações íntimas, inscrições push (`push_subscriptions`) e anotações confidenciais do diário pertencem exclusivamente ao usuário autenticado (isolamento por `user_id` e Row-Level Security no PostgreSQL). O usuário pode **exportar seu arquivo JSON completo (`GET /api/account/export`)** ou **excluir definitivamente sua conta (`DELETE /api/account`)** a qualquer momento.
2. **Compartilhamento Opt-in & Conquistas Reais (`shareAchievements`)**: Apenas vitórias reais conquistadas no **mês corrente (`YYYY-MM`)** e explicitamente autorizadas pelo usuário chegam ao Hub Comunitário, com deduplicação por UUID determinístico (`deterministicAchievementUuid`).
3. **Acesso Imediato sem Atrito & Rate-Limiting**: Cadastro e login instantâneos sem bloqueio de confirmação por e-mail (`email_confirm: true` via Supabase Auth Admin API), protegidos por limitador de taxa em `/api/auth/register` e `/api/auth/login` (25 req / 15 min por IP com header `Retry-After`).
4. **Sincronização Multi-Dispositivo em Tempo Real (`workspace:sync` + `/ws`)**: Alterações em tarefas, diário, metas, afirmações, logs, perfil, feed, curtidas e grupos propagam instantaneamente entre abas e dispositivos do mesmo usuário e entre participantes da comunidade via WebSocket (`/ws?token=...`) e `supabase_realtime`.
5. **Mobile-First, PWA Instalável & Web Push em Segundo Plano**: Rodapé fixo estilo app nativo (`mobile-bottom-dock`), *bottom-sheets*, suporte a cache offline com Service Worker (Workbox) e alertas matinais entregues no dispositivo mesmo com o navegador ou aplicativo fechado.

---

## 2. Stack Tecnológica, Linguagens & Bibliotecas

| Camada | Tecnologia / Linguagem | Versão / Papel |
| :--- | :--- | :--- |
| **Linguagem Principal** | TypeScript (`strict`, ES2022) | Tipagem compartilhada cliente ↔ domínio ↔ servidor (`src/types/miracle.ts`) |
| **Frontend UI** | React 19 + Vite 8 + Tailwind CSS v4 + `motion` | SPA mobile-first modular, variáveis CSS semânticas e animações `AnimatePresence` / spring |
| **PWA & Offline** | `vite-plugin-pwa` (Workbox) + `public/push-sw.js` | Manifesto Web App, ícones (`192`, `512`, `maskable`, Apple Touch `180`), cache de assets/fontes e listener `push` + `notificationclick` |
| **Ícones & Gráficos** | `lucide-react` + SVG/Canvas procedural | Linha do tempo ascendente aberta, anéis SVG, gráfico de consistência `21d`/`30d`/`90d` e Avatar 2D/3D |
| **Backend HTTP & WS** | Node.js 22 + Express 4 + `ws` (`WebSocketServer`) | API REST autenticada, bundler `esbuild` (`^0.28.0`) para produção (`dist-server/server.mjs`) e canal WS com autenticação por token |
| **Web Push** | `web-push` (VAPID P-256 / RFC 8291) | Envio criptografado de lembretes matinais em segundo plano e limpeza automática de inscrições expiradas (`404`/`410`) |
| **Persistência Local / Edge** | `better-sqlite3` (`^13.2.0`, modo WAL) | Cache operacional zero-latência (`data/miracle.db`), proteção contra sidecars `-wal`/`-shm` órfãos + fallback offline resiliente |
| **Persistência Cloud & Auth** | `@supabase/supabase-js` (`^2.119.0`) + PostgreSQL 15+ (`supabase/schema.sql`) | Banco relacional escalável (18 tabelas + view segura `public_profiles`), Auth Admin instantânea, Realtime (`16 tabelas`) e RLS otimizada com `InitPlan` |
| **Infraestrutura & MCP** | Render (`render.yaml`) + Supabase (`kjjykcppvsvdmrihrztn`) + MCP Supabase | Build (`vite build && esbuild server.ts ...`), `npm start` (`node dist-server/server.mjs`), health-check `/api/health`, auto-keep-alive e gestão via MCP |
| **Testes Automatizados** | Node Test Runner (`npm test` / `tsx --test`) + Playwright CLI | 29 testes unitários em `src/utils/miracleRules.test.ts`, `src/server/serverUtils.test.ts`, `src/utils/passwordPolicy.test.ts` e `src/utils/contactParser.test.ts` + verificação E2E |

---

## 3. Desenho da Arquitetura Completa (Render + Supabase + Tempo Real + Push)

```
┌────────────────────────────────────────────────────────────────────────────┐
│               CLIENTE PWA / MOBILE-FIRST (React 19 + Workbox SW)           │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────┐  ┌───────────┐ │
│  │ Auth & Token │  │ Arena Hoje +     │  │ Diário + Cal. │  │ Hub +     │ │
│  │ (Cookie/JWT) │  │ Guia Protocolo   │  │ 21d/30d/90d   │  │ Perfil/SW │ │
│  └──────┬───────┘  └────────┬─────────┘  └───────┬───────┘  └─────┬─────┘ │
│         │ REST (/api/*)     │ WebSocket (/ws?token=...)           │ Push API│
└─────────┼───────────────────┼─────────────────────────────────────┼────────┘
          ▼                   ▼                                     ▲
┌────────────────────────────────────────────────────────────────────────────┐
│        SERVIDOR NODE / RENDER (dist-server/server.mjs · Express + ws)      │
│  ┌─────────────────────┐  ┌──────────────────────┐  ┌───────────────────┐ │
│  │ Auth + RateLimiter  │  │ Motor de Consistência│  │ Web Push Scheduler│ │
│  │ scrypt + HMAC-SHA256│  │ XP · Streak · Medalha│  │ VAPID + TZ Offset │ │
│  └─────────┬───────────┘  └──────────┬───────────┘  └─────────┬─────────┘ │
│            │                         │                        │           │
│            ▼                         ▼                        ▼           │
│  ┌─────────────────────┐  ┌─────────────────────────────────────────────┐ │
│  │ SQLite WAL Local    │  │ Supabase Adapter (supabaseAdapter.ts)       │ │
│  │ data/miracle.db     │  │ Auth Admin, Retry Backoff & 10-Table Bridge │ │
│  └─────────────────────┘  └──────────────────────┬──────────────────────┘ │
└──────────────────────────────────────────────────┼─────────────────────────┘
                                                   ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   SUPABASE (PostgreSQL + Auth + Realtime)                  │
│  • Tabelas privadas (RLS (select auth.uid()) = user_id): morning_tasks,    │
│    goals_level10, affirmations, daily_logs, journal_entries,               │
│    push_subscriptions                                                      │
│  • Tabelas comunitárias: profiles, user_medals, community_posts,           │
│    post_likes, accountability_groups, group_members                        │
│  • Publication supabase_realtime: comunitárias + privadas multi-dispositivo│
└────────────────────────────────────────────────────────────────────────────┘
```

### Fluxos Críticos de Engenharia

1. **Cadastro, Login e Hidratação Stateless (`POST /api/auth/register` & `login`)**:
   - Na criação de conta, o servidor registra primeiro no Supabase Auth Admin (`email_confirm: true`, enviando `username` e `full_name` em `user_metadata`) para obter o `uid` UUID canônico e evitar dessincronização de chaves.
   - No login (`POST /api/auth/login`) ou restauração (`GET /api/auth/session` / `requireAuth`), se o container do Render tiver reiniciado com SQLite vazio, o servidor hidrata todos os registros do usuário diretamente do PostgreSQL (`hydrateUserFromSupabaseById` / `hydrateUserFromSupabaseLogin`), incluindo `profiles`, `goals_level10`, `morning_tasks`, `affirmations`, `daily_logs`, `journal_entries`, `user_medals`, `group_members` e `push_subscriptions`, além de dados históricos adicionais sob demanda via `/api/history/range`.
   - Na inicialização do servidor (`startServer` → `syncCommunityFromSupabase(true)`), o snapshot comunitário também hidrata `push_subscriptions` e `group_members` no SQLite local, garantindo que o scheduler de Web Push e a participação nos grupos funcionem imediatamente após reinícios efêmeros no Render.
   - Todas as sincronizações remotas usam `isValidUuid(...)` estrito para impedir erros `invalid input syntax for type uuid` em contas locais/demo, e contam com fila de retentativa com backoff exponencial (`scheduleRetry` + `computeRetryDelayMs(attempt, 2000, 30000)`, até 3 tentativas: `2000ms`, `4000ms`, `8000ms`, limite de fila `200`).

2. **Sincronização Multi-Dispositivo (`workspace:sync`) & Realtime Híbrido (`useRealtimeSync.ts`)**:
   - No servidor (`server.ts`), o `supabaseAdapter.ts` assina mudanças do Postgres em **10 tabelas** (`community_posts`, `post_likes`, `group_members`, `profiles`, `user_medals`, `daily_logs`, `journal_entries`, `morning_tasks`, `goals_level10`, `affirmations`).
   - Cada cliente conectado abre `ws://.../ws?token=...` (ou `wss://.../ws?token=...`). Alterações públicas (`feed:new`, `feed:liked`, `leaderboard:update`, `group:updated`, `presence:count`) são transmitidas globalmente; alterações privadas disparam `broadcastToUser(userId, { type: 'workspace:sync', table })` apenas para os sockets autenticados daquele `userId` (com recarregamento silencioso debounced em `180ms` no frontend).

3. **Notificações Web Push em Segundo Plano (VAPID + Fuso Horário Real)**:
   - O cliente solicita permissão, obtém a chave pública (`GET /api/push/vapid-public-key`), inscreve o `ServiceWorkerRegistration.pushManager` e envia `{ endpoint, keys: { p256dh, auth }, timezoneOffsetMinutes }` para `POST /api/push/subscribe`.
   - O scheduler do servidor (`startPushReminderScheduler`, ciclo a cada 60s) converte o relógio UTC do servidor para o horário local do dispositivo via `computeLocalTimeAtOffset(now, timezoneOffsetMinutes)`, avalia `shouldFireScheduledReminder` respeitando `reminderEnabled`, `reminderTime`, `routineCompleted` e `last_sent_date` (evitando duplicidades no mesmo dia), gera a mensagem adaptativa (`evaluateContextualReminder`) e dispara via `webpush.sendNotification`.
   - O script `public/push-sw.js` (importado automaticamente no Service Worker Workbox gerado por `vite-plugin-pwa`) exibe a notificação nativa no sistema operacional e abre/foca a janela do app no evento `notificationclick`. Inscrições que retornam HTTP `404` ou `410` são removidas automaticamente do SQLite e do Supabase.

4. **Carregamento Progressivo & Histórico Estendido**:
   - **Hub Comunitário (`GET /api/community/feed?before=<ISO>&limit=20`)**: Paginação por cursor temporal (`created_at < before`) com botão *"Carregar mais conquistas"* em `CommunityHubView.tsx`.
   - **Calendário & Gráfico de Consistência (`GET /api/history/range?start=YYYY-MM-DD&end=YYYY-MM-DD`)**: Permite navegar entre qualquer mês no calendário e alternar a janela do gráfico SVG entre **21 dias**, **30 dias** e **90 dias**, buscando registros do SQLite + Supabase sob demanda.

---

## 4. Mapa Completo da Estrutura de Diretórios e Arquivos

```text
Ruptura/
├── .env.example                       # Template de variáveis (Auth, Supabase, Vite e Web Push VAPID)
├── .gitignore                         # Exclusão de node_modules, dist, dist-server, dev-dist, .env e data/*.db*
├── index.html                         # Shell HTML pt-BR, manifesto PWA, meta tags mobile/iOS e fontes Google
├── metadata.json                      # Metadados descritivos da aplicação
├── package.json                       # Scripts (dev, build, start, lint, test, clean) e dependências
├── render.yaml                        # Blueprint Render (Node web service, healthCheckPath /api/health, env vars)
├── server.ts                          # Servidor monolítico Express + WebSocket (/ws) + Web Push Scheduler (60s)
├── tsconfig.json                      # Configuração TypeScript estrita (ES2022, bundler, paths @/*)
├── vite.config.ts                     # Bundler React + Tailwind v4 + VitePWA (Workbox + importScripts push-sw.js)
├── public/
│   ├── icon.svg                       # Ícone vetorial matriz (Ruptura)
│   ├── apple-touch-icon.png           # Ícone 180x180 para tela de início iOS
│   ├── pwa-192x192.png                # Ícone PWA 192x192
│   ├── pwa-512x512.png                # Ícone PWA 512x512
│   ├── pwa-maskable-512x512.png       # Ícone PWA Maskable 512x512 (Android adaptive icon)
│   └── push-sw.js                     # Listener Service Worker para eventos 'push' e 'notificationclick'
├── supabase/
│   └── schema.sql                     # Schema PostgreSQL idempotente (18 tabelas, RLS InitPlan, triggers, RPC e Realtime)
└── src/
    ├── main.tsx                       # Entrypoint React 19 (StrictMode + root mount)
    ├── App.tsx                        # Orquestrador de sessão, estado global, navegação, onboarding, WS e alertas
    ├── index.css                      # Design tokens CSS (4 temas, 4 acentos), utilitários glassmorphism e mobile dock
    ├── types/
    │   └── miracle.ts                 # Contratos TypeScript compartilhados (entidades, DTOs, WS events e catálogos)
    ├── hooks/
    │   ├── useOnlineStatus.ts         # Hook reativo de conectividade (window online/offline)
    │   ├── usePWAInstall.ts           # Hook de instalação PWA (beforeinstallprompt + detecção iOS/standalone)
    │   └── useRealtimeSync.ts         # Hook híbrido WebSocket (/ws?token=...) + Supabase Realtime (postgres_changes)
    ├── lib/
    │   ├── api.ts                     # Cliente HTTP tipado (credentials: 'include' + Bearer token em localStorage)
    │   └── pushClient.ts              # Cliente Web Push (permissão, conversão base64->Uint8Array, subscribe/unsubscribe/test)
    ├── utils/
    │   ├── themes.ts                  # Definição e aplicação no DOM dos 4 temas visuais e 4 cores de destaque
    │   ├── avatarCatalog.ts           # Catálogo completo do Avatar 2D/3D, paletas, normalização e sorteio ("Surpresa Fofa")
    │   ├── miracleRules.ts            # Motor puro de regras de negócio (XP, níveis, fases, IDA, medalhas, gráficos e linha do tempo)
    │   └── miracleRules.test.ts       # Suíte de testes unitários de domínio e avatar (Node Test Runner)
    ├── server/
    │   ├── auth.ts                    # Hash de senha scrypt (timingSafeEqual) e tokens HMAC-SHA256 stateless (30 dias)
    │   ├── db.ts                      # Camada SQLite WAL (data/miracle.db), migrações, seeds e queries transacionais
    │   ├── seedDefaults.ts            # Seeds padrão das 6 práticas do Protocolo de Ativação, 2 Metas de Ápice e 2 Afirmações
    │   ├── serverUtils.ts             # Utilitários puros de backend (UUID check, payload builder, fuso horário, backoff, rate-limit)
    │   ├── serverUtils.test.ts        # Suíte de testes unitários de infraestrutura de servidor
    │   └── supabaseAdapter.ts         # Ponte completa Supabase (Auth Admin, hidratação stateless, retry queue e Realtime)
    └── components/
        ├── AtmosphereBackground.tsx   # Fundo animado em Canvas + gradientes volumétricos (respeita prefers-reduced-motion)
        ├── AuthView.tsx               # Tela de Login / Cadastro instantâneo + vitrine de recursos e manifesto de privacidade
        ├── Avatar2D3D.tsx             # Renderizador SVG procedural 2D/3D com gradientes, sombras, poses, zoom por parte, escala e motionMode
        ├── AvatarBuilderStudio.tsx    # Estúdio visual sem dropdowns (7 abas, VisualPartTile, filtros de estilo e escala 82%–118%)
        ├── CelebrationOverlay.tsx     # Engine de celebrações animadas (Canvas confetes 60fps + pop-ups de vitórias, medalhas, metas, duplas e grupos)
        ├── CommunityHubView.tsx       # Hub Comunitário (Feed paginado, publicar conquista, curtidas, Ranking Top 20, Grupos e Modal de Perfil)
        ├── JournalCalendarView.tsx    # Diário Estruturado + Íntimo privado, Calendário mensal navegável e Gráfico 21d/30d/90d
        ├── MorningGameArena.tsx       # Arena principal com escalada SVG arrastável (Dia/Semana/Mês), HUD e 6 painéis modais animados
        ├── MorningRunnerModal.tsx     # Guia cronometrado sequencial do Protocolo de Ativação (Completa em min ou Express 6 Min em seg + áudio WebAudio)
        ├── ProfileCustomizerView.tsx  # Gestão de Perfil, Estúdio de Avatar, Temas, Alarme & Web Push, Feedbacks, Medalhas e LGPD
        ├── AdminPortalView.tsx        # Console Secreto do Administrador (/admin): Logs, Latência, Deploy Render, Inspeção 360° e Senhas
        ├── PWAControls.tsx            # Componentes de cabeçalho para instalação PWA (Android/Desktop/iOS modal) e badge Offline
        └── TasksGoalsManager.tsx      # Gerenciador CRUD de Tarefas Matinais (com subtarefas e filtro por prática), Metas de Ápice e Afirmações
```

---

## 5. Modelagem do Banco de Dados & Segurança RLS (`supabase/schema.sql` & `src/server/db.ts`)

O sistema opera em arquitetura **Dual-Store (SQLite WAL local + Supabase PostgreSQL na nuvem)** com chaves primárias `uuid`, `ON DELETE CASCADE` e políticas Row-Level Security (RLS) configuradas de forma idempotente:

### 5.1. Tabelas Privadas no PostgreSQL (`(select auth.uid()) = user_id` / `owner only`)
1. **`morning_tasks`**: 6 práticas padrão do Protocolo de Ativação + tarefas customizadas (`saver_type`, `fiee`, `life_area`, `goal_id`, `duration_minutes`, `six_min_duration_seconds`, `scheduled_time`, `priority`, `target_metric_label`, `target_metric_value`, `days_of_week`, `subtasks`, `sort_order`, `is_default_book_task`, `active`), com índices `idx_tasks_user_sort` e `idx_morning_tasks_goal_id`.
2. **`goals_level10`**: Metas de Ápice estruturadas (`life_area`, `current_score`, `target_score`, `deep_why`, `identity_commitment`, `committed_action`, `frequency_label`, `target_date`, `progress_pct`, `status`).
3. **`affirmations`**: Construtor de afirmações em 5 passos (`what_i_want`, `why_i_want_it`, `who_i_commit_to_be`, `what_i_commit_to_do`, `inspiring_quote`, `active`).
4. **`daily_logs`**: Registro único por `(user_id, log_date)` com `completed_task_ids`, `wake_steps_completed` (`1..5`), `nma_score` (`1..6`, IDA), `minutes_focused`, `pages_read_today` e `routine_completed`.
5. **`journal_entries`**: Diário estruturado + campos livres íntimos 100% privados (`gratitude`, `accomplishments`, `improvements`, `commitments`, `daily_synopsis`, `dominant_feeling`, `what_i_did`, `liked_most`, `disliked_most`, `feelings_notes`, `private_diary_text`, `mood_score`, `energy_score`, `pages_read`, `book_title`, `shared_to_feed`).
6. **`push_subscriptions`**: Inscrições Web Push por dispositivo (`id`, `user_id`, `endpoint` único, `p256dh`, `auth`, `timezone_offset_minutes`, `last_sent_date`, `created_at`, `updated_at`), com índice `idx_push_subs_user` e RLS estrita de proprietário (`TO authenticated`).

### 5.2. Tabelas Comunitárias, Amizades, Desafios, Gamificação & Admin no PostgreSQL (Total: 18 tabelas no schema `public`)
7. **`profiles`**: Perfil sincronizado com `auth.users` (`username`, `email`, `full_name`, `bio`, `xp`, `streak`, `best_streak`, `total_completed_days`, `total_pages_read`, `total_journal_entries`, `avatar_config`, `preferences`, `share_achievements`).
8. **`user_medals`**: 8 medalhas desbloqueadas (`FIRST_DAWN`, `NO_SNOOZE`, `PHASE_1_10D`, `PHASE_2_20D`, `UNSTOPPABLE_30D`, `READER_100P`, `SCRIBE_7`, `TRIBE_MENTOR`).
9. **`community_posts`**: Publicações de conquistas no feed (`id`, `user_id`, `post_type`, `title`, `message`, `badge_label`, `likes_count`, `created_at`).
10. **`post_likes`**: Curtidas únicas por `(post_id, user_id)`.
11. **`accountability_groups`**: Grupos matinais pré-semeados (`00000000-0000-4000-a000-000000000001..0003`) + grupos customizados criados pelos usuários (`creator_id`, `name`, `focus_area`, `description`, `wake_up_window`).
12. **`group_members`**: Membros vinculados aos grupos (`(group_id, user_id)`), exibindo o avatar e a ofensiva de cada participante e somando a `collectiveStreak` da tribo.
13. **`user_follows`**: Conexões entre praticantes (`(follower_id, following_id)` com constraint `follower_id <> following_id`), habilitando seguir colegas, amizades mútuas e **Ofensivas Juntos (`sharedStreak` & `combinedStreak`)** com avatares lado a lado.
14. **`community_challenges`**: Desafios comunitários e Metas de Ápice coletivas (`id`, `creator_id`, `title`, `description`, `challenge_type`, `life_area`, `target_value`, `metric_label`, `target_date`, `created_at`), com 3 desafios iniciais semeados (`00000000-0000-4000-b000-000000000001..0003`) e criação livre pelos usuários.
15. **`challenge_participants`**: Participantes de cada desafio/meta coletiva (`(challenge_id, user_id)`, `contribution_value`, `joined_at`, `updated_at`), exibindo o avatar e a contribuição individual na barra de progresso conjunta.
16. **`user_feedbacks`**: Feedbacks, sugestões, relatos de bugs e avaliações (`1..5★`) enviados pelos usuários (`id`, `user_id`, `category`, `rating`, `message`, `status`, `admin_notes`, `created_at`, `updated_at`), com leitura/inserção do próprio titular via RLS e gestão completa pelo Administrador em `/admin`.
17. **`app_releases`**: Versões e deploys validados pelo Administrador (`id`, `version_tag`, `notes`, `validated_by`, `is_active`, `validated_at`), controlando a exibição do pop-up de atualização pós-deploy nos clientes conectados.
18. **`system_logs`**: Telemetria e logs estruturados de todo o sistema (`id`, `level` in `INFO | WARN | ERROR | AUTH | SYNC | ADMIN | DEPLOY`, `method`, `path`, `status_code`, `latency_ms`, `user_id`, `message`, `meta`, `created_at`), protegidos por política RLS exclusiva `service_role`.

### 5.3. Triggers, Funções, RPC, Índices e Blindagem de Segurança no Supabase (`supabase/schema.sql`)
- **Trigger `on_auth_user_created` → `public.handle_new_auth_user()`**: Dispara `AFTER INSERT ON auth.users` (`security definer`, `set search_path = public`, com `EXECUTE` revogado de `public, anon, authenticated`) criando ou atualizando automaticamente a linha correspondente em `public.profiles` com `avatar_config` e `preferences` padrão.
- **Trigger `trg_post_likes_sync` → `public.sync_post_likes_count()`**: Dispara `AFTER INSERT OR DELETE ON public.post_likes` (`security definer`, `set search_path = public`, com `EXECUTE` revogado de `public, anon, authenticated`) recalculando e sincronizando automaticamente `community_posts.likes_count`.
- **Triggers `trg_*_updated_at` → `public.set_updated_at()`**: Função com `set search_path = public` que atualiza `updated_at = now()` automaticamente em `profiles`, `goals_level10`, `morning_tasks`, `affirmations`, `daily_logs`, `journal_entries` e `push_subscriptions`.
- **RPC Atômico `public.toggle_post_like(p_post_id uuid)`**: Função `security invoker` (`set search_path = public`) restrita a `authenticated` e `service_role` que alterna a curtida do usuário autenticado (`(select auth.uid())`) e retorna `TABLE(post_id uuid, likes_count integer, liked_by_me boolean)` em transação única.
- **Otimização RLS com `InitPlan` (`(select auth.uid())`) & Cobertura de Índices**: Todas as políticas RLS utilizam `(select auth.uid())` e escopo explícito `TO authenticated` (eliminando reavaliação linha a linha no PostgreSQL), além de índice de cobertura `idx_morning_tasks_goal_id` para a chave estrangeira `morning_tasks.goal_id`.
- **Blindagem Column-Level de E-mail & View `public.public_profiles`**: Revoga `SELECT` amplo em `public.profiles` para `anon` e `authenticated` e concede leitura apenas nas colunas públicas (`id`, `username`, `full_name`, `bio`, `xp`, `streak`, `best_streak`, `total_completed_days`, `total_pages_read`, `total_journal_entries`, `avatar_config`, `preferences`, `share_achievements`, `created_at`, `updated_at`), impedindo exposição de `email` a terceiros. Expõe também a view `public.public_profiles` (`security_invoker = true`).

### 5.4. Persistência SQLite WAL Local & Resiliência Stateless (`src/server/db.ts`)
- Além das equivalentes locais das 12 tabelas acima (`users` no lugar de `profiles`), mantém a tabela **`app_settings`** (`key`, `value`, `updated_at`) usada para persistir o par de chaves `vapid_public_key` e `vapid_private_key` quando não definido via variáveis de ambiente.
- Na inicialização, remove automaticamente arquivos sidecar órfãos (`miracle.db-wal` / `miracle.db-shm`) caso `miracle.db` não exista ou tenha 0 bytes, prevenindo corrupção em novos containers.
- Hidrata automaticamente `push_subscriptions` do Supabase para o SQLite tanto no login/sessão quanto no snapshot inicial do servidor, garantindo que o scheduler de Web Push continue disparando lembretes mesmo após reinícios efêmeros no Render.
- Contas sincronizadas via Supabase Auth recebem o marcador `SUPABASE_MANAGED_PASSWORD_SENTINEL` (`!supabase-auth-managed!`) em `users.password_hash`, impedindo login por senha local obsoleta caso a senha tenha sido gerenciada pela nuvem.
- Executa na inicialização a migração idempotente `ensureSeedGenderAndUuidConsistency()` e semeia a conta de demonstração `seed-demo` (`alex@ruptura.app`).

---

## 6. UX/UI Design System, PWA & Experiência Mobile-First

1. **Estética Editorial Adulta & Temas Personalizáveis (`src/index.css`, `src/utils/themes.ts`)**:
   - Tipografia: `Bricolage Grotesque` (display), `Plus Jakarta Sans` (leitura/formulários) e `JetBrains Mono` (`tabular-nums` para cronômetros, XP e métricas).
   - 4 Temas (*Noite Profunda*, *Obsidiana Foco*, *Alvorada Clara*, *Sândalo Mineral*) + 4 Cores de Destaque (*Âmbar Solar*, *Esmeralda Vital*, *Cobalto Foco*, *Terracota Brasa*) com contraste WCAG AA.
   - Fundo atmosférico animado (`AtmosphereBackground.tsx`) com gradientes volumétricos e partículas em `<canvas>` respeitando `prefers-reduced-motion`.
2. **Estúdio Visual de Avatar Fofo 2D/3D (`Avatar2D3D.tsx`, `AvatarBuilderStudio.tsx`, `src/utils/avatarCatalog.ts`)**:
   - **Catálogo completo e estilo fofo**: 6 formatos de rosto, 8 olhos + 8 cores de íris, 6 sobrancelhas, 6 narizes, 6 orelhas, 8 bocas, 8 linhas de expressão/bochechas (rubor, sardas, covinhas, brilho kawaii, etc.), 14 cabelos (com filtro *Todos / Fem / Masc* + 12 cores), 7 barbas/bigodes, 6 biotipos, 10 roupas + cores independentes de blusa e calça, 7 sapatos + cores, 15 acessórios principais + 10 acessórios combináveis (femininos e masculinos) com paleta de cores independente para cada acessório, 6 auras e ajuste contínuo de **Tamanho do Avatar** (`82%` a `118%`) ancorado nos pés.
   - **Quadros visuais sem dropdowns (`VisualPartTile`)**: Cada categoria exibe miniaturas SVG ampliadas e focadas na parte selecionada (`focusPart`: rosto, olhos, nariz, orelhas, boca, expressão, cabelo, barba, roupa, sapatos, acessórios, corpo, aura) já na paleta atual do personagem, além do botão *"Surpresa Fofa"* e alternância de pose *Padrão / Vitória*.
   - **Onboarding Obrigatório Pós-Cadastro (`avatarSetupDone: false`)**: Ao criar uma conta em `POST /api/auth/register`, o servidor inicializa `preferences.avatarSetupDone = false` e `App.tsx` encaminha o novo usuário diretamente para o **Estúdio de Criação de Avatar** antes de liberar a Arena Matinal pela primeira vez.
3. **Arquitetura Mobile-First, Tela Inicial Minimalista, Rodapé Fixo & PWA (`AuthView.tsx`, `PWAControls.tsx`, `usePWAInstall.ts`, `useOnlineStatus.ts`)**:
   - **Página Inicial Mobile Simplificada (`AuthView.tsx`)**: Em telas móveis (`< lg`), exibe exclusivamente o **Título**, os **dois bonecos (Avatares 2D/3D em pose de vitória)** centralizados e o **Quadro de Login / Cadastro + Botão de Conta Demonstração** logo abaixo deles, sem textos longos ou blocos secundários.
   - Barra inferior fixa (`mobile-bottom-dock` com `env(safe-area-inset-bottom)`), *bottom-sheets* em celulares, proteção contra overflow horizontal e `touch-action: manipulation`.
   - **Botão de Instalação Inteligente (`PWAInstallButton`)**: Captura `beforeinstallprompt` em Android/Desktop Chrome/Edge e exibe guia passo a passo nativo no Safari iOS (*Compartilhar → Adicionar à Tela de Início*).
   - **Indicador Offline (`OfflineIndicator`)**: Detecta queda de conexão (`navigator.onLine`) e avisa o usuário enquanto o Workbox serve a casca do app em cache.
4. **Hub Comunitário Multi-Usuário (`CommunityHubView.tsx`)**:
   - **4 Sub-Abas Interativas**: *Feed & Ranking*, *Amigos & Ofensivas*, *Desafios & Metas* e *Grupos Matinais*.
   - **Amigos & Ofensivas Juntos (`user_follows`)**: Permite seguir outros praticantes e exibe cartões de dupla com o seu `Avatar2D3D` e o `Avatar2D3D` do parceiro lado a lado, somando a ofensiva conjunta (`combinedStreak`) e a sincronia (`sharedStreak`).
   - **Desafios & Metas Coletivas (`community_challenges` + `challenge_participants`)**: Permite criar metas conjuntas, entrar/sair de desafios, visualizar a vitrine com os avatares de todos os participantes e registrar progresso (`+1`, `+5`, `+10` com recompensa de `+10 XP`).
   - **Grupos Matinais Personalizados (`accountability_groups` + `group_members`)**: Permite criar novos grupos matinais e exibe todos os integrantes com seus avatares 2D/3D e a ofensiva coletiva da tribo (`collectiveStreak`).
5. **Arena Inicial Estilo Jogo (`MorningGameArena.tsx`) & Modo Guiado (`MorningRunnerModal.tsx`)**:
   - **Topo limpo e centralizado**: saudação personalizada (`Sua Escalada Matinal, <Nome>!`) e intenção diária extraída das afirmações do usuário.
   - **Escalada centralizada sem barra de rolagem (`no-scrollbar`)**: mapa ascendente arrastável por toque no celular ou arraste com o mouse no desktop (`PointerEvent`), equipado no canto superior direito com um **botão compacto de filtro** para alternar **Dia**, **Semana atual** ou **Mês atual**, **Completa** ou **Express (6 Min)**, ocultar etapas concluídas e centralizar no avatar.
   - **Controles, Subtarefas Interativas e Métricas Reais**: botão principal **Concluir Etapa** e botão menor **Iniciar Guia Matinal**, seguidos da linha real de progresso (`Fase · Nível · Ofensiva · XP`) e dos cartões de acesso rápido (*Diário Pessoal*, *Tarefas Diárias*, *IDA*, *Lembrete & Coach*, *Avanço 14 Dias*, *Desafio 30 Dias* e *Leitura & Metas*), que abrem painéis modais animados (`motion/react` spring) e permitem visibilidade individual em `preferences.widgets`.
   - **Checklist de Subtarefas em Tempo Real (`subtasks`)**: Tanto no painel *Protocolo de Ativação de Hoje* da Arena quanto durante o cronômetro do *Modo Guiado*, o usuário pode visualizar e marcar/desmarcar cada subtarefa (`SubtaskItem.label` / `done`), sincronizando instantaneamente via `PATCH /api/tasks/:id`.
6. **Notificações Flutuantes no Canto (*Zero Layout Shift*) & Web Push Rico em Segundo Plano (`App.tsx` + `server.ts`)**:
   - **Sobreposição no Canto (`Floating Corner Overlay Stack`)**: Todos os pop-ups de notificações, medalhas desbloqueadas, alertas motivacionais, interações da comunidade (`social:notification`) e avisos de nova versão validada (`app:update-available`) abrem empilhados no canto superior direito (`fixed top-16 right-3 sm:top-20 sm:right-6 z-50 pointer-events-none`) com `backdrop-blur-2xl`, sem jamais deslocar ou interferir na estrutura e no layout do aplicativo.
   - **Notificações Ricas em Segundo Plano**: O agendador VAPID (`startPushReminderScheduler`) e os disparadores em tempo real (`notifyUserInAppAndPush` / `notifyFollowersOfUser`) enviam notificações mesmo com o app fechado contendo: incentivo motivacional, próxima tarefa matinal pendente, evolução da Meta de Ápice ativa, status da ofensiva em dupla/amigos, conquistas publicadas por quem o usuário segue, curtidas (*"Incentivar"*), novos seguidores e avanços dos parceiros em desafios/metas coletivas.
7. **App Sempre Online, Deploy Validado pelo Admin & Console Secreto (`/admin` — `AdminPortalView.tsx`)**:
   - **Auto-Keep-Alive + Cron**: Além das rotas públicas `GET | HEAD /api/cron/keep-alive`, `/api/ping` e `/api/health`, o servidor executa auto-ping interno a cada 9 minutos quando `RENDER_EXTERNAL_URL` ou `APP_URL` está configurado no Render.
   - **Fluxo de Atualização Validada Pós-Deploy**: Uma nova versão do deploy só exibe o cartão flutuante *"Nova Versão Validada Disponível — Baixar & Atualizar Agora"* para os usuários após o Administrador validá-la manualmente em `/admin` (`POST /api/admin/releases/validate`), disparando evento WebSocket `app:update-available` e Web Push em segundo plano. Ao clicar em atualizar, o cliente envia `SKIP_WAITING` ao Service Worker, limpa os caches Workbox, grava `ruptura_installed_release` e recarrega a aplicação.
   - **Console Secreto `/admin` — Exclusivo Desktop (`AdminPortalView.tsx` + `server.ts`)**: Acessível exclusivamente navegando para `/admin` em dispositivos **Desktop (`>= 1024px`, com bloqueio automático de User-Agent mobile tanto na UI quanto nas rotas `/api/admin/*` retornando HTTP `403`)**, protegido por login administrativo (`admin@ruptura.app` e chave master verificada com `timingSafeEqual` SHA-256 + token `ruptura_admin_token`). Oferece:
     1. **Observabilidade, Telemetria & Logs Completos**: Quadros ao vivo de acessos online (`onlineClients`), latência média (`avgLatencyMs`), latência P95 (`p95LatencyMs`), última latência (`lastLatencyMs`), total de requisições, contagem de erros, uso de memória e painel completo de `system_logs` (hidratado do Supabase após reinícios) filtrável por nível (`TODOS`, `ERROR`, `WARN`, `ADMIN`, `AUTH`, `DEPLOY`, `INFO`) e busca textual.
     2. **Inspeção 360° de Cada Usuário & Alteração de E-mail/Senha**: Lista pesquisável de todos os usuários com visualização integral de progressos do Protocolo de Ativação (`logs`), tarefas e subtarefas (`tasks`), Metas de Ápice (`goals`), afirmações (`affirmations`), medalhas (`medals`) e diários completos (`journals`, incluindo `privateDiaryText`), além de formulário direto para alterar nome, e-mail e/ou senha de qualquer usuário (`PATCH /api/admin/users/:id/credentials`) sincronizado com SQLite + Supabase Auth Admin (`auth.admin.updateUserById`).
     3. **Central de Feedbacks dos Usuários**: Recebimento em tempo real dos feedbacks enviados pelos usuários na aba Perfil (`POST /api/feedback`), com avaliação por estrelas, filtro por status (`novo`, `lido`, `resolvido`), resposta oficial do Administrador (`PATCH /api/admin/feedbacks/:id`) e disparo automático de notificação em tempo real + Web Push para o autor.
8. **Blindagem Mobile Avançada — Android & iOS Safari (`index.css`, `usePWAInstall.ts`, `push-sw.js`)**:
   - Prevenção de auto-zoom em inputs no iOS Safari (`font-size: 16px` em `<= 768px`), detecção de iPadOS desktop-UA em `usePWAInstall.ts`, `.safe-top-header` + `.mobile-bottom-dock` com `env(safe-area-inset-top/bottom)`, `renotify: true` em `public/push-sw.js` e orientação contextual para instalação na Tela de Início (iOS 16.4+) para habilitar Web Push nativo.
9. **Motor Global de Animações, Avatar Vivo & Pop-ups de Celebração (`CelebrationOverlay.tsx`, `Avatar2D3D.tsx`, `MorningGameArena.tsx`, `App.tsx`, `index.css`)**:
   - **Animações GPU Leves (`index.css`)**: Keyframes baseados exclusivamente em `transform` e `opacity` (`avatarFloat`, `avatarCelebrate`, `avatarClimbHop`, `shadowBreathe`, `auraPulse`, `nodePulseRing`, `medalShineSweep`, `flameFlicker`, `toastProgressShrink`), desativados automaticamente quando `prefers-reduced-motion: reduce` está ativo.
   - **Avatar em Movimento na Tela (`Avatar2D3D` + `MorningGameArena`)**: Suporte a `motionMode` (`float`, `climb`, `celebrate`). Na Arena da Manhã, ao concluir uma etapa, o Avatar salta (`climb`) e desliza com física `spring` até o próximo marco da trilha ascendente, executando salto comemorativo (`celebrate`) ao atingir o Cume 100%, com anel pulsante (`.node-pulse-ring`) no nó atual.
   - **Transições Globais & Pop-ups de Conquistas (`CelebrationOverlay.tsx` + `App.tsx`)**: Transições suaves `<AnimatePresence mode="wait">` entre todas as abas (`Hoje`, `Rotina & Metas`, `Diário`, `Comunidade`, `Perfil`) e pop-ups não-bloqueantes em canto com barra regressiva e `<canvas>` leve de confetes para: conclusão de etapa/tarefa, **Dia de Vitória 100%**, **Medalhas desbloqueadas** (com selo de brilho diagonal), **Meta de Ápice cumprida**, **Marcos de Ofensiva**, **Conquistas em Dupla** (exibindo os 2 avatares lado a lado com chama animada) e **Conquistas em Grupo / Desafios Coletivos** (com avatares da equipe comemorando).

---

## 7. Módulos, Regras de Domínio, Gamificação & Endpoints da API

### 7.1. Regras de Gamificação, XP, Níveis, Fases, IDA e Medalhas (`src/utils/miracleRules.ts` + `server.ts`)
- **Progressão de XP e Níveis (`computeLevelFromXp`)**: Cada nível exige **250 XP** (`XP_PER_LEVEL = 250`), distribuídos em 10 títulos:
  1. *Despertar Inicial* · 2. *Guardião da Alvorada* · 3. *Arquiteto do Hábito* · 4. *Disciplina Inabalável* · 5. *Mente Lúcida* · 6. *Ritmo de Alta Energia* · 7. *Estrategista de Alta Performance* · 8. *Mestre do Protocolo* · 9. *Consciência Plena* · 10+. *Performance de Ápice*.
- **Eventos de Ganho de XP (`server.ts`)**:
  - Marcar/desmarcar prática matinal (`POST /api/daily-logs/toggle-task`): **`+20 XP`** por prática (`-20 XP` ao desmarcar).
  - Concluir 100% das práticas ativas do dia (`routineCompleted: true`): bônus adicional de **`+60 XP`** (`-60 XP` se voltar a ficar incompleto).
  - Marcar/desmarcar passo do Protocolo de Ignição Matinal (`POST /api/daily-logs/wake-step`): **`+10 XP`** por passo (`-10 XP` ao desmarcar).
  - Criar novo registro no Diário (`POST /api/journal`, primeira gravação da data): **`+25 XP`**.
  - Compartilhar nova conquista real no Hub Comunitário (`POST /api/community/posts`): **`+15 XP`**.
  - Desbloquear qualquer uma das 8 medalhas (`evaluateUnlockedMedals`): soma automática do `xpReward` da medalha.
- **Protocolo de Ignição Matinal & Cálculo de IDA (`WAKE_UP_STEPS` & `calculateNmaScore`)**:
  - 5 passos ao despertar: (1) *Definir intenção clara antes de dormir*, (2) *Posicionar o alarme fora do alcance da cama*, (3) *Higienizar o rosto e escovar os dentes imediatamente*, (4) *Hidratar o corpo com um copo cheio de água*, (5) *Ativar o corpo com roupa de treino ou ducha revigorante*.
  - Fórmula do Índice de Despertar Ativo: `IDA = min(6, max(1, 1 + passosUnicosConcluidos))` (0 passos = `1/6`; todos os 5 passos = `6/6`).
- **3 Fases do Ciclo de 30 Dias (`getChallengePhase`)**:
  - **Fase 1 (Dias 1–10 · *Ruptura de Inércia*)**: Vencer a gravidade da inércia inicial.
  - **Fase 2 (Dias 11–20 · *Tração Neural*)**: Consolidação neural e disciplina consciente.
  - **Fase 3 (Dias 21–30 · *Identidade Consolidada*)**: Identidade consolidada e hábito automático.
- **Catálogo de 8 Medalhas (`MEDAL_CATALOG`)**:
  - `FIRST_DAWN` (*Primeira Alvorada*, 1º dia completo, `+50 XP`), `NO_SNOOZE` (*Ignição Máxima (IDA 6)*, 5 passos de ignição matinal no mesmo dia, `+40 XP`), `PHASE_1_10D` (*Ruptura de Inércia (10 Dias)*, `+150 XP`), `PHASE_2_20D` (*Tração Neural (20 Dias)*, `+300 XP`), `UNSTOPPABLE_30D` (*Identidade Consolidada — Ápice (30 Dias)*, `+500 XP`), `READER_100P` (*Mente Acelerada (100 Páginas)*, `+120 XP`), `SCRIBE_7` (*Escriba da Clareza (7 Diários)*, `+100 XP`), `TRIBE_MENTOR` (*Guardião da Tribo*, entrou em grupo ou compartilhou conquista, `+80 XP`).

### 7.2. Funções Puras Testadas Unitariamente
- **`src/utils/miracleRules.ts`** (`src/utils/miracleRules.test.ts`):
  - `computeLevelFromXp`, `getChallengePhase`, `calculateNmaScore`, `evaluateContextualReminder`, `shouldFireScheduledReminder`, `buildMilestoneMotivationalAlert`, `evaluateUnlockedMedals`, `computeDayStatus`, `buildConsistencySeries`, `getLocalIsoDate`, `getRecentDates`, `getMonthRangeIso`, `buildShareableAchievements`, `deterministicAchievementUuid`, `computeAscendingTimelinePoints`, `getCurrentWeekDates`, `getCurrentMonthDates`, `buildHorizonTimelineSeries`, além das constantes `DEFAULT_AVATAR`, `DEFAULT_PREFERENCES`, `SAVER_LABELS`, `LIFE_AREA_LABELS`, `WAKE_UP_STEPS`, `MEDAL_CATALOG`.
- **`src/utils/avatarCatalog.ts`** (`src/utils/miracleRules.test.ts`):
  - Catálogos completos de traços/roupas/acessórios/sapatos e paletas, `clampAvatarScale`, `mapExpressionToMouth`, `normalizeAvatarConfig` (compatibilidade retroativa) e `randomizeAvatarConfig`.
- **`src/server/serverUtils.ts`** (`src/server/serverUtils.test.ts`):
  - `isValidUuid`, `hasNonUuidKeys`, `buildDailyLogSupabasePayload`, `computeLocalTimeAtOffset`, `computeRetryDelayMs`, `createRateLimiter`.

### 7.3. Catálogo Completo de Endpoints REST & WebSocket (`server.ts`)
- **Infraestrutura, Keep-Alive Cron & Auth**:
  - `GET | HEAD /api/cron/keep-alive` (aliases: `/api/ping` e `/api/health`) — Endpoint dedicado para Cron-Job externo (ex.: `cron-job.org` / `UptimeRobot` a cada 5 ou 10 min) com headers `Cache-Control: no-store` para evitar cache de CDN e manter o container do Render e o scheduler de Web Push ativos 24/7. Retorna `{ status: 'ok', alive: true, service: 'ruptura-ritual-matinal', timestamp, uptimeSeconds, memoryRssMb, sqliteOk, onlineClients, supabaseConfigured }`.
  - `GET /api/auth/session` — Restaura sessão via cookie HttpOnly `ruptura_token` ou header `Authorization: Bearer <token>`, hidratando dados e comunidade do Supabase quando configurado.
  - `POST /api/auth/register` — Cria conta (com rate-limit 25 req/15 min por IP), provisiona Auth Admin no Supabase (`email_confirm: true`), inicializa `avatarSetupDone: false` e semeia tarefas/metas/afirmações padrão.
  - `POST /api/auth/login` — Autentica usuário por e-mail ou username (com rate-limit), hidrata dados do Supabase se necessário e emite cookie `ruptura_token` + token HMAC-SHA256 de 30 dias.
  - `POST /api/auth/logout` — Limpa o cookie de sessão `ruptura_token`.
- **Workspace, Perfil & Histórico**:
  - `GET /api/workspace` — Sincroniza snapshot comunitário e retorna o `WorkspacePayload` completo (usuário, tarefas, metas, afirmações, logs, diários, medalhas, feed, `communityFeedHasMore`, grupos, ranking e `onlineCount`).
  - `GET /api/history/range?start=YYYY-MM-DD&end=YYYY-MM-DD` — Busca logs e diários por intervalo de datas (SQLite + Supabase).
  - `PATCH /api/profile` — Atualiza nome, bio, `shareAchievements`, `avatar` (normalizado) e `preferences` (incluindo `widgets` e `avatarSetupDone`).
- **Rotina, Metas, Afirmações & Diário**:
  - `POST /api/tasks`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` — CRUD de práticas matinais e subtarefas (`subtasks`).
  - `POST /api/goals`, `PATCH /api/goals/:id`, `DELETE /api/goals/:id` — CRUD de Metas de Ápice.
  - `POST /api/affirmations`, `DELETE /api/affirmations/:id` — Criação e exclusão de afirmações estruturadas em 5 passos.
  - `POST /api/daily-logs/toggle-task` — Alterna conclusão de prática matinal, recalcula XP/ofensiva (`recomputeUserConsistencyStats(userId, targetDate)` ancorado na data local do cliente) e medalhas.
  - `POST /api/daily-logs/wake-step` — Alterna passo do Protocolo de Ignição Matinal (`1..5`), recalcula `nmaScore` (`1..6`, IDA), XP e medalha `NO_SNOOZE`.
  - `POST /api/journal` — Salva/atualiza diário estruturado + diário íntimo privado (`privateDiaryText`) para a data informada, sincronizando `pages_read_today` e recalculando consistência ancorada em `targetDate`.
- **Comunidade, Amizades, Desafios, Grupos & Paginação**:
  - `GET /api/community/feed?before=<ISO>&limit=20` — Paginação cursor-based do feed comunitário.
  - `POST /api/community/posts` — Publica conquista real do mês corrente (exige `shareAchievements: true`, valida `achievementKey` em `buildShareableAchievements` e deduplica por `deterministicAchievementUuid`).
  - `POST /api/community/posts/:id/like` — Alterna curtida em publicação e transmite evento `feed:liked`.
  - `POST /api/community/follows/:id/toggle` — Segue ou deixa de seguir outro praticante (`user_follows`), atualizando as duplas de ofensiva (`socialConnections`) no SQLite e no Supabase.
  - `POST /api/community/groups` — Cria novo Grupo de Responsabilização Matinal (`accountability_groups`) e adiciona o criador como membro inicial (`group_members`).
  - `POST /api/community/groups/:id/join` — Entra ou sai de grupo de responsabilidade e transmite evento `group:updated`.
  - `POST /api/community/challenges` — Cria novo Desafio ou Meta Coletiva de Ápice (`community_challenges`) e inscreve o criador automaticamente (`challenge_participants`).
  - `POST /api/community/challenges/:id/join` — Entra ou sai de um Desafio / Meta Coletiva (`challenge_participants`).
  - `POST /api/community/challenges/:id/progress` — Registra avanço (`+delta`) na Meta Coletiva, concede `+10 XP` ao usuário e sincroniza em tempo real no Supabase.
  - `GET /api/users/:id/public` — Hidrata e retorna `PublicProfileData` (perfil público, medalhas, seguidores, seguindo, `isFollowedByMe`, `sharedStreakWithMe` e últimas conquistas, sem expor dados privados ou e-mail).
- **Web Push (VAPID)**:
  - `GET /api/push/vapid-public-key` — Retorna `{ publicKey, enabled }`.
  - `POST /api/push/subscribe` — Registra ou atualiza inscrição Web Push do navegador + `timezoneOffsetMinutes`.
  - `DELETE /api/push/subscribe` — Remove inscrição Web Push por `endpoint` (ou todas do usuário).
  - `POST /api/push/test` — Dispara notificação Web Push imediata para todos os dispositivos inscritos do usuário autenticado.
- **Feedbacks & Console Secreto do Administrador (`/admin` -> `/api/admin/*`)**:
  - `GET /api/feedback` e `POST /api/feedback` — Lista os feedbacks do usuário autenticado e envia novo feedback (`category`, `rating`, `message`) sincronizado com `user_feedbacks` no SQLite e Supabase.
  - `POST /api/admin/login`, `GET /api/admin/session`, `POST /api/admin/logout` — Autenticação administrativa exclusiva (`admin@ruptura.app`) com verificação *timing-safe* SHA-256 e cookie/token `ruptura_admin_token`.
  - `GET /api/admin/overview` — Retorna telemetria em tempo real (`onlineClients`, `avgLatencyMs`, `p95LatencyMs`, `lastLatencyMs`, `totalRequests`, `errorCount`, `memoryRssMb`, `uptimeSeconds`, `validatedRelease`), lista filtrável de `system_logs`, resumo de todos os usuários e todos os feedbacks recebidos.
  - `GET /api/admin/users/:id/full` — Inspeção operacional de qualquer usuário (perfil, progressos `daily_logs`, tarefas e subtarefas, Metas de Ápice, afirmações, medalhas, feedbacks e metadados de diário com textos pessoais e `privateDiaryText` **redatados** para privacidade estrita).
  - `POST /api/auth/forgot-password` e `POST /api/auth/reset-password` — Fluxo completo de recuperação de senha via Supabase Auth Recovery Token com validação criptográfica, atualização sincronizada (SQLite + Supabase Auth) e revogação de sessões antigas (`token_version`).
  - `GET /api/leagues/current`, `POST /api/leagues/claim-reward`, `GET /api/pacts`, `POST /api/pacts/create`, `POST /api/pacts/join`, `POST /api/pacts/:id/nudge`, `POST /api/pacts/:id/claim-milestone`, `DELETE /api/pacts/:id` — Ligas Semanais (8 divisões em chaves de 25 jogadores) e Pactos Matinais 1v1 com sincronização em tempo real e push.
  - `POST /api/vision-board/upload` e `DELETE /api/vision-board/upload` — Upload privado no bucket `vision-board` do Supabase Storage com persistência de `storagePath`, renovação automática de Signed URLs e limpeza de objetos órfãos.
  - `PATCH /api/admin/users/:id/credentials` — Altera nome, e-mail e/ou senha de qualquer usuário sincronizando com SQLite e Supabase Auth Admin (`auth.admin.updateUserById`) + `public.profiles`.
  - `PATCH /api/admin/feedbacks/:id` — Atualiza status (`novo`, `lido`, `resolvido`) e resposta administrativa (`adminNotes`) de um feedback.
  - `POST /api/admin/releases/validate` — Valida uma versão de deploy (`app_releases`), transmite `app:update-available` via WebSocket e envia Web Push em segundo plano convidando os usuários a atualizar.
- **LGPD & Conta**:
  - `GET /api/account/export` — Exporta JSON completo de portabilidade de dados do titular.
  - `DELETE /api/account` — Exclui permanentemente conta e dados do SQLite e do Supabase (`auth.admin.deleteUser` + cascade) e limpa o cookie `ruptura_token`.
- **Canal WebSocket (`/ws?token=<token>`)**:
  - Eventos emitidos pelo servidor: `presence:count`, `feed:new`, `feed:liked`, `group:updated`, `leaderboard:update`, `pact:updated`, `pact:nudge`, `app:update-available`, `social:notification` e `workspace:sync` (direcionados aos sockets autenticados do próprio `userId` e pares de liga/pacto).

---

## 8. Como Implantar em Produção (Render + Supabase)

1. **Banco de Dados no Supabase (`project_ref: kjjykcppvsvdmrihrztn`)**:
   - Execute o conteúdo completo de `supabase/schema.sql` no SQL Editor do Supabase. O script é 100% idempotente e inclui todas as 23 tabelas (incluindo `weekly_league_members` e `morning_pacts`), o bucket privado `vision-board` no Storage, a view `public_profiles`, o RPC `toggle_post_like`, funções `SECURITY DEFINER` em schema `private` sem recursão RLS, `REPLICA IDENTITY FULL`, triggers seguros com `set search_path = public` e as políticas RLS otimizadas com `(select auth.uid())`.
   - Verifique em *Database → Replication* que `supabase_realtime` inclui todas as tabelas comunitárias, privadas e de competição listadas em `supabase/schema.sql`.
2. **Builds Mobile (Capacitor Android & iOS)**:
   - Execute `npm run cap:sync` (`vite build --mode capacitor && npx cap sync`) para gerar assets limpos sem embutir APKs aninhados no bundle nativo.
   - **Android**: inclui `RupturaAlarmService` (Foreground Service `mediaPlayback`), botão `"Parar Alarme"` direto na notificação e na tela `offline.html`, suporte a Direct Boot (`createDeviceProtectedStorageContext`) e `allowNavigation` restrito a `ruptura-app.onrender.com`.
   - **iOS**: os 4 toques `.wav` (`alarm_aurora.wav`, `alarm_pulse.wav`, `alarm_siren.wav`, `alarm_zen.wav`) estão registrados no `project.pbxproj`, `SceneDelegate.swift` reutiliza a `UIWindow` do storyboard e `Info.plist` declara `NSCameraUsageDescription` e `NSPhotoLibraryUsageDescription`.
3. **Gerar Chaves VAPID (Opcional — recomendável fixar no Render)**:
   - Execute localmente: `npx web-push generate-vapid-keys`
   - Caso omitidas em ambiente local, o backend gera e persiste automaticamente um par VAPID em `app_settings` no SQLite; em produção no Render (disco efêmero), **configure `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` nas Environment Variables** para manter inscrições válidas após deploys.
4. **Configurar Serviço no Render (`render.yaml`)**:
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start` (`node dist-server/server.mjs`)
   - Variáveis de ambiente obrigatórias/recomendadas:
     - `NODE_ENV=production`
     - `PORT=3000`
     - `AUTH_SECRET` (gerado automaticamente pelo Blueprint)
     - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
     - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:admin@ruptura.app`)
     - `GEMINI_API_KEY` (opcional, ativa IA Coach e mensagens diárias com fallback determinístico offline)
5. **Checklist de Verificação Antes do Deploy**:
   - Testes unitários e de integração: `npm test`
   - Checagem de tipos & build completo: `npm run lint && npm run build`
   - Smoke-test de produção: `NODE_ENV=production PORT=3100 npm start` e validar `GET /api/health` e `GET /api/push/vapid-public-key`.
