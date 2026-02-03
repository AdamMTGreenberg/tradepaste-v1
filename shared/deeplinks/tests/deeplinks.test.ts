import { describe, it, expect } from "vitest";
import {
  BROKER_DEEPLINK_CONFIGS,
  getBrokerDeepLinkConfig,
  getAllBrokerConfigs,
  getBrokersWithNativeApps,
  getBrokersWithDeepLinks,
  getBrokersWithWebOnly,
} from "../configs";
import {
  generateDeepLink,
  generateAllPlatformLinks,
  generateAndroidIntentUrl,
  detectPlatform,
  interpolateUrl,
  getAppStoreUrl,
  getPlayStoreUrl,
  getAllBrokersWithDeepLinkStatus,
} from "../generator";
import {
  DeepLinkConfig,
  DeepLinkRequest,
  DeepLinkError,
  deepLinkRequestSchema,
} from "../types";

describe("Deep Link Configurations", () => {
  describe("Broker Registry", () => {
    it("should have all expected brokers configured", () => {
      const expectedBrokers = [
        "robinhood",
        "webull",
        "schwab",
        "fidelity",
        "vanguard",
        "ibkr",
        "etrade",
        "tdameritrade",
        "alpaca",
        "tradier",
        "publiccom",
        "coinbase",
        "kraken",
        "sofi",
        "merrilledge",
        "cashapp",
      ];

      for (const brokerId of expectedBrokers) {
        expect(BROKER_DEEPLINK_CONFIGS[brokerId]).toBeDefined();
        expect(BROKER_DEEPLINK_CONFIGS[brokerId].brokerId).toBe(brokerId);
      }
    });

    it("should return undefined for unknown brokers", () => {
      expect(getBrokerDeepLinkConfig("unknownbroker")).toBeUndefined();
    });

    it("should get all broker configs", () => {
      const configs = getAllBrokerConfigs();
      expect(configs.length).toBeGreaterThanOrEqual(16);
    });
  });

  describe("Broker Filtering", () => {
    it("should filter brokers with native apps", () => {
      const brokersWithApps = getBrokersWithNativeApps();
      expect(brokersWithApps.every(b => b.hasNativeApp)).toBe(true);
      expect(brokersWithApps.map(b => b.brokerId)).toContain("robinhood");
      expect(brokersWithApps.map(b => b.brokerId)).toContain("fidelity");
    });

    it("should filter brokers with deep link support", () => {
      const brokersWithDeepLinks = getBrokersWithDeepLinks();
      expect(brokersWithDeepLinks.every(b => b.supportsDeepLinks)).toBe(true);
      expect(brokersWithDeepLinks.map(b => b.brokerId)).toContain("robinhood");
      expect(brokersWithDeepLinks.map(b => b.brokerId)).not.toContain("fidelity");
    });

    it("should filter web-only brokers", () => {
      const webOnlyBrokers = getBrokersWithWebOnly();
      expect(webOnlyBrokers.every(b => !b.hasNativeApp)).toBe(true);
      expect(webOnlyBrokers.map(b => b.brokerId)).toContain("alpaca");
      expect(webOnlyBrokers.map(b => b.brokerId)).toContain("tradier");
    });
  });
});

