import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, integer, decimal, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  lastLogin: timestamp("last_login"),
  failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
  lockoutUntil: timestamp("lockout_until"),
  accountStatus: text("account_status").notNull().default('active'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  emailVerified: true,
  lastLogin: true,
  failedLoginAttempts: true,
  lockoutUntil: true,
  accountStatus: true,
}).extend({
  email: z.string()
    .email('Invalid email address')
    .transform(email => email.toLowerCase().trim()),
  passwordHash: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
});

export const signupSchema = z.object({
  email: z.string()
    .email('Invalid email address')
    .transform(email => email.toLowerCase().trim()),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password exceeds maximum length'),
});

export const loginSchema = z.object({
  email: z.string()
    .email('Invalid email address')
    .transform(email => email.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(72),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type User = typeof users.$inferSelect;

// Trade executions from brokerages
export const tradeExecutions = pgTable("trade_executions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  symbol: text("symbol").notNull(),
  assetClass: text("asset_class").notNull(), // 'equity', 'options', 'crypto'
  action: text("action").notNull(), // 'BTO', 'STC', 'BUY', 'SELL'
  quantity: decimal("quantity", { precision: 20, scale: 8 }).notNull(), // Supports fractional shares and crypto (up to 8 decimals)
  price: decimal("price", { precision: 10, scale: 4 }).notNull(),
  orderType: text("order_type").notNull(), // 'MARKET', 'LIMIT', 'STOP'
  status: text("status").notNull(), // 'FILLED', 'PARTIAL', 'CANCELLED'
  verified: boolean("verified").notNull().default(false), // Verified from actual brokerage
  osiSymbol: text("osi_symbol"), // For options: e.g., "AAPL 250919C00190000"
  optionType: text("option_type"), // 'CALL' or 'PUT'
  strike: decimal("strike", { precision: 10, scale: 2 }),
  expiration: text("expiration"), // YYMMDD format
  legs: jsonb("legs"), // For multi-leg strategies
  greeks: jsonb("greeks"), // { delta, theta, gamma, vega, iv }
});

export const insertTradeExecutionSchema = createInsertSchema(tradeExecutions).omit({
  id: true,
  timestamp: true,
});

export type InsertTradeExecution = z.infer<typeof insertTradeExecutionSchema>;
export type TradeExecution = typeof tradeExecutions.$inferSelect;

// Shareable trade links
export const tradeLinks = pgTable("trade_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  executionId: varchar("execution_id").notNull(),
  userId: varchar("user_id").notNull(),
  hmacSignature: text("hmac_signature").notNull(),
  linkText: text("link_text").notNull(), // Formatted text like "11.21 $GS 850c @ 2.20"
  linkTemplate: text("link_template"), // Template used: "{time} ${symbol} {strike}{type} @ {price}"
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  shareCount: integer("share_count").notNull().default(0),
});

export const insertTradeLinkSchema = createInsertSchema(tradeLinks).omit({
  id: true,
  createdAt: true,
  shareCount: true,
});

export type InsertTradeLink = z.infer<typeof insertTradeLinkSchema>;
export type TradeLink = typeof tradeLinks.$inferSelect;

// Follower settings and copy rules
export const followerSettings = pgTable("follower_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  autoExecute: boolean("auto_execute").notNull().default(false),
  defaultSizingPercent: decimal("default_sizing_percent", { precision: 5, scale: 2 }).default('2.00'),
  perTradeMax: decimal("per_trade_max", { precision: 10, scale: 2 }).default('2500.00'),
  dailyMax: decimal("daily_max", { precision: 10, scale: 2 }).default('7500.00'),
  maxSlippagePercent: decimal("max_slippage_percent", { precision: 5, scale: 2 }).default('1.00'),
  defaultTtlSeconds: integer("default_ttl_seconds").default(300),
  optionsLevel: integer("options_level").default(1), // 1-4
  symbolFilters: text("symbol_filters"), // Comma-separated allowlist
  timeInForce: text("time_in_force").default('DAY'), // 'DAY', 'GTC', 'IOC', 'FOK'
});

export const insertFollowerSettingsSchema = createInsertSchema(followerSettings).omit({
  id: true,
});

export type InsertFollowerSettings = z.infer<typeof insertFollowerSettingsSchema>;
export type FollowerSettings = typeof followerSettings.$inferSelect;

