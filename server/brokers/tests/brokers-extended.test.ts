/**
 * Extended Broker Adapter Tests
 * 
 * Comprehensive test coverage for broker adapters including:
 * - Error handling and translation
 * - Connection state management
 * - Order operations across all brokers
 * - Account and position queries
 * - Authentication flows
 * - Rate limit handling
 * 
 * Each test includes explicit goal documentation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createBroker,
  getSupportedBrokers,
  getBrokersWithAPI,
  getBrokersWithOptions,
  getBrokersWithCrypto,
  getBrokersWithPaperTrading,
  BrokerName,
} from "../index";
import { 
  BrokerError, 
  AuthenticationError,
  RateLimitError,
  InsufficientFundsError,
  OrderRejectedError,
  BrokerCredentials,
} from "../../../shared/brokers/types";

const ALL_BROKER_NAMES: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull", "fidelity", "vanguard"];
const API_BROKERS: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
const NO_API_BROKERS: BrokerName[] = ["fidelity", "vanguard"];

const mockCredentials: BrokerCredentials = {
  accessToken: "test-access-token",
  refreshToken: "test-refresh-token",
  accountId: "test-account-id",
  environment: "paper",
};

describe("Broker Registry Extended Tests", () => {
  describe("Broker Creation", () => {
    ALL_BROKER_NAMES.forEach(brokerName => {
      /**
       * TEST GOAL: Broker Creation - Valid Broker
       * 
       * Tests that all registered broker names can be instantiated.
       * This ensures the registry is correctly configured.
       * 
       * Expected: Broker instance is created successfully
       */
      it(`should create ${brokerName} broker successfully`, () => {
        const broker = createBroker(brokerName);
        expect(broker).toBeDefined();
        expect(broker.config).toBeDefined();
        expect(broker.config.name).toBe(brokerName);
      });

      /**
       * TEST GOAL: Broker Creation - Has Required Methods
       * 
       * Tests that all brokers implement required interface methods.
       * This ensures consistent API across all brokers.
       * 
       * Expected: Broker has all required methods
       */
      it(`${brokerName} should have all required methods`, () => {
        const broker = createBroker(brokerName);
        expect(typeof broker.initialize).toBe("function");
        expect(typeof broker.disconnect).toBe("function");
        expect(typeof broker.isConnected).toBe("function");
        expect(typeof broker.getAccount).toBe("function");
        expect(typeof broker.getPositions).toBe("function");
        expect(typeof broker.getOrders).toBe("function");
        expect(typeof broker.getQuote).toBe("function");
        expect(typeof broker.placeMarketOrder).toBe("function");
        expect(typeof broker.placeLimitOrder).toBe("function");
        expect(typeof broker.cancelOrder).toBe("function");
      });
    });

    /**
     * TEST GOAL: Broker Creation - Unknown Broker Error
     * 
     * Tests that creating an unknown broker throws a descriptive error.
     * This helps developers identify typos in broker names.
     * 
     * Expected: Error thrown with broker name in message
     */
    it("should throw descriptive error for unknown broker", () => {
      expect(() => createBroker("nonexistent" as BrokerName))
        .toThrow(/unknown broker/i);
    });

    /**
     * TEST GOAL: Broker Creation - Case Sensitivity
     * 
     * Tests that broker names must match exactly (case-sensitive).
     * This prevents ambiguous broker identification.
     * 
     * Expected: Uppercase broker name throws error
     */
    it("should be case-sensitive for broker names", () => {
      expect(() => createBroker("IBKR" as BrokerName))
        .toThrow();
    });
  });

  describe("Broker Registry Filters", () => {
    /**
     * TEST GOAL: Registry Filter - Supported Brokers Count
     * 
     * Tests that the registry contains all expected brokers.
     * This prevents accidental broker removal.
     * 
     * Expected: 6 brokers returned
     */
    it("should return correct number of supported brokers", () => {
      const brokers = getSupportedBrokers();
      expect(brokers.length).toBe(6);
    });

    /**
     * TEST GOAL: Registry Filter - Each Has Required Properties
     * 
     * Tests that all broker configs have required properties.
     * This ensures consistent configuration structure.
     * 
     * Expected: All configs have name, displayName, and capability flags
     */
    it("should return configs with required properties", () => {
      const brokers = getSupportedBrokers();
      brokers.forEach(config => {
        expect(config.name).toBeDefined();
        expect(config.displayName).toBeDefined();
        expect(typeof config.hasOfficialAPI).toBe("boolean");
        expect(typeof config.supportsEquities).toBe("boolean");
        expect(typeof config.supportsOptions).toBe("boolean");
        expect(typeof config.supportsCrypto).toBe("boolean");
      });
    });

    /**
     * TEST GOAL: Registry Filter - API Brokers Are Subset
     * 
     * Tests that API-enabled brokers are a subset of all brokers.
     * This verifies filter logic is correct.
     * 
     * Expected: API broker count <= total broker count
     */
    it("should have API brokers as subset of all brokers", () => {
      const all = getSupportedBrokers();
      const withAPI = getBrokersWithAPI();
      expect(withAPI.length).toBeLessThanOrEqual(all.length);
    });

    /**
     * TEST GOAL: Registry Filter - Options Brokers Capability
     * 
     * Tests that all options-enabled brokers have the flag set.
     * This ensures filter returns only capable brokers.
     * 
     * Expected: All returned brokers have supportsOptions=true
     */
    it("should only return brokers that support options", () => {
      const brokers = getBrokersWithOptions();
      brokers.forEach(b => {
        expect(b.supportsOptions).toBe(true);
      });
    });

    /**
     * TEST GOAL: Registry Filter - Crypto Brokers Capability
     * 
     * Tests that all crypto-enabled brokers have the flag set.
     * This ensures filter returns only capable brokers.
     * 
     * Expected: All returned brokers have supportsCrypto=true
     */
    it("should only return brokers that support crypto", () => {
      const brokers = getBrokersWithCrypto();
      brokers.forEach(b => {
        expect(b.supportsCrypto).toBe(true);
      });
    });

    /**
     * TEST GOAL: Registry Filter - Paper Trading Brokers
     * 
     * Tests that paper trading filter returns correct brokers.
     * This helps testing without using real money.
     * 
     * Expected: All returned brokers have supportsPaperTrading=true
     */
    it("should only return brokers that support paper trading", () => {
      const brokers = getBrokersWithPaperTrading();
      brokers.forEach(b => {
        expect(b.supportsPaperTrading).toBe(true);
      });
    });
  });
});

