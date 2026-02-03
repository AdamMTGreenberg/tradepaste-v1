import { describe, it, expect } from 'vitest';
import { insertUserSchema, insertTradeExecutionSchema, insertNotificationSchema, insertStrategyCollectionSchema } from './schema';

describe('Schema Validation', () => {
  describe('User Schema', () => {
    it('should validate valid user data', () => {
      const validUser = {
        username: 'testuser',
        password: 'hashedpassword123',
      };

      const result = insertUserSchema.safeParse(validUser);
      expect(result.success).toBe(true);
    });

    it('should reject missing username', () => {
      const invalidUser = {
        password: 'hashedpassword123',
      };

      const result = insertUserSchema.safeParse(invalidUser);
      expect(result.success).toBe(false);
    });

    it('should reject missing password', () => {
      const invalidUser = {
        username: 'testuser',
      };

      const result = insertUserSchema.safeParse(invalidUser);
      expect(result.success).toBe(false);
    });
  });

  describe('Trade Execution Schema', () => {
    it('should validate equity trade', () => {
      const validTrade = {
        userId: 'user-123',
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: '100',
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

      const result = insertTradeExecutionSchema.safeParse(validTrade);
      expect(result.success).toBe(true);
    });

    it('should validate options trade', () => {
      const validOptionsTrade = {
        userId: 'user-123',
        symbol: 'AAPL',
        assetClass: 'options',
        action: 'BTO',
        quantity: '2',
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

      const result = insertTradeExecutionSchema.safeParse(validOptionsTrade);
      expect(result.success).toBe(true);
    });

    it('should validate crypto trade', () => {
      const validCryptoTrade = {
        userId: 'user-123',
        symbol: 'BTC',
        assetClass: 'crypto',
        action: 'BUY',
        quantity: '0.5',
        price: '43250.50',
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

      const result = insertTradeExecutionSchema.safeParse(validCryptoTrade);
      expect(result.success).toBe(true);
    });

    it('should reject missing required fields', () => {
      const invalidTrade = {
        userId: 'user-123',
        symbol: 'AAPL',
        // missing assetClass, action, quantity, etc.
      };

      const result = insertTradeExecutionSchema.safeParse(invalidTrade);
      expect(result.success).toBe(false);
    });

    it('should reject invalid quantity', () => {
      const invalidTrade = {
        userId: 'user-123',
        symbol: 'AAPL',
        assetClass: 'equity',
        action: 'BUY',
        quantity: 'invalid', // should be number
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

      const result = insertTradeExecutionSchema.safeParse(invalidTrade);
      expect(result.success).toBe(false);
    });
  });

  describe('Notification Schema', () => {
    it('should validate notification', () => {
      const validNotification = {
        userId: 'user-123',
        type: 'trade_copied',
        title: 'Trade Copied',
        message: 'Your trade was copied by 5 followers',
        metadata: null,
        isRead: false,
      };

      const result = insertNotificationSchema.safeParse(validNotification);
      expect(result.success).toBe(true);
    });

    it('should validate notification with metadata', () => {
      const validNotification = {
        userId: 'user-123',
        type: 'execution_completed',
        title: 'Execution Complete',
        message: 'Order filled',
        metadata: { executionId: 'exec-123', price: 175.50 },
        isRead: false,
      };

      const result = insertNotificationSchema.safeParse(validNotification);
      expect(result.success).toBe(true);
    });
  });

  describe('Strategy Collection Schema', () => {
    it('should validate collection', () => {
      const validCollection = {
        userId: 'user-123',
        name: 'Tech Earnings Play',
        description: 'FAANG earnings week options',
        hmacSignature: 'test-signature-123',
        linkText: null,
        expiresAt: new Date(Date.now() + 86400000),
        isPublic: false,
      };

      const result = insertStrategyCollectionSchema.safeParse(validCollection);
      expect(result.success).toBe(true);
    });

    it('should reject missing name', () => {
      const invalidCollection = {
        userId: 'user-123',
        description: 'Test',
        hmacSignature: 'sig',
        linkText: null,
        expiresAt: new Date(),
        isPublic: false,
      };

      const result = insertStrategyCollectionSchema.safeParse(invalidCollection);
      expect(result.success).toBe(false);
    });
  });
});
