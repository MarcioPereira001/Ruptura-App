# README Técnico Avançado — Aurora Nível 10 (*O Milagre da Manhã*)

Documento oficial de arquitetura, engenharia de dados, segurança, notificações Web Push, PWA mobile-first e implantação em produção do sistema **Aurora Nível 10**, desenvolvido a partir dos fundamentos do livro *O Milagre da Manhã* (Hal Elrod) para operação em nuvem com **Render** + **Supabase (PostgreSQL, Auth, Realtime & RLS)** + **WebSockets (`ws`)** + **Web Push (VAPID)**.

---

## 1. Visão Geral & Objetivos da Arquitetura

O sistema integra **diário matinal estruturado + diário íntimo 100% privado**, **arena interativa estilo jogo com linha do tempo ascendente**, **guia cronometrado dos 6 Salvadores de Vida (S.A.V.E.R.S.)**, **gestão avançada de tarefas e metas Nível 10**, **motor de notificações motivacionais em tempo real e em segundo plano (Web Push)**, **App Instalável (PWA)** e **Hub Comunitário em tempo real**.

### Pilares Não Negociáveis
1. **Privacidade Estrita & Conformidade LGPD**: Tarefas matinais, metas Nível 10, afirmações íntimas, inscrições push (`push_subscriptions`) e anotações confidenciais do diário pertencem exclusivamente ao usuário autenticado (isolamento por `user_id` e Row-Level Security no PostgreSQL). O usuário pode **exportar seu arquivo JSON completo (`GET /api/account/export`)** ou **excluir definitivamente sua conta (`DELETE /api/account`)** a qualquer momento.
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
| **Backend HTTP & WS** | Node.js 22 + Express 4 + `ws` (`WebSocketServer`) | API REST autenticada, bundler `esbuild` para produção (`dist-server/server.mjs`) e canal WS com autenticação opcional por token |
| **Web Push** | `web-push` (VAPID P-256 / RFC 8291) | Envio criptografado de lembretes matinais em segundo plano e limpeza automática de inscrições expiradas (`404`/`410`) |
| **Persistência Local / Edge** | `better-sqlite3` (modo WAL) | Cache operacional zero-latência (`data/miracle.db`) + fallback offline resiliente |
| **Persistência Cloud & Auth** | `@supabase/supabase-js` v2 + PostgreSQL 15+ (`supabase/schema.sql`) | Banco relacional escalável, Auth Admin instantânea, Realtime (`10 tabelas`) e RLS |
| **Infraestrutura** | Render (`render.yaml`) + Supabase | Build (`vite build && esbuild server.ts ...`), `npm start` (`node dist-server/server.mjs`) e health-check `/api/health` |
| **Testes Automatizados** | Node Test Runner (`tsx --test`) + Playwright CLI | Testes unitários em `src/utils/miracleRules.test.ts` e `src/server/serverUtils.test.ts` + verificação E2E em navegador real |

---

## 3. Desenho da Arquitetura Completa (Render + Supabase + Tempo Real + Push)

```
┌────────────────────────────────────────────────────────────────────────────┐
│               CLIENTE PWA / MOBILE-FIRST (React 19 + Workbox SW)           │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────┐  ┌───────────┐ │
│  │ Auth & Token │  │ Arena Hoje +     │  │ Diário + Cal. │  │ Hub +     │ │
│  │ (Cookie/JWT) │  │ Guia S.A.V.E.R.S.│  │ 21d/30d/90d   │  │ Perfil/SW │ │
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
│  • Tabelas privadas (RLS auth.uid() = user_id): morning_tasks,             │
│    goals_level10, affirmations, daily_logs, journal_entries,               │
│    push_subscriptions                                                      │
│  • Tabelas comunitárias: profiles, user_medals, community_posts,           │
│    post_likes, accountability_groups, group_members                        │
│  • Publication supabase_realtime: comunitárias + privadas multi-dispositivo│
└────────────────────────────────────────────────────────────────────────────┘
```

### Fluxos Críticos de Engenharia

1. **Cadastro, Login e Hidratação Stateless (`POST /api/auth/register` & `login`)**:
   - Na criação de conta, o servidor registra primeiro no Supabase Auth Admin (`email_confirm: true`) para obter o `uid` UUID canônico e evitar dessincronização de chaves.
   - No login (`POST /api/auth/login`) ou restauração (`GET /api/auth/session` / `requireAuth`), se o container do Render tiver reiniciado com SQLite vazio, o servidor hidrata todos os registros do usuário diretamente do PostgreSQL (`hydrateUserFromSupabaseById` / `hydrateUserFromSupabaseLogin`), preservando histórico de até **365 dias** no payload inicial e dados mais antigos sob demanda via `/api/history/range`.
   - Todas as sincronizações remotas usam `isValidUuid(...)` estrito para impedir erros `invalid input syntax for type uuid` em contas locais/demo, e contam com fila de retentativa com backoff exponencial (`scheduleRetry`).

