/**
 * Deep Link Schema Validation Tests
 * 
 * These tests verify that all Zod schemas correctly validate input data:
 * - Valid inputs are accepted
 * - Invalid inputs are rejected with appropriate errors
 * - Edge cases are handled correctly
 * 
 * Comprehensive validation ensures type safety at runtime.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  DeepLinkActionSchema,
  DeepLinkPlatformSchema,
  DeepLinkRequestSchema,
  DeepLinkResultSchema,
  PlatformConfigSchema,
  WebUrlsSchema,
  DeepLinkConfigSchema,
} from "../types";

describe("DeepLinkActionSchema", () => {
  const validActions = [
    "open_app",
    "view_stock",
    "trade_stock",
    "view_option",
    "trade_option",
    "view_crypto",
    "trade_crypto",
    "view_portfolio",
    "view_positions",
  ];

  validActions.forEach(action => {
    /**
     * TEST GOAL: Action Schema - Valid Action Accepted
     * 
     * Tests that valid action types pass schema validation.
     * This ensures all documented actions are accepted.
     * 
     * Expected: Validation passes
     */
    it(`should accept "${action}" action`, () => {
      const result = DeepLinkActionSchema.safeParse(action);
      expect(result.success).toBe(true);
    });
  });

  const invalidActions = [
    "invalid_action",
    "buy",
    "sell",
    "OPEN_APP",
    "open-app",
    "",
    123,
    null,
    undefined,
  ];

  invalidActions.forEach(action => {
    /**
     * TEST GOAL: Action Schema - Invalid Action Rejected
     * 
     * Tests that invalid action types fail schema validation.
     * This prevents malformed requests.
     * 
     * Expected: Validation fails
     */
    it(`should reject "${action}" action`, () => {
      const result = DeepLinkActionSchema.safeParse(action);
      expect(result.success).toBe(false);
    });
  });
});

describe("DeepLinkPlatformSchema", () => {
  const validPlatforms = ["ios", "android", "web", "universal"];

  validPlatforms.forEach(platform => {
    /**
     * TEST GOAL: Platform Schema - Valid Platform Accepted
     * 
     * Tests that valid platform types pass validation.
     * 
     * Expected: Validation passes
     */
    it(`should accept "${platform}" platform`, () => {
      const result = DeepLinkPlatformSchema.safeParse(platform);
      expect(result.success).toBe(true);
    });
  });

  const invalidPlatforms = [
    "iOS",
    "Android",
    "windows",
    "macos",
    "linux",
    "",
    123,
    null,
  ];

  invalidPlatforms.forEach(platform => {
    /**
     * TEST GOAL: Platform Schema - Invalid Platform Rejected
     * 
     * Tests that invalid platform types fail validation.
     * 
     * Expected: Validation fails
     */
    it(`should reject "${platform}" platform`, () => {
      const result = DeepLinkPlatformSchema.safeParse(platform);
      expect(result.success).toBe(false);
    });
  });
});

