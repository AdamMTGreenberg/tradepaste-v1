import type { Express } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import { randomBytes } from "crypto";
import { storage } from "./storage";
import { insertNotificationSchema, insertStrategyCollectionSchema, insertStrategyCollectionItemSchema, insertTradeExecutionSchema, signupSchema, loginSchema, insertExecutableIntentSchema, insertVenueConnectionSchema, insertExecutionEventSchema, insertUserPreferencesSchema } from "@shared/schema";
import { z } from "zod";
import { hashPassword, requireAuth } from "./auth";
import { getAuthorizationUrl, exchangeCodeForTokens, AlpacaClient, type AlpacaEnvironment } from "./brokers/alpaca";
import { encryptToken, decryptToken } from "./encryption";
import { getJupiterQuote, buildJupiterSwapTransaction, parseInstrumentId, toBaseUnits, getTokenDecimals, SOLANA_TOKENS } from "./jupiter";
import { getZeroxQuote, getZeroxPrice, parseInstrumentId as parseZeroxInstrumentId, toWei, getTokenDecimals as getZeroxTokenDecimals, BASE_TOKENS } from "./zerox";
import { 
  CEX_VENUES, 
  CexVenue, 
  isCexVenue, 
  submitCexOrder, 
  getCexQuote, 
  getCexBalance,
  getCexOrderStatus,
  getCexExplorerUrl,
  validateRegionAccess,
  normalizeInstrumentId,
  CexOrderSchema,
  CexQuoteRequestSchema,
  CEX_VENUE_CONFIG
} from "./cex";

// Prohibited words for trade intent notes (V1 guardrails)
const PROHIBITED_WORDS = ['guarantee', 'sure thing', 'risk-free', 'easy money', 'you should'];

// Generate unique slug for sharing
function generateSlug(length = 10): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const bytes = randomBytes(length);
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