2. **Sincronização Multi-Dispositivo (`workspace:sync`) & Realtime Híbrido (`useRealtimeSync.ts`)**:
   - No servidor (`server.ts`), o `supabaseAdapter.ts` assina mudanças do Postgres em **10 tabelas** (`community_posts`, `post_likes`, `group_members`, `profiles`, `user_medals`, `daily_logs`, `journal_entries`, `morning_tasks`, `goals_level10`, `affirmations`).
   - Cada cliente conectado abre `ws://.../ws?token=...` (ou `wss://.../ws?token=...`). Alterações públicas (`feed:new`, `feed:liked`, `leaderboard:update`, `group:updated`, `presence:count`) são transmitidas globalmente; alterações privadas disparam `broadcastToUser(userId, { type: 'workspace:sync', table })` apenas para os sockets autenticados daquele `userId`.

3. **Notificações Web Push em Segundo Plano (VAPID + Fuso Horário Real)**:
   - O cliente solicita permissão, obtém a chave pública (`GET /api/push/vapid-public-key`), inscreve o `ServiceWorkerRegistration.pushManager` e envia `{ endpoint, keys: { p256dh, auth }, timezoneOffsetMinutes }` para `POST /api/push/subscribe`.
   - O scheduler do servidor (`startPushReminderScheduler`, ciclo a cada 60s) converte o relógio UTC do servidor para o horário local do dispositivo via `computeLocalTimeAtOffset(now, timezoneOffsetMinutes)`, avalia `shouldFireScheduledReminder` respeitando `reminderEnabled`, `reminderTime`, `routineCompleted` e `last_sent_date` (evitando duplicidades no mesmo dia), gera a mensagem adaptativa (`evaluateContextualReminder`) e dispara via `webpush.sendNotification`.
   - O script `public/push-sw.js` (importado automaticamente no Service Worker Workbox gerado por `vite-plugin-pwa`) exibe a notificação nativa no sistema operacional e abre/foca a janela do app no evento `notificationclick`. Inscrições que retornam HTTP `404` ou `410` são removidas automaticamente do SQLite e do Supabase.

4. **Carregamento Progressivo & Histórico Estendido**:
   - **Hub Comunitário (`GET /api/community/feed?before=<ISO>&limit=20`)**: Paginação por cursor temporal (`created_at < before`) com botão *"Carregar mais conquistas"* em `CommunityHubView.tsx`.
   - **Calendário & Gráfico de Consistência (`GET /api/history/range?start=YYYY-MM-DD&end=YYYY-MM-DD`)**: Permite navegar entre qualquer mês no calendário e alternar a janela do gráfico SVG entre **21 dias**, **30 dias** e **90 dias**, buscando registros do SQLite + Supabase sob demanda.

---

## 4. Modelagem do Banco de Dados & Segurança RLS (`supabase/schema.sql`)

Todas as tabelas usam chaves primárias `uuid`, `ON DELETE CASCADE` e políticas RLS configuradas de forma idempotente:

### Tabelas Privadas (`auth.uid() = user_id` / `owner only`)
- **`morning_tasks`**: 6 Salvadores padrão + tarefas customizadas (`saver_type`, `fiee`, `life_area`, `goal_id`, `duration_minutes`, `six_min_duration_seconds`, `scheduled_time`, `priority`, `target_metric_label`, `target_metric_value`, `days_of_week`, `subtasks`, `sort_order`, `active`).
- **`goals_level10`**: Metas estruturadas (`life_area`, `current_score`, `target_score`, `deep_why`, `identity_commitment`, `committed_action`, `frequency_label`, `target_date`, `progress_pct`, `status`).
- **`affirmations`**: Construtor de 5 passos do Capítulo 6 (`what_i_want`, `why_i_want_it`, `who_i_commit_to_be`, `what_i_commit_to_do`, `inspiring_quote`).
- **`daily_logs`**: Registro único por `(user_id, log_date)` com `completed_task_ids`, `wake_steps_completed` (`1..5`), `nma_score` (`1..6`), `minutes_focused`, `pages_read_today` e `routine_completed`.
- **`journal_entries`**: Diário guiado do livro + campos livres íntimos 100% privados (`gratitude`, `accomplishments`, `improvements`, `commitments`, `daily_synopsis`, `dominant_feeling`, `what_i_did`, `liked_most`, `disliked_most`, `feelings_notes`, `private_diary_text`, `mood_score`, `energy_score`, `pages_read`, `book_title`, `shared_to_feed`).
- **`push_subscriptions`**: Inscrições Web Push por dispositivo (`id`, `user_id`, `endpoint` único, `p256dh`, `auth`, `timezone_offset_minutes`, `last_sent_date`, `created_at`, `updated_at`), com índice `idx_push_subs_user` e RLS estrita de proprietário.

