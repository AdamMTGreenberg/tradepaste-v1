/**
 * Deep Link Configuration Contract Tests
 * 
 * These tests verify that all broker configurations meet the required contract:
 * - Required fields are present
 * - URLs are valid and properly formatted
 * - Actions are correctly declared
 * - Platform configurations are complete
 * 
 * Each broker has a comprehensive test suite ensuring configuration integrity.
 */

import { describe, it, expect } from "vitest";
import { 
  BROKER_DEEPLINK_CONFIGS, 
  getBrokerDeepLinkConfig,
  getBrokersWithNativeApps,
  getBrokersWithDeepLinks,
  getBrokersWithWebOnly,
} from "../configs";
import type { DeepLinkConfig, DeepLinkAction } from "../types";

const ALL_BROKERS = Object.keys(BROKER_DEEPLINK_CONFIGS);
const ALL_ACTIONS: DeepLinkAction[] = [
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

describe("Broker Configuration Contract Tests", () => {
  describe("Required Fields for All Brokers", () => {
    ALL_BROKERS.forEach(brokerId => {
      describe(`${brokerId} configuration`, () => {
        const config = BROKER_DEEPLINK_CONFIGS[brokerId];

        /**
         * TEST GOAL: Required Field - brokerId
         * 
         * Tests that broker has a brokerId field matching the key.
         * This ensures consistent identification across the system.
         * 
         * Expected: brokerId matches object key
         */
        it("should have matching brokerId", () => {
          expect(config.brokerId).toBe(brokerId);
        });

        /**
         * TEST GOAL: Required Field - brokerName
         * 
         * Tests that broker has a human-readable name.
         * This is used in UI displays and error messages.
         * 
         * Expected: brokerName is a non-empty string
         */
        it("should have brokerName", () => {
          expect(config.brokerName).toBeDefined();
          expect(typeof config.brokerName).toBe("string");
          expect(config.brokerName.length).toBeGreaterThan(0);
        });

        /**
         * TEST GOAL: Required Field - hasNativeApp
         * 
         * Tests that broker declares whether it has a native app.
         * This determines if deep linking is possible.
         * 
         * Expected: hasNativeApp is a boolean
         */
        it("should declare hasNativeApp", () => {
          expect(typeof config.hasNativeApp).toBe("boolean");
        });

        /**
         * TEST GOAL: Required Field - supportsDeepLinks
         * 
         * Tests that broker declares deep link support status.
         * This affects URL generation strategy.
         * 
         * Expected: supportsDeepLinks is a boolean
         */
        it("should declare supportsDeepLinks", () => {
          expect(typeof config.supportsDeepLinks).toBe("boolean");
        });

        /**
         * TEST GOAL: Required Field - supportedActions
         * 
         * Tests that broker has a list of supported actions.
         * This allows filtering unsupported operations.
         * 
         * Expected: supportedActions is an array
         */
        it("should have supportedActions array", () => {
          expect(Array.isArray(config.supportedActions)).toBe(true);
        });

        /**
         * TEST GOAL: Required Field - webUrls
         * 
         * Tests that broker has webUrls configuration.
         * This provides fallback URLs for all platforms.
         * 
         * Expected: webUrls object exists
         */
        it("should have webUrls configuration", () => {
          expect(config.webUrls).toBeDefined();
          expect(typeof config.webUrls).toBe("object");
        });

        /**
         * TEST GOAL: Required Field - webUrls.base
         * 
         * Tests that broker has a base web URL.
         * This is the primary fallback URL.
         * 
         * Expected: base URL is valid HTTPS
         */
        it("should have base web URL", () => {
          expect(config.webUrls.base).toBeDefined();
          expect(config.webUrls.base).toMatch(/^https:\/\//);
        });

        /**
         * TEST GOAL: Required Field - platforms
         * 
         * Tests that broker has platforms configuration.
         * This defines platform-specific settings.
         * 
         * Expected: platforms object exists
         */
        it("should have platforms configuration", () => {
          expect(config.platforms).toBeDefined();
          expect(typeof config.platforms).toBe("object");
        });
      });
    });
  });

  describe("Web URL Validation", () => {
    ALL_BROKERS.forEach(brokerId => {
      const config = BROKER_DEEPLINK_CONFIGS[brokerId];

      /**
       * TEST GOAL: URL Validation - Base URL is HTTPS
       * 
       * Tests that base URL uses secure HTTPS protocol.
       * This ensures user security when following links.
       * 
       * Expected: URL starts with https://
       */
      it(`${brokerId} base URL should be HTTPS`, () => {
        expect(config.webUrls.base).toMatch(/^https:\/\//);
      });

      /**
       * TEST GOAL: URL Validation - Base URL has valid domain
       * 
       * Tests that base URL has a valid domain.
       * This prevents malformed URLs.
       * 
       * Expected: URL contains a valid domain
       */
      it(`${brokerId} base URL should have valid domain`, () => {
        const url = new URL(config.webUrls.base);
        expect(url.hostname).toBeTruthy();
        expect(url.hostname).toContain(".");
      });

      if (config.webUrls.stock) {
        /**
         * TEST GOAL: URL Validation - Stock URL is HTTPS
         * 
         * Tests that stock URL uses secure protocol.
         * 
         * Expected: URL starts with https://
         */
        it(`${brokerId} stock URL should be HTTPS`, () => {
          expect(config.webUrls.stock).toMatch(/^https:\/\//);
        });
      }

      if (config.webUrls.trade) {
        /**
         * TEST GOAL: URL Validation - Trade URL is HTTPS
         * 
         * Tests that trade URL uses secure protocol.
         * 
         * Expected: URL starts with https://
         */
        it(`${brokerId} trade URL should be HTTPS`, () => {
          expect(config.webUrls.trade).toMatch(/^https:\/\//);
        });
      }

      if (config.webUrls.crypto) {
        /**
         * TEST GOAL: URL Validation - Crypto URL is HTTPS
         * 
         * Tests that crypto URL uses secure protocol.
         * 
         * Expected: URL starts with https://
         */
        it(`${brokerId} crypto URL should be HTTPS`, () => {
          expect(config.webUrls.crypto).toMatch(/^https:\/\//);
        });
      }

      if (config.webUrls.option) {
        /**
         * TEST GOAL: URL Validation - Option URL is HTTPS
         * 
         * Tests that option URL uses secure protocol.
         * 
         * Expected: URL starts with https://
         */
        it(`${brokerId} option URL should be HTTPS`, () => {
          expect(config.webUrls.option).toMatch(/^https:\/\//);
        });
      }
    });
  });

  describe("Supported Actions Validation", () => {
    ALL_BROKERS.forEach(brokerId => {
      const config = BROKER_DEEPLINK_CONFIGS[brokerId];

      /**
       * TEST GOAL: Actions Validation - Valid Action Types
       * 
       * Tests that all declared actions are valid action types.
       * This prevents typos in configuration.
       * 
       * Expected: All actions are in the valid action list
       */
      it(`${brokerId} should only have valid action types`, () => {
        config.supportedActions.forEach(action => {
          expect(ALL_ACTIONS).toContain(action);
        });
      });

      /**
       * TEST GOAL: Actions Validation - Has At Least One Action
       * 
       * Tests that all brokers have at least one supported action.
       * This ensures every broker can do something useful.
       * 
       * Expected: supportedActions has at least one entry
       */
      it(`${brokerId} should have at least one supported action`, () => {
        expect(config.supportedActions.length).toBeGreaterThan(0);
      });

      /**
       * TEST GOAL: Actions Validation - No Duplicate Actions
       * 
       * Tests that there are no duplicate actions.
       * This prevents configuration errors.
       * 
       * Expected: All actions are unique
       */
      it(`${brokerId} should have no duplicate actions`, () => {
        const unique = new Set(config.supportedActions);
        expect(unique.size).toBe(config.supportedActions.length);
      });
    });
  });

  describe("Platform Configuration Consistency", () => {
    ALL_BROKERS.forEach(brokerId => {
      const config = BROKER_DEEPLINK_CONFIGS[brokerId];

      /**
       * TEST GOAL: Platform Consistency - Native App Has Platform Config
       * 
       * Tests that brokers with native apps have at least one platform configured.
       * This ensures platform-specific URLs can be generated.
       * 
       * Expected: If hasNativeApp, then ios or android config exists
       */
      it(`${brokerId} native app broker should have platform config`, () => {
        if (config.hasNativeApp) {
          const hasPlatforms = config.platforms.ios || config.platforms.android;
          expect(hasPlatforms).toBeTruthy();
        }
      });

      /**
       * TEST GOAL: Platform Consistency - Deep Link Support Has URL Scheme
       * 
       * Tests that brokers supporting deep links have URL schemes.
       * This is required for native app deep linking.
       * 
       * Expected: If supportsDeepLinks, then at least one platform has urlScheme
       */
      it(`${brokerId} deep link broker should have URL scheme`, () => {
        if (config.supportsDeepLinks) {
          const hasUrlScheme = 
            config.platforms.ios?.urlScheme || 
            config.platforms.android?.urlScheme;
          expect(hasUrlScheme).toBeTruthy();
        }
      });

      if (config.platforms.ios) {
        /**
         * TEST GOAL: iOS Config - Has App Store ID
         * 
         * Tests that iOS config includes App Store ID.
         * This enables "Install App" fallback.
         * 
         * Expected: appStoreId is present
         */
        it(`${brokerId} iOS config should have App Store ID`, () => {
          expect(config.platforms.ios!.appStoreId).toBeDefined();
          expect(config.platforms.ios!.appStoreId!.length).toBeGreaterThan(0);
        });
      }

      if (config.platforms.android) {
        /**
         * TEST GOAL: Android Config - Has Play Store ID
         * 
         * Tests that Android config includes Play Store ID.
         * This enables "Install App" fallback.
         * 
         * Expected: playStoreId is present
         */
        it(`${brokerId} Android config should have Play Store ID`, () => {
          expect(config.platforms.android!.playStoreId).toBeDefined();
          expect(config.platforms.android!.playStoreId!.length).toBeGreaterThan(0);
        });
      }
    });
  });

  describe("Asset Class Support Consistency", () => {
    /**
     * TEST GOAL: Asset Class - Stock Brokers Support Stock Actions
     * 
     * Tests that equity brokers support stock viewing and trading.
     * This ensures basic functionality for equity brokers.
     * 
     * Expected: Major equity brokers support view_stock and trade_stock
     */
    it("equity brokers should support stock actions", () => {
      const equityBrokers = ["robinhood", "webull", "schwab", "fidelity", "ibkr"];
      equityBrokers.forEach(brokerId => {
        const config = BROKER_DEEPLINK_CONFIGS[brokerId];
        expect(config.supportedActions).toContain("view_stock");
        expect(config.supportedActions).toContain("trade_stock");
      });
    });

    /**
     * TEST GOAL: Asset Class - Crypto Brokers Support Crypto Actions
     * 
     * Tests that crypto brokers support crypto viewing and trading.
     * This ensures basic functionality for crypto platforms.
     * 
     * Expected: Crypto-focused brokers support view_crypto and trade_crypto
     */
    it("crypto brokers should support crypto actions", () => {
      const cryptoBrokers = ["coinbase", "kraken"];
      cryptoBrokers.forEach(brokerId => {
        const config = BROKER_DEEPLINK_CONFIGS[brokerId];
        expect(config.supportedActions).toContain("view_crypto");
        expect(config.supportedActions).toContain("trade_crypto");
      });
    });

    /**
     * TEST GOAL: Asset Class - Options Brokers Support Option Actions
     * 
     * Tests that options-capable brokers support options actions.
     * This ensures options traders can use these brokers.
     * 
     * Expected: Options-capable brokers support view_option and trade_option
     */
    it("options brokers should support option actions", () => {
      const optionsBrokers = ["schwab", "ibkr", "etrade"];
      optionsBrokers.forEach(brokerId => {
        const config = BROKER_DEEPLINK_CONFIGS[brokerId];
        expect(config.supportedActions).toContain("view_option");
        expect(config.supportedActions).toContain("trade_option");
      });
    });

    /**
     * TEST GOAL: Asset Class - Crypto-Only Brokers Don't Support Stocks
     * 
     * Tests that crypto-only brokers don't claim stock support.
     * This prevents confusing users with unsupported actions.
     * 
     * Expected: Coinbase and Kraken don't support view_stock
     */
    it("crypto-only brokers should not support stock actions", () => {
      const cryptoOnly = ["coinbase", "kraken"];
      cryptoOnly.forEach(brokerId => {
        const config = BROKER_DEEPLINK_CONFIGS[brokerId];
        expect(config.supportedActions).not.toContain("view_stock");
        expect(config.supportedActions).not.toContain("trade_stock");
      });
    });
  });

  describe("Special Broker Configurations", () => {
    describe("API-First Brokers (No Native App)", () => {
      const apiFirstBrokers = ["alpaca", "tradier"];

      apiFirstBrokers.forEach(brokerId => {
        /**
         * TEST GOAL: API-First - No Native App Flag
         * 
         * Tests that API-first brokers are marked as having no native app.
         * This affects how the UI presents these brokers.
         * 
         * Expected: hasNativeApp is false
         */
        it(`${brokerId} should have hasNativeApp false`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.hasNativeApp).toBe(false);
        });

        /**
         * TEST GOAL: API-First - No Deep Link Support
         * 
         * Tests that API-first brokers don't support deep links.
         * This ensures web fallback is used.
         * 
         * Expected: supportsDeepLinks is false
         */
        it(`${brokerId} should have supportsDeepLinks false`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.supportsDeepLinks).toBe(false);
        });

        /**
         * TEST GOAL: API-First - Empty Platform Config
         * 
         * Tests that API-first brokers have minimal platform config.
         * This prevents incorrect deep link generation.
         * 
         * Expected: No iOS or Android URL schemes
         */
        it(`${brokerId} should have no platform URL schemes`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.platforms.ios?.urlScheme).toBeUndefined();
          expect(config.platforms.android?.urlScheme).toBeUndefined();
        });
      });
    });

    describe("Web-Fallback Brokers (Native App, No Deep Links)", () => {
      const webFallbackBrokers = ["fidelity", "vanguard"];

      webFallbackBrokers.forEach(brokerId => {
        /**
         * TEST GOAL: Web Fallback - Has Native App
         * 
         * Tests that these brokers have native apps (for install links).
         * 
         * Expected: hasNativeApp is true
         */
        it(`${brokerId} should have hasNativeApp true`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.hasNativeApp).toBe(true);
        });

        /**
         * TEST GOAL: Web Fallback - No Deep Link Support
         * 
         * Tests that these brokers don't support deep links.
         * Their apps don't have URL scheme handlers.
         * 
         * Expected: supportsDeepLinks is false
         */
        it(`${brokerId} should have supportsDeepLinks false`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.supportsDeepLinks).toBe(false);
        });

        /**
         * TEST GOAL: Web Fallback - Has App Store Info
         * 
         * Tests that these brokers provide app store info for install links.
         * 
         * Expected: Both iOS and Android store IDs present
         */
        it(`${brokerId} should have app store info`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.platforms.ios?.appStoreId).toBeDefined();
          expect(config.platforms.android?.playStoreId).toBeDefined();
        });
      });
    });

    describe("Full Deep Link Brokers", () => {
      const deepLinkBrokers = ["robinhood", "webull", "coinbase"];

      deepLinkBrokers.forEach(brokerId => {
        /**
         * TEST GOAL: Full Deep Link - Has Native App
         * 
         * Tests that deep link brokers have native apps.
         * 
         * Expected: hasNativeApp is true
         */
        it(`${brokerId} should have hasNativeApp true`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.hasNativeApp).toBe(true);
        });

        /**
         * TEST GOAL: Full Deep Link - Supports Deep Links
         * 
         * Tests that these brokers support deep linking.
         * 
         * Expected: supportsDeepLinks is true
         */
        it(`${brokerId} should have supportsDeepLinks true`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.supportsDeepLinks).toBe(true);
        });

        /**
         * TEST GOAL: Full Deep Link - Has URL Schemes
         * 
         * Tests that these brokers have both iOS and Android URL schemes.
         * 
         * Expected: Both platform URL schemes present
         */
        it(`${brokerId} should have URL schemes for both platforms`, () => {
          const config = BROKER_DEEPLINK_CONFIGS[brokerId];
          expect(config.platforms.ios?.urlScheme).toBeDefined();
          expect(config.platforms.android?.urlScheme).toBeDefined();
        });
      });
    });
  });

  describe("Broker Registry Functions", () => {
    /**
     * TEST GOAL: Registry - Get All Configs
     * 
     * Tests that all broker configs can be retrieved.
     * 
     * Expected: 16 brokers returned
     */
    it("should return all broker configurations", () => {
      expect(Object.keys(BROKER_DEEPLINK_CONFIGS).length).toBeGreaterThanOrEqual(16);
    });

    /**
     * TEST GOAL: Registry - Get Single Config
     * 
     * Tests that individual configs can be retrieved by ID.
     * 
     * Expected: Valid config returned for known broker
     */
    it("should get config by broker ID", () => {
      const config = getBrokerDeepLinkConfig("robinhood");
      expect(config).toBeDefined();
      expect(config?.brokerId).toBe("robinhood");
    });

    /**
     * TEST GOAL: Registry - Unknown Broker Returns Undefined
     * 
     * Tests that unknown broker IDs return undefined (not throw).
     * 
     * Expected: undefined returned
     */
    it("should return undefined for unknown broker", () => {
      const config = getBrokerDeepLinkConfig("nonexistent");
      expect(config).toBeUndefined();
    });

    /**
     * TEST GOAL: Registry - Filter Native App Brokers
     * 
     * Tests the native app filter function.
     * 
     * Expected: Only brokers with hasNativeApp=true
     */
    it("should filter brokers with native apps", () => {
      const nativeAppBrokers = getBrokersWithNativeApps();
      nativeAppBrokers.forEach(config => {
        expect(config.hasNativeApp).toBe(true);
      });
    });

    /**
     * TEST GOAL: Registry - Filter Deep Link Brokers
     * 
     * Tests the deep link filter function.
     * 
     * Expected: Only brokers with supportsDeepLinks=true
     */
    it("should filter brokers with deep link support", () => {
      const deepLinkBrokers = getBrokersWithDeepLinks();
      deepLinkBrokers.forEach(config => {
        expect(config.supportsDeepLinks).toBe(true);
      });
    });

    /**
     * TEST GOAL: Registry - Filter Web-Only Brokers
     * 
     * Tests the web-only filter function.
     * 
     * Expected: Only brokers without native apps
     */
    it("should filter web-only brokers", () => {
      const webOnlyBrokers = getBrokersWithWebOnly();
      webOnlyBrokers.forEach(config => {
        expect(config.hasNativeApp).toBe(false);
      });
    });
  });
});