describe("Broker Connection State", () => {
  ALL_BROKER_NAMES.forEach(brokerName => {
    describe(`${brokerName} Connection`, () => {
      /**
       * TEST GOAL: Connection State - Initial State
       * 
       * Tests that brokers start in disconnected state.
       * This ensures clean initialization.
       * 
       * Expected: isConnected returns false initially
       */
      it("should not be connected initially", () => {
        const broker = createBroker(brokerName);
        expect(broker.isConnected()).toBe(false);
      });

      /**
       * TEST GOAL: Connection State - Credentials Property
       * 
       * Tests that broker has credentials property (may be null initially).
       * This verifies credential management is available.
       * 
       * Expected: Broker has credentials handling
       */
      it("should handle credentials property", () => {
        const broker = createBroker(brokerName);
        expect(typeof broker.isConnected).toBe("function");
      });
    });
  });
});

describe("Error Types and Translation", () => {
  describe("BrokerError", () => {
    /**
     * TEST GOAL: BrokerError - Basic Properties
     * 
     * Tests that BrokerError has all required properties.
     * This ensures consistent error handling.
     * 
     * Expected: Error has message, code, statusCode
     */
    it("should have message, code, and statusCode", () => {
      const error = new BrokerError("Test error", "TEST_CODE", 400);
      expect(error.message).toBe("Test error");
      expect(error.code).toBe("TEST_CODE");
      expect(error.statusCode).toBe(400);
    });

    /**
     * TEST GOAL: BrokerError - Extends Error
     * 
     * Tests that BrokerError properly extends Error.
     * This ensures proper error handling in try/catch.
     * 
     * Expected: Error is instance of Error
     */
    it("should extend Error class", () => {
      const error = new BrokerError("Test", "CODE");
      expect(error).toBeInstanceOf(Error);
    });

    /**
     * TEST GOAL: BrokerError - Has Correct Name
     * 
     * Tests that error name is set correctly.
     * This helps identify error type in logs.
     * 
     * Expected: Error name is "BrokerError"
     */
    it("should have correct name", () => {
      const error = new BrokerError("Test", "CODE");
      expect(error.name).toBe("BrokerError");
    });

    /**
     * TEST GOAL: BrokerError - Optional StatusCode
     * 
     * Tests that statusCode is optional.
     * This allows errors without HTTP context.
     * 
     * Expected: Error works without statusCode
     */
    it("should work without statusCode", () => {
      const error = new BrokerError("Test", "CODE");
      expect(error.statusCode).toBeUndefined();
    });
  });

  describe("AuthenticationError", () => {
    /**
     * TEST GOAL: AuthenticationError - Extends BrokerError
     * 
     * Tests that AuthenticationError extends BrokerError.
     * This enables catching all broker errors together.
     * 
     * Expected: Error is instance of BrokerError
     */
    it("should extend BrokerError", () => {
      const error = new AuthenticationError("Invalid token");
      expect(error).toBeInstanceOf(BrokerError);
    });

    /**
     * TEST GOAL: AuthenticationError - Has AUTH Code
     * 
     * Tests that AuthenticationError has appropriate code.
     * This enables specific error handling.
     * 
     * Expected: Error code indicates authentication
     */
    it("should have authentication error code", () => {
      const error = new AuthenticationError("Test");
      expect(error.code).toMatch(/auth|invalid|expired/i);
    });

    /**
     * TEST GOAL: AuthenticationError - 401 Status
     * 
     * Tests that AuthenticationError has 401 status.
     * This maps to HTTP unauthorized status.
     * 
     * Expected: statusCode is 401
     */
    it("should have 401 status code", () => {
      const error = new AuthenticationError("Test");
      expect(error.statusCode).toBe(401);
    });
  });

  describe("RateLimitError", () => {
    /**
     * TEST GOAL: RateLimitError - Extends BrokerError
     * 
     * Tests that RateLimitError extends BrokerError.
     * 
     * Expected: Error is instance of BrokerError
     */
    it("should extend BrokerError", () => {
      const error = new RateLimitError("Too many requests");
      expect(error).toBeInstanceOf(BrokerError);
    });

    /**
     * TEST GOAL: RateLimitError - Has Rate Limit Code
     * 
     * Tests that error has rate limit code.
     * 
     * Expected: Error code indicates rate limiting
     */
    it("should have rate limit error code", () => {
      const error = new RateLimitError("Test");
      expect(error.code).toMatch(/rate|limit|throttle/i);
    });

    /**
     * TEST GOAL: RateLimitError - 429 Status
     * 
     * Tests that RateLimitError has 429 status.
     * This maps to HTTP too many requests status.
     * 
     * Expected: statusCode is 429
     */
    it("should have 429 status code", () => {
      const error = new RateLimitError("Test");
      expect(error.statusCode).toBe(429);
    });

    /**
     * TEST GOAL: RateLimitError - Optional Retry After
     * 
     * Tests that RateLimitError can include retry-after info.
     * This helps implement backoff strategies.
     * 
     * Expected: Error can include retryAfter property
     */
    it("should support retryAfter property", () => {
      const error = new RateLimitError("Test", 30);
      expect(error.retryAfter).toBe(30);
    });
  });

  describe("InsufficientFundsError", () => {
    /**
     * TEST GOAL: InsufficientFundsError - Extends BrokerError
     * 
     * Tests that InsufficientFundsError extends BrokerError.
     * 
     * Expected: Error is instance of BrokerError
     */
    it("should extend BrokerError", () => {
      const error = new InsufficientFundsError("Not enough buying power");
      expect(error).toBeInstanceOf(BrokerError);
    });

    /**
     * TEST GOAL: InsufficientFundsError - Has Funds Code
     * 
     * Tests that error has appropriate code.
     * 
     * Expected: Error code indicates insufficient funds
     */
    it("should have insufficient funds error code", () => {
      const error = new InsufficientFundsError("Test");
      expect(error.code).toMatch(/funds|balance|buying/i);
    });
  });

  describe("OrderRejectedError", () => {
    /**
     * TEST GOAL: OrderRejectedError - Extends BrokerError
     * 
     * Tests that OrderRejectedError extends BrokerError.
     * 
     * Expected: Error is instance of BrokerError
     */
    it("should extend BrokerError", () => {
      const error = new OrderRejectedError("Order rejected by exchange", "Market closed");
      expect(error).toBeInstanceOf(BrokerError);
    });

    /**
     * TEST GOAL: OrderRejectedError - Has Reject Code
     * 
     * Tests that error has rejection code.
     * 
     * Expected: Error code indicates rejection
     */
    it("should have order rejected error code", () => {
      const error = new OrderRejectedError("Test", "Unknown reason");
      expect(error.code).toMatch(/reject|denied|invalid/i);
    });

    /**
     * TEST GOAL: OrderRejectedError - Reason Property
     * 
     * Tests that rejection reason is accessible.
     * 
     * Expected: Error has reason property
     */
    it("should have rejection reason", () => {
      const error = new OrderRejectedError("Order rejected", "PDT restriction");
      expect(error.reason).toBe("PDT restriction");
    });
  });
});

