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
import { BrokerError, BrokerCredentials } from "../../../shared/brokers/types";

describe("Broker Registry", () => {
  it("should create all supported brokers", () => {
    const brokerNames: BrokerName[] = ["ibkr", "schwab", "robinhood", "webull", "fidelity", "vanguard"];
    
    for (const name of brokerNames) {
      const broker = createBroker(name);
      expect(broker).toBeDefined();
      expect(broker.config.name).toBe(name);
    }
  });

  it("should throw error for unknown broker", () => {
    expect(() => createBroker("unknown" as BrokerName)).toThrow("Unknown broker: unknown");
  });

  it("should return all supported brokers", () => {
    const brokers = getSupportedBrokers();
    expect(brokers.length).toBe(6);
    expect(brokers.map(b => b.name)).toContain("ibkr");
    expect(brokers.map(b => b.name)).toContain("schwab");
  });

  it("should filter brokers with official API", () => {
    const brokers = getBrokersWithAPI();
    expect(brokers.every(b => b.hasOfficialAPI)).toBe(true);
    expect(brokers.map(b => b.name)).toContain("ibkr");
    expect(brokers.map(b => b.name)).toContain("schwab");
    expect(brokers.map(b => b.name)).not.toContain("fidelity");
    expect(brokers.map(b => b.name)).not.toContain("vanguard");
  });

  it("should filter brokers with options support", () => {
    const brokers = getBrokersWithOptions();
    expect(brokers.every(b => b.supportsOptions)).toBe(true);
  });

  it("should filter brokers with crypto support", () => {
    const brokers = getBrokersWithCrypto();
    expect(brokers.every(b => b.supportsCrypto)).toBe(true);
  });

  it("should filter brokers with paper trading", () => {
    const brokers = getBrokersWithPaperTrading();
    expect(brokers.every(b => b.supportsPaperTrading)).toBe(true);
  });
});

describe("IBKR Broker", () => {
  const mockCredentials: BrokerCredentials = {
    accessToken: "test-token",
    accountId: "test-account",
    environment: "paper",
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should have correct config", () => {
    const broker = createBroker("ibkr");
    expect(broker.config.name).toBe("ibkr");
    expect(broker.config.displayName).toBe("Interactive Brokers");
    expect(broker.config.supportsEquities).toBe(true);
    expect(broker.config.supportsOptions).toBe(true);
    expect(broker.config.supportsCrypto).toBe(true);
    expect(broker.config.supportsFutures).toBe(true);
    expect(broker.config.hasOfficialAPI).toBe(true);
  });

  it("should not be connected initially", () => {
    const broker = createBroker("ibkr");
    expect(broker.isConnected()).toBe(false);
  });

  it("should format OSI symbols correctly", () => {
    const broker = createBroker("ibkr") as any;
    const symbol = broker.formatOSISymbol("AAPL", new Date("2024-01-19"), "call", 150);
    expect(symbol).toMatch(/AAPL\s+240119C00150000/);
  });

  it("should parse OSI symbols correctly", () => {
    const broker = createBroker("ibkr") as any;
    const parsed = broker.parseOSISymbol("AAPL  240119C00150000");
    expect(parsed.underlying).toBe("AAPL");
    expect(parsed.optionType).toBe("call");
    expect(parsed.strike).toBe(150);
  });
});

describe("Schwab Broker", () => {
  it("should have correct config", () => {
    const broker = createBroker("schwab");
    expect(broker.config.name).toBe("schwab");
    expect(broker.config.displayName).toBe("Charles Schwab / ThinkOrSwim");
    expect(broker.config.supportsEquities).toBe(true);
    expect(broker.config.supportsOptions).toBe(true);
    expect(broker.config.supportsCrypto).toBe(false);
    expect(broker.config.hasOfficialAPI).toBe(true);
  });

  it("should not be connected initially", () => {
    const broker = createBroker("schwab");
    expect(broker.isConnected()).toBe(false);
  });
});

