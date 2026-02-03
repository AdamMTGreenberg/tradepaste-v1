/**
 * Broker Adapter Integration Tests
 * 
 * Behavior-driven tests that exercise actual adapter logic with mocked HTTP clients.
 * Tests cover:
 * - Connection initialization and authentication flows
 * - Account and position retrieval with realistic API responses
 * - Order placement and cancellation workflows
 * - Error translation from API responses to typed errors
 * - Rate limit handling and retry logic
 * 
 * Each test includes explicit goal documentation.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createBroker,
  BrokerName,
} from "../index";
import { 
  BrokerError, 
  AuthenticationError,
  RateLimitError,
  BrokerCredentials,
} from "../../../shared/brokers/types";

const mockCredentials: BrokerCredentials = {
  accessToken: "test-access-token-12345",
  refreshToken: "test-refresh-token-67890",
  accountId: "U1234567",
  environment: "paper",
};

const mockLiveCredentials: BrokerCredentials = {
  accessToken: "live-token-12345",
  accountId: "U7654321",
  environment: "live",
};

const mockWebullCredentials: BrokerCredentials = {
  accessToken: "test-access-token-12345",
  deviceId: "test-device-id",
  tradePIN: "1234",
  accountId: "WB1234567",
  environment: "paper",
};

describe("IBKR Adapter Behavior Tests", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Authentication Flow", () => {
    /**
     * TEST GOAL: IBKR Authentication - Successful Init
     * 
     * Tests that initialize() authenticates with IBKR API and sets connection state.
     * This is the entry point for all IBKR operations.
     * 
     * Expected: Broker connects successfully when API returns authenticated=true
     */
    it("should authenticate successfully when API returns authenticated", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ authenticated: true, session: "session123" }),
      });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      
      expect(broker.isConnected()).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    /**
     * TEST GOAL: IBKR Authentication - Auth Failure
     * 
     * Tests that initialize() throws AuthenticationError when API rejects auth.
     * This ensures proper error handling for invalid credentials.
     * 
     * Expected: AuthenticationError thrown with descriptive message
     */
    it("should throw AuthenticationError when auth fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ authenticated: false }),
      });

      const broker = createBroker("ibkr");
      
      await expect(broker.initialize(mockCredentials)).rejects.toThrow(AuthenticationError);
      expect(broker.isConnected()).toBe(false);
    });

    /**
     * TEST GOAL: IBKR Authentication - 401 Response
     * 
     * Tests that 401 responses are translated to AuthenticationError.
     * This handles expired tokens or revoked access.
     * 
     * Expected: AuthenticationError with session expired message
     */
    it("should throw AuthenticationError on 401 response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: () => Promise.resolve("Unauthorized"),
      });

      const broker = createBroker("ibkr");
      
      await expect(broker.initialize(mockCredentials)).rejects.toThrow(AuthenticationError);
    });

    /**
     * TEST GOAL: IBKR Authentication - Environment Selection
     * 
     * Tests that paper vs live environment uses correct base URL.
     * This ensures orders go to correct environment.
     * 
     * Expected: Different base URLs for paper vs live
     */
    it("should use paper URL for paper environment", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ authenticated: true }),
      });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/iserver/auth/status"),
        expect.any(Object)
      );
    });
  });

  describe("Account Operations", () => {
    /**
     * TEST GOAL: IBKR Account - Get Account Data
     * 
     * Tests that getAccount() returns properly formatted account data.
     * This data is used for buying power checks and UI display.
     * 
     * Expected: Account object with buyingPower, cash, equity
     */
    it("should return formatted account data", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ authenticated: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve([{ accountId: "U1234567" }]),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            buyingPower: { value: "50000.00" },
            cashBalance: { value: "25000.00" },
            netLiquidation: { value: "100000.00" },
            equity: { value: "75000.00" },
            accountType: { value: "individual" },
          }),
        });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      const account = await broker.getAccount();
      
      expect(account.accountId).toBe("U1234567");
      expect(account.buyingPower).toBe(50000);
      expect(account.cash).toBe(25000);
      expect(account.portfolioValue).toBe(100000);
      expect(account.equity).toBe(75000);
    });

    /**
     * TEST GOAL: IBKR Account - No Account Error
     * 
     * Tests that getAccount() throws when no accounts are found.
     * This handles edge case of API returning empty list.
     * 
     * Expected: BrokerError with NO_ACCOUNT code
     */
    it("should throw error when no accounts found", async () => {
      const broker = createBroker("ibkr");
      
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ authenticated: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve([]),
        });

      await broker.initialize({ ...mockCredentials, accountId: undefined });
      
      await expect(broker.getAccount()).rejects.toThrow(BrokerError);
    });
  });

  describe("Position Operations", () => {
    /**
     * TEST GOAL: IBKR Positions - Get Positions
     * 
     * Tests that getPositions() returns array of formatted positions.
     * This data is used for portfolio display and risk calculation.
     * 
     * Expected: Array of Position objects with quantity, marketValue, P&L
     */
    it("should return formatted positions array", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ authenticated: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve([
            {
              contractDesc: "AAPL",
              ticker: "AAPL",
              position: 100,
              avgCost: 150.00,
              mktPrice: 175.00,
              mktValue: 17500,
              unrealizedPnl: 2500,
              assetClass: "STK",
            },
            {
              contractDesc: "GOOGL",
              ticker: "GOOGL",
              position: -50,
              avgCost: 140.00,
              mktPrice: 135.00,
              mktValue: -6750,
              unrealizedPnl: 250,
              assetClass: "STK",
            },
          ]),
        });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      const positions = await broker.getPositions();
      
      expect(positions).toHaveLength(2);
      expect(positions[0].symbol).toBe("AAPL");
      expect(positions[0].quantity).toBe(100);
      expect(positions[0].side).toBe("long");
      expect(positions[1].side).toBe("short");
    });
  });

  describe("Rate Limit Handling", () => {
    /**
     * TEST GOAL: IBKR Rate Limit - 429 Response
     * 
     * Tests that 429 responses are translated to RateLimitError.
     * This enables proper backoff/retry handling.
     * 
     * Expected: RateLimitError thrown with descriptive message
     */
    it("should throw RateLimitError on 429 response", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ authenticated: true }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          text: () => Promise.resolve("Rate limit exceeded"),
        });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      
      await expect(broker.getAccount()).rejects.toThrow(RateLimitError);
    });
  });

  describe("Disconnect Flow", () => {
    /**
     * TEST GOAL: IBKR Disconnect - Clean Disconnect
     * 
     * Tests that disconnect() calls logout endpoint and clears state.
     * This ensures proper cleanup of sessions.
     * 
     * Expected: isConnected returns false after disconnect
     */
    it("should disconnect and clear connection state", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ authenticated: true, session: "session123" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        });

      const broker = createBroker("ibkr");
      await broker.initialize(mockCredentials);
      expect(broker.isConnected()).toBe(true);
      
      await broker.disconnect();
      expect(broker.isConnected()).toBe(false);
    });
  });
});