export { storage };

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_TIME_MINUTES = 15;

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication routes
  app.post("/api/auth/signup", async (req, res, next) => {
    try {
      const validatedData = signupSchema.parse(req.body);
      
      const existingUser = await storage.findUserByEmail(validatedData.email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      const passwordHash = await hashPassword(validatedData.password);
      
      const user = await storage.createUser({
        email: validatedData.email,
        passwordHash,
      });

      req.login(user, (err) => {
        if (err) return next(err);
        res.json({
          user: {
            id: user.id,
            email: user.email,
            emailVerified: user.emailVerified,
          },
        });
      });
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ error: error.errors[0].message });
      }
      res.status(500).json({ error: "Failed to create account" });
    }
  });

  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      
      const user = await storage.findUserByEmail(validatedData.email);
      
      if (user) {
        if (user.lockoutUntil && user.lockoutUntil > new Date()) {
          return res.status(429).json({ 
            error: `Account locked. Try again after ${user.lockoutUntil.toLocaleTimeString()}` 
          });
        }
        
        if (user.accountStatus !== 'active') {
          return res.status(403).json({ error: "Account is not active" });
        }
      }

      passport.authenticate("local", async (err: any, user: any, info: any) => {
        if (err) return next(err);
        
        if (!user) {
          if (validatedData.email) {
            const failedUser = await storage.findUserByEmail(validatedData.email);
            if (failedUser) {
              await storage.incrementFailedLoginAttempts(failedUser.id);
              
              const updatedUser = await storage.findUserById(failedUser.id);
              if (updatedUser && updatedUser.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
                const lockoutUntil = new Date(Date.now() + LOCKOUT_TIME_MINUTES * 60 * 1000);
                await storage.lockUserAccount(failedUser.id, lockoutUntil);
              }
            }
          }
          return res.status(401).json({ error: info?.message || "Invalid credentials" });
        }

        await storage.resetFailedLoginAttempts(user.id);
        await storage.updateUserLastLogin(user.id);

        req.login(user, (err) => {
          if (err) return next(err);
          res.json({
            user: {
              id: user.id,
              email: user.email,
              emailVerified: user.emailVerified,
            },
          });
        });
      })(req, res, next);
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({ error: error.errors[0].message });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    const user = req.user as any;
    res.json({
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
      },
    });
  });

  // Get current user (returns null if not logged in, no auth required)
  app.get("/api/auth/user", (req, res) => {
    if (req.isAuthenticated()) {
      const user = req.user as any;
      res.json({
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
      });
    } else {
      res.status(401).json(null);
    }
  });

  // Wallet authentication routes for DEX (Solana/EVM)
  // Verify wallet signature to connect wallet to account
  app.post("/api/auth/wallet/verify", requireAuth, async (req, res) => {
    try {
      const { walletAddress, signature, message, chain } = req.body;
      
      if (!walletAddress || !signature || !message || !chain) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      if (!['solana', 'evm'].includes(chain)) {
        return res.status(400).json({ error: "Invalid chain type" });
      }

      // TODO: Implement actual signature verification
      // For Solana: verify using @solana/web3.js
      // For EVM: verify using ethers.js or viem
      
      // For now, stub the verification (always passes)
      const userId = (req.user as any).id;
      
      // Store wallet connection
      const connection = await storage.createVenueConnection({
        userId,
        venueType: 'dex',
        venueName: chain === 'solana' ? 'phantom' : 'walletconnect',
        status: 'connected',
        walletAddress,
        chainFamily: chain,
      });

      res.json({ 
        success: true, 
        connection: {
          id: connection.id,
          walletAddress: connection.walletAddress,
          venueName: connection.venueName,
        }
      });
    } catch (error: any) {
      console.error('Wallet verification error:', error);
      res.status(500).json({ error: "Failed to verify wallet" });
    }
  });

  // Get connected wallets
  app.get("/api/auth/wallets", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connections = await storage.getVenueConnectionsByUser(userId);
      const walletConnections = connections.filter(c => c.venueType === 'dex');
      res.json(walletConnections.map(c => ({
        id: c.id,
        walletAddress: c.walletAddress,
        venueName: c.venueName,
        chainFamily: c.chainFamily,
        status: c.status,
      })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch wallets" });
    }
  });

  // Disconnect wallet
  app.delete("/api/auth/wallets/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connectionId = req.params.id;
      
      // Verify ownership
      const connection = await storage.getVenueConnectionById(connectionId);
      if (!connection || connection.userId !== userId) {
        return res.status(404).json({ error: "Wallet connection not found" });
      }

      await storage.deleteVenueConnection(connectionId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect wallet" });
    }
  });

  // CEX OAuth routes (Stubbed for V1)
  // These stubs allow UI development while real OAuth is pending
  // Uses CEX_VENUES from ./cex module

  // Initiate CEX OAuth flow (stubbed)
  app.get("/api/auth/cex/:venue/connect", requireAuth, (req, res) => {
    const venue = req.params.venue.toLowerCase();
    
    if (!isCexVenue(venue)) {
      return res.status(400).json({ error: "Invalid CEX venue" });
    }

    // In production, redirect to OAuth provider
    // For now, return stub info
    res.json({
      message: `CEX OAuth for ${venue} is stubbed in V1`,
      stub: true,
      venue,
      // Real implementation would redirect to:
      // authUrl: getOAuthUrl(venue, userId, redirectUri)
    });
  });

  // CEX OAuth callback (stubbed)
  app.get("/api/auth/cex/:venue/callback", async (req, res) => {
    const venue = req.params.venue.toLowerCase();
    
    if (!isCexVenue(venue)) {
      return res.status(400).json({ error: "Invalid CEX venue" });
    }

    // In production, exchange code for tokens and store
    res.json({
      message: `CEX OAuth callback for ${venue} is stubbed in V1`,
      stub: true,
    });
  });

  // Get CEX connections
  app.get("/api/auth/cex/connections", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connections = await storage.getVenueConnectionsByUser(userId);
      const cexConnections = connections.filter(c => 
        c.venueType === 'cex' && c.venueName && isCexVenue(c.venueName)
      );
      res.json(cexConnections.map(c => ({
        id: c.id,
        venueName: c.venueName,
        status: c.status,
        connectedAt: c.connectedAt,
      })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch CEX connections" });
    }
  });

  // Disconnect CEX (stubbed)
  app.delete("/api/auth/cex/:venue", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const venue = req.params.venue.toLowerCase();
      
      if (!isCexVenue(venue)) {
        return res.status(400).json({ error: "Invalid CEX venue" });
      }

      // Find and delete the connection
      const connections = await storage.getVenueConnectionsByUser(userId);
      const connection = connections.find(c => c.venueName?.toLowerCase() === venue);
      
      if (connection) {
        await storage.deleteVenueConnection(connection.id);
      }

      res.json({ success: true, stub: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect CEX" });
    }
  });

  // CEX Venue Configuration endpoint
  app.get("/api/cex/venues", (req, res) => {
    const venueConfigs = Object.values(CEX_VENUE_CONFIG).map(config => ({
      name: config.name,
      displayName: config.displayName,
      supportsSpot: config.supportsSpot,
      supportsPerps: config.supportsPerps,
      perpsBlockedRegions: config.perpsBlockedRegions,
      oauthSupported: config.oauthSupported,
      apiKeySupported: config.apiKeySupported,
    }));
    res.json(venueConfigs);
  });

  // CEX Quote endpoint (stubbed)
  app.post("/api/cex/quote", requireAuth, async (req, res) => {
    try {
      const validationResult = CexQuoteRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors,
        });
      }

      const quote = await getCexQuote(validationResult.data);
      res.json(quote);
    } catch (error: any) {
      console.error("[CEX Quote Error]", error);
      res.status(500).json({ error: "Failed to get quote", message: error.message });
    }
  });

  // CEX Balance endpoint (stubbed)
  app.get("/api/cex/:venue/balance", requireAuth, async (req, res) => {
    try {
      const venue = req.params.venue.toLowerCase();
      if (!isCexVenue(venue)) {
        return res.status(400).json({ error: "Invalid CEX venue" });
      }

      // In production, would use stored credentials
      const balances = await getCexBalance(venue, null);
      res.json({ balances, stub: true });
    } catch (error: any) {
      console.error("[CEX Balance Error]", error);
      res.status(500).json({ error: "Failed to get balance" });
    }
  });

  // CEX Order status endpoint (stubbed)
  app.get("/api/cex/:venue/order/:orderId", requireAuth, async (req, res) => {
    try {
      const venue = req.params.venue.toLowerCase();
      const { orderId } = req.params;

      if (!isCexVenue(venue)) {
        return res.status(400).json({ error: "Invalid CEX venue" });
      }

      const status = await getCexOrderStatus(venue, orderId, null);
      res.json(status);
    } catch (error: any) {
      console.error("[CEX Order Status Error]", error);
      res.status(500).json({ error: "Failed to get order status" });
    }
  });

  // CEX Region validation endpoint
  app.get("/api/cex/:venue/region-check", requireAuth, async (req, res) => {
    try {
      const venue = req.params.venue.toLowerCase();
      const region = (req.query.region as string) || 'US';
      const intentType = (req.query.type as 'spot' | 'perp') || 'spot';

      if (!isCexVenue(venue)) {
        return res.status(400).json({ error: "Invalid CEX venue" });
      }

      const result = validateRegionAccess(venue, region, intentType);
      res.json(result);
    } catch (error: any) {
      console.error("[CEX Region Check Error]", error);
      res.status(500).json({ error: "Failed to validate region" });
    }
  });

  // Notifications routes
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/unread-count", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const count = await storage.getUnreadNotificationsCount(userId);
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch unread count" });
    }
  });

  app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      await storage.markNotificationAsRead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  app.patch("/api/notifications/read-all", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      await storage.markAllNotificationsAsRead(userId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  app.delete("/api/notifications/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteNotification(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete notification" });
    }
  });

  // Strategy Collections routes
  app.get("/api/collections", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const collections = await storage.getStrategyCollections(userId);
      res.json(collections);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch collections" });
    }
  });

  app.get("/api/collections/:id", requireAuth, async (req, res) => {
    try {
      const collection = await storage.getStrategyCollection(req.params.id);
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }

      // Also fetch collection items
      const items = await storage.getCollectionItems(req.params.id);

      res.json({ ...collection, items });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch collection" });
    }
  });

  app.post("/api/collections", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { tradeIds, ...collectionData } = req.body;

      // Validate collection data
      const validatedCollection = insertStrategyCollectionSchema.parse({
        ...collectionData,
        userId,
      });

      // Create collection
      const collection = await storage.createStrategyCollection(validatedCollection);

      // Add collection items
      if (tradeIds && Array.isArray(tradeIds)) {
        for (let i = 0; i < tradeIds.length; i++) {
          await storage.createCollectionItem({
            collectionId: collection.id,
            executionId: tradeIds[i],
            orderIndex: i,
          });
        }
      }

      // Create notification
      await storage.createNotification({
        userId,
        type: "collection_shared",
        title: "Collection Created",
        message: `Your collection "${collection.name}" has been created`,
        metadata: { collectionId: collection.id },
        isRead: false,
      });

      res.json(collection);
    } catch (error) {
      console.error("Error creating collection:", error);
      res.status(400).json({ error: "Failed to create collection" });
    }
  });

  app.delete("/api/collections/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteStrategyCollection(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete collection" });
    }
  });

  app.patch("/api/collections/:id/share", requireAuth, async (req, res) => {
    try {
      await storage.incrementCollectionShareCount(req.params.id);
      const collection = await storage.getStrategyCollection(req.params.id);

      // Create notification for the trader
      if (collection) {
        await storage.createNotification({
          userId: collection.userId,
          type: "collection_shared",
          title: "Collection Shared",
          message: `Your collection "${collection.name}" was shared`,
          metadata: { collectionId: collection.id },
          isRead: false,
        });
      }

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to increment share count" });
    }
  });

  // Trade Executions routes
  app.get("/api/trades", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const trades = await storage.getTradeExecutions(userId);
      res.json(trades);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trades" });
    }
  });

  app.get("/api/trades/:id", requireAuth, async (req, res) => {
    try {
      const trade = await storage.getTradeExecution(req.params.id);
      if (!trade) {
        return res.status(404).json({ error: "Trade not found" });
      }
      res.json(trade);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch trade" });
    }
  });

  app.post("/api/trades", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const validatedTrade = insertTradeExecutionSchema.parse({
        ...req.body,
        userId,
      });

      const trade = await storage.createTradeExecution(validatedTrade);

      // Create notification
      await storage.createNotification({
        userId,
        type: "execution_completed",
        title: "Trade Executed",
        message: `${trade.action} ${trade.quantity} ${trade.symbol} at $${trade.price}`,
        metadata: { tradeId: trade.id },
        isRead: false,
      });

      res.json(trade);
    } catch (error) {
      console.error("Error creating trade:", error);
      res.status(400).json({ error: "Failed to create trade" });
    }
  });

  app.delete("/api/trades/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteTradeExecution(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete trade" });
    }
  });

  // Broker Connections routes
  app.get("/api/broker-connections", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connections = await storage.getBrokerConnections(userId);
      
      // Return connections without encrypted tokens
      const safeConnections = connections.map((c) => ({
        id: c.id,
        brokerName: c.brokerName,
        status: c.status,
        testMode: c.testMode,
        environment: c.environment,
        accountId: c.accountId,
        accountType: c.accountType,
        connectedAt: c.connectedAt,
        lastSync: c.lastSync,
        syncEnabled: c.syncEnabled,
        errorMessage: c.errorMessage,
        hasTokens: !!c.encryptedAccessToken,
      }));
      
      res.json(safeConnections);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch broker connections" });
    }
  });

  app.patch("/api/broker-connections/:id/test-mode", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { testMode } = req.body;
      
      if (typeof testMode !== "boolean") {
        return res.status(400).json({ error: "testMode must be a boolean" });
      }
      
      const connection = await storage.getBrokerConnection(req.params.id);
      if (!connection || connection.userId !== userId) {
        return res.status(404).json({ error: "Connection not found" });
      }
      
      await storage.updateBrokerConnectionTestMode(req.params.id, testMode);
      res.json({ success: true, testMode });
    } catch (error) {
      res.status(500).json({ error: "Failed to update test mode" });
    }
  });

  app.delete("/api/broker-connections/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connection = await storage.getBrokerConnection(req.params.id);
      
      if (!connection || connection.userId !== userId) {
        return res.status(404).json({ error: "Connection not found" });
      }
      
      await storage.deleteBrokerConnection(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete connection" });
    }
  });

  // Alpaca OAuth routes
  const ALPACA_CLIENT_ID = process.env.ALPACA_CLIENT_ID;
  const ALPACA_CLIENT_SECRET = process.env.ALPACA_CLIENT_SECRET;
  const ALPACA_REDIRECT_URI = `${process.env.BASE_URL || "http://localhost:5000"}/api/oauth/alpaca/callback`;

  app.get("/api/oauth/alpaca/authorize", requireAuth, async (req, res) => {
    try {
      if (!ALPACA_CLIENT_ID) {
        return res.status(500).json({ error: "Alpaca OAuth not configured" });
      }

      const userId = (req.user as any).id;
      const environment = (req.query.environment as string) || "paper";
      
      // Generate CSRF state token
      const state = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      
      await storage.createOAuthState({
        state,
        userId,
        brokerName: `alpaca_${environment}`, // Track environment in broker name
        expiresAt,
      });
      
      const authUrl = getAuthorizationUrl(ALPACA_CLIENT_ID, ALPACA_REDIRECT_URI, state);
      res.json({ authUrl });
    } catch (error) {
      console.error("Error generating Alpaca auth URL:", error);
      res.status(500).json({ error: "Failed to initiate OAuth" });
    }
  });

  app.get("/api/oauth/alpaca/callback", async (req, res) => {
    try {
      const { code, state } = req.query;
      
      if (!code || !state || typeof code !== "string" || typeof state !== "string") {
        return res.redirect("/?error=invalid_callback");
      }

      if (!ALPACA_CLIENT_ID || !ALPACA_CLIENT_SECRET) {
        return res.redirect("/?error=oauth_not_configured");
      }

      // Validate state and get user
      const oauthState = await storage.getOAuthState(state);
      if (!oauthState) {
        return res.redirect("/?error=invalid_state");
      }

      if (oauthState.expiresAt < new Date()) {
        await storage.deleteOAuthState(state);
        return res.redirect("/?error=state_expired");
      }

      const userId = oauthState.userId;
      const environment = oauthState.brokerName.replace("alpaca_", "") as AlpacaEnvironment;
      
      // Exchange code for tokens
      const tokens = await exchangeCodeForTokens(
        code,
        ALPACA_CLIENT_ID,
        ALPACA_CLIENT_SECRET,
        ALPACA_REDIRECT_URI
      );

      // Get account info to verify connection
      const client = new AlpacaClient(tokens.accessToken, environment);
      const account = await client.getAccount();

      // Check if connection already exists for this user/broker/environment
      let connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      
      if (connection) {
        // Update existing connection
        await storage.updateBrokerConnectionTokens(
          connection.id,
          tokens.accessToken,
          tokens.refreshToken || "",
          new Date(Date.now() + (tokens.expiresIn || 3600) * 1000),
          tokens.scope.split(" ")
        );
        await storage.updateBrokerConnectionStatus(connection.id, "connected", new Date());
      } else {
        // Create new connection
        connection = await storage.createBrokerConnection({
          userId,
          brokerName: "alpaca",
          status: "connected",
          testMode: environment === "paper",
          environment,
          encryptedAccessToken: encryptToken(tokens.accessToken),
          encryptedRefreshToken: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
          tokenExpiresAt: new Date(Date.now() + (tokens.expiresIn || 3600) * 1000),
          scopes: tokens.scope.split(" "),
          accountId: account.account_number,
          accountType: account.status,
          syncEnabled: true,
        });
      }

      // Clean up OAuth state
      await storage.deleteOAuthState(state);

      // Create notification
      await storage.createNotification({
        userId,
        type: "broker_connected",
        title: "Alpaca Connected",
        message: `Your Alpaca ${environment === "paper" ? "Paper Trading" : "Live"} account has been connected successfully`,
        metadata: { connectionId: connection.id, environment },
        isRead: false,
      });

      // Redirect to trader dashboard
      res.redirect("/trader?connected=alpaca");
    } catch (error) {
      console.error("Alpaca OAuth callback error:", error);
      res.redirect("/?error=oauth_failed");
    }
  });

  // Alpaca account/trading routes
  app.get("/api/alpaca/account", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const environment = (req.query.environment as AlpacaEnvironment) || "paper";
      
      const connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      if (!connection || !connection.encryptedAccessToken) {
        return res.status(404).json({ error: "Alpaca not connected" });
      }

      const accessToken = decryptToken(connection.encryptedAccessToken);
      const client = new AlpacaClient(accessToken, environment);
      const account = await client.getAccount();
      
      res.json(account);
    } catch (error) {
      console.error("Error fetching Alpaca account:", error);
      res.status(500).json({ error: "Failed to fetch account" });
    }
  });

  app.get("/api/alpaca/positions", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const environment = (req.query.environment as AlpacaEnvironment) || "paper";
      
      const connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      if (!connection || !connection.encryptedAccessToken) {
        return res.status(404).json({ error: "Alpaca not connected" });
      }

      const accessToken = decryptToken(connection.encryptedAccessToken);
      const client = new AlpacaClient(accessToken, environment);
      const positions = await client.getPositions();
      
      res.json(positions);
    } catch (error) {
      console.error("Error fetching Alpaca positions:", error);
      res.status(500).json({ error: "Failed to fetch positions" });
    }
  });

  app.get("/api/alpaca/orders", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const environment = (req.query.environment as AlpacaEnvironment) || "paper";
      const status = req.query.status as "open" | "closed" | "all" | undefined;
      
      const connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      if (!connection || !connection.encryptedAccessToken) {
        return res.status(404).json({ error: "Alpaca not connected" });
      }

      const accessToken = decryptToken(connection.encryptedAccessToken);
      const client = new AlpacaClient(accessToken, environment);
      const orders = await client.getOrders(status);
      
      res.json(orders);
    } catch (error) {
      console.error("Error fetching Alpaca orders:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  app.post("/api/alpaca/orders", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const environment = (req.query.environment as AlpacaEnvironment) || "paper";
      
      const connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      if (!connection || !connection.encryptedAccessToken) {
        return res.status(404).json({ error: "Alpaca not connected" });
      }

      // Safety check: require testMode to be true for paper, false for live
      if (connection.testMode !== (environment === "paper")) {
        return res.status(400).json({ 
          error: "Test mode mismatch - please ensure your connection settings match the trading environment" 
        });
      }

      const accessToken = decryptToken(connection.encryptedAccessToken);
      const client = new AlpacaClient(accessToken, environment);
      const order = await client.placeOrder(req.body);
      
      // Create notification for order placement
      await storage.createNotification({
        userId,
        type: "execution_completed",
        title: `Order Placed (${environment === "paper" ? "Paper" : "Live"})`,
        message: `${order.side.toUpperCase()} ${order.qty || order.notional} ${order.symbol}`,
        metadata: { orderId: order.id, environment },
        isRead: false,
      });
      
      res.json(order);
    } catch (error: any) {
      console.error("Error placing Alpaca order:", error);
      res.status(500).json({ error: error.message || "Failed to place order" });
    }
  });

  app.delete("/api/alpaca/orders/:orderId", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const environment = (req.query.environment as AlpacaEnvironment) || "paper";
      
      const connection = await storage.getBrokerConnectionByUserBrokerEnv(userId, "alpaca", environment);
      if (!connection || !connection.encryptedAccessToken) {
        return res.status(404).json({ error: "Alpaca not connected" });
      }

      const accessToken = decryptToken(connection.encryptedAccessToken);
      const client = new AlpacaClient(accessToken, environment);
      await client.cancelOrder(req.params.orderId);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error cancelling Alpaca order:", error);
      res.status(500).json({ error: "Failed to cancel order" });
    }
  });

  // ============================================================================
  // TRADEPASTE V1 - Executable Intent Routes
  // ============================================================================

  // Create a new executable intent
  app.post("/api/intents", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      
      // Validate request body with Zod schema
      const validatedData = insertExecutableIntentSchema
        .omit({ creatorId: true, slug: true })
        .extend({
          intentType: z.enum(['spot', 'perp', 'swap']),
          venue: z.enum(['binance', 'kraken', 'coinbase', 'jupiter', 'zerox']),
          instrumentId: z.string().min(1, 'Trading pair is required').max(50),
          side: z.enum(['buy', 'sell']),
          sizeType: z.enum(['notional', 'units']),
          sizeValue: z.union([z.string(), z.number()]).transform(v => String(v)),
          priceType: z.enum(['market', 'limit', 'fixed']),
          priceValue: z.union([z.string(), z.number(), z.null()]).optional().transform(v => v ? String(v) : null),
          chainFamily: z.enum(['solana', 'evm']).nullable().optional(),
          chainId: z.string().nullable().optional(),
          degenMode: z.boolean().optional().default(false),
          highSlippage: z.boolean().optional().default(false),
          notes: z.string().max(500).nullable().optional(),
        })
        .parse(req.body);
      
      // Validate notes for prohibited words (normalized check)
      if (validatedData.notes) {
        const normalizedNotes = validatedData.notes.toLowerCase().replace(/[^a-z\s]/g, ' ');
        for (const phrase of PROHIBITED_WORDS) {
          const normalizedPhrase = phrase.toLowerCase();
          // Check for word boundary matches
          const regex = new RegExp(`\\b${normalizedPhrase.replace(/\s+/g, '\\s+')}\\b`);
          if (regex.test(normalizedNotes)) {
            return res.status(400).json({ 
              error: `Notes cannot contain prohibited language: "${phrase}"` 
            });
          }
        }
      }
      
      // Validate limit orders have price
      if (validatedData.priceType === 'limit' && !validatedData.priceValue) {
        return res.status(400).json({ error: 'Limit orders require a price value' });
      }
      
      // Generate unique slug
      let slug = generateSlug();
      let existing = await storage.getExecutableIntentBySlug(slug);
      while (existing) {
        slug = generateSlug();
        existing = await storage.getExecutableIntentBySlug(slug);
      }
      
      const intent = await storage.createExecutableIntent({
        creatorId: userId,
        intentType: validatedData.intentType,
        venue: validatedData.venue,
        instrumentId: validatedData.instrumentId,
        side: validatedData.side,
        sizeType: validatedData.sizeType,
        sizeValue: validatedData.sizeValue,
        priceType: validatedData.priceType,
        priceValue: validatedData.priceValue,
        chainFamily: validatedData.chainFamily || null,
        chainId: validatedData.chainId || null,
        degenMode: validatedData.degenMode,
        highSlippage: validatedData.highSlippage,
        slug,
        notes: validatedData.notes || null,
        disclosuresVersion: '1.0',
      });
      
      res.json({
        intent,
        shareUrl: `/t/${slug}`,
      });
    } catch (error: any) {
      console.error("Error creating intent:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: error.errors[0].message });
      }
      res.status(500).json({ error: "Failed to create intent" });
    }
  });

  // Get user's created intents
  app.get("/api/intents", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const intents = await storage.getExecutableIntentsByCreator(userId);
      res.json(intents);
    } catch (error) {
      console.error("Error fetching intents:", error);
      res.status(500).json({ error: "Failed to fetch intents" });
    }
  });

  // Get intent by ID (authenticated)
  app.get("/api/intents/:intentId", requireAuth, async (req, res) => {
    try {
      const intent = await storage.getExecutableIntentById(req.params.intentId);
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }
      res.json(intent);
    } catch (error) {
      console.error("Error fetching intent:", error);
      res.status(500).json({ error: "Failed to fetch intent" });
    }
  });

  // PUBLIC: Get intent by slug (for /t/:slug share links)
  // No authentication required - this is the public share link endpoint
  app.get("/api/t/:slug", async (req, res) => {
    try {
      const intent = await storage.getExecutableIntentBySlug(req.params.slug);
      if (!intent) {
        return res.status(404).json({ error: "Trade link not found" });
      }
      
      // Log link open event
      await storage.createExecutionEvent({
        intentId: intent.id,
        userId: 'anonymous', // Will be updated if user authenticates
        eventType: 'link_open',
        ipAddress: req.ip || null,
        userAgent: req.get('User-Agent') || null,
      });
      
      res.json(intent);
    } catch (error) {
      console.error("Error fetching intent by slug:", error);
      res.status(500).json({ error: "Failed to fetch trade link" });
    }
  });

  // Delete intent (creator only)
  app.delete("/api/intents/:intentId", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const intent = await storage.getExecutableIntentById(req.params.intentId);
      
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }
      
      if (intent.creatorId !== userId) {
        return res.status(403).json({ error: "Not authorized to delete this intent" });
      }
      
      await storage.deleteExecutableIntent(req.params.intentId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting intent:", error);
      res.status(500).json({ error: "Failed to delete intent" });
    }
  });

  // ============================================================================
  // Trade Execution (MANDATORY REVIEW - V1 Critical Path)
  // ============================================================================

  // Log review started event (user opened review screen)
  app.post("/api/intents/:intentId/review-started", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const intent = await storage.getExecutableIntentById(req.params.intentId);
      
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }

      await storage.createExecutionEvent({
        intentId: intent.id,
        userId,
        eventType: 'review_started',
        ipAddress: req.ip || null,
        userAgent: req.get('User-Agent') || null,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error logging review started:", error);
      res.status(500).json({ error: "Failed to log review started" });
    }
  });

  // Execute a trade intent (requires authenticated user + MANDATORY review acknowledgment)
  // V1 CRITICAL INVARIANT: All executions MUST go through review screen
  app.post("/api/execute", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { intentId, executedSizeValue, slippageTolerance, reviewAcknowledged } = req.body;

      if (!intentId) {
        return res.status(400).json({ error: "Intent ID is required" });
      }

      // V1 CRITICAL: Enforce mandatory review acknowledgment
      // This prevents bypassing the review screen via direct API calls
      if (reviewAcknowledged !== true) {
        return res.status(400).json({ 
          error: "Review acknowledgment required",
          code: "REVIEW_REQUIRED",
          message: "You must acknowledge the review screen before executing trades"
        });
      }

      // Fetch the intent
      const intent = await storage.getExecutableIntentById(intentId);
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }

      // Log execution attempt
      const attemptEvent = await storage.createExecutionEvent({
        intentId: intent.id,
        userId,
        eventType: 'execution_attempt',
        executedSizeType: intent.sizeType,
        executedSizeValue: executedSizeValue || intent.sizeValue,
      });

      // Determine venue type
      const isDex = ['jupiter', 'zerox'].includes(intent.venue.toLowerCase());
      const venueIsCex = isCexVenue(intent.venue.toLowerCase());

      // For CEX venues (stubbed in V1 - proper interface for credential cutover)
      if (venueIsCex) {
        const venue = intent.venue.toLowerCase() as CexVenue;
        
        // Region validation (V1: default to US, would use user profile in production)
        const userRegion = 'US';
        const intentType = intent.intentType?.toLowerCase() === 'perp' ? 'perp' : 'spot';
        const regionCheck = validateRegionAccess(venue, userRegion, intentType as 'spot' | 'perp');
        
        if (!regionCheck.allowed) {
          await storage.createExecutionEvent({
            intentId: intent.id,
            userId,
            eventType: 'execution_failure',
            errorMessage: regionCheck.reason || 'Region blocked',
            errorCode: 'REGION_BLOCKED',
            executedSizeType: intent.sizeType,
            executedSizeValue: executedSizeValue || intent.sizeValue,
          });
          
          return res.status(403).json({
            success: false,
            error: regionCheck.reason,
            errorCode: 'REGION_BLOCKED',
            eventId: attemptEvent.id,
          });
        }
        
        const parsedInstrument = intent.instrumentId.split('/');
        const symbol = normalizeInstrumentId(venue, intent.instrumentId);
        
        // Build order from intent
        const cexOrder = {
          venue,
          symbol,
          side: intent.side.toLowerCase() as 'buy' | 'sell',
          type: (intent.priceType === 'market' ? 'market' : 'limit') as 'market' | 'limit',
          quantity: parseFloat(executedSizeValue || intent.sizeValue),
          price: intent.priceValue ? parseFloat(intent.priceValue) : undefined,
        };

        // In production, would fetch stored credentials
        // For V1, passing null triggers stub behavior
        const result = await submitCexOrder(cexOrder, null);
        
        if (result.success) {
          const explorerUrl = getCexExplorerUrl(venue, result.orderId || '');
          
          await storage.createExecutionEvent({
            intentId: intent.id,
            userId,
            eventType: 'execution_success',
            venueOrderId: result.orderId,
            executedSizeType: intent.sizeType,
            executedSizeValue: executedSizeValue || intent.sizeValue,
          });

          return res.json({
            success: true,
            eventId: attemptEvent.id,
            venueOrderId: result.orderId,
            status: result.status,
            explorerUrl,
            message: result.stub ? `CEX execution for ${intent.venue} is stubbed in V1` : undefined,
            stub: result.stub,
          });
        } else {
          await storage.createExecutionEvent({
            intentId: intent.id,
            userId,
            eventType: 'execution_failure',
            errorMessage: result.error,
            executedSizeType: intent.sizeType,
            executedSizeValue: executedSizeValue || intent.sizeValue,
          });

          return res.status(400).json({
            success: false,
            error: result.error,
            eventId: attemptEvent.id,
          });
        }
      }

      // For DEX venues (real execution path - to be implemented)
      if (isDex) {
        // TODO: Implement real DEX execution via Jupiter (Solana) or 0x (Base)
        // For now, return a placeholder success
        
        const mockTxHash = intent.venue.toLowerCase() === 'jupiter' 
          ? `sol_${Date.now().toString(16)}` 
          : `0x${Date.now().toString(16)}`;

        const explorerUrl = intent.venue.toLowerCase() === 'jupiter'
          ? `https://solscan.io/tx/${mockTxHash}`
          : `https://basescan.org/tx/${mockTxHash}`;

        // Create success event
        await storage.createExecutionEvent({
          intentId: intent.id,
          userId,
          eventType: 'execution_success',
          txHash: mockTxHash,
          explorerUrl,
          executedSizeType: intent.sizeType,
          executedSizeValue: executedSizeValue || intent.sizeValue,
        });

        return res.json({
          success: true,
          eventId: attemptEvent.id,
          txHash: mockTxHash,
          explorerUrl,
          message: `DEX execution placeholder - real ${intent.venue} integration pending`,
          stub: true,
        });
      }

      // Unknown venue
      await storage.createExecutionEvent({
        intentId: intent.id,
        userId,
        eventType: 'execution_failure',
        errorCode: 'UNKNOWN_VENUE',
        errorMessage: `Unknown venue: ${intent.venue}`,
      });

      return res.status(400).json({
        success: false,
        errorMessage: `Unknown venue: ${intent.venue}`,
      });

    } catch (error: any) {
      console.error("Execution error:", error);
      res.status(500).json({ 
        success: false, 
        errorMessage: error.message || "Execution failed" 
      });
    }
  });

  // Get execution history for a user
  app.get("/api/executions", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const events = await storage.getExecutionEventsByUser(userId);
      res.json(events);
    } catch (error) {
      console.error("Error fetching executions:", error);
      res.status(500).json({ error: "Failed to fetch execution history" });
    }
  });

  // Get execution events for an intent
  app.get("/api/intents/:intentId/executions", requireAuth, async (req, res) => {
    try {
      const events = await storage.getExecutionEventsByIntent(req.params.intentId);
      res.json(events);
    } catch (error) {
      console.error("Error fetching intent executions:", error);
      res.status(500).json({ error: "Failed to fetch execution history" });
    }
  });

  // ============================================================================
  // Jupiter DEX Integration (Solana)
  // ============================================================================

  // Zod schemas for Jupiter API validation
  const jupiterQuoteSchema = z.object({
    inputMint: z.string().optional(),
    outputMint: z.string().optional(),
    amount: z.union([z.number().positive(), z.string()]),
    slippageBps: z.number().min(1).max(5000).optional().default(50),
    instrumentId: z.string().regex(/^[A-Za-z0-9]+\/[A-Za-z0-9]+$/, "Must be TOKEN1/TOKEN2 format").optional(),
    side: z.enum(['BUY', 'SELL', 'buy', 'sell']).optional(),
  }).refine(
    (data) => (data.inputMint && data.outputMint) || data.instrumentId,
    { message: "Either inputMint/outputMint or instrumentId is required" }
  );

  const jupiterSwapSchema = z.object({
    userPublicKey: z.string().min(32).max(50),
    // Validate minimal required fields from Jupiter quote, allow extras via passthrough
    quoteResponse: z.object({
      inputMint: z.string().min(32),
      outputMint: z.string().min(32),
      inAmount: z.string(),
      outAmount: z.string(),
      slippageBps: z.number(),
    }).passthrough(), // Allow Jupiter's extra fields
    priorityFee: z.number().min(0).max(100000000).optional().default(10000),
  });

  // Get Jupiter quote for a swap
  app.post("/api/jupiter/quote", async (req, res) => {
    try {
      // Validate input with Zod
      const validationResult = jupiterQuoteSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }
      
      const { inputMint, outputMint, amount, slippageBps, instrumentId, side } = validationResult.data;
      
      // Support both direct mints and instrument ID parsing
      let resolvedInputMint = inputMint;
      let resolvedOutputMint = outputMint;
      
      if (instrumentId) {
        const parsed = parseInstrumentId(instrumentId);
        if (!parsed) {
          return res.status(400).json({ error: "Invalid instrument ID format (expected e.g., SOL/USDC)" });
        }
        // For BUY side, we're buying the first token with the second (e.g., BUY SOL/USDC means USDC -> SOL)
        // For SELL side, we're selling the first token for the second (e.g., SELL SOL/USDC means SOL -> USDC)
        const normalizedSide = side?.toUpperCase();
        if (normalizedSide === 'BUY') {
          resolvedInputMint = parsed.outputMint;
          resolvedOutputMint = parsed.inputMint;
        } else {
          resolvedInputMint = parsed.inputMint;
          resolvedOutputMint = parsed.outputMint;
        }
      }
      
      if (!resolvedInputMint || !resolvedOutputMint) {
        return res.status(400).json({ error: "inputMint and outputMint could not be resolved" });
      }
      
      // Convert amount to base units if needed
      const inputDecimals = getTokenDecimals(resolvedInputMint);
      const amountInBaseUnits = typeof amount === 'number' 
        ? toBaseUnits(amount, inputDecimals)
        : amount;
      
      const quote = await getJupiterQuote({
        inputMint: resolvedInputMint,
        outputMint: resolvedOutputMint,
        amount: amountInBaseUnits,
        slippageBps: slippageBps || 50,
      });
      
      if ('error' in quote) {
        return res.status(400).json(quote);
      }
      
      // Add human-readable info
      const outputDecimals = getTokenDecimals(resolvedOutputMint);
      const readableOutAmount = parseInt(quote.outAmount) / Math.pow(10, outputDecimals);
      
      res.json({
        ...quote,
        readableInAmount: parseInt(quote.inAmount) / Math.pow(10, inputDecimals),
        readableOutAmount,
        inputDecimals,
        outputDecimals,
      });
    } catch (error: any) {
      console.error("[Jupiter Quote Error]", error);
      res.status(500).json({ error: "Failed to get quote", message: error.message });
    }
  });

  // Build Jupiter swap transaction (requires user wallet address)
  app.post("/api/jupiter/swap", async (req, res) => {
    try {
      // Validate input with Zod
      const validationResult = jupiterSwapSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }
      
      const { userPublicKey, quoteResponse, priorityFee } = validationResult.data;
      
      const swapResponse = await buildJupiterSwapTransaction({
        userPublicKey,
        quoteResponse,
        prioritizationFeeLamports: priorityFee,
      });
      
      if ('error' in swapResponse) {
        return res.status(400).json(swapResponse);
      }
      
      res.json(swapResponse);
    } catch (error: any) {
      console.error("[Jupiter Swap Error]", error);
      res.status(500).json({ error: "Failed to build swap transaction", message: error.message });
    }
  });

  // Log Jupiter swap result (success or failure after wallet execution)
  const jupiterLogResultSchema = z.object({
    intentId: z.string().uuid(),
    success: z.boolean(),
    txHash: z.string().min(32).optional(), // Solana signatures are 88 chars
    explorerUrl: z.string().url().optional(),
    errorMessage: z.string().max(500).optional(),
  });

  app.post("/api/jupiter/log-result", requireAuth, async (req, res) => {
    try {
      const validationResult = jupiterLogResultSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }

      const { intentId, success, txHash, explorerUrl, errorMessage } = validationResult.data;
      const userId = (req.user as any).id;

      // Verify the intent exists
      const intent = await storage.getExecutableIntentById(intentId);
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }

      // Verify user has a prior execution_attempt for this intent
      // This ensures log-result can only be called after an execution attempt
      const userEvents = await storage.getExecutionEventsByIntent(intentId);
      const hasAttempt = userEvents.some(e => 
        e.userId === userId && e.eventType === 'execution_attempt'
      );
      if (!hasAttempt) {
        return res.status(403).json({ 
          error: "No prior execution attempt found",
          message: "You must initiate an execution attempt before logging results"
        });
      }

      const eventType = success ? 'execution_success' : 'execution_failure';
      
      await storage.createExecutionEvent({
        intentId,
        userId,
        eventType,
        txHash,
        explorerUrl,
        errorCode: success ? undefined : 'JUPITER_SWAP_FAILED',
        errorMessage,
      });

      res.json({ success: true, logged: true });
    } catch (error: any) {
      console.error("[Jupiter Log Result Error]", error);
      res.status(500).json({ error: "Failed to log result", message: error.message });
    }
  });

  // Get supported tokens for Jupiter
  app.get("/api/jupiter/tokens", async (_req, res) => {
    res.json({
      tokens: Object.entries(SOLANA_TOKENS).map(([symbol, mint]) => ({
        symbol,
        mint,
        decimals: getTokenDecimals(mint),
      })),
    });
  });

  // ============================================================================
  // 0x API (Base DEX) Routes
  // ============================================================================

  const zeroxQuoteSchema = z.object({
    sellToken: z.string().min(10).optional(),
    buyToken: z.string().min(10).optional(),
    instrumentId: z.string().regex(/^[A-Za-z0-9]+\/[A-Za-z0-9]+$/).optional(),
    sellAmount: z.string().min(1),
    taker: z.string().min(40).max(44), // Ethereum address
    slippageBps: z.number().min(1).max(5000).optional().default(100), // 1% default
    side: z.enum(['buy', 'sell']).optional().default('sell'),
  }).refine(
    (data) => (data.sellToken && data.buyToken) || data.instrumentId,
    { message: "Either sellToken/buyToken or instrumentId is required" }
  );

  // Get 0x indicative price
  app.post("/api/zerox/price", async (req, res) => {
    try {
      const validationResult = zeroxQuoteSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }

      const { sellToken, buyToken, instrumentId, sellAmount, taker, slippageBps, side } = validationResult.data;
      
      let resolvedSellToken = sellToken;
      let resolvedBuyToken = buyToken;
      
      if (instrumentId) {
        const parsed = parseZeroxInstrumentId(instrumentId);
        if (!parsed) {
          return res.status(400).json({ error: "Invalid instrument ID format" });
        }
        if (side === 'buy') {
          resolvedSellToken = parsed.buyToken;
          resolvedBuyToken = parsed.sellToken;
        } else {
          resolvedSellToken = parsed.sellToken;
          resolvedBuyToken = parsed.buyToken;
        }
      }

      const apiKey = process.env.ZEROX_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "0x API key not configured" });
      }

      const price = await getZeroxPrice({
        sellToken: resolvedSellToken!,
        buyToken: resolvedBuyToken!,
        sellAmount,
        taker,
        slippageBps,
        apiKey,
      });

      if ('error' in price) {
        return res.status(400).json(price);
      }

      res.json(price);
    } catch (error: any) {
      console.error("[0x Price Error]", error);
      res.status(500).json({ error: "Failed to get price", message: error.message });
    }
  });

  // Get 0x firm quote with transaction data
  app.post("/api/zerox/quote", async (req, res) => {
    try {
      const validationResult = zeroxQuoteSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }

      const { sellToken, buyToken, instrumentId, sellAmount, taker, slippageBps, side } = validationResult.data;
      
      let resolvedSellToken = sellToken;
      let resolvedBuyToken = buyToken;
      
      if (instrumentId) {
        const parsed = parseZeroxInstrumentId(instrumentId);
        if (!parsed) {
          return res.status(400).json({ error: "Invalid instrument ID format" });
        }
        if (side === 'buy') {
          resolvedSellToken = parsed.buyToken;
          resolvedBuyToken = parsed.sellToken;
        } else {
          resolvedSellToken = parsed.sellToken;
          resolvedBuyToken = parsed.buyToken;
        }
      }

      const apiKey = process.env.ZEROX_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "0x API key not configured" });
      }

      const quote = await getZeroxQuote({
        sellToken: resolvedSellToken!,
        buyToken: resolvedBuyToken!,
        sellAmount,
        taker,
        slippageBps,
        apiKey,
      });

      if ('error' in quote) {
        return res.status(400).json(quote);
      }

      // Add readable amounts
      const sellDecimals = getZeroxTokenDecimals(resolvedSellToken!);
      const buyDecimals = getZeroxTokenDecimals(resolvedBuyToken!);
      const readableSellAmount = parseFloat(quote.sellAmount) / Math.pow(10, sellDecimals);
      const readableBuyAmount = parseFloat(quote.buyAmount) / Math.pow(10, buyDecimals);

      res.json({
        ...quote,
        readableSellAmount,
        readableBuyAmount,
        sellDecimals,
        buyDecimals,
      });
    } catch (error: any) {
      console.error("[0x Quote Error]", error);
      res.status(500).json({ error: "Failed to get quote", message: error.message });
    }
  });

  // Log 0x swap result (success or failure after wallet execution)
  const zeroxLogResultSchema = z.object({
    intentId: z.string().uuid(),
    success: z.boolean(),
    txHash: z.string().min(64).optional(), // Ethereum tx hashes are 66 chars with 0x prefix
    explorerUrl: z.string().url().optional(),
    errorMessage: z.string().max(500).optional(),
  });

  app.post("/api/zerox/log-result", requireAuth, async (req, res) => {
    try {
      const validationResult = zeroxLogResultSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed",
          details: validationResult.error.flatten().fieldErrors
        });
      }

      const { intentId, success, txHash, explorerUrl, errorMessage } = validationResult.data;
      const userId = (req.user as any).id;

      // Verify the intent exists
      const intent = await storage.getExecutableIntentById(intentId);
      if (!intent) {
        return res.status(404).json({ error: "Intent not found" });
      }

      // Verify user has a prior execution_attempt for this intent
      const userEvents = await storage.getExecutionEventsByIntent(intentId);
      const hasAttempt = userEvents.some(e => 
        e.userId === userId && e.eventType === 'execution_attempt'
      );
      if (!hasAttempt) {
        return res.status(403).json({ 
          error: "No prior execution attempt found",
          message: "You must initiate an execution attempt before logging results"
        });
      }

      const eventType = success ? 'execution_success' : 'execution_failure';
      
      await storage.createExecutionEvent({
        intentId,
        userId,
        eventType,
        txHash,
        explorerUrl,
        errorCode: success ? undefined : 'ZEROX_SWAP_FAILED',
        errorMessage,
      });

      res.json({ success: true, logged: true });
    } catch (error: any) {
      console.error("[0x Log Result Error]", error);
      res.status(500).json({ error: "Failed to log result", message: error.message });
    }
  });

  // Get supported tokens for 0x on Base
  app.get("/api/zerox/tokens", async (_req, res) => {
    res.json({
      tokens: Object.entries(BASE_TOKENS).map(([symbol, address]) => ({
        symbol,
        address,
        decimals: getZeroxTokenDecimals(address),
        chain: 'base',
        chainId: 8453,
      })),
    });
  });

  // ============================================================================
  // Venue Connections (CEX/DEX)
  // ============================================================================

  // Get user's venue connections
  app.get("/api/venues", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connections = await storage.getVenueConnectionsByUser(userId);
      // Don't expose encrypted tokens
      const safeConnections = connections.map(c => ({
        id: c.id,
        venueType: c.venueType,
        venueName: c.venueName,
        status: c.status,
        walletAddress: c.walletAddress,
        chainFamily: c.chainFamily,
        connectedAt: c.connectedAt,
        lastUsed: c.lastUsed,
      }));
      res.json(safeConnections);
    } catch (error) {
      console.error("Error fetching venue connections:", error);
      res.status(500).json({ error: "Failed to fetch venue connections" });
    }
  });

  // Connect DEX wallet
  app.post("/api/venues/dex", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const { venueName, walletAddress, chainFamily } = req.body;
      
      if (!venueName || !walletAddress || !chainFamily) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      
      // Check if connection already exists
      const existing = await storage.getVenueConnectionByUserAndVenue(userId, venueName);
      if (existing) {
        // Update existing connection
        await storage.updateVenueConnectionWallet(existing.id, walletAddress, chainFamily);
        const updated = await storage.getVenueConnectionById(existing.id);
        return res.json(updated);
      }
      
      // Create new connection
      const connection = await storage.createVenueConnection({
        userId,
        venueType: 'dex',
        venueName,
        walletAddress,
        chainFamily,
        status: 'connected',
      });
      
      res.json(connection);
    } catch (error) {
      console.error("Error connecting DEX wallet:", error);
      res.status(500).json({ error: "Failed to connect wallet" });
    }
  });

  // Disconnect venue
  app.delete("/api/venues/:connectionId", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      const connection = await storage.getVenueConnectionById(req.params.connectionId);
      
      if (!connection) {
        return res.status(404).json({ error: "Connection not found" });
      }
      
      if (connection.userId !== userId) {
        return res.status(403).json({ error: "Not authorized" });
      }
      
      await storage.deleteVenueConnection(req.params.connectionId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error disconnecting venue:", error);
      res.status(500).json({ error: "Failed to disconnect venue" });
    }
  });

  // ============================================================================
  // User Preferences (Degen Mode, Sizing Defaults)
  // ============================================================================

  // Get user preferences
  app.get("/api/preferences", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      let prefs = await storage.getUserPreferences(userId);
      
      // Create default preferences if none exist
      if (!prefs) {
        prefs = await storage.createUserPreferences({
          userId,
          degenMode: false,
          preferredCurrency: 'USD',
        });
      }
      
      res.json(prefs);
    } catch (error) {
      console.error("Error fetching preferences:", error);
      res.status(500).json({ error: "Failed to fetch preferences" });
    }
  });

  // Update user preferences
  app.patch("/api/preferences", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      let prefs = await storage.getUserPreferences(userId);
      
      if (!prefs) {
        prefs = await storage.createUserPreferences({
          userId,
          degenMode: false,
          preferredCurrency: 'USD',
        });
      }
      
      // Special handling for degen mode
      const updates: any = {};
      if (req.body.degenMode !== undefined) {
        updates.degenMode = req.body.degenMode;
        if (req.body.degenMode && !prefs.degenModeUnlockedAt) {
          updates.degenModeUnlockedAt = new Date();
        }
      }
      if (req.body.defaultSlippageTolerance !== undefined) {
        updates.defaultSlippageTolerance = req.body.defaultSlippageTolerance;
      }
      if (req.body.defaultSizingVenue !== undefined) {
        updates.defaultSizingVenue = req.body.defaultSizingVenue;
      }
      if (req.body.region !== undefined) {
        updates.region = req.body.region;
      }
      
      const updated = await storage.updateUserPreferences(userId, updates);
      res.json(updated);
    } catch (error) {
      console.error("Error updating preferences:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  // ============================================================================
  // Execution Events (Observability)
  // ============================================================================

  // Log execution event
  app.post("/api/execution-events", requireAuth, async (req, res) => {
    try {
      const userId = (req.user as any).id;
      
      const event = await storage.createExecutionEvent({
        intentId: req.body.intentId,
        userId,
        eventType: req.body.eventType,
        venueOrderId: req.body.venueOrderId || null,
        txHash: req.body.txHash || null,
        explorerUrl: req.body.explorerUrl || null,
        errorCode: req.body.errorCode || null,
        errorMessage: req.body.errorMessage || null,
        executedSizeType: req.body.executedSizeType || null,
        executedSizeValue: req.body.executedSizeValue || null,
        executedPriceValue: req.body.executedPriceValue || null,
        expectedPrice: req.body.expectedPrice || null,
        actualPrice: req.body.actualPrice || null,
        slippagePercent: req.body.slippagePercent || null,
        ipAddress: req.ip || null,
        userAgent: req.get('User-Agent') || null,
      });
      
      res.json(event);
    } catch (error) {
      console.error("Error logging execution event:", error);
      res.status(500).json({ error: "Failed to log event" });
    }
  });

  // Get execution events for an intent
  app.get("/api/execution-events/:intentId", requireAuth, async (req, res) => {
    try {
      const events = await storage.getExecutionEventsByIntent(req.params.intentId);
      res.json(events);
    } catch (error) {
      console.error("Error fetching execution events:", error);
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