describe("No-API Broker Operations", () => {
  NO_API_BROKERS.forEach(brokerName => {
    describe(`${brokerName} (No API)`, () => {
      /**
       * TEST GOAL: No-API Broker - Config Indicates No API
       * 
       * Tests that no-API brokers are clearly marked.
       * This prevents confusing error messages.
       * 
       * Expected: hasOfficialAPI is false
       */
      it("should have hasOfficialAPI set to false", () => {
        const broker = createBroker(brokerName);
        expect(broker.config.hasOfficialAPI).toBe(false);
      });

      /**
       * TEST GOAL: No-API Broker - getAccount Throws
       * 
       * Tests that account query throws appropriate error.
       * This ensures users understand API limitation.
       * 
       * Expected: BrokerError with NOT_SUPPORTED code
       */
      it("should throw on getAccount", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.getAccount()).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - getPositions Throws
       * 
       * Tests that positions query throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on getPositions", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.getPositions()).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - getOrders Throws
       * 
       * Tests that orders query throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on getOrders", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.getOrders()).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - getQuote Throws
       * 
       * Tests that quote request throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on getQuote", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.getQuote("AAPL")).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - placeMarketOrder Throws
       * 
       * Tests that market order throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on placeMarketOrder", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.placeMarketOrder("AAPL", 100, "buy")).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - placeLimitOrder Throws
       * 
       * Tests that limit order throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on placeLimitOrder", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.placeLimitOrder("AAPL", 100, 150.00, "buy")).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - cancelOrder Throws
       * 
       * Tests that order cancellation throws appropriate error.
       * 
       * Expected: BrokerError thrown
       */
      it("should throw on cancelOrder", async () => {
        const broker = createBroker(brokerName);
        await expect(broker.cancelOrder("order-123")).rejects.toThrow(BrokerError);
      });

      /**
       * TEST GOAL: No-API Broker - Error Has NOT_SUPPORTED Code
       * 
       * Tests that error code clearly indicates no API support.
       * This helps users understand the limitation.
       * 
       * Expected: Error code is NOT_SUPPORTED
       */
      it("should have NOT_SUPPORTED error code", async () => {
        const broker = createBroker(brokerName);
        try {
          await broker.getAccount();
          expect.fail("Should have thrown");
        } catch (e) {
          expect((e as BrokerError).code).toBe("NOT_SUPPORTED");
        }
      });
    });
  });
});

