# TradePaste V1 - Crypto-First Executable Intent Platform

## Overview

TradePaste is an **executable trade intent platform** that turns opinions into executable actions with the fewest possible steps. Users create structured trade intents, share them via links, and followers can execute with mandatory review — without TradePaste becoming a broker, custodian, or copy-trading system.

**Core Value Proposition**: Unified execution layer for crypto trades. Faster than Discord, clearer than screenshots, realer than signals, safer than copy trading.

**Domain**: TradePaste.com

## User Preferences

Preferred communication style: Simple, everyday language.

## V1 Scope (Locked)

### ✅ Includes
- Crypto spot execution (CEX: Binance, Kraken, Coinbase)
- DEX swaps (Solana via Jupiter, Base via 0x)
- Structured trade creation (no free-text parsing)
- Authenticated, executable orders
- Shareable execution links (`/t/:slug`)
- **Mandatory review before execution**
- "Degen Mode" UX toggle (friction only, never bypass review)

### ❌ Excludes (Intentional)
- Equities (regulatory concerns)
- Auto-copy / mirroring
- Smart sizing / volatility sizing
- Performance leaderboards / P/L tracking
- Background triggers / polling
- Portfolio awareness
- Prediction markets (V2)

See `docs/V1_GUARDRAILS.md` for complete scope boundaries.

## System Architecture

### Dual Backend Architecture

**Primary Backend**: FastAPI (Python) - Execution layer
- Location: `python_backend/`
- Handles: Intent creation, execution, venue integrations
- API: RESTful at `/api/*`
- Runs on port 8000

**Legacy Backend**: Express.js (Node.js) - Optional BFF proxy
- Location: `server/`
- May be phased out as FastAPI stabilizes
- Currently handles auth session management

### Frontend Architecture

**Framework**: React with TypeScript, Vite bundler

**Routing**: Wouter for lightweight client-side routing
- `/` - Landing page
- `/create` - Trade intent composer
- `/t/:slug` - Public trade link (view + execute)
- `/dashboard` - User dashboard (connections, defaults)
- `/settings` - User preferences (degen mode, sizing)

**State Management**: TanStack Query for server state

**UI Components**: Radix UI + shadcn/ui with Tailwind CSS

**Wallet Integration**:
- Solana: Phantom, Solflare adapters
- EVM: WalletConnect (mobile-first)

### Core Data Model

**ExecutableIntent** - Canonical internal representation (platform moat)
```
ExecutableIntent {
  intent_id: UUID
  intent_type: SPOT | PERP | SWAP | PREDICTION
  venue: BINANCE | KRAKEN | COINBASE | JUPITER | ZEROX
  instrument_id: string (e.g., "BTC/USDT", "SOL/USDC")
  side: BUY | SELL
  size_type: NOTIONAL | UNITS
  size_value: decimal
  price_type: MARKET | LIMIT | FIXED
  price_value?: decimal
  chain_context?: { chain_family, chain_id }
  risk_flags: { degen_mode, high_slippage }
  metadata: json
  disclosures_version: string
  slug: string (for sharing)
  created_at: timestamp
}
```

**All trade intents compile into ExecutableIntent. No alternate schemas.**

### Venue Integrations

**CEX (Stubbed - OAuth/API keys)**
| Venue | Status | Auth | Notes |
|-------|--------|------|-------|
| Binance | Stubbed | OAuth/API key | Spot only; perps US-blocked |
| Kraken | Stubbed | OAuth | Spot |
| Coinbase | Stubbed | OAuth | Advanced Trade API |

**DEX (Real execution path)**
| Venue | Status | Wallet | Chain |
|-------|--------|--------|-------|
| Jupiter | Active | Phantom/Solflare | Solana |
| 0x | Active | WalletConnect | Base (EVM) |

### Authentication

**User Auth**: Email/password with session management

**CEX Auth**: OAuth flow (stubbed) or API key vault (encrypted)

**DEX Auth**: Wallet signature verification (Solana/EVM)

### Execution Flow (Critical)

1. **Link Open** - Render intent, show venue + asset, risk warnings
2. **Authentication** - OAuth/API key/wallet connect
3. **Review Screen** - **MANDATORY** - User must confirm:
   - Venue
   - Side (buy/sell)
   - Size (editable)
   - Slippage / fees
   - Risk warning
4. **Execute** - CEX: submit order | DEX: build tx → wallet signs
5. **Confirmation** - Order ID / Tx hash + explorer link

**Degen Mode**: Reduces warnings but **NEVER bypasses review screen**.

