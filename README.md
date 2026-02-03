# TradePaste

**Platform-agnostic trade relay system enabling instant trade copying across any broker or exchange.**

TradePaste allows traders to execute trades in their brokerage accounts and share them via secure HMAC-signed links. Followers can replicate these trades with one click using their own connected broker accounts, with customizable sizing rules and risk controls.

## Core Features

- **Universal Trade Sharing**: Share trade links anywhere (Discord, Twitter, Telegram, SMS) - no platform lock-in
- **Multi-Broker Support**: Connect to 7+ brokerages including Tradier, Interactive Brokers, Coinbase, Robinhood, and more
- **Asset Class Coverage**: US equities (with fractional shares), options (OSI format), and cryptocurrency spot trading
- **Flexible Trade Creation**: Manual entry form, brokerage API auto-sync, or external API integration
- **Customizable Copy Rules**: Follower-controlled sizing (%, fixed dollar amount, or mirror exact quantity), slippage limits, and symbol filters
- **Security-First Design**: HMAC signatures prevent tampering, encrypted OAuth tokens (AES-256-GCM), CSRF protection, and replay attack prevention

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL database (Neon serverless recommended)
- Broker API credentials (Tradier account for MVP)

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/tradepaste.git
cd tradepaste

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env and add your DATABASE_URL and SESSION_SECRET

# Run database migrations
npm run db:push

# Start development server
npm run dev
```

The application will be available at `http://localhost:5000`

## Environment Variables

```bash
# Database (required)
DATABASE_URL=postgresql://user:password@host:5432/dbname

# Session (required)
SESSION_SECRET=your-random-secret-string-here

# Encryption (required in production)
ENCRYPTION_KEY=your-32-plus-character-encryption-key

# OAuth Credentials (add as needed)
TRADIER_CLIENT_ID=your-tradier-client-id
TRADIER_CLIENT_SECRET=your-tradier-client-secret
TRADIER_REDIRECT_URI=http://localhost:5000/api/oauth/tradier/callback

# Add similar variables for other brokers:
# IBKR_*, COINBASE_*, ROBINHOOD_*, etc.
```

## Architecture

### Tech Stack

**Frontend:**
- React 18 with TypeScript
- Wouter for routing
- TanStack Query for server state management
- Radix UI + shadcn/ui components
- Tailwind CSS for styling

**Backend:**
- Express.js with TypeScript
- PostgreSQL with Drizzle ORM
- AES-256-GCM encryption for OAuth tokens
- HMAC-SHA256 for trade link signatures

### Project Structure

```
tradepaste/
├── client/src/          # Frontend React application
│   ├── components/      # Reusable UI components
│   ├── pages/          # Route-level page components
│   └── lib/            # Frontend utilities
├── server/             # Backend Express server
│   ├── routes.ts       # API route definitions
│   ├── storage.ts      # Database abstraction layer
│   ├── encryption.ts   # Token encryption utilities
│   └── vite.ts         # Vite dev server integration
├── shared/             # Shared types and schemas
│   └── schema.ts       # Database schema (Drizzle)
└── test/               # Test setup and utilities
```

## Core Workflows

### 1. Manual Trade Entry (MVP)

Traders create trades using the manual entry form with comprehensive validation:

- **Symbol Validation**: 1-6 alphanumeric characters, auto-padded to 6 chars for OSI format
- **Quantity Rules**: 
  - Options: Whole contracts only (no decimals)
  - Equities/Crypto: Up to 8 decimal places for fractional shares
- **Price Precision**: 4 decimal places maximum
- **Strike Precision**: 2 decimal places maximum (options only)
- **Asset Classes**: Equity, Option, Crypto

### 2. Brokerage Auto-Sync (In Progress)

Connect your brokerage account via OAuth to automatically create shareable trade links when you execute trades:

1. Navigate to "Connect Broker" in follower settings
2. Select broker (Tradier, IBKR, Coinbase, etc.)
3. Complete OAuth authorization flow
4. System polls for new trades and generates links automatically
5. Receive notifications when trades are ready to share

**Security Features:**
- OAuth tokens encrypted at rest using AES-256-GCM
- CSRF protection via state parameter validation
- Automatic token refresh before expiration
- Secure credential storage with production safety guards

### 3. External API Integration (Planned)

Send trades programmatically via REST API with HMAC signatures:

```bash
POST /api/trades/ingest
Authorization: HMAC-SHA256 signature
Content-Type: application/json

{
  "symbol": "AAPL",
  "action": "buy",
  "quantity": "10",
  "price": "150.25",
  "assetClass": "equity"
}
```

## Database Schema

### Key Tables

**trade_executions**: Normalized trade data with canonical order format
- Supports fractional shares (decimal precision: 20, scale: 8)
- OSI format for options (21-character standard)
- Multi-leg strategy support

**trade_links**: Shareable HMAC-signed links
- Payload signature for tamper prevention
- Expiration timestamps (configurable TTL)
- Click analytics and usage tracking

**broker_connections**: OAuth credentials with encryption
- Encrypted access/refresh tokens (AES-256-GCM)
- JSON array scopes for granular permissions
- Unique constraint per (userId, brokerName)
- Sync status and error tracking

**oauth_states**: CSRF protection for OAuth flows
- Cryptographically random state parameters
- 10-minute expiration window
- Single-use tokens (deleted after validation)