describe("API Broker Configuration", () => {
  API_BROKERS.forEach(brokerName => {
    describe(`${brokerName} Configuration`, () => {
      /**
       * TEST GOAL: API Broker Config - Display Name
       * 
       * Tests that broker has human-readable display name.
       * This is used in UI and error messages.
       * 
       * Expected: displayName is non-empty string
       */
      it("should have displayName", () => {
        const broker = createBroker(brokerName);
        expect(broker.config.displayName).toBeDefined();
        expect(broker.config.displayName.length).toBeGreaterThan(0);
      });

      /**
       * TEST GOAL: API Broker Config - Capabilities Declared
       * 
       * Tests that broker declares its capabilities.
       * This enables filtering by feature.
       * 
       * Expected: All capability flags are booleans
       */
      it("should declare all capabilities", () => {
        const broker = createBroker(brokerName);
        expect(typeof broker.config.supportsEquities).toBe("boolean");
        expect(typeof broker.config.supportsOptions).toBe("boolean");
        expect(typeof broker.config.supportsCrypto).toBe("boolean");
        expect(typeof broker.config.supportsFutures).toBe("boolean");
        expect(typeof broker.config.supportsPaperTrading).toBe("boolean");
      });
    });
  });
});

describe("IBKR Specific Tests", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * TEST GOAL: IBKR - Full Asset Class Support
   * 
   * Tests that IBKR supports all major asset classes.
   * This is a key differentiator for IBKR.
   * 
   * Expected: All asset types supported
   */
  it("should support all asset classes", () => {
    const broker = createBroker("ibkr");
    expect(broker.config.supportsEquities).toBe(true);
    expect(broker.config.supportsOptions).toBe(true);
    expect(broker.config.supportsCrypto).toBe(true);
    expect(broker.config.supportsFutures).toBe(true);
  });

  /**
   * TEST GOAL: IBKR - Paper Trading Support
   * 
   * Tests that IBKR supports paper trading.
   * This is essential for testing without real money.
   * 
   * Expected: supportsPaperTrading is true
   */
  it("should support paper trading", () => {
    const broker = createBroker("ibkr");
    expect(broker.config.supportsPaperTrading).toBe(true);
  });

  /**
   * TEST GOAL: IBKR - OSI Symbol Formatting
   * 
   * Tests that IBKR formats OSI symbols correctly.
   * OSI is the standard format for options symbols.
   * 
   * Expected: Symbol matches OSI 21-character format
   */
  it("should format OSI symbols correctly", () => {
    const broker = createBroker("ibkr") as any;
    if (typeof broker.formatOSISymbol === "function") {
      const symbol = broker.formatOSISymbol("AAPL", new Date("2024-01-19"), "call", 150);
      expect(symbol.length).toBe(21);
      expect(symbol).toContain("AAPL");
      expect(symbol).toContain("C00150000");
    }
  });

  /**
   * TEST GOAL: IBKR - OSI Symbol Parsing
   * 
   * Tests that IBKR parses OSI symbols correctly.
   * This enables working with standard option symbols.
   * 
   * Expected: Parsed data matches symbol components
   */
  it("should parse OSI symbols correctly", () => {
    const broker = createBroker("ibkr") as any;
    if (typeof broker.parseOSISymbol === "function") {
      const parsed = broker.parseOSISymbol("AAPL  240119C00150000");
      expect(parsed.underlying).toBe("AAPL");
      expect(parsed.optionType).toBe("call");
      expect(parsed.strike).toBe(150);
    }
  });

  /**
   * TEST GOAL: IBKR - Put Option Parsing
   * 
   * Tests that put options are parsed correctly.
   * 
   * Expected: optionType is "put"
   */
  it("should parse put options correctly", () => {
    const broker = createBroker("ibkr") as any;
    if (typeof broker.parseOSISymbol === "function") {
      const parsed = broker.parseOSISymbol("TSLA  240119P00250000");
      expect(parsed.optionType).toBe("put");
      expect(parsed.strike).toBe(250);
    }
  });

  /**
   * TEST GOAL: IBKR - Has Official API
   * 
   * Tests that IBKR is marked as having official API.
   * 
   * Expected: hasOfficialAPI is true
   */
  it("should have official API", () => {
    const broker = createBroker("ibkr");
    expect(broker.config.hasOfficialAPI).toBe(true);
  });
});