### Database

**PostgreSQL** via Neon serverless with Drizzle ORM (existing schema)

**Key Tables**:
- `users` - User accounts
- `executable_intents` - Trade intents (new)
- `venue_connections` - OAuth/API key/wallet connections
- `execution_events` - Observability logging

### Observability (Minimal but Required)

**Track**:
- Link opens
- Execution attempts
- Execution success/failure
- Venue error codes

**Do NOT track**:
- Returns / P/L
- Win rates
- Leaderboards

### Compliance Guardrails

**Blocked words in creator notes**:
- guarantee
- sure thing
- risk-free
- easy money
- you should

**Disclosures required at**: creation, execution, confirmation

## 10 Onboarding Flows (All Implemented)

1. ✅ First-time signup/login - Email/password auth at /auth
2. ✅ Connect first CEX (Binance - stubbed) - CEX stubs in server/cex.ts
3. ✅ Connect first DEX wallet (Phantom/Solflare) - Solana wallet adapter integrated
4. ✅ Create first trade intent (structured-only) - /create-intent page
5. ✅ Share a TradePaste link - Copy link button after creation
6. ✅ Execute shared link (review → confirm → execute) - /t/:slug/review flow
7. ✅ Set default sizing preferences - Settings page per-venue sizing
8. ✅ Toggle degen mode - Settings page with confirmation dialog
9. ✅ Region-gated execution (Binance perps blocked for US) - validateRegionAccess
10. ✅ Failure recovery (slippage fail → increase → succeed) - Error recovery UX with auto slippage increase

## V1 Implementation Status

### Core Features (Completed)
- ExecutableIntent model with PostgreSQL persistence
- Share link generation (/t/:slug) with slug-based routing
- Structured trade creation form (no free-text parsing)
- Mandatory review screen (backend enforced via reviewAcknowledged)
- Degen Mode (UX friction only, never bypasses review)
- Per-venue default sizing with type matching
- Region gating for Binance perps (US blocked)
- Error recovery with categorized hints and retry options

### DEX Integrations (Real Execution)
- Jupiter v6 (Solana): Quote, swap tx build, wallet sign via Phantom/Solflare
- 0x API v2 (Base): Quote with permit2, wallet sign via WalletConnect/injected

### CEX Integrations (Stubbed)
- Binance, Kraken, Coinbase: Order interfaces ready for credential cutover
- Region validation, order schemas, execution stubs in place

### Event Logging
- link_open, review_started, execution_attempt, execution_success, execution_failure
- Error codes included (REGION_BLOCKED, SLIPPAGE_EXCEEDED, etc.)

## Tech Stack

### Frontend
- React 18 + TypeScript
- Vite bundler
- Wouter routing
- TanStack Query
- Radix UI + shadcn/ui
- Tailwind CSS

### Backend (FastAPI)
- FastAPI + Pydantic
- PostgreSQL + SQLAlchemy
- httpx for API calls
- Solana SDK (solana-py)
- Web3.py for EVM

### Backend (Express - Legacy)
- Express.js + TypeScript
- Drizzle ORM
- Passport.js auth

## File Structure

```
/
├── client/                 # React frontend
│   └── src/
│       ├── components/     # UI components
│       ├── pages/          # Route pages
│       └── lib/            # Utilities
├── python_backend/         # FastAPI backend (primary)
│   └── app/
│       ├── models/         # Pydantic models
│       ├── routers/        # API routes
│       ├── integrations/   # Venue integrations
│       │   ├── cex/        # Binance, Kraken, Coinbase
│       │   └── dex/        # Jupiter, 0x
│       └── services/       # Business logic
├── server/                 # Express backend (legacy)
├── shared/                 # Shared types
├── docs/                   # Documentation
│   ├── V1_GUARDRAILS.md   # Scope boundaries
│   └── PR_REVIEW_RULES.md # Code review rules
└── attached_assets/        # Spec documents
```

## Running the Project

**Frontend**: `npm run dev` (Vite dev server on port 5000)

**FastAPI Backend**: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`

## Key Invariants

1. **All executions go through review screen** - No exceptions
2. **ExecutableIntent is the only trade schema** - No alternates
3. **No P/L or performance tracking** - Not in V1
4. **Degen mode = UX friction only** - Never bypass review
5. **Region gating enforced** - Binance perps blocked for US

## Next Steps

See task list for implementation progress on:
- Core infrastructure
- DEX execution (Jupiter/0x)
- CEX stubs
- 10 onboarding flows