describe("Robinhood Broker", () => {
  it("should have correct config", () => {
    const broker = createBroker("robinhood");
    expect(broker.config.name).toBe("robinhood");
    expect(broker.config.displayName).toBe("Robinhood");
    expect(broker.config.supportsEquities).toBe(true);
    expect(broker.config.supportsOptions).toBe(true);
    expect(broker.config.supportsCrypto).toBe(true);
    expect(broker.config.hasOfficialAPI).toBe(false);
  });

  it("should not be connected initially", () => {
    const broker = createBroker("robinhood");
    expect(broker.isConnected()).toBe(false);
  });
});

describe("Webull Broker", () => {
  it("should have correct config", () => {
    const broker = createBroker("webull");
    expect(broker.config.name).toBe("webull");
    expect(broker.config.displayName).toBe("Webull");
    expect(broker.config.supportsEquities).toBe(true);
    expect(broker.config.supportsOptions).toBe(true);
    expect(broker.config.supportsCrypto).toBe(true);
    expect(broker.config.hasOfficialAPI).toBe(false);
  });

  it("should not be connected initially", () => {
    const broker = createBroker("webull");
    expect(broker.isConnected()).toBe(false);
  });
});

describe("Fidelity Broker (No API)", () => {
  it("should have correct config indicating no API", () => {
    const broker = createBroker("fidelity");
    expect(broker.config.name).toBe("fidelity");
    expect(broker.config.displayName).toBe("Fidelity Investments");
    expect(broker.config.hasOfficialAPI).toBe(false);
    expect(broker.config.supportsEquities).toBe(false);
  });

  it("should throw NOT_SUPPORTED on all operations", async () => {
    const broker = createBroker("fidelity");
    
    await expect(broker.getAccount()).rejects.toThrow(BrokerError);
    await expect(broker.getPositions()).rejects.toThrow(BrokerError);
    await expect(broker.getQuote("AAPL")).rejects.toThrow(BrokerError);
    await expect(broker.placeMarketOrder("AAPL", 100, "buy")).rejects.toThrow(BrokerError);
  });

  it("should not be connected and cannot connect", () => {
    const broker = createBroker("fidelity");
    expect(broker.isConnected()).toBe(false);
  });
});

describe("Vanguard Broker (No API)", () => {
  it("should have correct config indicating no API", () => {
    const broker = createBroker("vanguard");
    expect(broker.config.name).toBe("vanguard");
    expect(broker.config.displayName).toBe("Vanguard");
    expect(broker.config.hasOfficialAPI).toBe(false);
    expect(broker.config.supportsEquities).toBe(false);
  });

  it("should throw NOT_SUPPORTED on all operations", async () => {
    const broker = createBroker("vanguard");
    
    await expect(broker.getAccount()).rejects.toThrow(BrokerError);
    await expect(broker.getPositions()).rejects.toThrow(BrokerError);
    await expect(broker.getQuote("VTI")).rejects.toThrow(BrokerError);
    await expect(broker.placeMarketOrder("VTI", 10, "buy")).rejects.toThrow(BrokerError);
  });

  it("should not be connected and cannot connect", () => {
    const broker = createBroker("vanguard");
    expect(broker.isConnected()).toBe(false);
  });
});

describe("BrokerError Classes", () => {
  it("should create BrokerError with proper fields", () => {
    const error = new BrokerError("Test error", "TEST_CODE", 400);
    expect(error.message).toBe("Test error");
    expect(error.code).toBe("TEST_CODE");
    expect(error.statusCode).toBe(400);
    expect(error.name).toBe("BrokerError");
  });
});

describe("Types and Interface", () => {
  it("should export all required types", async () => {
    const types = await import("../../../shared/brokers/types");
    expect(types.BrokerError).toBeDefined();
    expect(types.AuthenticationError).toBeDefined();
    expect(types.RateLimitError).toBeDefined();
    expect(types.InsufficientFundsError).toBeDefined();
    expect(types.OrderRejectedError).toBeDefined();
    expect(types.orderRequestSchema).toBeDefined();
    expect(types.optionOrderRequestSchema).toBeDefined();
  });

  it("should export all required interface classes", async () => {
    const iface = await import("../../../shared/brokers/interface");
    expect(iface.BaseTradingBroker).toBeDefined();
  });
});