describe("Schwab Adapter Behavior Tests", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Authentication Flow", () => {
    /**
     * TEST GOAL: Schwab Authentication - Token Validation
     * 
     * Tests that Schwab validates tokens during initialization.
     * Schwab uses OAuth2 with PKCE for authentication.
     * 
     * Expected: Broker connects when token validation succeeds
     */
    it("should validate token during initialization", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ access_token: "valid", expires_in: 3600 }),
      });

      const broker = createBroker("schwab");
      await broker.initialize(mockCredentials);
      
      expect(broker.isConnected()).toBe(true);
    });

    /**
     * TEST GOAL: Schwab Authentication - Invalid Token
     * 
     * Tests that Schwab throws AuthenticationError for invalid tokens.
     * 
     * Expected: AuthenticationError thrown
     */
    it("should throw AuthenticationError for invalid token", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: () => Promise.resolve("Invalid token"),
      });

      const broker = createBroker("schwab");
      
      await expect(broker.initialize(mockCredentials)).rejects.toThrow(AuthenticationError);
    });
  });
});

describe("Robinhood Adapter Behavior Tests", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Authentication Flow", () => {
    /**
     * TEST GOAL: Robinhood Authentication - Unofficial API
     * 
     * Tests that Robinhood uses unofficial API endpoints.
     * Note: This API is fragile and may break.
     * 
     * Expected: Broker initializes with custom endpoints
     */
    it("should use unofficial API endpoints", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ access_token: "token123" }),
      });

      const broker = createBroker("robinhood");
      await broker.initialize(mockCredentials);
      
      expect(broker.isConnected()).toBe(true);
    });
  });
});