describe("Individual Broker Configurations", () => {
  describe("Robinhood", () => {
    const config = BROKER_DEEPLINK_CONFIGS.robinhood;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("robinhood");
      expect(config.brokerName).toBe("Robinhood");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(true);
    });

    it("should have iOS configuration", () => {
      expect(config.platforms.ios?.urlScheme).toBe("robinhood://");
      expect(config.platforms.ios?.appStoreId).toBe("1373471854");
    });

    it("should have Android configuration", () => {
      expect(config.platforms.android?.urlScheme).toBe("robinhood://");
      expect(config.platforms.android?.playStoreId).toBe("com.robinhood.android");
    });

    it("should have web URLs for stocks and crypto", () => {
      expect(config.webUrls.stock).toContain("{symbol}");
      expect(config.webUrls.crypto).toContain("{symbol}");
    });

    it("should support expected actions", () => {
      expect(config.supportedActions).toContain("view_stock");
      expect(config.supportedActions).toContain("view_crypto");
      expect(config.supportedActions).toContain("trade_stock");
    });
  });

  describe("Webull", () => {
    const config = BROKER_DEEPLINK_CONFIGS.webull;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("webull");
      expect(config.brokerName).toBe("Webull");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(true);
    });

    it("should reference official API documentation", () => {
      expect(config.hasOfficialApi).toBe(true);
      expect(config.apiDocsUrl).toBe("https://developer.webull.com/api-doc/");
    });

    it("should have iOS and Android configurations", () => {
      expect(config.platforms.ios?.urlScheme).toBe("webull://");
      expect(config.platforms.android?.urlScheme).toBe("webull://");
    });

    it("should have web URLs for trading", () => {
      expect(config.webUrls.stock).toContain("{symbol}");
      expect(config.webUrls.trade).toContain("{symbol}");
    });
  });

  describe("Schwab", () => {
    const config = BROKER_DEEPLINK_CONFIGS.schwab;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("schwab");
      expect(config.brokerName).toBe("Charles Schwab");
      expect(config.hasNativeApp).toBe(true);
    });

    it("should have options trading URL", () => {
      expect(config.webUrls.option).toBeDefined();
      expect(config.webUrls.option).toContain("options");
    });

    it("should support options trading", () => {
      expect(config.supportedActions).toContain("view_option");
      expect(config.supportedActions).toContain("trade_option");
    });
  });

  describe("Fidelity (No API)", () => {
    const config = BROKER_DEEPLINK_CONFIGS.fidelity;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("fidelity");
      expect(config.brokerName).toBe("Fidelity Investments");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(false);
    });

    it("should NOT have URL schemes", () => {
      expect(config.platforms.ios?.urlScheme).toBeUndefined();
      expect(config.platforms.android?.urlScheme).toBeUndefined();
    });

    it("should have web URLs as fallback", () => {
      expect(config.webUrls.base).toBe("https://www.fidelity.com");
      expect(config.webUrls.stock).toContain("digital.fidelity.com");
    });

    it("should have app store IDs for install links", () => {
      expect(config.platforms.ios?.appStoreId).toBeDefined();
      expect(config.platforms.android?.playStoreId).toBeDefined();
    });
  });

  describe("Vanguard (No API)", () => {
    const config = BROKER_DEEPLINK_CONFIGS.vanguard;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("vanguard");
      expect(config.brokerName).toBe("Vanguard");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(false);
    });

    it("should NOT have URL schemes", () => {
      expect(config.platforms.ios?.urlScheme).toBeUndefined();
    });

    it("should have investor.vanguard.com web URLs", () => {
      expect(config.webUrls.stock).toContain("investor.vanguard.com");
    });
  });

  describe("IBKR", () => {
    const config = BROKER_DEEPLINK_CONFIGS.ibkr;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("ibkr");
      expect(config.brokerName).toBe("Interactive Brokers");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(true);
    });

    it("should support all asset classes", () => {
      expect(config.supportedActions).toContain("view_stock");
      expect(config.supportedActions).toContain("view_option");
      expect(config.supportedActions).toContain("view_crypto");
      expect(config.supportedActions).toContain("trade_stock");
      expect(config.supportedActions).toContain("trade_option");
      expect(config.supportedActions).toContain("trade_crypto");
    });
  });

  describe("Alpaca (API-first, no native app)", () => {
    const config = BROKER_DEEPLINK_CONFIGS.alpaca;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("alpaca");
      expect(config.brokerName).toBe("Alpaca");
      expect(config.hasNativeApp).toBe(false);
      expect(config.supportsDeepLinks).toBe(false);
    });

    it("should have empty platforms", () => {
      expect(Object.keys(config.platforms).length).toBe(0);
    });

    it("should have web-only URLs", () => {
      expect(config.webUrls.base).toBe("https://app.alpaca.markets");
      expect(config.webUrls.stock).toContain("app.alpaca.markets");
    });
  });

  describe("Coinbase (Crypto)", () => {
    const config = BROKER_DEEPLINK_CONFIGS.coinbase;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("coinbase");
      expect(config.brokerName).toBe("Coinbase");
      expect(config.hasNativeApp).toBe(true);
      expect(config.supportsDeepLinks).toBe(true);
    });

    it("should support crypto actions only", () => {
      expect(config.supportedActions).toContain("view_crypto");
      expect(config.supportedActions).toContain("trade_crypto");
      expect(config.supportedActions).not.toContain("view_stock");
      expect(config.supportedActions).not.toContain("trade_stock");
    });

    it("should have crypto-specific URLs", () => {
      expect(config.webUrls.crypto).toContain("price");
      expect(config.webUrls.trade).toContain("advanced-trade");
    });
  });

  describe("Kraken (Crypto)", () => {
    const config = BROKER_DEEPLINK_CONFIGS.kraken;

    it("should have correct base configuration", () => {
      expect(config.brokerId).toBe("kraken");
      expect(config.brokerName).toBe("Kraken");
      expect(config.hasNativeApp).toBe(true);
    });

    it("should have pro trading URL", () => {
      expect(config.webUrls.trade).toContain("pro.kraken.com");
    });
  });
});