// Broker connections with OAuth credentials
export const brokerConnections = pgTable("broker_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  brokerName: text("broker_name").notNull(), // 'alpaca', 'tradier', 'ibkr', 'coinbase', etc.
  status: text("status").notNull().default('disconnected'), // 'connected', 'disconnected', 'error'
  
  // Test mode / paper trading toggle (per-user, per-connection)
  testMode: boolean("test_mode").notNull().default(true), // true = paper trading, false = live trading
  environment: text("environment").notNull().default('paper'), // 'paper' or 'live' - indicates which API environment tokens are for
  
  // OAuth credentials (encrypted at rest using AES-256-GCM)
  encryptedAccessToken: text("encrypted_access_token"), // Encrypted OAuth access token
  encryptedRefreshToken: text("encrypted_refresh_token"), // Encrypted OAuth refresh token
  tokenExpiresAt: timestamp("token_expires_at"), // When access token expires
  scopes: jsonb("scopes").$type<string[]>(), // OAuth scopes granted as JSON array
  
  // Connection metadata
  accountId: text("account_id"), // Broker-specific account identifier
  accountType: text("account_type"), // 'margin', 'cash', 'crypto', etc.
  connectedAt: timestamp("connected_at"),
  lastSync: timestamp("last_sync"),
  syncEnabled: boolean("sync_enabled").notNull().default(true), // Whether to auto-sync trades
  errorMessage: text("error_message"), // Last error encountered during sync
}, (table) => ({
  // Enforce unique broker connection per user per environment
  uniqueUserBrokerEnv: sql`UNIQUE(user_id, broker_name, environment)`,
}));

export const insertBrokerConnectionSchema = createInsertSchema(brokerConnections).omit({
  id: true,
  connectedAt: true,
  lastSync: true,
});

export type InsertBrokerConnection = z.infer<typeof insertBrokerConnectionSchema>;
export type BrokerConnection = typeof brokerConnections.$inferSelect;

// Strategy Collections (Baskets) - Phase 3
export const strategyCollections = pgTable("strategy_collections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  hmacSignature: text("hmac_signature").notNull(),
  linkText: text("link_text"), // Optional formatted text for the collection
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  shareCount: integer("share_count").notNull().default(0),
  isPublic: boolean("is_public").notNull().default(false), // For social discoverability
});

export const insertStrategyCollectionSchema = createInsertSchema(strategyCollections).omit({
  id: true,
  createdAt: true,
  shareCount: true,
});

export type InsertStrategyCollection = z.infer<typeof insertStrategyCollectionSchema>;
export type StrategyCollection = typeof strategyCollections.$inferSelect;

// Join table for strategy collection items (proper referential integrity)
export const strategyCollectionItems = pgTable("strategy_collection_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  collectionId: varchar("collection_id").notNull(),
  executionId: varchar("execution_id").notNull(),
  orderIndex: integer("order_index").notNull(), // Position within the collection
  weight: decimal("weight", { precision: 5, scale: 2 }), // Optional weight for position sizing
  notes: text("notes"), // Per-trade notes within the collection
});

export const insertStrategyCollectionItemSchema = createInsertSchema(strategyCollectionItems).omit({
  id: true,
});

export type InsertStrategyCollectionItem = z.infer<typeof insertStrategyCollectionItemSchema>;
export type StrategyCollectionItem = typeof strategyCollectionItems.$inferSelect;

// Notifications - Phase 3
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // 'trade_copied', 'execution_completed', 'follower_joined', 'collection_shared'
  title: text("title").notNull(),
  message: text("message").notNull(),
  metadata: jsonb("metadata"), // Additional context (trade ID, user ID, etc.)
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// OAuth state for CSRF protection
export const oauthStates = pgTable("oauth_states", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  state: text("state").notNull().unique(), // Random state parameter
  userId: varchar("user_id").notNull(),
  brokerName: text("broker_name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(), // State expires in 10 minutes
});

export const insertOAuthStateSchema = createInsertSchema(oauthStates).omit({
  id: true,
  createdAt: true,
});

export type InsertOAuthState = z.infer<typeof insertOAuthStateSchema>;
export type OAuthState = typeof oauthStates.$inferSelect;

// ============================================================================
// TRADEPASTE V1 - Crypto-First Executable Intent Platform
// ============================================================================