### Tabelas Comunitárias & Gamificação
- **`profiles`**: Perfil público opt-in (`xp`, `streak`, `best_streak`, `total_completed_days`, `total_pages_read`, `total_journal_entries`, `avatar_config`, `preferences`, `share_achievements`).
- **`user_medals`**: 8 medalhas desbloqueadas (`FIRST_DAWN`, `NO_SNOOZE`, `PHASE_1_10D`, `PHASE_2_20D`, `UNSTOPPABLE_30D`, `READER_100P`, `SCRIBE_7`, `TRIBE_MENTOR`).
- **`community_posts` & `post_likes`**: Feed com deduplicação de curtidas `(post_id, user_id)` e trigger automático `trg_post_likes_count`.
- **`accountability_groups` & `group_members`**: Grupos matinais pré-semeados com UUIDs determinísticos (`00000000-0000-4000-a000-000000000001..0003`).

---

## 5. UX/UI Design System, PWA & Experiência Mobile-First

1. **Estética Editorial Adulta & Temas Personalizáveis (`src/index.css`, `src/utils/themes.ts`)**:
   - Tipografia: `Bricolage Grotesque` (display), `Plus Jakarta Sans` (leitura/formulários) e `JetBrains Mono` (`tabular-nums` para cronômetros, XP e métricas).
   - 4 Temas (*Aurora Noturna*, *Obsidiana Foco*, *Alvorada Clara*, *Sândalo Mineral*) + 4 Cores de Destaque (*Âmbar Solar*, *Esmeralda Vital*, *Cobalto Foco*, *Terracota Brasa*) com contraste WCAG AA.
   - Fundo atmosférico animado (`AtmosphereBackground.tsx`) com gradientes volumétricos e partículas em `<canvas>` respeitando `prefers-reduced-motion`.
2. **Estúdio Visual de Avatar Fofo 2D/3D (`Avatar2D3D.tsx`, `AvatarBuilderStudio.tsx`, `src/utils/avatarCatalog.ts`)**:
   - **Catálogo completo e estilo fofo**: 6 formatos de rosto, 8 olhos + 8 cores de íris, 6 sobrancelhas, 6 narizes, 6 orelhas, 8 bocas, 8 linhas de expressão/bochechas (rubor, sardas, covinhas, brilho kawaii, etc.), 14 cabelos (com filtro *Todos / Fem / Masc* + 12 cores), 7 barbas/bigodes, 6 biotipos, 10 roupas + cores independentes de blusa e calça, 7 sapatos + cores, 15 acessórios principais + 10 acessórios combináveis (femininos e masculinos) com paleta de cores independente para cada acessório, 6 auras e ajuste contínuo de **Tamanho do Avatar** (`82%` a `118%`) ancorado nos pés.
   - **Quadros visuais sem dropdowns (`VisualPartTile`)**: Cada categoria exibe miniaturas SVG ampliadas e focadas na parte selecionada (`focusPart`: rosto, olhos, nariz, orelhas, boca, expressão, cabelo, barba, roupa, sapatos, acessórios, corpo) já na paleta atual do personagem, além do botão *"Surpresa Fofa"* e alternância de pose *Padrão / Vitória*.
   - **Onboarding Obrigatório Pós-Cadastro (`avatarSetupDone: false`)**: Ao criar uma conta em `POST /api/auth/register`, o servidor inicializa `preferences.avatarSetupDone = false` e `App.tsx` encaminha o novo usuário diretamente para o **Estúdio de Criação de Avatar** antes de liberar a Arena Matinal pela primeira vez.
3. **Arquitetura Mobile-First, Rodapé Fixo & PWA (`PWAControls.tsx`, `usePWAInstall.ts`, `useOnlineStatus.ts`)**:
   - Barra inferior fixa (`mobile-bottom-dock` com `env(safe-area-inset-bottom)`), *bottom-sheets* em celulares, proteção contra overflow horizontal e `touch-action: manipulation`.
   - **Botão de Instalação Inteligente (`PWAInstallButton`)**: Captura `beforeinstallprompt` em Android/Desktop Chrome/Edge e exibe guia passo a passo nativo no Safari iOS (*Compartilhar → Adicionar à Tela de Início*).
   - **Indicador Offline (`OfflineIndicator`)**: Detecta queda de conexão (`navigator.onLine`) e avisa o usuário enquanto o Workbox serve a casca do app em cache.