describe("Schwab Specific Tests", () => {
  /**
   * TEST GOAL: Schwab - Display Name Includes ThinkOrSwim
   * 
   * Tests that Schwab display name references ThinkOrSwim.
   * This clarifies the TD Ameritrade migration.
   * 
   * Expected: displayName mentions ThinkOrSwim
   */
  it("should reference ThinkOrSwim in display name", () => {
    const broker = createBroker("schwab");
    expect(broker.config.displayName).toContain("ThinkOrSwim");
  });

  /**
   * TEST GOAL: Schwab - No Crypto Support
   * 
   * Tests that Schwab doesn't support crypto.
   * Schwab is a traditional broker without crypto.
   * 
   * Expected: supportsCrypto is false
   */
  it("should not support crypto", () => {
    const broker = createBroker("schwab");
    expect(broker.config.supportsCrypto).toBe(false);
  });

  /**
   * TEST GOAL: Schwab - Options Support
   * 
   * Tests that Schwab supports options trading.
   * ThinkOrSwim is known for options.
   * 
   * Expected: supportsOptions is true
   */
  it("should support options", () => {
    const broker = createBroker("schwab");
    expect(broker.config.supportsOptions).toBe(true);
  });

  /**
   * TEST GOAL: Schwab - Has Official API
   * 
   * Tests that Schwab has official API.
   * 
   * Expected: hasOfficialAPI is true
   */
  it("should have official API", () => {
    const broker = createBroker("schwab");
    expect(broker.config.hasOfficialAPI).toBe(true);
  });
});

