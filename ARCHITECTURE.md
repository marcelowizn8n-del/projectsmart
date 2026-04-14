# VPS Panel - Single Pane of Glass

## Estrutura de Diretorios

```
vps-panel/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout (providers, sidebar)
│   │   ├── page.tsx                  # Dashboard principal
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── setup-2fa/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx            # Layout com sidebar + topbar
│   │   │   ├── projects/
│   │   │   │   ├── page.tsx          # Lista de projetos
│   │   │   │   └── [id]/
│   │   │   │       ├── page.tsx      # Detalhe do projeto
│   │   │   │       ├── kanban/page.tsx
│   │   │   │       └── applications/page.tsx
│   │   │   ├── nodes/
│   │   │   │   ├── page.tsx          # Lista de VPS nodes
│   │   │   │   └── [id]/
│   │   │   │       ├── page.tsx      # Detalhe do node (containers, metricas)
│   │   │   │       └── containers/page.tsx
│   │   │   ├── kanban/page.tsx       # Kanban global (todos projetos)
│   │   │   ├── metrics/page.tsx      # Dashboard de metricas agregadas
│   │   │   ├── domains/page.tsx      # Governanca de dominios (SSL/DNS)
│   │   │   ├── security/page.tsx     # Logs de auditoria + alertas
│   │   │   └── settings/page.tsx
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── projects/route.ts
│   │       ├── nodes/
│   │       │   ├── route.ts
│   │       │   └── [id]/
│   │       │       ├── containers/route.ts
│   │       │       └── health/route.ts
│   │       ├── kanban/
│   │       │   ├── route.ts          # CRUD de tasks
│   │       │   └── reorder/route.ts  # Persistir drag-and-drop
│   │       ├── metrics/
│   │       │   ├── prometheus/route.ts
│   │       │   └── loki/route.ts
│   │       ├── domains/
│   │       │   ├── ssl-check/route.ts
│   │       │   └── dns-audit/route.ts
│   │       ├── webhooks/
│   │       │   └── error-tracking/route.ts  # Recebe payloads GlitchTip/Bugsink
│   │       └── detect-stack/route.ts
│   │
│   ├── components/
│   │   ├── ui/                       # Shadcn UI components
│   │   ├── layout/
│   │   │   ├── sidebar.tsx
│   │   │   ├── topbar.tsx
│   │   │   └── breadcrumb.tsx
│   │   ├── kanban/
│   │   │   ├── board.tsx             # Container principal (dnd-kit DndContext)
│   │   │   ├── column.tsx            # SortableContext por coluna
│   │   │   ├── card.tsx              # Draggable card
│   │   │   └── card-detail-modal.tsx
│   │   ├── metrics/
│   │   │   ├── cpu-chart.tsx         # ECharts time series
│   │   │   ├── ram-chart.tsx
│   │   │   ├── disk-chart.tsx
│   │   │   └── uptime-badge.tsx
│   │   ├── nodes/
│   │   │   ├── node-card.tsx
│   │   │   └── container-list.tsx
│   │   ├── domains/
│   │   │   ├── ssl-status-card.tsx
│   │   │   └── dns-audit-table.tsx
│   │   └── security/
│   │       ├── audit-log-table.tsx
│   │       └── two-factor-setup.tsx
│   │
│   ├── lib/
│   │   ├── db.ts                     # Drizzle ORM client
│   │   ├── ssh.ts                    # SSH connection pool (ssh2)
│   │   ├── docker.ts                 # Docker API over SSH
│   │   ├── prometheus.ts             # PromQL query client
│   │   ├── loki.ts                   # LogQL query client
│   │   ├── ssl-checker.ts            # TLS handshake + cert parsing
│   │   ├── dns-auditor.ts            # MX, SPF, DKIM, DMARC validation
│   │   ├── stack-detector.ts         # HTTP headers + HTML fingerprinting
│   │   ├── auth.ts                   # NextAuth config + 2FA (TOTP)
│   │   └── websocket.ts             # WS server para real-time updates
│   │
│   ├── workers/                      # Background jobs (cron-like)
│   │   ├── ssl-monitor.ts            # Verifica SSL a cada 6h
│   │   ├── dns-monitor.ts            # Audita DNS a cada 12h
│   │   ├── health-collector.ts       # Coleta metricas dos nodes a cada 60s
│   │   └── scheduler.ts             # Orquestrador de workers
│   │
│   └── types/
│       └── index.ts                  # TypeScript types centralizados
│
├── drizzle/
│   ├── schema.ts                     # Schema do banco (fonte da verdade)
│   └── migrations/                   # Migrations auto-geradas
│
├── docker-compose.yml                # PostgreSQL + Redis (dev)
├── .env.example
├── drizzle.config.ts
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

## Decisoes Arquiteturais

### Control Plane vs Worker Nodes
- **Control Plane** (este app): UI + DB + orquestracao. Roda em 1 VPS dedicado.
- **Worker Nodes**: VPS remotos. Sem agente instalado. Comunicacao via SSH + Docker API.
- Modelo "agentless": zero software customizado nos workers, apenas sshd + Docker.

### Comunicacao SSH
- Autenticacao exclusiva por chaves Ed25519 (preferencial) ou RSA 4096.
- Sem password auth. Sem agent forwarding.
- Connection pooling via `ssh2` para evitar overhead de handshake.

### Real-time
- WebSocket para push de metricas e atualizacoes do Kanban.
- Fallback para SSE em ambientes com proxy restritivo.

### Seguranca (Zero Trust)
- NextAuth.js com 2FA obrigatorio (TOTP via authenticator app).
- Session tokens com rotacao automatica.
- Audit log para todas acoes criticas (create/update/delete).
- Rate limiting em todas as API routes.