describe("Deep Link Generator", () => {
  describe("Platform Detection", () => {
    it("should detect iOS from user agent", () => {
      expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 16_0)")).toBe("ios");
      expect(detectPlatform("Mozilla/5.0 (iPad; CPU OS 16_0)")).toBe("ios");
    });

    it("should detect Android from user agent", () => {
      expect(detectPlatform("Mozilla/5.0 (Linux; Android 13)")).toBe("android");
    });

    it("should default to web for desktop", () => {
      expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0)")).toBe("web");
      expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X)")).toBe("web");
    });

    it("should default to web when no user agent", () => {
      expect(detectPlatform()).toBe("web");
      expect(detectPlatform("")).toBe("web");
    });
  });

  describe("URL Interpolation", () => {
    it("should replace symbol placeholder", () => {
      const result = interpolateUrl("https://example.com/stock/{symbol}", { symbol: "AAPL" });
      expect(result).toBe("https://example.com/stock/AAPL");
    });

    it("should handle multiple placeholders", () => {
      const result = interpolateUrl("https://example.com/{symbol}/{action}", { 
        symbol: "AAPL", 
        action: "buy" 
      });
      expect(result).toBe("https://example.com/AAPL/buy");
    });

    it("should URL encode special characters", () => {
      const result = interpolateUrl("https://example.com/{symbol}", { symbol: "BTC/USD" });
      expect(result).toBe("https://example.com/BTC%2FUSD");
    });
  });

  describe("App Store URLs", () => {
    it("should generate iOS App Store URL", () => {
      const url = getAppStoreUrl("1373471854");
      expect(url).toBe("https://apps.apple.com/app/id1373471854");
    });

    it("should generate Android Play Store URL", () => {
      const url = getPlayStoreUrl("com.robinhood.android");
      expect(url).toBe("https://play.google.com/store/apps/details?id=com.robinhood.android");
    });
  });

  describe("generateDeepLink", () => {
    describe("Robinhood", () => {
      it("should generate web deep link for view_stock", () => {
        const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "web");
        expect(result.brokerId).toBe("robinhood");
        expect(result.platform).toBe("web");
        expect(result.primaryUrl).toBe("https://robinhood.com/stocks/AAPL");
        expect(result.fallbackUrl).toBe("https://robinhood.com/stocks/AAPL");
        expect(result.isSupported).toBe(true);
      });

      it("should generate iOS deep link for view_stock", () => {
        const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "ios");
        expect(result.platform).toBe("ios");
        expect(result.primaryUrl).toContain("robinhood://");
        expect(result.fallbackUrl).toBe("https://robinhood.com/stocks/AAPL");
        expect(result.appStoreUrl).toBe("https://apps.apple.com/app/id1373471854");
      });

      it("should generate Android deep link for view_stock", () => {
        const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "android");
        expect(result.platform).toBe("android");
        expect(result.primaryUrl).toContain("robinhood://");
        expect(result.appStoreUrl).toBe("https://play.google.com/store/apps/details?id=com.robinhood.android");
      });

      it("should generate crypto deep link", () => {
        const result = generateDeepLink("robinhood", { action: "view_crypto", symbol: "BTC" }, "web");
        expect(result.primaryUrl).toBe("https://robinhood.com/crypto/BTC");
      });

      it("should require manual entry for trade actions", () => {
        const result = generateDeepLink("robinhood", { action: "trade_stock", symbol: "AAPL" }, "web");
        expect(result.requiresManualEntry).toBe(true);
      });
    });

    describe("Webull", () => {
      it("should generate stock quote URL", () => {
        const result = generateDeepLink("webull", { action: "view_stock", symbol: "TSLA" }, "web");
        expect(result.primaryUrl).toBe("https://www.webull.com/quote/TSLA");
      });

      it("should generate trade URL", () => {
        const result = generateDeepLink("webull", { action: "trade_stock", symbol: "TSLA" }, "web");
        expect(result.primaryUrl).toBe("https://app.webull.com/trade?symbol=TSLA");
      });

      it("should include API docs reference in notes", () => {
        const result = generateDeepLink("webull", { action: "open_app" }, "web");
        expect(result.notes).toContain("developer.webull.com");
      });
    });

    describe("Fidelity (No Deep Links)", () => {
      it("should fall back to web URL", () => {
        const result = generateDeepLink("fidelity", { action: "view_stock", symbol: "VTI" }, "ios");
        expect(result.primaryUrl).toContain("digital.fidelity.com");
        expect(result.isSupported).toBe(true);
        expect(result.requiresManualEntry).toBe(true);
      });

      it("should still provide app store URL for install", () => {
        const result = generateDeepLink("fidelity", { action: "open_app" }, "ios");
        expect(result.appStoreUrl).toBe("https://apps.apple.com/app/id348177453");
      });
    });

    describe("Vanguard (No Deep Links)", () => {
      it("should use web URLs only", () => {
        const result = generateDeepLink("vanguard", { action: "view_stock", symbol: "VTI" }, "ios");
        expect(result.primaryUrl).toContain("investor.vanguard.com");
        expect(result.requiresManualEntry).toBe(true);
      });
    });

    describe("Alpaca (Web Only)", () => {
      it("should generate web URLs for all platforms", () => {
        const webResult = generateDeepLink("alpaca", { action: "view_stock", symbol: "SPY" }, "web");
        const iosResult = generateDeepLink("alpaca", { action: "view_stock", symbol: "SPY" }, "ios");
        
        expect(webResult.primaryUrl).toBe("https://app.alpaca.markets/trade/SPY");
        expect(iosResult.primaryUrl).toBe("https://app.alpaca.markets/trade/SPY");
        expect(iosResult.appStoreUrl).toBeUndefined();
      });
    });

    describe("Coinbase (Crypto)", () => {
      it("should generate crypto price URL", () => {
        const result = generateDeepLink("coinbase", { action: "view_crypto", symbol: "ETH" }, "web");
        expect(result.primaryUrl).toBe("https://www.coinbase.com/price/ETH");
      });

      it("should generate advanced trade URL", () => {
        const result = generateDeepLink("coinbase", { action: "trade_crypto", symbol: "BTC" }, "web");
        expect(result.primaryUrl).toContain("advanced-trade");
      });

      it("should mark stock actions as unsupported", () => {
        const result = generateDeepLink("coinbase", { action: "view_stock", symbol: "AAPL" }, "web");
        expect(result.isSupported).toBe(false);
      });
    });

    describe("Error Handling", () => {
      it("should throw error for unknown broker", () => {
        expect(() => generateDeepLink("unknownbroker", { action: "open_app" }))
          .toThrow(DeepLinkError);
      });

      it("should include broker ID in error", () => {
        try {
          generateDeepLink("unknownbroker", { action: "open_app" });
        } catch (e) {
          expect((e as DeepLinkError).brokerId).toBe("unknownbroker");
          expect((e as DeepLinkError).code).toBe("UNKNOWN_BROKER");
        }
      });
    });
  });

  describe("generateAllPlatformLinks", () => {
    it("should generate links for all platforms", () => {
      const result = generateAllPlatformLinks("robinhood", { action: "view_stock", symbol: "AAPL" });
      
      expect(result.ios).toBeDefined();
      expect(result.android).toBeDefined();
      expect(result.web).toBeDefined();
      expect(result.universal).toBeDefined();
      
      expect(result.ios.platform).toBe("ios");
      expect(result.android.platform).toBe("android");
      expect(result.web.platform).toBe("web");
    });

    it("should have consistent fallback URLs across platforms", () => {
      const result = generateAllPlatformLinks("schwab", { action: "view_stock", symbol: "MSFT" });
      
      expect(result.ios.fallbackUrl).toBe(result.android.fallbackUrl);
      expect(result.android.fallbackUrl).toBe(result.web.fallbackUrl);
    });
  });

  describe("generateAndroidIntentUrl", () => {
    it("should generate intent URL for Robinhood", () => {
      const result = generateAndroidIntentUrl("robinhood", { action: "view_stock", symbol: "AAPL" });
      expect(result).toContain("intent://");
      expect(result).toContain("com.robinhood.android");
    });

    it("should fall back to web URL for brokers without Android config", () => {
      const result = generateAndroidIntentUrl("alpaca", { action: "view_stock", symbol: "SPY" });
      expect(result).toBe("https://app.alpaca.markets/trade/SPY");
    });
  });

  describe("getAllBrokersWithDeepLinkStatus", () => {
    it("should return status for all brokers", () => {
      const statuses = getAllBrokersWithDeepLinkStatus();
      
      expect(statuses.length).toBeGreaterThanOrEqual(16);
      
      const robinhood = statuses.find(s => s.brokerId === "robinhood");
      expect(robinhood?.hasNativeApp).toBe(true);
      expect(robinhood?.supportsDeepLinks).toBe(true);
      expect(robinhood?.platforms).toContain("ios");
      expect(robinhood?.platforms).toContain("android");
      expect(robinhood?.platforms).toContain("web");
    });

    it("should include web platform for all brokers", () => {
      const statuses = getAllBrokersWithDeepLinkStatus();
      expect(statuses.every(s => s.platforms.includes("web"))).toBe(true);
    });
  });
});