describe("DeepLinkRequestSchema", () => {
  describe("Valid Requests", () => {
    /**
     * TEST GOAL: Request Schema - Minimal Valid Request
     * 
     * Tests that a request with just action passes validation.
     * This is the minimum required for open_app action.
     * 
     * Expected: Validation passes
     */
    it("should accept minimal request with only action", () => {
      const request = { action: "open_app" };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Full Stock Request
     * 
     * Tests a complete stock viewing request.
     * 
     * Expected: Validation passes with all fields
     */
    it("should accept full stock request", () => {
      const request = {
        action: "view_stock",
        symbol: "AAPL",
        quantity: 100,
        price: 150.50,
        side: "buy",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Crypto Request
     * 
     * Tests a crypto trading request with decimal quantity.
     * 
     * Expected: Validation passes with decimal quantity
     */
    it("should accept crypto request with decimal quantity", () => {
      const request = {
        action: "trade_crypto",
        symbol: "BTC",
        quantity: 0.5,
        side: "buy",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Options Request
     * 
     * Tests an options trading request with OSI symbol.
     * 
     * Expected: Validation passes
     */
    it("should accept options request with OSI symbol", () => {
      const request = {
        action: "trade_option",
        symbol: "AAPL  240119C00150000",
        quantity: 1,
        price: 5.50,
        side: "buy",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Sell Side
     * 
     * Tests that "sell" side is accepted.
     * 
     * Expected: Validation passes
     */
    it("should accept sell side", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        quantity: 50,
        side: "sell",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Portfolio View
     * 
     * Tests portfolio view action without symbol.
     * 
     * Expected: Validation passes without symbol
     */
    it("should accept portfolio view without symbol", () => {
      const request = { action: "view_portfolio" };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });
  });

  describe("Invalid Requests", () => {
    /**
     * TEST GOAL: Request Schema - Missing Action
     * 
     * Tests that requests without action are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject request without action", () => {
      const request = { symbol: "AAPL" };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - Invalid Action Type
     * 
     * Tests that invalid action values are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject request with invalid action", () => {
      const request = { action: "invalid_action" };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - Invalid Side
     * 
     * Tests that invalid side values are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject request with invalid side", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        side: "hold",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - Negative Quantity
     * 
     * Tests that negative quantities are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject negative quantity", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        quantity: -100,
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - Negative Price
     * 
     * Tests that negative prices are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject negative price", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        price: -50,
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - Zero Quantity
     * 
     * Tests that zero quantity is rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject zero quantity", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        quantity: 0,
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    /**
     * TEST GOAL: Request Schema - String Quantity
     * 
     * Tests that string quantities are rejected.
     * 
     * Expected: Validation fails
     */
    it("should reject string quantity", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        quantity: "100",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });
  });

  describe("Edge Cases", () => {
    /**
     * TEST GOAL: Request Schema - Very Small Quantity
     * 
     * Tests that very small quantities (for crypto) are accepted.
     * 
     * Expected: Validation passes
     */
    it("should accept very small quantity", () => {
      const request = {
        action: "trade_crypto",
        symbol: "BTC",
        quantity: 0.00000001,
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Very Large Quantity
     * 
     * Tests that large quantities are accepted.
     * 
     * Expected: Validation passes
     */
    it("should accept very large quantity", () => {
      const request = {
        action: "trade_stock",
        symbol: "AAPL",
        quantity: 1000000,
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Empty Symbol
     * 
     * Tests that empty symbol is accepted (optional field).
     * 
     * Expected: Validation passes
     */
    it("should accept empty symbol", () => {
      const request = {
        action: "view_stock",
        symbol: "",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });

    /**
     * TEST GOAL: Request Schema - Extra Fields Stripped
     * 
     * Tests that extra fields are handled gracefully.
     * 
     * Expected: Validation passes, extra fields may be stripped
     */
    it("should handle extra fields gracefully", () => {
      const request = {
        action: "view_stock",
        symbol: "AAPL",
        extraField: "should be ignored",
      };
      const result = DeepLinkRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });
  });
});

describe("DeepLinkResultSchema", () => {
  /**
   * TEST GOAL: Result Schema - Valid Result
   * 
   * Tests that a complete valid result passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept valid result", () => {
    const result = {
      brokerId: "robinhood",
      platform: "ios",
      primaryUrl: "robinhood://stock/AAPL",
      fallbackUrl: "https://robinhood.com/stocks/AAPL",
      isSupported: true,
      requiresManualEntry: false,
    };
    const validation = DeepLinkResultSchema.safeParse(result);
    expect(validation.success).toBe(true);
  });

  /**
   * TEST GOAL: Result Schema - With Optional Fields
   * 
   * Tests that optional fields are accepted.
   * 
   * Expected: Validation passes with optional fields
   */
  it("should accept result with optional fields", () => {
    const result = {
      brokerId: "robinhood",
      platform: "ios",
      primaryUrl: "robinhood://stock/AAPL",
      fallbackUrl: "https://robinhood.com/stocks/AAPL",
      appStoreUrl: "https://apps.apple.com/app/id938003185",
      isSupported: true,
      requiresManualEntry: false,
      notes: "Some notes here",
    };
    const validation = DeepLinkResultSchema.safeParse(result);
    expect(validation.success).toBe(true);
  });

  /**
   * TEST GOAL: Result Schema - Missing Required Field
   * 
   * Tests that missing required fields cause failure.
   * 
   * Expected: Validation fails
   */
  it("should reject result missing brokerId", () => {
    const result = {
      platform: "ios",
      primaryUrl: "robinhood://stock/AAPL",
      fallbackUrl: "https://robinhood.com/stocks/AAPL",
      isSupported: true,
      requiresManualEntry: false,
    };
    const validation = DeepLinkResultSchema.safeParse(result);
    expect(validation.success).toBe(false);
  });
});

describe("PlatformConfigSchema", () => {
  /**
   * TEST GOAL: Platform Config - iOS Config
   * 
   * Tests that valid iOS platform config passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept valid iOS config", () => {
    const config = {
      urlScheme: "robinhood://",
      appStoreId: "938003185",
      universalLinkDomain: "robinhood.com",
    };
    const result = PlatformConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  /**
   * TEST GOAL: Platform Config - Android Config
   * 
   * Tests that valid Android platform config passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept valid Android config", () => {
    const config = {
      urlScheme: "robinhood://",
      playStoreId: "com.robinhood.android",
      appLinkDomain: "robinhood.com",
    };
    const result = PlatformConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  /**
   * TEST GOAL: Platform Config - Minimal Config
   * 
   * Tests that minimal config (empty object) passes validation.
   * All fields are optional.
   * 
   * Expected: Validation passes
   */
  it("should accept minimal config", () => {
    const config = {};
    const result = PlatformConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });
});

describe("WebUrlsSchema", () => {
  /**
   * TEST GOAL: Web URLs - Valid Complete Config
   * 
   * Tests that complete web URL config passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept valid complete config", () => {
    const config = {
      base: "https://robinhood.com",
      stock: "https://robinhood.com/stocks/{symbol}",
      trade: "https://robinhood.com/trade/{symbol}",
      crypto: "https://robinhood.com/crypto/{symbol}",
      option: "https://robinhood.com/options/{symbol}",
    };
    const result = WebUrlsSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  /**
   * TEST GOAL: Web URLs - Base Only Config
   * 
   * Tests that config with only base URL passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept base-only config", () => {
    const config = {
      base: "https://example.com",
    };
    const result = WebUrlsSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  /**
   * TEST GOAL: Web URLs - Missing Base Rejected
   * 
   * Tests that config without base URL fails validation.
   * 
   * Expected: Validation fails
   */
  it("should reject config without base", () => {
    const config = {
      stock: "https://example.com/stocks/{symbol}",
    };
    const result = WebUrlsSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  /**
   * TEST GOAL: Web URLs - HTTP Rejected
   * 
   * Tests that HTTP (non-HTTPS) URLs are rejected.
   * 
   * Expected: Validation fails
   */
  it("should reject non-HTTPS URLs", () => {
    const config = {
      base: "http://example.com",
    };
    const result = WebUrlsSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  /**
   * TEST GOAL: Web URLs - Invalid URL Format
   * 
   * Tests that invalid URL format is rejected.
   * 
   * Expected: Validation fails
   */
  it("should reject invalid URL format", () => {
    const config = {
      base: "not-a-url",
    };
    const result = WebUrlsSchema.safeParse(config);
    expect(result.success).toBe(false);
  });
});

describe("DeepLinkConfigSchema", () => {
  const validConfig = {
    brokerId: "test",
    brokerName: "Test Broker",
    hasNativeApp: true,
    supportsDeepLinks: true,
    supportedActions: ["open_app", "view_stock"],
    webUrls: {
      base: "https://test.com",
    },
    platforms: {},
  };

  /**
   * TEST GOAL: Config Schema - Valid Complete Config
   * 
   * Tests that a complete valid config passes validation.
   * 
   * Expected: Validation passes
   */
  it("should accept valid complete config", () => {
    const result = DeepLinkConfigSchema.safeParse(validConfig);
    expect(result.success).toBe(true);
  });

  /**
   * TEST GOAL: Config Schema - Missing brokerId
   * 
   * Tests that config without brokerId fails.
   * 
   * Expected: Validation fails
   */
  it("should reject config without brokerId", () => {
    const config = { ...validConfig };
    delete (config as any).brokerId;
    const result = DeepLinkConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  /**
   * TEST GOAL: Config Schema - Empty Actions Array
   * 
   * Tests that empty supportedActions array is rejected.
   * Every broker should support at least one action.
   * 
   * Expected: Validation fails
   */
  it("should reject empty supportedActions", () => {
    const config = { ...validConfig, supportedActions: [] };
    const result = DeepLinkConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  /**
   * TEST GOAL: Config Schema - Invalid Action in Array
   * 
   * Tests that invalid actions in supportedActions are rejected.
   * 
   * Expected: Validation fails
   */
  it("should reject invalid action in supportedActions", () => {
    const config = { ...validConfig, supportedActions: ["invalid_action"] };
    const result = DeepLinkConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  /**
   * TEST GOAL: Config Schema - With Platform Configs
   * 
   * Tests that config with platform configurations passes.
   * 
   * Expected: Validation passes
   */
  it("should accept config with platform configs", () => {
    const config = {
      ...validConfig,
      platforms: {
        ios: {
          urlScheme: "test://",
          appStoreId: "123456",
        },
        android: {
          urlScheme: "test://",
          playStoreId: "com.test.app",
        },
      },
    };
    const result = DeepLinkConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });
});

describe("Schema Error Messages", () => {
  /**
   * TEST GOAL: Error Messages - Descriptive Errors
   * 
   * Tests that validation errors include useful information.
   * 
   * Expected: Error includes field information
   */
  it("should provide descriptive error for invalid action", () => {
    const result = DeepLinkActionSchema.safeParse("invalid");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors.length).toBeGreaterThan(0);
    }
  });

  /**
   * TEST GOAL: Error Messages - Multiple Errors
   * 
   * Tests that multiple validation errors are all reported.
   * 
   * Expected: All errors are included
   */
  it("should report multiple validation errors", () => {
    const request = {
      action: "invalid",
      quantity: -100,
      side: "hold",
    };
    const result = DeepLinkRequestSchema.safeParse(request);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors.length).toBeGreaterThan(1);
    }
  });
});