4. **Arena Inicial Estilo Jogo (`MorningGameArena.tsx`)**:
   - **Topo limpo e centralizado**: saudação personalizada (`Sua Escalada Matinal, <Nome>!`) e intenção diária extraída das afirmações do usuário.
   - **Escalada centralizada sem barra de rolagem (`no-scrollbar`)**: mapa ascendente arrastável por toque no celular ou arraste com o mouse no desktop (`PointerEvent`), equipado no canto superior direito com um **botão compacto de filtro** para alternar **Dia**, **Semana atual** ou **Mês atual**, **Completa** ou **6 Minutos**, ocultar etapas concluídas e centralizar no avatar.
   - **Controles e métricas reais abaixo da escalada**: botão principal **Concluir Etapa** e botão menor **Iniciar Guia Matinal**, seguidos da linha real de progresso (`Fase · Nível · Ofensiva · XP`) e, abaixo dela, os cartões de acesso rápido (*Diário Pessoal*, *Tarefas Diárias*, *NMA*, *Lembrete & Coach*, *Avanço 14 Dias*, *Desafio 30 Dias* e *Leitura & Metas*).

---

## 6. Módulos, Regras de Domínio & Endpoints da API

### Domínio Puro Testado Unitariamente
- **`src/utils/miracleRules.ts`** (`src/utils/miracleRules.test.ts`):
  - `computeLevelFromXp`, `getChallengePhase`, `calculateNmaScore`, `evaluateContextualReminder`, `shouldFireScheduledReminder`, `buildMilestoneMotivationalAlert`, `evaluateUnlockedMedals`, `buildConsistencySeries`, `buildShareableAchievements`, `deterministicAchievementUuid`, `computeAscendingTimelinePoints`, `getCurrentWeekDates`, `getCurrentMonthDates`, `buildHorizonTimelineSeries`.
- **`src/utils/avatarCatalog.ts`** (`src/utils/miracleRules.test.ts`):
  - Catálogos completos de traços/roupas/acessórios/sapatos e paletas, `clampAvatarScale`, `mapExpressionToMouth`, `normalizeAvatarConfig` (compatibilidade retroativa) e `randomizeAvatarConfig`.
- **`src/server/serverUtils.ts`** (`src/server/serverUtils.test.ts`):
  - `isValidUuid`, `buildDailyLogSupabasePayload`, `computeLocalTimeAtOffset`, `createRateLimiter`.

### Endpoints Principais (`server.ts`)
- **Infraestrutura & Auth**: `GET /api/health`, `GET /api/auth/session`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`.
- **Workspace & Histórico**: `GET /api/workspace`, `GET /api/history/range`, `PATCH /api/profile`.
- **Rotina, Metas, Afirmações & Diário**: CRUD `/api/tasks`, `/api/goals`, `/api/affirmations`, `POST /api/daily-logs/toggle-task`, `POST /api/daily-logs/wake-step`, `POST /api/journal`.
- **Comunidade & Paginação**: `GET /api/community/feed`, `POST /api/community/posts`, `POST /api/community/posts/:id/like`, `POST /api/community/groups/:id/join`, `GET /api/users/:id/public`.
- **Web Push (VAPID)**: `GET /api/push/vapid-public-key`, `POST /api/push/subscribe`, `DELETE /api/push/subscribe`, `POST /api/push/test`.
- **LGPD & Conta**: `GET /api/account/export`, `DELETE /api/account`.

---

## 7. Como Implantar em Produção (Render + Supabase)

1. **Banco de Dados no Supabase**:
   - Execute o conteúdo completo de `supabase/schema.sql` no SQL Editor do Supabase (o script é idempotente: se você já executou antes da Fase 3, basta rodar o bloco incremental da tabela `public.push_subscriptions`).
   - Verifique em *Database → Replication* que `supabase_realtime` inclui as 10 tabelas listadas na seção 3.
2. **Gerar Chaves VAPID (Opcional — recomendável fixar no Render)**:
   - Execute localmente: `npx web-push generate-vapid-keys`
   - Caso omitidas em ambiente local, o backend gera e persiste automaticamente um par VAPID em `app_settings` no SQLite; em produção no Render (disco efêmero), **configure `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` nas Environment Variables** para manter inscrições válidas após deploys.
3. **Configurar Serviço no Render (`render.yaml`)**:
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start` (`node dist-server/server.mjs`)
   - Variáveis de ambiente obrigatórias/recomendadas:
     - `NODE_ENV=production`
     - `PORT=3000`
     - `AUTH_SECRET` (gerado automaticamente pelo Blueprint)
     - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
     - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (ex.: `mailto:suporte@auroranivel10.app`)
4. **Checklist de Verificação Antes do Deploy**:
   - Testes unitários: `npx tsx --test src/utils/miracleRules.test.ts src/server/serverUtils.test.ts`
   - Checagem de tipos & build completo: `npm run lint && npm run build`
   - Smoke-test de produção: `NODE_ENV=production PORT=3100 npm start` e validar `GET /api/health` e `GET /api/push/vapid-public-key`.
