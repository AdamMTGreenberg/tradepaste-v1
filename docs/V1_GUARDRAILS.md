# TradePaste V1 Guardrails

## Prime Directive

TradePaste exists to turn opinions into executable actions with the fewest possible steps — without becoming a broker, custodian, or copy-trading system.

## V1 Scope (Locked)

### ✅ V1 Includes
- Crypto spot execution
- DEX swaps (Solana via Jupiter, Base via 0x)
- Structured trade creation (no free-text parsing)
- Authenticated, executable orders
- Shareable execution links (`/t/:slug`)
- Manual review before execution (MANDATORY)
- "Degen Mode" UX toggle (friction only, never bypass review)

### ❌ V1 Explicitly Excludes
- **Equities** (regulatory concerns)
- **Options trading**
- **Auto-copy / mirroring**
- **Smart sizing / volatility-based sizing**
- **Performance leaderboards**
- **P/L tracking / win rates**
- **Background triggers / polling**
- **Portfolio awareness**
- **Prediction markets** (V2 only)
- **Social features** (likes, follows, feeds)

These exclusions are **intentional and strategic**.

## Supported Venues (V1)

### Centralized Exchanges (CEX)
Execution via API (OAuth preferred, API keys allowed)

| Exchange | Spot | Perps | Notes |
|----------|------|-------|-------|
| Binance | ✅ | ❌ (US blocked) | Spot only in V1 |
| Kraken | ✅ | ❌ | Spot only |
| Coinbase | ✅ | ❌ | Advanced Trade API |

### Decentralized Exchanges (DEX)

| Chain | Protocol | Wallets |
|-------|----------|---------|
| Solana | Jupiter v6 Swap API | Phantom, Solflare |
| Base (EVM) | 0x Swap API | WalletConnect |

**Ethereum mainnet = post-V1**

## Non-Negotiable Requirements

### 1. Mandatory Review Step
Every execution MUST go through a review screen where the user confirms:
- Venue
- Side (buy/sell)
- Size (editable)
- Slippage / fees
- Risk warning

**No exceptions. Degen mode may reduce warnings but NEVER bypasses review.**

### 2. No Automation
- No auto-copy
- No background execution
- No trades on link open
- No one-click execute without review

### 3. No Performance Tracking
- No P/L calculations
- No return tracking
- No win rates
- No leaderboards

### 4. Language Safety
Block these words in creator notes:
- guarantee
- sure thing
- risk-free
- you should
- easy money

## Definition of Done (V1)

V1 is complete when:
1. A user can create a crypto trade intent
2. Share a TradePaste link
3. Another user clicks it
4. Authenticates (OAuth/API key/wallet)
5. Reviews the trade (mandatory)
6. Executes a real trade on:
   - Binance OR Kraken OR Coinbase (stubbed initially)
   - OR via Solana/Base DEX (real execution)
7. With no auto-copy
8. No portfolio awareness
9. No P/L tracking

## Questions to Revisit Later (Not V1)
- Revenue model (creator subs vs execution fees)
- Token safety scoring
- Cross-chain swaps
- Social discovery feeds
- Execution batching
- Broker partnerships
- Equities support (regulatory review required)