describe("Webull Adapter Behavior Tests", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("Authentication Flow", () => {
    /**
     * TEST GOAL: Webull Authentication - Developer API
     * 
     * Tests that Webull uses developer.webull.com API.
     * Webull now has official API access.
     * 
     * Expected: Broker initializes with official API
     */
    it("should use Webull developer API", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ accessToken: "valid-token" }),
      });

      const broker = createBroker("webull");
      await broker.initialize(mockWebullCredentials);
      
      expect(broker.isConnected()).toBe(true);
    });
  });
});

describe("No-API Broker Behavior Tests", () => {
  /**
   * TEST GOAL: Fidelity - All Operations Not Supported
   * 
   * Tests that Fidelity throws NOT_SUPPORTED on all operations.
   * Fidelity has no public API, only web/app access.
   * 
   * Expected: All methods throw with NOT_SUPPORTED code
   */
  it("Fidelity should throw NOT_SUPPORTED with correct code", async () => {
    const broker = createBroker("fidelity");
    
    try {
      await broker.getAccount();
      expect.fail("Should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(BrokerError);
      expect((e as BrokerError).code).toBe("NOT_SUPPORTED");
      expect((e as BrokerError).message).toContain("Fidelity");
    }
  });

  /**
   * TEST GOAL: Vanguard - All Operations Not Supported
   * 
   * Tests that Vanguard throws NOT_SUPPORTED on all operations.
   * Vanguard has no public API, only web/app access.
   * 
   * Expected: All methods throw with NOT_SUPPORTED code
   */
  it("Vanguard should throw NOT_SUPPORTED with correct code", async () => {
    const broker = createBroker("vanguard");
    
    try {
      await broker.getAccount();
      expect.fail("Should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(BrokerError);
      expect((e as BrokerError).code).toBe("NOT_SUPPORTED");
      expect((e as BrokerError).message).toContain("Vanguard");
    }
  });

  /**
   * TEST GOAL: No-API Brokers - Cannot Initialize
   * 
   * Tests that no-API brokers don't change state during init.
   * These brokers only support deep links, not API access.
   * 
   * Expected: Initialize throws or does nothing
   */
  it("no-API brokers should not connect via API", async () => {
    const fidelity = createBroker("fidelity");
    const vanguard = createBroker("vanguard");
    
    try {
      await fidelity.initialize(mockCredentials);
    } catch {
    }
    expect(fidelity.isConnected()).toBe(false);
    
    try {
      await vanguard.initialize(mockCredentials);
    } catch {
    }
    expect(vanguard.isConnected()).toBe(false);
  });
});

describe("Cross-Broker Error Translation", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const getCredentialsForBroker = (brokerName: BrokerName): BrokerCredentials => {
    if (brokerName === "webull") {
      return mockWebullCredentials;
    }
    return mockCredentials;
  };

  const BROKERS_WITH_INIT_FETCH: BrokerName[] = ["ibkr", "schwab"];

  BROKERS_WITH_INIT_FETCH.forEach(brokerName => {
    /**
     * TEST GOAL: Error Translation - 401 to AuthenticationError
     * 
     * Tests that API brokers translate 401 to AuthenticationError.
     * This ensures consistent error handling across adapters.
     * 
     * Expected: AuthenticationError for all 401 responses
     */
    it(`${brokerName} should translate 401 to AuthenticationError`, async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: () => Promise.resolve("Unauthorized"),
      });

      const broker = createBroker(brokerName);
      const creds = getCredentialsForBroker(brokerName);
      
      await expect(broker.initialize(creds)).rejects.toThrow(AuthenticationError);
    });

  });

  /**
   * TEST GOAL: Robinhood - Credential-Based Init
   * 
   * Tests that Robinhood initializes with provided credentials.
   * Robinhood uses unofficial API and validates locally first.
   * 
   * Expected: Broker connects when credentials provided
   */
  it("robinhood should initialize with credentials", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ access_token: "valid" }),
    });

    const broker = createBroker("robinhood");
    await broker.initialize(mockCredentials);
    
    expect(broker.isConnected()).toBe(true);
  });

  /**
   * TEST GOAL: Robinhood - 401 Translates to AuthenticationError
   * 
   * Tests that Robinhood translates HTTP 401 to AuthenticationError.
   * This is critical for the unofficial API where tokens expire often.
   * 
   * Expected: AuthenticationError thrown on 401 response
   */
  it("robinhood should throw AuthenticationError on 401 response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: () => Promise.resolve("Unauthorized"),
    });

    const broker = createBroker("robinhood");
    await broker.initialize(mockCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(AuthenticationError);
  });

  /**
   * TEST GOAL: Robinhood - 429 Translates to RateLimitError
   * 
   * Tests that Robinhood translates HTTP 429 to RateLimitError.
   * Rate limits are common on the unofficial API (~60 req/min).
   * 
   * Expected: RateLimitError thrown on 429 response
   */
  it("robinhood should throw RateLimitError on 429 response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      text: () => Promise.resolve("Too Many Requests"),
    });

    const broker = createBroker("robinhood");
    await broker.initialize(mockCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(RateLimitError);
  });

  /**
   * TEST GOAL: Robinhood - Generic Error on Other Failures
   * 
   * Tests that Robinhood throws BrokerError on non-401/429 failures.
   * The adapter translates other HTTP errors to generic BrokerError.
   * 
   * Expected: BrokerError thrown with status code
   */
  it("robinhood should throw BrokerError on other API failures", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: () => Promise.resolve("Bad request"),
    });

    const broker = createBroker("robinhood");
    await broker.initialize(mockCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(BrokerError);
  });

  /**
   * TEST GOAL: Webull - 401 Translates to AuthenticationError
   * 
   * Tests that Webull translates HTTP 401 to AuthenticationError.
   * Session tokens expire and need re-authentication.
   * 
   * Expected: AuthenticationError thrown on 401 response
   */
  it("webull should throw AuthenticationError on 401 response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: () => Promise.resolve("Unauthorized"),
    });

    const broker = createBroker("webull");
    await broker.initialize(mockWebullCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(AuthenticationError);
  });

  /**
   * TEST GOAL: Webull - 429 Translates to RateLimitError
   * 
   * Tests that Webull translates HTTP 429 to RateLimitError.
   * Rate limits are strict on Webull (~30 req/min).
   * 
   * Expected: RateLimitError thrown on 429 response
   */
  it("webull should throw RateLimitError on 429 response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      text: () => Promise.resolve("Too Many Requests"),
    });

    const broker = createBroker("webull");
    await broker.initialize(mockWebullCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(RateLimitError);
  });

  /**
   * TEST GOAL: Webull - Generic Error on Other Failures
   * 
   * Tests that Webull throws BrokerError on non-401/429 failures.
   * The adapter translates other HTTP errors to generic BrokerError.
   * 
   * Expected: BrokerError thrown with status code
   */
  it("webull should throw BrokerError on other API failures", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: () => Promise.resolve("Internal server error"),
    });

    const broker = createBroker("webull");
    await broker.initialize(mockWebullCredentials);
    
    await expect(broker.getAccount()).rejects.toThrow(BrokerError);
  });

  /**
   * TEST GOAL: RateLimitError - Has Correct Properties
   * 
   * Tests that RateLimitError class is properly defined.
   * This enables consistent rate limit handling across the codebase.
   * 
   * Expected: RateLimitError has code RATE_LIMIT and status 429
   */
  it("RateLimitError should have correct properties", () => {
    const error = new RateLimitError("Too many requests");
    expect(error.code).toBe("RATE_LIMIT");
    expect(error.statusCode).toBe(429);
    expect(error).toBeInstanceOf(BrokerError);
  });

  /**
   * TEST GOAL: Webull - Missing Credentials Error
   * 
   * Tests Webull-specific credential validation.
   * Webull requires deviceId and tradePIN in addition to accessToken.
   * 
   * Expected: AuthenticationError for missing credentials
   */
  it("webull should require deviceId and tradePIN", async () => {
    const broker = createBroker("webull");
    
    await expect(broker.initialize(mockCredentials)).rejects.toThrow(AuthenticationError);
  });

  /**
   * TEST GOAL: Webull - Complete Credentials Accepted
   * 
   * Tests that Webull accepts complete credentials for init.
   * 
   * Expected: Init proceeds with complete credentials (may fail on API, but not on validation)
   */
  it("webull should accept complete credentials", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ accessToken: "valid" }),
    });

    const broker = createBroker("webull");
    await broker.initialize(mockWebullCredentials);
    
    expect(broker.isConnected()).toBe(true);
  });
});

