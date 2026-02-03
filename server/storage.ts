import { 
  type User, type InsertUser,
  type Notification, type InsertNotification,
  type StrategyCollection, type InsertStrategyCollection,
  type StrategyCollectionItem, type InsertStrategyCollectionItem,
  type TradeExecution, type InsertTradeExecution,
  type BrokerConnection, type InsertBrokerConnection,
  type OAuthState, type InsertOAuthState,
  type ExecutableIntent, type InsertExecutableIntent,
  type VenueConnection, type InsertVenueConnection,
  type ExecutionEvent, type InsertExecutionEvent,
  type UserPreferences, type InsertUserPreferences,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { encryptToken, decryptToken } from "./encryption";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  // Users
  findUserById(id: string): Promise<User | undefined>;
  findUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserLastLogin(userId: string): Promise<void>;
  incrementFailedLoginAttempts(userId: string): Promise<void>;
  resetFailedLoginAttempts(userId: string): Promise<void>;
  lockUserAccount(userId: string, lockoutUntil: Date): Promise<void>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotificationsCount(userId: string): Promise<number>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(notificationId: string): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  deleteNotification(notificationId: string): Promise<void>;

  // Strategy Collections
  getStrategyCollection(collectionId: string): Promise<StrategyCollection | undefined>;
  getStrategyCollections(userId: string): Promise<StrategyCollection[]>;
  createStrategyCollection(collection: InsertStrategyCollection): Promise<StrategyCollection>;
  deleteStrategyCollection(collectionId: string): Promise<void>;
  incrementCollectionShareCount(collectionId: string): Promise<void>;

  // Strategy Collection Items
  getCollectionItems(collectionId: string): Promise<StrategyCollectionItem[]>;
  createCollectionItem(item: InsertStrategyCollectionItem): Promise<StrategyCollectionItem>;
  deleteCollectionItems(collectionId: string): Promise<void>;

  // Trade Executions
  getTradeExecution(executionId: string): Promise<TradeExecution | undefined>;
  getTradeExecutions(userId: string): Promise<TradeExecution[]>;
  createTradeExecution(execution: InsertTradeExecution): Promise<TradeExecution>;
  deleteTradeExecution(executionId: string): Promise<void>;

  // Broker Connections
  getBrokerConnection(connectionId: string): Promise<BrokerConnection | undefined>;
  getBrokerConnections(userId: string): Promise<BrokerConnection[]>;
  getBrokerConnectionByUserAndBroker(userId: string, brokerName: string): Promise<BrokerConnection | undefined>;
  getBrokerConnectionByUserBrokerEnv(userId: string, brokerName: string, environment: string): Promise<BrokerConnection | undefined>;
  createBrokerConnection(connection: InsertBrokerConnection): Promise<BrokerConnection>;
  updateBrokerConnectionStatus(connectionId: string, status: string, lastSync?: Date): Promise<void>;
  updateBrokerConnectionTokens(connectionId: string, accessToken: string, refreshToken: string, expiresAt: Date, scopes?: string[]): Promise<void>;
  updateBrokerConnectionTestMode(connectionId: string, testMode: boolean): Promise<void>;
  deleteBrokerConnection(connectionId: string): Promise<void>;

  // OAuth State Management
  createOAuthState(state: InsertOAuthState): Promise<OAuthState>;
  getOAuthState(state: string): Promise<OAuthState | undefined>;
  deleteOAuthState(state: string): Promise<void>;
  cleanupExpiredOAuthStates(): Promise<void>;

  // Executable Intents (TradePaste V1)
  createExecutableIntent(intent: InsertExecutableIntent): Promise<ExecutableIntent>;
  getExecutableIntentById(intentId: string): Promise<ExecutableIntent | undefined>;
  getExecutableIntentBySlug(slug: string): Promise<ExecutableIntent | undefined>;
  getExecutableIntentsByCreator(creatorId: string): Promise<ExecutableIntent[]>;
  updateExecutableIntent(intentId: string, updates: Partial<ExecutableIntent>): Promise<ExecutableIntent | undefined>;
  deleteExecutableIntent(intentId: string): Promise<void>;

  // Venue Connections (CEX/DEX)
  createVenueConnection(connection: InsertVenueConnection): Promise<VenueConnection>;
  getVenueConnectionById(connectionId: string): Promise<VenueConnection | undefined>;
  getVenueConnectionsByUser(userId: string): Promise<VenueConnection[]>;
  getVenueConnectionByUserAndVenue(userId: string, venueName: string): Promise<VenueConnection | undefined>;
  updateVenueConnectionStatus(connectionId: string, status: string): Promise<void>;
  updateVenueConnectionWallet(connectionId: string, walletAddress: string, chainFamily: string): Promise<void>;
  deleteVenueConnection(connectionId: string): Promise<void>;

  // Execution Events (Observability)
  createExecutionEvent(event: InsertExecutionEvent): Promise<ExecutionEvent>;
  getExecutionEventsByIntent(intentId: string): Promise<ExecutionEvent[]>;
  getExecutionEventsByUser(userId: string): Promise<ExecutionEvent[]>;

  // User Preferences
  createUserPreferences(prefs: InsertUserPreferences): Promise<UserPreferences>;
  getUserPreferences(userId: string): Promise<UserPreferences | undefined>;
  updateUserPreferences(userId: string, updates: Partial<UserPreferences>): Promise<UserPreferences | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private notifications: Map<string, Notification>;
  private strategyCollections: Map<string, StrategyCollection>;
  private strategyCollectionItems: Map<string, StrategyCollectionItem>;
  private tradeExecutions: Map<string, TradeExecution>;
  private brokerConnections: Map<string, BrokerConnection>;
  private oauthStates: Map<string, OAuthState>;
  private executableIntents: Map<string, ExecutableIntent>;
  private executableIntentSlugs: Map<string, string>; // slug -> intentId
  private venueConnections: Map<string, VenueConnection>;
  private executionEvents: Map<string, ExecutionEvent>;
  private userPreferences: Map<string, UserPreferences>;

  constructor() {
    this.users = new Map();
    this.notifications = new Map();
    this.strategyCollections = new Map();
    this.strategyCollectionItems = new Map();
    this.tradeExecutions = new Map();
    this.brokerConnections = new Map();
    this.oauthStates = new Map();
    this.executableIntents = new Map();
    this.executableIntentSlugs = new Map();
    this.venueConnections = new Map();
    this.executionEvents = new Map();
    this.userPreferences = new Map();

    // Seed sample data for demo
    this.seedNotifications();
    this.seedTradeExecutions();
  }

  private seedNotifications() {
    const MOCK_USER_ID = "user-123";
    
    // Sample notifications
    const sampleNotifications = [
      {
        userId: MOCK_USER_ID,
        type: "trade_copied",
        title: "Trade Copied",
        message: "Your AAPL 190c trade was copied by 3 followers",
        metadata: null,
        isRead: false,
      },
      {
        userId: MOCK_USER_ID,
        type: "execution_completed",
        title: "Execution Complete",
        message: "Your GS 850c limit order filled at $2.20",
        metadata: null,
        isRead: false,
      },
      {
        userId: MOCK_USER_ID,
        type: "collection_shared",
        title: "Collection Shared",
        message: 'Your "Tech Earnings Play" collection has been shared 12 times',
        metadata: null,
        isRead: true,
      },
    ];

    sampleNotifications.forEach((notification) => {
      const id = randomUUID();
      this.notifications.set(id, {
        ...notification,
        id,
        createdAt: new Date(Date.now() - Math.random() * 1000 * 60 * 60 * 2), // Within last 2 hours
      });
    });
  }

  private seedTradeExecutions() {
    const MOCK_USER_ID = "user-123";
    
    // Sample trade executions (equities, options, crypto)
    const sampleTrades: Array<Omit<TradeExecution, 'id' | 'timestamp'>> = [
      {
        userId: MOCK_USER_ID,
        symbol: "AAPL",
        assetClass: "options",
        action: "BTO",
        quantity: "2",
        price: "3.25",
        orderType: "LIMIT",
        status: "FILLED",
        verified: true,
        osiSymbol: "AAPL  250919C00190000",
        optionType: "CALL",
        strike: "190.00",
        expiration: "250919",
        legs: null,
        greeks: { delta: 0.65, theta: -0.12, gamma: 0.08, vega: 0.22, iv: 0.28 },
      },
      {
        userId: MOCK_USER_ID,
        symbol: "COIN",
        assetClass: "equity",
        action: "BUY",
        quantity: "100",
        price: "250.10",
        orderType: "MARKET",
        status: "FILLED",
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      },
      {
        userId: MOCK_USER_ID,
        symbol: "BTC",
        assetClass: "crypto",
        action: "BUY",
        quantity: "1",
        price: "43250.50",
        orderType: "LIMIT",
        status: "FILLED",
        verified: true,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      },
    ];

    sampleTrades.forEach((trade) => {
      const id = randomUUID();
      this.tradeExecutions.set(id, {
        ...trade,
        id,
        timestamp: new Date(Date.now() - Math.random() * 1000 * 60 * 60 * 2),
      });
    });
  }

  // Users
  async findUserById(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email.toLowerCase().trim(),
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      id,
      email: insertUser.email,
      passwordHash: insertUser.passwordHash,
      emailVerified: false,
      lastLogin: null,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      accountStatus: 'active',
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUserLastLogin(userId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      this.users.set(userId, { ...user, lastLogin: new Date() });
    }
  }

  async incrementFailedLoginAttempts(userId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      this.users.set(userId, { 
        ...user, 
        failedLoginAttempts: user.failedLoginAttempts + 1 
      });
    }
  }

  async resetFailedLoginAttempts(userId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      this.users.set(userId, { 
        ...user, 
        failedLoginAttempts: 0,
        lockoutUntil: null 
      });
    }
  }

  async lockUserAccount(userId: string, lockoutUntil: Date): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      this.users.set(userId, { ...user, lockoutUntil });
    }
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return Array.from(this.notifications.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getUnreadNotificationsCount(userId: string): Promise<number> {
    return Array.from(this.notifications.values())
      .filter((n) => n.userId === userId && !n.isRead)
      .length;
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const notification: Notification = {
      ...insertNotification,
      id,
      metadata: insertNotification.metadata ?? null,
      isRead: insertNotification.isRead ?? false,
      createdAt: new Date(),
    };
    this.notifications.set(id, notification);
    return notification;
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    const notification = this.notifications.get(notificationId);
    if (notification) {
      this.notifications.set(notificationId, { ...notification, isRead: true });
    }
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    Array.from(this.notifications.entries()).forEach(([id, notification]) => {
      if (notification.userId === userId) {
        this.notifications.set(id, { ...notification, isRead: true });
      }
    });
  }

  async deleteNotification(notificationId: string): Promise<void> {
    this.notifications.delete(notificationId);
  }

  // Strategy Collections
  async getStrategyCollection(collectionId: string): Promise<StrategyCollection | undefined> {
    return this.strategyCollections.get(collectionId);
  }

  async getStrategyCollections(userId: string): Promise<StrategyCollection[]> {
    return Array.from(this.strategyCollections.values())
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createStrategyCollection(insertCollection: InsertStrategyCollection): Promise<StrategyCollection> {
    const id = randomUUID();
    const collection: StrategyCollection = {
      ...insertCollection,
      id,
      description: insertCollection.description ?? null,
      linkText: insertCollection.linkText ?? null,
      isPublic: insertCollection.isPublic ?? false,
      createdAt: new Date(),
      shareCount: 0,
    };
    this.strategyCollections.set(id, collection);
    return collection;
  }

  async deleteStrategyCollection(collectionId: string): Promise<void> {
    this.strategyCollections.delete(collectionId);
    await this.deleteCollectionItems(collectionId);
  }

  async incrementCollectionShareCount(collectionId: string): Promise<void> {
    const collection = this.strategyCollections.get(collectionId);
    if (collection) {
      this.strategyCollections.set(collectionId, {
        ...collection,
        shareCount: collection.shareCount + 1,
      });
    }
  }

  // Strategy Collection Items
  async getCollectionItems(collectionId: string): Promise<StrategyCollectionItem[]> {
    return Array.from(this.strategyCollectionItems.values())
      .filter((item) => item.collectionId === collectionId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }

  async createCollectionItem(insertItem: InsertStrategyCollectionItem): Promise<StrategyCollectionItem> {
    const id = randomUUID();
    const item: StrategyCollectionItem = {
      ...insertItem,
      id,
      weight: insertItem.weight ?? null,
      notes: insertItem.notes ?? null,
    };
    this.strategyCollectionItems.set(id, item);
    return item;
  }

  async deleteCollectionItems(collectionId: string): Promise<void> {
    Array.from(this.strategyCollectionItems.entries()).forEach(([id, item]) => {
      if (item.collectionId === collectionId) {
        this.strategyCollectionItems.delete(id);
      }
    });
  }

  // Trade Executions
  async getTradeExecution(executionId: string): Promise<TradeExecution | undefined> {
    return this.tradeExecutions.get(executionId);
  }

  async getTradeExecutions(userId: string): Promise<TradeExecution[]> {
    return Array.from(this.tradeExecutions.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async createTradeExecution(insertExecution: InsertTradeExecution): Promise<TradeExecution> {
    const id = randomUUID();
    const execution: TradeExecution = {
      ...insertExecution,
      id,
      timestamp: new Date(),
      verified: insertExecution.verified ?? false,
      osiSymbol: insertExecution.osiSymbol ?? null,
      optionType: insertExecution.optionType ?? null,
      strike: insertExecution.strike ?? null,
      expiration: insertExecution.expiration ?? null,
      legs: insertExecution.legs ?? null,
      greeks: insertExecution.greeks ?? null,
    };
    this.tradeExecutions.set(id, execution);
    return execution;
  }

  async deleteTradeExecution(executionId: string): Promise<void> {
    this.tradeExecutions.delete(executionId);
  }

  // Broker Connections
  async getBrokerConnection(connectionId: string): Promise<BrokerConnection | undefined> {
    return this.brokerConnections.get(connectionId);
  }

  async getBrokerConnections(userId: string): Promise<BrokerConnection[]> {
    return Array.from(this.brokerConnections.values())
      .filter((c) => c.userId === userId);
  }

  async getBrokerConnectionByUserAndBroker(userId: string, brokerName: string): Promise<BrokerConnection | undefined> {
    return Array.from(this.brokerConnections.values())
      .find((c) => c.userId === userId && c.brokerName === brokerName);
  }

  async getBrokerConnectionByUserBrokerEnv(userId: string, brokerName: string, environment: string): Promise<BrokerConnection | undefined> {
    return Array.from(this.brokerConnections.values())
      .find((c) => c.userId === userId && c.brokerName === brokerName && c.environment === environment);
  }

  async createBrokerConnection(insertConnection: InsertBrokerConnection): Promise<BrokerConnection> {
    const id = randomUUID();
    const connection: BrokerConnection = {
      ...insertConnection,
      id,
      status: insertConnection.status ?? 'disconnected',
      testMode: insertConnection.testMode ?? true,
      environment: insertConnection.environment ?? 'paper',
      encryptedAccessToken: insertConnection.encryptedAccessToken ?? null,
      encryptedRefreshToken: insertConnection.encryptedRefreshToken ?? null,
      tokenExpiresAt: insertConnection.tokenExpiresAt ?? null,
      scopes: (insertConnection.scopes ?? null) as string[] | null,
      accountId: insertConnection.accountId ?? null,
      accountType: insertConnection.accountType ?? null,
      syncEnabled: insertConnection.syncEnabled ?? true,
      errorMessage: insertConnection.errorMessage ?? null,
      connectedAt: null,
      lastSync: null,
    };
    this.brokerConnections.set(id, connection);
    return connection;
  }

  async updateBrokerConnectionStatus(connectionId: string, status: string, lastSync?: Date): Promise<void> {
    const connection = this.brokerConnections.get(connectionId);
    if (connection) {
      this.brokerConnections.set(connectionId, {
        ...connection,
        status,
        lastSync: lastSync ?? connection.lastSync,
        connectedAt: status === 'connected' && !connection.connectedAt ? new Date() : connection.connectedAt,
      });
    }
  }

  async updateBrokerConnectionTokens(connectionId: string, accessToken: string, refreshToken: string, expiresAt: Date, scopes?: string[]): Promise<void> {
    const connection = this.brokerConnections.get(connectionId);
    if (connection) {
      this.brokerConnections.set(connectionId, {
        ...connection,
        encryptedAccessToken: encryptToken(accessToken),
        encryptedRefreshToken: encryptToken(refreshToken),
        tokenExpiresAt: expiresAt,
        scopes: scopes ?? connection.scopes,
        status: 'connected',
        connectedAt: connection.connectedAt ?? new Date(),
      });
    }
  }

  async updateBrokerConnectionTestMode(connectionId: string, testMode: boolean): Promise<void> {
    const connection = this.brokerConnections.get(connectionId);
    if (connection) {
      this.brokerConnections.set(connectionId, {
        ...connection,
        testMode,
      });
    }
  }

  async deleteBrokerConnection(connectionId: string): Promise<void> {
    this.brokerConnections.delete(connectionId);
  }

  // OAuth State Management
  async createOAuthState(insertState: InsertOAuthState): Promise<OAuthState> {
    const id = randomUUID();
    const state: OAuthState = {
      ...insertState,
      id,
      createdAt: new Date(),
    };
    this.oauthStates.set(state.state, state);
    return state;
  }

  async getOAuthState(state: string): Promise<OAuthState | undefined> {
    return this.oauthStates.get(state);
  }

  async deleteOAuthState(state: string): Promise<void> {
    this.oauthStates.delete(state);
  }

  async cleanupExpiredOAuthStates(): Promise<void> {
    const now = new Date();
    Array.from(this.oauthStates.entries()).forEach(([key, state]) => {
      if (state.expiresAt < now) {
        this.oauthStates.delete(key);
      }
    });
  }

  // Executable Intents (TradePaste V1)
  async createExecutableIntent(insertIntent: InsertExecutableIntent): Promise<ExecutableIntent> {
    const id = randomUUID();
    const intent: ExecutableIntent = {
      id,
      creatorId: insertIntent.creatorId,
      intentType: insertIntent.intentType,
      venue: insertIntent.venue,
      instrumentId: insertIntent.instrumentId,
      side: insertIntent.side,
      sizeType: insertIntent.sizeType,
      sizeValue: insertIntent.sizeValue,
      priceType: insertIntent.priceType,
      priceValue: insertIntent.priceValue ?? null,
      chainFamily: insertIntent.chainFamily ?? null,
      chainId: insertIntent.chainId ?? null,
      degenMode: insertIntent.degenMode ?? false,
      highSlippage: insertIntent.highSlippage ?? false,
      slug: insertIntent.slug,
      notes: insertIntent.notes ?? null,
      disclosuresVersion: insertIntent.disclosuresVersion ?? '1.0',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.executableIntents.set(id, intent);
    this.executableIntentSlugs.set(intent.slug, id);
    return intent;
  }

  async getExecutableIntentById(intentId: string): Promise<ExecutableIntent | undefined> {
    return this.executableIntents.get(intentId);
  }

  async getExecutableIntentBySlug(slug: string): Promise<ExecutableIntent | undefined> {
    const intentId = this.executableIntentSlugs.get(slug);
    if (!intentId) return undefined;
    return this.executableIntents.get(intentId);
  }

  async getExecutableIntentsByCreator(creatorId: string): Promise<ExecutableIntent[]> {
    return Array.from(this.executableIntents.values())
      .filter((intent) => intent.creatorId === creatorId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async updateExecutableIntent(intentId: string, updates: Partial<ExecutableIntent>): Promise<ExecutableIntent | undefined> {
    const intent = this.executableIntents.get(intentId);
    if (!intent) return undefined;
    const updated = { ...intent, ...updates, updatedAt: new Date() };
    this.executableIntents.set(intentId, updated);
    return updated;
  }

  async deleteExecutableIntent(intentId: string): Promise<void> {
    const intent = this.executableIntents.get(intentId);
    if (intent) {
      this.executableIntentSlugs.delete(intent.slug);
      this.executableIntents.delete(intentId);
    }
  }

  // Venue Connections (CEX/DEX)
  async createVenueConnection(insertConnection: InsertVenueConnection): Promise<VenueConnection> {
    const id = randomUUID();
    const connection: VenueConnection = {
      id,
      userId: insertConnection.userId,
      venueType: insertConnection.venueType,
      venueName: insertConnection.venueName,
      status: insertConnection.status ?? 'disconnected',
      encryptedAccessToken: insertConnection.encryptedAccessToken ?? null,
      encryptedRefreshToken: insertConnection.encryptedRefreshToken ?? null,
      encryptedApiKey: insertConnection.encryptedApiKey ?? null,
      encryptedApiSecret: insertConnection.encryptedApiSecret ?? null,
      tokenExpiresAt: insertConnection.tokenExpiresAt ?? null,
      walletAddress: insertConnection.walletAddress ?? null,
      chainFamily: insertConnection.chainFamily ?? null,
      connectedAt: null,
      lastUsed: null,
      errorMessage: insertConnection.errorMessage ?? null,
    };
    this.venueConnections.set(id, connection);
    return connection;
  }

  async getVenueConnectionById(connectionId: string): Promise<VenueConnection | undefined> {
    return this.venueConnections.get(connectionId);
  }

  async getVenueConnectionsByUser(userId: string): Promise<VenueConnection[]> {
    return Array.from(this.venueConnections.values())
      .filter((c) => c.userId === userId);
  }

  async getVenueConnectionByUserAndVenue(userId: string, venueName: string): Promise<VenueConnection | undefined> {
    return Array.from(this.venueConnections.values())
      .find((c) => c.userId === userId && c.venueName === venueName);
  }

  async updateVenueConnectionStatus(connectionId: string, status: string): Promise<void> {
    const connection = this.venueConnections.get(connectionId);
    if (connection) {
      this.venueConnections.set(connectionId, {
        ...connection,
        status,
        connectedAt: status === 'connected' && !connection.connectedAt ? new Date() : connection.connectedAt,
      });
    }
  }

  async updateVenueConnectionWallet(connectionId: string, walletAddress: string, chainFamily: string): Promise<void> {
    const connection = this.venueConnections.get(connectionId);
    if (connection) {
      this.venueConnections.set(connectionId, {
        ...connection,
        walletAddress,
        chainFamily,
        status: 'connected',
        connectedAt: connection.connectedAt ?? new Date(),
        lastUsed: new Date(),
      });
    }
  }

  async deleteVenueConnection(connectionId: string): Promise<void> {
    this.venueConnections.delete(connectionId);
  }

  // Execution Events (Observability)
  async createExecutionEvent(insertEvent: InsertExecutionEvent): Promise<ExecutionEvent> {
    const id = randomUUID();
    const event: ExecutionEvent = {
      id,
      intentId: insertEvent.intentId,
      userId: insertEvent.userId,
      eventType: insertEvent.eventType,
      venueOrderId: insertEvent.venueOrderId ?? null,
      txHash: insertEvent.txHash ?? null,
      explorerUrl: insertEvent.explorerUrl ?? null,
      errorCode: insertEvent.errorCode ?? null,
      errorMessage: insertEvent.errorMessage ?? null,
      executedSizeType: insertEvent.executedSizeType ?? null,
      executedSizeValue: insertEvent.executedSizeValue ?? null,
      executedPriceValue: insertEvent.executedPriceValue ?? null,
      expectedPrice: insertEvent.expectedPrice ?? null,
      actualPrice: insertEvent.actualPrice ?? null,
      slippagePercent: insertEvent.slippagePercent ?? null,
      ipAddress: insertEvent.ipAddress ?? null,
      userAgent: insertEvent.userAgent ?? null,
      createdAt: new Date(),
    };
    this.executionEvents.set(id, event);
    return event;
  }

  async getExecutionEventsByIntent(intentId: string): Promise<ExecutionEvent[]> {
    return Array.from(this.executionEvents.values())
      .filter((e) => e.intentId === intentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getExecutionEventsByUser(userId: string): Promise<ExecutionEvent[]> {
    return Array.from(this.executionEvents.values())
      .filter((e) => e.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // User Preferences
  async createUserPreferences(insertPrefs: InsertUserPreferences): Promise<UserPreferences> {
    const id = randomUUID();
    const prefs: UserPreferences = {
      id,
      userId: insertPrefs.userId,
      degenMode: insertPrefs.degenMode ?? false,
      degenModeUnlockedAt: insertPrefs.degenModeUnlockedAt ?? null,
      defaultSizingVenue: (insertPrefs.defaultSizingVenue ?? null) as Record<string, { sizeType: string; sizeValue: number }> | null,
      defaultSlippageTolerance: insertPrefs.defaultSlippageTolerance ?? '1.00',
      preferredCurrency: insertPrefs.preferredCurrency ?? 'USD',
      region: insertPrefs.region ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.userPreferences.set(insertPrefs.userId, prefs);
    return prefs;
  }

  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    return this.userPreferences.get(userId);
  }

  async updateUserPreferences(userId: string, updates: Partial<UserPreferences>): Promise<UserPreferences | undefined> {
    const prefs = this.userPreferences.get(userId);
    if (!prefs) return undefined;
    const updated = { ...prefs, ...updates, updatedAt: new Date() };
    this.userPreferences.set(userId, updated);
    return updated;
  }
}

export const storage = new MemStorage();
