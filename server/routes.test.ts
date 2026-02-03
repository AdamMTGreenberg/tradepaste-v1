import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MemStorage } from './storage';
import { registerRoutes } from './routes';

describe('API Routes', () => {
  let app: express.Application;
  let storage: MemStorage;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    
    storage = new MemStorage();
    registerRoutes(app, storage);
  });

  describe('POST /api/trades', () => {
    it('should create equity trade', async () => {
      const tradeData = {
        userId: 'test-user',
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: 100,
        price: 175.50,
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

      const response = await request(app)
        .post('/api/trades')
        .send(tradeData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.symbol).toBe('AAPL');
      expect(response.body.quantity).toBe(100);
    });

    it('should create options trade with OSI symbol', async () => {
      const tradeData = {
        userId: 'test-user',
        symbol: 'AAPL',
        assetClass: 'options',
        action: 'BTO',
        quantity: 2,
        price: 3.25,
        orderType: 'LIMIT',
        status: 'FILLED',
        verified: true,
        osiSymbol: 'AAPL  250919C00190000',
        optionType: 'CALL',
        strike: 190.00,
        expiration: '250919',
        legs: null,
        greeks: { delta: 0.65, theta: -0.12 },
      };

      const response = await request(app)
        .post('/api/trades')
        .send(tradeData)
        .expect(201);

      expect(response.body.osiSymbol).toBe('AAPL  250919C00190000');
      expect(response.body.optionType).toBe('CALL');
    });

    it('should create crypto trade', async () => {
      const tradeData = {
        userId: 'test-user',
        symbol: 'BTC',
        assetClass: 'crypto',
        action: 'BUY',
        quantity: 0.5,
        price: 43500.00,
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

      const response = await request(app)
        .post('/api/trades')
        .send(tradeData)
        .expect(201);

      expect(response.body.assetClass).toBe('crypto');
      expect(response.body.quantity).toBe(0.5);
    });

    it('should reject invalid trade data', async () => {
      const invalidData = {
        symbol: 'AAPL',
        // missing required fields
      };

      await request(app)
        .post('/api/trades')
        .send(invalidData)
        .expect(400);
    });

    it('should reject negative quantity', async () => {
      const invalidData = {
        userId: 'test-user',
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: -100,
        price: 175.50,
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

      await request(app)
        .post('/api/trades')
        .send(invalidData)
        .expect(400);
    });
  });

  describe('GET /api/trades', () => {
    it('should get all trades', async () => {
      const response = await request(app)
        .get('/api/trades')
        .query({ userId: 'user-123' })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('should return trades for specific user', async () => {
      // Create a trade
      await storage.createTradeExecution({
        userId: 'specific-user',
        symbol: 'TSLA',
        assetClass: 'equity',
        action: 'BUY',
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
      });

      const response = await request(app)
        .get('/api/trades')
        .query({ userId: 'specific-user' })
        .expect(200);

      expect(response.body.some((t: any) => t.symbol === 'TSLA')).toBe(true);
    });
  });

  describe('GET /api/trades/:id', () => {
    it('should get trade by id', async () => {
      const created = await storage.createTradeExecution({
        userId: 'test-user',
        symbol: 'GOOGL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: 10,
        price: '140.00',
        orderType: 'MARKET',
        status: 'FILLED',
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      });

      const response = await request(app)
        .get(`/api/trades/${created.id}`)
        .expect(200);

      expect(response.body.id).toBe(created.id);
      expect(response.body.symbol).toBe('GOOGL');
    });

    it('should return 404 for non-existent trade', async () => {
      await request(app)
        .get('/api/trades/nonexistent')
        .expect(404);
    });
  });

  describe('DELETE /api/trades/:id', () => {
    it('should delete trade', async () => {
      const created = await storage.createTradeExecution({
        userId: 'test-user',
        symbol: 'META',
        assetClass: 'equity',
        action: 'SELL',
        quantity: 25,
        price: '320.00',
        orderType: 'LIMIT',
        status: 'FILLED',
        verified: false,
        osiSymbol: null,
        optionType: null,
        strike: null,
        expiration: null,
        legs: null,
        greeks: null,
      });

      await request(app)
        .delete(`/api/trades/${created.id}`)
        .expect(200);

      const fetched = await storage.getTradeExecution(created.id);
      expect(fetched).toBeUndefined();
    });
  });

  describe('GET /api/notifications', () => {
    it('should get user notifications', async () => {
      const response = await request(app)
        .get('/api/notifications')
        .query({ userId: 'user-123' })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('POST /api/notifications/:id/read', () => {
    it('should mark notification as read', async () => {
      const notification = await storage.createNotification({
        userId: 'test-user',
        type: 'info',
        title: 'Test',
        message: 'Test message',
        metadata: null,
        isRead: false,
      });

      await request(app)
        .post(`/api/notifications/${notification.id}/read`)
        .expect(200);

      const notifications = await storage.getNotifications('test-user');
      const updated = notifications.find(n => n.id === notification.id);
      expect(updated?.isRead).toBe(true);
    });
  });

  describe('POST /api/collections', () => {
    it('should create strategy collection', async () => {
      const collectionData = {
        userId: 'test-user',
        name: 'Tech Earnings',
        description: 'Tech stocks earnings plays',
        hmacSignature: 'test-signature',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000),
        isPublic: false,
      };

      const response = await request(app)
        .post('/api/collections')
        .send(collectionData)
        .expect(201);

      expect(response.body.name).toBe('Tech Earnings');
      expect(response.body.shareCount).toBe(0);
    });
  });
});