describe("URL Pattern Validation", () => {
  /**
   * TEST GOAL: URL Pattern - Symbol Placeholder When Symbol-Specific
   * 
   * Tests that most stock URLs with symbols have the {symbol} placeholder.
   * Some brokers (like IBKR) may use general trading pages without placeholders.
   * 
   * Expected: Stock URLs are valid HTTPS URLs
   */
  it("stock URLs should be valid HTTPS URLs", () => {
    const brokersWithStockUrls = ALL_BROKERS.filter(
      id => BROKER_DEEPLINK_CONFIGS[id].webUrls.stock
    );
    
    brokersWithStockUrls.forEach(brokerId => {
      const url = BROKER_DEEPLINK_CONFIGS[brokerId].webUrls.stock!;
      expect(url).toMatch(/^https:\/\//);
    });
  });

  /**
   * TEST GOAL: URL Pattern - Symbol Placeholder Count
   * 
   * Tests how many stock URLs have the {symbol} placeholder.
   * Most should have it for dynamic symbol insertion.
   * 
   * Expected: Majority of stock URLs contain {symbol}
   */
  it("most stock URLs should contain {symbol} placeholder", () => {
    const brokersWithStockUrls = ALL_BROKERS.filter(
      id => BROKER_DEEPLINK_CONFIGS[id].webUrls.stock
    );
    
    const withPlaceholder = brokersWithStockUrls.filter(brokerId => 
      BROKER_DEEPLINK_CONFIGS[brokerId].webUrls.stock!.includes("{symbol}")
    );
    
    expect(withPlaceholder.length).toBeGreaterThan(brokersWithStockUrls.length / 2);
  });

  /**
   * TEST GOAL: URL Pattern - Crypto URLs Are Valid HTTPS
   * 
   * Tests that crypto URLs are valid HTTPS URLs.
   * 
   * Expected: Crypto URLs start with https://
   */
  it("crypto URLs should be valid HTTPS URLs", () => {
    const brokersWithCryptoUrls = ALL_BROKERS.filter(
      id => BROKER_DEEPLINK_CONFIGS[id].webUrls.crypto
    );
    
    brokersWithCryptoUrls.forEach(brokerId => {
      const url = BROKER_DEEPLINK_CONFIGS[brokerId].webUrls.crypto!;
      expect(url).toMatch(/^https:\/\//);
    });
  });

  /**
   * TEST GOAL: URL Pattern - Most Crypto URLs Have Symbol
   * 
   * Tests how many crypto URLs have the {symbol} placeholder.
   * 
   * Expected: Many crypto URLs contain {symbol}
   */
  it("many crypto URLs should contain {symbol} placeholder", () => {
    const brokersWithCryptoUrls = ALL_BROKERS.filter(
      id => BROKER_DEEPLINK_CONFIGS[id].webUrls.crypto
    );
    
    const withPlaceholder = brokersWithCryptoUrls.filter(brokerId => 
      BROKER_DEEPLINK_CONFIGS[brokerId].webUrls.crypto!.includes("{symbol}")
    );
    
    expect(withPlaceholder.length).toBeGreaterThan(0);
  });
});

describe("Notes and Documentation", () => {
  ALL_BROKERS.forEach(brokerId => {
    const config = BROKER_DEEPLINK_CONFIGS[brokerId];

    /**
     * TEST GOAL: Documentation - Notes Field Type
     * 
     * Tests that notes field, if present, is a string.
     * This ensures consistent documentation format.
     * 
     * Expected: notes is string or undefined
     */
    it(`${brokerId} notes should be string if present`, () => {
      if (config.notes !== undefined) {
        expect(typeof config.notes).toBe("string");
      }
    });
  });

  /**
   * TEST GOAL: Documentation - Webull Has API Docs Reference
   * 
   * Tests that Webull's notes reference the official API.
   * This provides developers with useful links.
   * 
   * Expected: Webull notes contain developer.webull.com
   */
  it("Webull should reference official API in notes", () => {
    const config = BROKER_DEEPLINK_CONFIGS["webull"];
    expect(config.notes).toContain("developer.webull.com");
  });
});