// ExecutableIntent - The canonical trade intent model (platform moat)
export const executableIntents = pgTable("executable_intents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  creatorId: varchar("creator_id").notNull(), // User who created this intent
  
  // Core intent fields
  intentType: text("intent_type").notNull(), // 'spot', 'perp', 'swap', 'prediction'
  venue: text("venue").notNull(), // 'binance', 'kraken', 'coinbase', 'jupiter', 'zerox'
  instrumentId: text("instrument_id").notNull(), // e.g., "BTC/USDT", "SOL/USDC"
  side: text("side").notNull(), // 'buy' or 'sell'
  
  // Sizing
  sizeType: text("size_type").notNull(), // 'notional' (USD value) or 'units' (quantity)
  sizeValue: decimal("size_value", { precision: 20, scale: 8 }).notNull(),
  
  // Price
  priceType: text("price_type").notNull(), // 'market', 'limit', 'fixed'
  priceValue: decimal("price_value", { precision: 20, scale: 8 }), // Required for limit/fixed
  
  // Chain context (DEX only)
  chainFamily: text("chain_family"), // 'solana', 'evm'
  chainId: text("chain_id"), // 'mainnet', '8453' for Base
  
  // Risk flags
  degenMode: boolean("degen_mode").notNull().default(false), // Reduce friction (never bypass review)
  highSlippage: boolean("high_slippage").notNull().default(false), // User acknowledged high slippage
  
  // Sharing
  slug: text("slug").notNull().unique(), // Short unique slug for /t/:slug
  notes: text("notes"), // Creator notes (validated for prohibited words)
  
  // Compliance
  disclosuresVersion: text("disclosures_version").notNull().default('1.0'),
  
  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertExecutableIntentSchema = createInsertSchema(executableIntents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertExecutableIntent = z.infer<typeof insertExecutableIntentSchema>;
export type ExecutableIntent = typeof executableIntents.$inferSelect;

// Venue Connections - CEX OAuth/API keys and DEX wallet connections
export const venueConnections = pgTable("venue_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  venueType: text("venue_type").notNull(), // 'cex' or 'dex'
  venueName: text("venue_name").notNull(), // 'binance', 'kraken', 'coinbase', 'phantom', 'solflare', 'walletconnect'
  status: text("status").notNull().default('disconnected'), // 'connected', 'disconnected', 'error'
  
  // CEX: OAuth/API key (encrypted)
  encryptedAccessToken: text("encrypted_access_token"),
  encryptedRefreshToken: text("encrypted_refresh_token"),
  encryptedApiKey: text("encrypted_api_key"),
  encryptedApiSecret: text("encrypted_api_secret"),
  tokenExpiresAt: timestamp("token_expires_at"),
  
  // DEX: Wallet address
  walletAddress: text("wallet_address"), // Solana public key or EVM address
  chainFamily: text("chain_family"), // 'solana' or 'evm'
  
  // Metadata
  connectedAt: timestamp("connected_at"),
  lastUsed: timestamp("last_used"),
  errorMessage: text("error_message"),
}, (table) => ({
  uniqueUserVenue: sql`UNIQUE(user_id, venue_name)`,
}));

export const insertVenueConnectionSchema = createInsertSchema(venueConnections).omit({
  id: true,
  connectedAt: true,
  lastUsed: true,
});

export type InsertVenueConnection = z.infer<typeof insertVenueConnectionSchema>;
export type VenueConnection = typeof venueConnections.$inferSelect;

// Execution Events - Observability logging (no P/L tracking per V1 scope)
export const executionEvents = pgTable("execution_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  intentId: varchar("intent_id").notNull(),
  userId: varchar("user_id").notNull(), // Executor (may differ from creator)
  
  // Event type
  eventType: text("event_type").notNull(), // 'link_open', 'review_started', 'execution_attempt', 'execution_success', 'execution_failure'
  
  // Execution details
  venueOrderId: text("venue_order_id"), // CEX order ID
  txHash: text("tx_hash"), // DEX transaction hash
  explorerUrl: text("explorer_url"), // Link to block explorer
  
  // For failures
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  
  // Sizing at execution (user may have edited)
  executedSizeType: text("executed_size_type"),
  executedSizeValue: decimal("executed_size_value", { precision: 20, scale: 8 }),
  executedPriceValue: decimal("executed_price_value", { precision: 20, scale: 8 }),
  
  // Slippage tracking
  expectedPrice: decimal("expected_price", { precision: 20, scale: 8 }),
  actualPrice: decimal("actual_price", { precision: 20, scale: 8 }),
  slippagePercent: decimal("slippage_percent", { precision: 5, scale: 2 }),
  
  // Metadata
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertExecutionEventSchema = createInsertSchema(executionEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertExecutionEvent = z.infer<typeof insertExecutionEventSchema>;
export type ExecutionEvent = typeof executionEvents.$inferSelect;

// User Preferences - Degen mode, sizing defaults
export const userPreferences = pgTable("user_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  
  // Degen mode
  degenMode: boolean("degen_mode").notNull().default(false),
  degenModeUnlockedAt: timestamp("degen_mode_unlocked_at"), // Track when enabled
  
  // Default sizing per venue
  defaultSizingVenue: jsonb("default_sizing_venue").$type<Record<string, { sizeType: string; sizeValue: number }>>(), // Per-venue defaults
  
  // Global preferences
  defaultSlippageTolerance: decimal("default_slippage_tolerance", { precision: 5, scale: 2 }).default('1.00'), // Percent
  preferredCurrency: text("preferred_currency").notNull().default('USD'),
  
  // Region (for gating)
  region: text("region"), // ISO 3166-1 alpha-2 country code
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserPreferencesSchema = createInsertSchema(userPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type UserPreferences = typeof userPreferences.$inferSelect;