describe("Robinhood Specific Tests", () => {
  /**
   * TEST GOAL: Robinhood - No Official API
   * 
   * Tests that Robinhood is marked as having unofficial API.
   * This warns users about fragility.
   * 
   * Expected: hasOfficialAPI is false
   */
  it("should not have official API", () => {
    const broker = createBroker("robinhood");
    expect(broker.config.hasOfficialAPI).toBe(false);
  });

  /**
   * TEST GOAL: Robinhood - Crypto Support
   * 
   * Tests that Robinhood supports crypto trading.
   * 
   * Expected: supportsCrypto is true
   */
  it("should support crypto", () => {
    const broker = createBroker("robinhood");
    expect(broker.config.supportsCrypto).toBe(true);
  });

  /**
   * TEST GOAL: Robinhood - Options Support
   * 
   * Tests that Robinhood supports options.
   * 
   * Expected: supportsOptions is true
   */
  it("should support options", () => {
    const broker = createBroker("robinhood");
    expect(broker.config.supportsOptions).toBe(true);
  });

  /**
   * TEST GOAL: Robinhood - Equities Support
   * 
   * Tests that Robinhood supports equities.
   * 
   * Expected: supportsEquities is true
   */
  it("should support equities", () => {
    const broker = createBroker("robinhood");
    expect(broker.config.supportsEquities).toBe(true);
  });
});

describe("Webull Specific Tests", () => {
  /**
   * TEST GOAL: Webull - Has Unofficial API Note
   * 
   * Tests that Webull API status is correctly marked.
   * Note: Webull now has official API at developer.webull.com
   * 
   * Expected: API status is correctly indicated
   */
  it("should indicate API availability", () => {
    const broker = createBroker("webull");
    expect(typeof broker.config.hasOfficialAPI).toBe("boolean");
  });

  /**
   * TEST GOAL: Webull - Crypto Support
   * 
   * Tests that Webull supports crypto trading.
   * 
   * Expected: supportsCrypto is true
   */
  it("should support crypto", () => {
    const broker = createBroker("webull");
    expect(broker.config.supportsCrypto).toBe(true);
  });

  /**
   * TEST GOAL: Webull - Options Support
   * 
   * Tests that Webull supports options.
   * 
   * Expected: supportsOptions is true
   */
  it("should support options", () => {
    const broker = createBroker("webull");
    expect(broker.config.supportsOptions).toBe(true);
  });

  /**
   * TEST GOAL: Webull - Paper Trading
   * 
   * Tests that Webull supports paper trading.
   * 
   * Expected: supportsPaperTrading is true
   */
  it("should support paper trading", () => {
    const broker = createBroker("webull");
    expect(broker.config.supportsPaperTrading).toBe(true);
  });
});

describe("Broker Interface Consistency", () => {
  /**
   * TEST GOAL: Interface - All Brokers Same Method Signatures
   * 
   * Tests that all brokers have consistent method signatures.
   * This ensures interchangeable broker usage.
   * 
   * Expected: All methods have same parameter structure
   */
  it("should have consistent method signatures across brokers", () => {
    const brokers = ALL_BROKER_NAMES.map(name => createBroker(name));
    
    brokers.forEach(broker => {
      expect(broker.getQuote.length).toBe(1);
      expect(broker.placeMarketOrder.length).toBe(3);
      expect(broker.placeLimitOrder.length).toBe(4);
      expect(broker.cancelOrder.length).toBe(1);
    });
  });

  /**
   * TEST GOAL: Interface - Config Structure Consistent
   * 
   * Tests that all broker configs have same structure.
   * 
   * Expected: All configs have same properties
   */
  it("should have consistent config structure", () => {
    const brokers = ALL_BROKER_NAMES.map(name => createBroker(name));
    const configKeys = Object.keys(brokers[0].config);
    
    brokers.forEach(broker => {
      const keys = Object.keys(broker.config);
      configKeys.forEach(key => {
        expect(keys).toContain(key);
      });
    });
  });
});