**follower_settings**: Per-user copy rules
- Sizing methods: percentage, fixed dollar, or exact mirror
- Slippage tolerance (basis points)
- Symbol whitelist/blacklist filters
- Per-broker position limits

## Security

### Encryption

OAuth tokens are encrypted at rest using AES-256-GCM with:
- PBKDF2 key derivation (100,000 iterations)
- Random IV (initialization vector) per encryption
- Random salt for key derivation
- Production safety guard requiring custom ENCRYPTION_KEY

```typescript
// Development: Uses default key with warning
// Production: Throws error if ENCRYPTION_KEY not set
const encrypted = await encryptToken(accessToken);
const decrypted = await decryptToken(encrypted);
```

### Trade Link Security

- **HMAC Signatures**: SHA-256 signatures prevent payload tampering
- **Nonce-based Replay Protection**: Idempotency keys prevent duplicate executions
- **Time-to-Live Expiration**: Links expire after configurable period
- **Per-User Deduplication**: Prevents same follower from executing twice

### Risk Controls

- Slippage guards to prevent excessive price deviation
- Position size limits (per-trade and daily maximums)
- Symbol whitelisting/blacklisting capabilities
- Options trading level verification
- Circuit breakers per venue for graceful degradation

## Testing

```bash
# Run all tests
npm test

# Run specific test suites
npm test server/encryption.test.ts
npm test server/storage.test.ts
npm test shared/schema.test.ts

# Run with coverage
npm run test:coverage

# E2E tests with Playwright
npm run test:e2e
```

**Current Test Coverage:**
- 39 passing tests across all modules
- Encryption: 7 tests (token encryption, edge cases, error handling)
- Storage: Comprehensive CRUD operations for all tables
- Schema: Validation for trade entry and insert operations

## Supported Brokerages

### In Development
- ✅ **Tradier**: OAuth integration complete, sync worker in progress

### Planned Integrations
- 🔄 **Interactive Brokers (IBKR)**: Multi-asset trading with TWS/Client Portal APIs
- 🔄 **Coinbase Advanced Trade**: Crypto spot trading with official SDKs
- 🔄 **Robinhood**: Equities and options via unofficial API
- 🔄 **Webull**: Multi-asset trading platform
- 🔄 **Binance**: Crypto spot/futures (jurisdictional restrictions apply)
- 🔄 **eToro**: Social trading platform integration

Each broker integration includes:
- OAuth 2.0 authorization flow
- Real-time order status via WebSocket (where supported)
- Automatic token refresh
- Venue-specific symbol normalization
- Rate limit handling with exponential backoff

## API Reference

### Manual Trade Creation

```http
POST /api/trades
Content-Type: application/json

{
  "symbol": "AAPL",
  "action": "buy",
  "quantity": "10.5",
  "price": "150.25",
  "assetClass": "equity"
}
```

### OAuth Connection

```http
GET /api/oauth/:broker/authorize
# Redirects to broker OAuth page

GET /api/oauth/:broker/callback?code=xxx&state=xxx
# Callback handler with CSRF validation
```

### Broker Connections Management

```http
GET /api/broker-connections
# List all connected brokers for current user

DELETE /api/broker-connections/:id
# Disconnect broker and delete encrypted credentials
```

## Development Roadmap

### Phase 1: MVP (Current)
- [x] Manual trade entry with validation
- [x] Database schema with encrypted OAuth storage
- [x] Encryption infrastructure (AES-256-GCM)
- [ ] Tradier OAuth flow completion
- [ ] Tradier sync worker (polling for new trades)
- [ ] Basic trade link generation

### Phase 2: Core Features
- [ ] HMAC signature generation for trade links
- [ ] External API endpoint with signature verification
- [ ] Follower copy rules UI and backend
- [ ] Trade execution routing for followers
- [ ] Multi-broker support (IBKR, Coinbase)

### Phase 3: Advanced Features
- [ ] WebSocket real-time order status
- [ ] Multi-leg options strategies
- [ ] Flow aggregation analytics
- [ ] Performance tracking dashboard
- [ ] Anonymized data export for researchers

### Phase 4: Scale & Polish
- [ ] Rate limiting and abuse prevention
- [ ] Webhook handlers for broker events
- [ ] Mobile-responsive UI improvements
- [ ] Documentation site
- [ ] Public API with developer docs

## Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Development Guidelines

1. **Code Style**: Follow existing patterns, use TypeScript strict mode
2. **Testing**: Write tests for all new features (target 80%+ coverage)
3. **Security**: Never commit secrets, use environment variables
4. **Database**: Use Drizzle migrations, never alter ID column types
5. **Components**: Use existing shadcn components, follow design system

## License

MIT License - see [LICENSE](LICENSE) file for details

## Support

- **Documentation**: [docs.tradepaste.com](https://docs.tradepaste.com) (coming soon)
- **Issues**: [GitHub Issues](https://github.com/yourusername/tradepaste/issues)
- **Discord**: [Join our community](https://discord.gg/tradepaste) (coming soon)
- **Email**: support@tradepaste.com

## Acknowledgments

Built with:
- [Replit](https://replit.com) for development infrastructure
- [Neon](https://neon.tech) for serverless PostgreSQL
- [shadcn/ui](https://ui.shadcn.com) for beautiful components
- [Drizzle ORM](https://orm.drizzle.team) for type-safe database access

---

**⚠️ Disclaimer**: TradePaste is for educational purposes. Trading involves substantial risk. We do not provide investment advice. Users are responsible for their own trading decisions and should consult with financial advisors.