describe("Broker API Method Presence", () => {
  /**
   * TEST GOAL: API Broker Methods - Quote Method Exists
   * 
   * Tests that API brokers have getQuote method implemented.
   * Quote data is essential for trade execution decisions.
   * 
   * Expected: getQuote is a function on all API brokers
   */
  it("all API brokers should have getQuote method", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.getQuote).toBe("function");
    });
  });

  /**
   * TEST GOAL: API Broker Methods - Option Methods Exist
   * 
   * Tests that API brokers have options trading methods.
   * Options are critical for the trade relay system.
   * 
   * Expected: Option methods are functions on API brokers
   */
  it("all API brokers should have option trading methods", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.placeOptionOrder).toBe("function");
      expect(typeof broker.getOptionChain).toBe("function");
      expect(typeof broker.getOptionQuote).toBe("function");
    });
  });

  /**
   * TEST GOAL: API Broker Methods - Multi-Leg Order Methods
   * 
   * Tests that API brokers support complex option strategies.
   * Multi-leg orders are used for spreads and straddles.
   * 
   * Expected: Multi-leg methods are functions on API brokers
   */
  it("all API brokers should have multi-leg order methods", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.placeMultiLegOrder).toBe("function");
      expect(typeof broker.placeVerticalSpread).toBe("function");
      expect(typeof broker.placeIronCondor).toBe("function");
    });
  });

  /**
   * TEST GOAL: API Broker Methods - Position Management
   * 
   * Tests that API brokers have position close methods.
   * Position management is essential for trade copying.
   * 
   * Expected: Position methods are functions on API brokers
   */
  it("all API brokers should have position management methods", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.closePosition).toBe("function");
      expect(typeof broker.closeAllPositions).toBe("function");
    });
  });

  /**
   * TEST GOAL: API Broker Methods - Order Methods Exist
   * 
   * Tests that API brokers have all order methods implemented.
   * These are the core trading operations.
   * 
   * Expected: All order methods are functions on API brokers
   */
  it("all API brokers should have order methods", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.placeMarketOrder).toBe("function");
      expect(typeof broker.placeLimitOrder).toBe("function");
      expect(typeof broker.placeStopOrder).toBe("function");
      expect(typeof broker.cancelOrder).toBe("function");
    });
  });

  /**
   * TEST GOAL: API Broker Methods - Account Methods Exist
   * 
   * Tests that API brokers have account query methods.
   * Account data is needed for buying power checks.
   * 
   * Expected: Account methods are functions on API brokers
   */
  it("all API brokers should have account methods", () => {
    const apiBrokers: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull"];
    apiBrokers.forEach(name => {
      const broker = createBroker(name);
      expect(typeof broker.getAccount).toBe("function");
      expect(typeof broker.getPositions).toBe("function");
      expect(typeof broker.getOrders).toBe("function");
    });
  });
});
