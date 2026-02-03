import { describe, it, expect, beforeEach } from 'vitest';
import { MemStorage } from './storage';
import type { InsertUser, InsertTradeExecution, InsertNotification, InsertStrategyCollection } from '@shared/schema';

describe('MemStorage', () => {
  let storage: MemStorage;

  beforeEach(() => {
    storage = new MemStorage();
  });

  describe('Users', () => {
    it('should create a user', async () => {
      const insertUser: InsertUser = {
        username: 'testuser',
        password: 'hashedpassword123',
      };

      const user = await storage.createUser(insertUser);

      expect(user.id).toBeDefined();
      expect(user.username).toBe('testuser');
      expect(user.password).toBe('hashedpassword123');
    });

    it('should get user by id', async () => {
      const created = await storage.createUser({ username: 'test1', password: 'pass1' });
      const fetched = await storage.getUser(created.id);

      expect(fetched).toBeDefined();
      expect(fetched?.username).toBe('test1');
    });

    it('should get user by username', async () => {
      await storage.createUser({ username: 'unique123', password: 'pass' });
      const fetched = await storage.getUserByUsername('unique123');

      expect(fetched).toBeDefined();
      expect(fetched?.username).toBe('unique123');
    });

    it('should return undefined for non-existent user', async () => {
      const user = await storage.getUser('nonexistent');
      expect(user).toBeUndefined();
    });
  });

  describe('Trade Executions', () => {
    const mockUserId = 'test-user-123';

    it('should create equity trade', async () => {
      const trade: InsertTradeExecution = {
        userId: mockUserId,
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: 100,
        price: '175.50',
        orderType: 'MARKET',
        status: 'FILLED',
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      };

      const created = await storage.createTradeExecution(trade);

      expect(created.id).toBeDefined();
      expect(created.symbol).toBe('AAPL');
      expect(created.quantity).toBe(100);
      expect(created.timestamp).toBeInstanceOf(Date);
    });

    it('should create options trade with OSI symbol', async () => {
      const trade: InsertTradeExecution = {
        userId: mockUserId,
        symbol: 'AAPL',
        assetClass: 'options',
        action: 'BTO',
        quantity: 2,
        price: '3.25',
        orderType: 'LIMIT',
        status: 'FILLED',
        verified: true,
        osiSymbol: 'AAPL  250919C00190000',
        optionType: 'CALL',
        strike: '190.00',
        expiration: '250919',
        legs: null,
        greeks: { delta: 0.65, theta: -0.12, gamma: 0.08, vega: 0.22, iv: 0.28 },
      };

      const created = await storage.createTradeExecution(trade);

      expect(created.osiSymbol).toBe('AAPL  250919C00190000');
      expect(created.optionType).toBe('CALL');
      expect(created.strike).toBe('190.00');
      expect(created.greeks).toBeDefined();
    });

    it('should create crypto trade', async () => {
      const trade: InsertTradeExecution = {
        userId: mockUserId,
        symbol: 'BTC',
        assetClass: 'crypto',
        action: 'BUY',
        quantity: 0.5,
        price: '43500.00',
        orderType: 'LIMIT',
        status: 'FILLED',
        verified: true,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      };

      const created = await storage.createTradeExecution(trade);

      expect(created.assetClass).toBe('crypto');
      expect(created.quantity).toBe(0.5);
    });

    it('should get all trades for user', async () => {
      const trade1: InsertTradeExecution = {
        userId: mockUserId,
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: 100,
        price: '175.00',
        orderType: 'MARKET',
        status: 'FILLED',
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      };

      const trade2: InsertTradeExecution = {
        ...trade1,
        symbol: 'GOOGL',
        price: '140.00',
      };

      await storage.createTradeExecution(trade1);
      await storage.createTradeExecution(trade2);

      const trades = await storage.getTradeExecutions(mockUserId);
      
      // Should include our 2 trades plus seeded mock data
      expect(trades.length).toBeGreaterThanOrEqual(2);
      expect(trades.some(t => t.symbol === 'AAPL')).toBe(true);
      expect(trades.some(t => t.symbol === 'GOOGL')).toBe(true);
    });

    it('should delete trade execution', async () => {
      const trade: InsertTradeExecution = {
        userId: mockUserId,
        symbol: 'TSLA',
        assetClass: 'equity',
        action: 'SELL',
        quantity: 50,
        price: '250.00',
        orderType: 'LIMIT',
        status: 'FILLED',
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      };

      const created = await storage.createTradeExecution(trade);
      await storage.deleteTradeExecution(created.id);

      const fetched = await storage.getTradeExecution(created.id);
      expect(fetched).toBeUndefined();
    });
  });

  describe('Notifications', () => {
    const mockUserId = 'test-user-456';

    it('should create notification', async () => {
      const notification: InsertNotification = {
        userId: mockUserId,
        type: 'trade_copied',
        title: 'Trade Copied',
        message: 'Your trade was copied by 5 followers',
        metadata: null,
        isRead: false,
      };

      const created = await storage.createNotification(notification);

      expect(created.id).toBeDefined();
      expect(created.title).toBe('Trade Copied');
      expect(created.isRead).toBe(false);
      expect(created.createdAt).toBeInstanceOf(Date);
    });

    it('should get unread count', async () => {
      await storage.createNotification({
        userId: mockUserId,
        type: 'info',
        title: 'Test',
        message: 'Test message',
        metadata: null,
        isRead: false,
      });

      await storage.createNotification({
        userId: mockUserId,
        type: 'info',
        title: 'Test 2',
        message: 'Test message 2',
        metadata: null,
        isRead: true,
      });

      const count = await storage.getUnreadNotificationsCount(mockUserId);
      expect(count).toBeGreaterThanOrEqual(1);
    });

    it('should mark notification as read', async () => {
      const created = await storage.createNotification({
        userId: mockUserId,
        type: 'info',
        title: 'Test',
        message: 'Message',
        metadata: null,
        isRead: false,
      });

      await storage.markNotificationAsRead(created.id);

      const notifications = await storage.getNotifications(mockUserId);
      const updated = notifications.find(n => n.id === created.id);
      
      expect(updated?.isRead).toBe(true);
    });

    it('should mark all notifications as read', async () => {
      await storage.createNotification({
        userId: mockUserId,
        type: 'info',
        title: 'Test 1',
        message: 'Message 1',
        metadata: null,
        isRead: false,
      });

      await storage.createNotification({
        userId: mockUserId,
        type: 'info',
        title: 'Test 2',
        message: 'Message 2',
        metadata: null,
        isRead: false,
      });

      await storage.markAllNotificationsAsRead(mockUserId);

      const count = await storage.getUnreadNotificationsCount(mockUserId);
      expect(count).toBe(0);
    });
  });

  describe('Strategy Collections', () => {
    const mockUserId = 'test-user-789';

    it('should create strategy collection', async () => {
      const collection: InsertStrategyCollection = {
        userId: mockUserId,
        name: 'Tech Earnings Play',
        description: 'FAANG earnings week options',
        hmacSignature: 'test-signature-123',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000), // 24 hours
        isPublic: false,
      };

      const created = await storage.createStrategyCollection(collection);

      expect(created.id).toBeDefined();
      expect(created.name).toBe('Tech Earnings Play');
      expect(created.shareCount).toBe(0);
    });

    it('should get all collections for user', async () => {
      await storage.createStrategyCollection({
        userId: mockUserId,
        name: 'Collection 1',
        description: 'Test',
        hmacSignature: 'sig1',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000),
        isPublic: false,
      });

      await storage.createStrategyCollection({
        userId: mockUserId,
        name: 'Collection 2',
        description: 'Test 2',
        hmacSignature: 'sig2',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000),
        isPublic: true,
      });

      const collections = await storage.getStrategyCollections(mockUserId);
      expect(collections.length).toBeGreaterThanOrEqual(2);
    });

    it('should increment share count', async () => {
      const created = await storage.createStrategyCollection({
        userId: mockUserId,
        name: 'Test Collection',
        description: 'Test',
        hmacSignature: 'sig',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000),
        isPublic: false,
      });

      await storage.incrementCollectionShareCount(created.id);
      await storage.incrementCollectionShareCount(created.id);

      const fetched = await storage.getStrategyCollection(created.id);
      expect(fetched?.shareCount).toBe(2);
    });
  });

  describe('Broker Connections', () => {
    const mockUserId = 'test-user-broker';

    it('should create broker connection', async () => {
      const connection = await storage.createBrokerConnection({
        userId: mockUserId,
        brokerName: 'Tradier',
        status: 'connected',
      });

      expect(connection.id).toBeDefined();
      expect(connection.brokerName).toBe('Tradier');
      expect(connection.status).toBe('connected');
    });

    it('should update connection status', async () => {
      const created = await storage.createBrokerConnection({
        userId: mockUserId,
        brokerName: 'IBKR',
        status: 'disconnected',
      });

      const now = new Date();
      await storage.updateBrokerConnectionStatus(created.id, 'connected', now);

      const updated = await storage.getBrokerConnection(created.id);
      expect(updated?.status).toBe('connected');
      expect(updated?.lastSync).toEqual(now);
    });

    it('should get all broker connections for user', async () => {
      await storage.createBrokerConnection({
        userId: mockUserId,
        brokerName: 'Coinbase',
        status: 'connected',
      });

      await storage.createBrokerConnection({
        userId: mockUserId,
        brokerName: 'Binance',
        status: 'disconnected',
      });

      const connections = await storage.getBrokerConnections(mockUserId);
      expect(connections.length).toBeGreaterThanOrEqual(2);
    });

    it('should delete broker connection', async () => {
      const created = await storage.createBrokerConnection({
        userId: mockUserId,
        brokerName: 'Test Broker',
        status: 'connected',
      });

      await storage.deleteBrokerConnection(created.id);

      const fetched = await storage.getBrokerConnection(created.id);
      expect(fetched).toBeUndefined();
    });
  });
});