describe("Deep Link Request Validation", () => {
  it("should validate valid view_stock request", () => {
    const request = { action: "view_stock", symbol: "AAPL" };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(true);
  });

  it("should validate trade request with quantity and side", () => {
    const request = { 
      action: "trade_stock", 
      symbol: "AAPL", 
      quantity: 10, 
      side: "buy" 
    };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(true);
  });

  it("should validate option request with details", () => {
    const request = {
      action: "trade_option",
      symbol: "AAPL",
      optionDetails: {
        expiration: "2024-01-19",
        strike: 150,
        optionType: "call",
      },
    };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(true);
  });

  it("should reject invalid action", () => {
    const request = { action: "invalid_action", symbol: "AAPL" };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
  });

  it("should reject negative quantity", () => {
    const request = { action: "trade_stock", symbol: "AAPL", quantity: -10 };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
  });

  it("should reject invalid side", () => {
    const request = { action: "trade_stock", symbol: "AAPL", side: "hold" };
    const result = deepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
  });
});

describe("All Brokers Deep Link Generation", () => {
  const allBrokerIds = Object.keys(BROKER_DEEPLINK_CONFIGS);

  it.each(allBrokerIds)("should generate valid web deep link for %s", (brokerId) => {
    const result = generateDeepLink(brokerId, { action: "open_app" }, "web");
    
    expect(result.brokerId).toBe(brokerId);
    expect(result.platform).toBe("web");
    expect(result.primaryUrl).toMatch(/^https?:\/\//);
    expect(result.fallbackUrl).toMatch(/^https?:\/\//);
  });

  it.each(allBrokerIds)("should generate valid iOS deep link for %s", (brokerId) => {
    const result = generateDeepLink(brokerId, { action: "view_stock", symbol: "SPY" }, "ios");
    
    expect(result.brokerId).toBe(brokerId);
    expect(result.platform).toBe("ios");
    expect(typeof result.isSupported).toBe("boolean");
    expect(typeof result.requiresManualEntry).toBe("boolean");
  });

  it.each(allBrokerIds)("should generate valid Android deep link for %s", (brokerId) => {
    const result = generateDeepLink(brokerId, { action: "view_stock", symbol: "SPY" }, "android");
    
    expect(result.brokerId).toBe(brokerId);
    expect(result.platform).toBe("android");
  });

  it.each(allBrokerIds)("should have valid web URLs for %s", (brokerId) => {
    const config = BROKER_DEEPLINK_CONFIGS[brokerId];
    
    expect(config.webUrls.base).toMatch(/^https:\/\//);
    if (config.webUrls.login) {
      expect(config.webUrls.login).toMatch(/^https:\/\//);
    }
  });
});
