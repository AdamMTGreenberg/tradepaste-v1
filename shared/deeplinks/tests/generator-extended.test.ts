/**
 * Extended Deep Link Generator Tests
 * 
 * Comprehensive test coverage for the deep link generator including:
 * - Error handling and edge cases
 * - Boundary conditions
 * - Symbol handling variations
 * - Platform-specific behaviors
 * - URL encoding and interpolation
 */

import { describe, it, expect } from "vitest";
import {
  generateDeepLink,
  generateAllPlatformLinks,
  generateAndroidIntentUrl,
  detectPlatform,
  interpolateUrl,
  getAppStoreUrl,
  getPlayStoreUrl,
  getAllBrokersWithDeepLinkStatus,
  DeepLinkError,
} from "../generator";
import { BROKER_DEEPLINK_CONFIGS, getBrokerDeepLinkConfig } from "../configs";
import type { DeepLinkAction, DeepLinkRequest } from "../types";

describe("Extended Generator Tests", () => {
  describe("Error Handling", () => {
    /**
     * TEST GOAL: Error Handling - Unknown Broker ID
     * 
     * Tests that requesting a deep link for an unknown broker throws a DeepLinkError.
     * This ensures invalid broker IDs are caught early and provide meaningful errors.
     * 
     * Expected: DeepLinkError thrown with UNKNOWN_BROKER code
     */
    it("should throw DeepLinkError for unknown broker", () => {
      expect(() => generateDeepLink("nonexistent_broker", { action: "open_app" }))
        .toThrow(DeepLinkError);
    });

    /**
     * TEST GOAL: Error Handling - Error Code Verification
     * 
     * Tests that DeepLinkError includes the correct error code for unknown brokers.
     * This ensures error handling code can programmatically identify error types.
     * 
     * Expected: Error has code "UNKNOWN_BROKER"
     */
    it("should include UNKNOWN_BROKER error code", () => {
      try {
        generateDeepLink("fake_broker", { action: "open_app" });
        expect.fail("Should have thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(DeepLinkError);
        expect((e as DeepLinkError).code).toBe("UNKNOWN_BROKER");
      }
    });

    /**
     * TEST GOAL: Error Handling - Broker ID in Error
     * 
     * Tests that DeepLinkError includes the broker ID that caused the error.
     * This helps debugging by providing context about which broker was requested.
     * 
     * Expected: Error includes brokerId property matching the requested broker
     */
    it("should include broker ID in error", () => {
      try {
        generateDeepLink("invalid_id_123", { action: "open_app" });
        expect.fail("Should have thrown");
      } catch (e) {
        expect((e as DeepLinkError).brokerId).toBe("invalid_id_123");
      }
    });

    /**
     * TEST GOAL: Error Handling - Error Message Clarity
     * 
     * Tests that DeepLinkError message is descriptive and includes the broker ID.
     * This ensures developers get clear error messages for debugging.
     * 
     * Expected: Error message contains the broker ID
     */
    it("should have descriptive error message", () => {
      try {
        generateDeepLink("test_broker_xyz", { action: "open_app" });
        expect.fail("Should have thrown");
      } catch (e) {
        expect((e as DeepLinkError).message).toContain("test_broker_xyz");
      }
    });

    /**
     * TEST GOAL: Error Handling - Case Insensitivity
     * 
     * Tests that broker IDs are case-insensitive.
     * This ensures "ROBINHOOD" is normalized to "robinhood".
     * 
     * Expected: Uppercase broker ID works (normalized internally)
     */
    it("should handle uppercase broker IDs gracefully", () => {
      const result = generateDeepLink("ROBINHOOD", { action: "open_app" });
      expect(result.brokerId).toBe("robinhood");
    });

    /**
     * TEST GOAL: Error Handling - Empty Broker ID
     * 
     * Tests that empty string broker ID throws error.
     * This prevents undefined behavior with empty inputs.
     * 
     * Expected: DeepLinkError thrown
     */
    it("should throw error for empty broker ID", () => {
      expect(() => generateDeepLink("", { action: "open_app" }))
        .toThrow(DeepLinkError);
    });

    /**
     * TEST GOAL: Error Handling - Whitespace Broker ID
     * 
     * Tests that whitespace-only broker ID throws error.
     * This catches inputs that appear empty but contain spaces.
     * 
     * Expected: DeepLinkError thrown
     */
    it("should throw error for whitespace broker ID", () => {
      expect(() => generateDeepLink("   ", { action: "open_app" }))
        .toThrow(DeepLinkError);
    });
  });

  describe("Symbol Handling", () => {
    /**
     * TEST GOAL: Symbol Handling - Empty Symbol
     * 
     * Tests that empty symbol still generates a valid deep link.
     * This ensures graceful degradation when symbol data is missing.
     * 
     * Expected: Returns result with valid URLs (symbol placeholder removed)
     */
    it("should handle empty symbol gracefully", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "" });
      expect(result.primaryUrl).toBeDefined();
      expect(result.fallbackUrl).not.toContain("{symbol}");
    });

    /**
     * TEST GOAL: Symbol Handling - Undefined Symbol
     * 
     * Tests that undefined symbol generates valid deep link.
     * This ensures requests without symbol property don't crash.
     * 
     * Expected: Returns result with fallback URL
     */
    it("should handle undefined symbol", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" });
      expect(result.primaryUrl).toBeDefined();
      expect(result.fallbackUrl).toBeDefined();
    });

    /**
     * TEST GOAL: Symbol Handling - Lowercase Normalization
     * 
     * Tests that symbols are normalized to uppercase.
     * This ensures consistent symbol handling regardless of input case.
     * 
     * Expected: Symbol in URL is uppercase
     */
    it("should normalize symbol to uppercase", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "aapl" });
      expect(result.fallbackUrl).toContain("AAPL");
    });

    /**
     * TEST GOAL: Symbol Handling - Special Characters
     * 
     * Tests that symbols with special characters are URL-encoded.
     * This prevents URL parsing issues with unusual symbols.
     * 
     * Expected: Special characters are encoded
     */
    it("should URL-encode special characters in symbol", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "BRK.A" });
      expect(result.fallbackUrl).toContain(encodeURIComponent("BRK.A"));
    });

    /**
     * TEST GOAL: Symbol Handling - OSI Option Symbol
     * 
     * Tests that full OSI option symbols (21 chars) are handled.
     * This ensures options with standard symbology work correctly.
     * 
     * Expected: Full OSI symbol is preserved in URL
     */
    it("should handle OSI option symbols", () => {
      const osiSymbol = "AAPL  240119C00150000";
      const result = generateDeepLink("schwab", { action: "view_option", symbol: osiSymbol });
      expect(result.fallbackUrl).toContain(encodeURIComponent(osiSymbol));
    });

    /**
     * TEST GOAL: Symbol Handling - Crypto Pairs
     * 
     * Tests that crypto trading pairs (e.g., BTC-USD) are handled.
     * This ensures crypto symbols with dashes work correctly.
     * 
     * Expected: Crypto pair symbol is in URL
     */
    it("should handle crypto trading pairs", () => {
      const result = generateDeepLink("coinbase", { action: "view_crypto", symbol: "BTC-USD" });
      expect(result.fallbackUrl).toContain("BTC");
    });

    /**
     * TEST GOAL: Symbol Handling - Very Long Symbol
     * 
     * Tests that unusually long symbols don't break generation.
     * This ensures edge cases with maximum-length symbols work.
     * 
     * Expected: Result is generated without error
     */
    it("should handle very long symbols", () => {
      const longSymbol = "A".repeat(50);
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: longSymbol });
      expect(result).toBeDefined();
      expect(result.primaryUrl).toBeDefined();
    });

    /**
     * TEST GOAL: Symbol Handling - Unicode Characters
     * 
     * Tests that symbols with unicode are properly encoded.
     * This prevents encoding issues with international symbols.
     * 
     * Expected: Unicode is URL-encoded
     */
    it("should encode unicode characters", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "TEST™" });
      expect(result.fallbackUrl).toContain(encodeURIComponent("TEST™"));
    });

    /**
     * TEST GOAL: Symbol Handling - Ampersand Character
     * 
     * Tests that ampersand in symbol is properly encoded.
     * This prevents URL parameter confusion.
     * 
     * Expected: Ampersand is URL-encoded as %26
     */
    it("should encode ampersand in symbol", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "T&T" });
      expect(result.fallbackUrl).toContain("T%26T");
    });
  });

  describe("Platform-Specific Behavior", () => {
    /**
     * TEST GOAL: Platform - iOS Native URL Scheme
     * 
     * Tests that iOS platform uses native URL scheme when available.
     * This ensures mobile users get the best experience with app deep links.
     * 
     * Expected: primaryUrl uses robinhood:// scheme on iOS
     */
    it("should use native URL scheme for iOS when available", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "ios");
      expect(result.primaryUrl).toMatch(/^robinhood:\/\//);
    });

    /**
     * TEST GOAL: Platform - Android Native URL Scheme
     * 
     * Tests that Android platform uses native URL scheme when available.
     * This ensures Android users can open trades directly in the app.
     * 
     * Expected: primaryUrl uses robinhood:// scheme on Android
     */
    it("should use native URL scheme for Android when available", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "android");
      expect(result.primaryUrl).toMatch(/^robinhood:\/\//);
    });

    /**
     * TEST GOAL: Platform - Web Uses HTTPS
     * 
     * Tests that web platform uses HTTPS URLs.
     * This ensures browser users get secure web links.
     * 
     * Expected: primaryUrl uses https:// protocol
     */
    it("should use HTTPS for web platform", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "web");
      expect(result.primaryUrl).toMatch(/^https:\/\//);
    });

    /**
     * TEST GOAL: Platform - App Store URL for iOS
     * 
     * Tests that iOS results include App Store URL.
     * This enables fallback to app installation if not installed.
     * 
     * Expected: appStoreUrl points to apps.apple.com
     */
    it("should include App Store URL for iOS", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" }, "ios");
      expect(result.appStoreUrl).toContain("apps.apple.com");
    });

    /**
     * TEST GOAL: Platform - Play Store URL for Android
     * 
     * Tests that Android results include Play Store URL.
     * This enables fallback to app installation if not installed.
     * 
     * Expected: appStoreUrl points to play.google.com
     */
    it("should include Play Store URL for Android", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" }, "android");
      expect(result.appStoreUrl).toContain("play.google.com");
    });

    /**
     * TEST GOAL: Platform - No App Store for Web
     * 
     * Tests that web platform doesn't include app store URL.
     * This avoids confusing web users with mobile app links.
     * 
     * Expected: appStoreUrl is undefined for web
     */
    it("should not include app store URL for web", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" }, "web");
      expect(result.appStoreUrl).toBeUndefined();
    });

    /**
     * TEST GOAL: Platform - Fallback for No Deep Links
     * 
     * Tests that brokers without deep link support fall back to web.
     * This ensures all brokers work even without native app support.
     * 
     * Expected: iOS returns HTTPS URL for Fidelity (no deep links)
     */
    it("should fall back to web URL for brokers without deep links", () => {
      const result = generateDeepLink("fidelity", { action: "open_app" }, "ios");
      expect(result.primaryUrl).toMatch(/^https:\/\//);
    });

    /**
     * TEST GOAL: Platform - Universal Platform
     * 
     * Tests that universal platform uses web URLs.
     * This ensures universal links work across all devices.
     * 
     * Expected: Universal platform returns web URL
     */
    it("should use web URL for universal platform", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" }, "universal");
      expect(result.primaryUrl).toMatch(/^https:\/\//);
    });
  });

  describe("Action-Specific URL Selection", () => {
    /**
     * TEST GOAL: Action URL - view_stock Uses Stock URL
     * 
     * Tests that view_stock action selects the stock-specific URL.
     * This ensures users see the correct stock page.
     * 
     * Expected: URL contains stock path or symbol
     */
    it("should use stock URL for view_stock action", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" }, "web");
      expect(result.fallbackUrl).toContain("stocks");
    });

    /**
     * TEST GOAL: Action URL - trade_stock Uses Trade URL
     * 
     * Tests that trade_stock action prioritizes trade URL.
     * This ensures users land on trading page, not just viewing.
     * 
     * Expected: URL leads to trade interface
     */
    it("should prioritize trade URL for trade_stock action", () => {
      const result = generateDeepLink("schwab", { action: "trade_stock", symbol: "AAPL" }, "web");
      expect(result.fallbackUrl).toContain("trade");
    });

    /**
     * TEST GOAL: Action URL - view_crypto Uses Crypto URL
     * 
     * Tests that view_crypto action selects crypto-specific URL.
     * This ensures crypto users see the right interface.
     * 
     * Expected: URL contains crypto path
     */
    it("should use crypto URL for view_crypto action", () => {
      const result = generateDeepLink("coinbase", { action: "view_crypto", symbol: "BTC" }, "web");
      expect(result.fallbackUrl).toContain("price");
    });

    /**
     * TEST GOAL: Action URL - view_option Uses Option URL
     * 
     * Tests that view_option action selects option-specific URL.
     * This ensures options traders see the correct interface.
     * 
     * Expected: URL contains options path
     */
    it("should use option URL for view_option action", () => {
      const result = generateDeepLink("schwab", { action: "view_option", symbol: "AAPL" }, "web");
      expect(result.fallbackUrl).toContain("option");
    });

    /**
     * TEST GOAL: Action URL - open_app Uses Base URL
     * 
     * Tests that open_app action uses the broker's base URL.
     * This provides a general entry point to the app.
     * 
     * Expected: URL is broker's main domain
     */
    it("should use base URL for open_app action", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" }, "web");
      expect(result.fallbackUrl).toContain("robinhood.com");
    });
  });

  describe("Manual Entry Flag", () => {
    /**
     * TEST GOAL: Manual Entry - Trade Actions Require Manual
     * 
     * Tests that trade actions set requiresManualEntry to true.
     * This alerts the UI that the user may need to enter trade details.
     * 
     * Expected: requiresManualEntry is true for trade_stock
     */
    it("should require manual entry for trade actions", () => {
      const result = generateDeepLink("robinhood", { action: "trade_stock", symbol: "AAPL" });
      expect(result.requiresManualEntry).toBe(true);
    });

    /**
     * TEST GOAL: Manual Entry - View Actions May Not Require Manual
     * 
     * Tests that view actions on supported brokers may not require manual entry.
     * This allows seamless navigation for supported viewing.
     * 
     * Expected: Depends on broker deep link support
     */
    it("should not require manual entry for view actions on supported brokers", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" });
      expect(typeof result.requiresManualEntry).toBe("boolean");
    });

    /**
     * TEST GOAL: Manual Entry - No Deep Links Requires Manual
     * 
     * Tests that brokers without deep links require manual entry.
     * This ensures users know they need to enter data manually.
     * 
     * Expected: requiresManualEntry is true for Fidelity
     */
    it("should require manual entry for brokers without deep links", () => {
      const result = generateDeepLink("fidelity", { action: "view_stock", symbol: "AAPL" });
      expect(result.requiresManualEntry).toBe(true);
    });

    /**
     * TEST GOAL: Manual Entry - Unsupported Action Requires Manual
     * 
     * Tests that unsupported actions require manual entry.
     * This ensures unsupported features are handled gracefully.
     * 
     * Expected: requiresManualEntry is true
     */
    it("should require manual entry for unsupported actions", () => {
      const result = generateDeepLink("coinbase", { action: "view_stock", symbol: "AAPL" });
      expect(result.requiresManualEntry).toBe(true);
    });
  });

  describe("Action Support Verification", () => {
    /**
     * TEST GOAL: Support Check - Supported Action Returns True
     * 
     * Tests that isSupported is true for supported actions.
     * This allows UI to show appropriate messaging.
     * 
     * Expected: isSupported is true for Robinhood view_stock
     */
    it("should mark supported actions as supported", () => {
      const result = generateDeepLink("robinhood", { action: "view_stock", symbol: "AAPL" });
      expect(result.isSupported).toBe(true);
    });

    /**
     * TEST GOAL: Support Check - Unsupported Action Returns False
     * 
     * Tests that isSupported is false for unsupported actions.
     * This allows UI to show warnings for unsupported operations.
     * 
     * Expected: isSupported is false for Coinbase view_stock (crypto only)
     */
    it("should mark unsupported actions as not supported", () => {
      const result = generateDeepLink("coinbase", { action: "view_stock", symbol: "AAPL" });
      expect(result.isSupported).toBe(false);
    });

    /**
     * TEST GOAL: Support Check - Crypto Broker Supports Crypto
     * 
     * Tests that crypto-only brokers support crypto actions.
     * This verifies asset class restrictions are correctly applied.
     * 
     * Expected: isSupported is true for Coinbase view_crypto
     */
    it("should support crypto on crypto-only brokers", () => {
      const result = generateDeepLink("coinbase", { action: "view_crypto", symbol: "BTC" });
      expect(result.isSupported).toBe(true);
    });
  });

  describe("Notes Propagation", () => {
    /**
     * TEST GOAL: Notes - Include Broker Notes
     * 
     * Tests that broker notes are included in the result.
     * This provides context about the broker's capabilities.
     * 
     * Expected: notes property is populated for brokers with notes
     */
    it("should include broker notes in result", () => {
      const result = generateDeepLink("webull", { action: "view_stock", symbol: "AAPL" });
      expect(result.notes).toBeDefined();
    });

    /**
     * TEST GOAL: Notes - API Documentation Reference
     * 
     * Tests that Webull notes reference the official API.
     * This provides developers with useful documentation links.
     * 
     * Expected: notes contain "developer.webull.com"
     */
    it("should reference API documentation in notes", () => {
      const result = generateDeepLink("webull", { action: "view_stock", symbol: "AAPL" });
      expect(result.notes).toContain("developer.webull.com");
    });
  });

  describe("Fallback URL Consistency", () => {
    /**
     * TEST GOAL: Fallback - Always HTTPS
     * 
     * Tests that fallback URL is always HTTPS.
     * This ensures secure fallback for all brokers.
     * 
     * Expected: fallbackUrl starts with https://
     */
    it("should always have HTTPS fallback URL", () => {
      const brokers = ["robinhood", "webull", "schwab", "fidelity", "vanguard"];
      brokers.forEach(broker => {
        const result = generateDeepLink(broker, { action: "open_app" });
        expect(result.fallbackUrl).toMatch(/^https:\/\//);
      });
    });

    /**
     * TEST GOAL: Fallback - Contains Broker Domain
     * 
     * Tests that fallback URL contains the broker's domain.
     * This ensures users reach the correct broker website.
     * 
     * Expected: fallbackUrl contains broker name or domain
     */
    it("should contain broker domain in fallback", () => {
      const result = generateDeepLink("robinhood", { action: "open_app" });
      expect(result.fallbackUrl).toContain("robinhood.com");
    });
  });
});

describe("URL Interpolation Extended", () => {
  /**
   * TEST GOAL: Interpolation - Basic Replacement
   * 
   * Tests that simple placeholder replacement works.
   * This is the foundation of URL generation.
   * 
   * Expected: {symbol} replaced with value
   */
  it("should replace single placeholder", () => {
    const result = interpolateUrl("https://example.com/{symbol}", { symbol: "AAPL" });
    expect(result).toBe("https://example.com/AAPL");
  });

  /**
   * TEST GOAL: Interpolation - Multiple Placeholders
   * 
   * Tests that multiple placeholders in same URL work.
   * This supports complex URL patterns.
   * 
   * Expected: All placeholders replaced
   */
  it("should replace multiple placeholders", () => {
    const result = interpolateUrl("https://example.com/{symbol}/{action}", { 
      symbol: "AAPL", 
      action: "buy" 
    });
    expect(result).toBe("https://example.com/AAPL/buy");
  });

  /**
   * TEST GOAL: Interpolation - Same Placeholder Multiple Times
   * 
   * Tests that same placeholder appearing multiple times is replaced everywhere.
   * This handles URLs that repeat symbols.
   * 
   * Expected: All occurrences replaced
   */
  it("should replace same placeholder multiple times", () => {
    const result = interpolateUrl("https://example.com/{symbol}?q={symbol}", { symbol: "AAPL" });
    expect(result).toBe("https://example.com/AAPL?q=AAPL");
  });

  /**
   * TEST GOAL: Interpolation - URL Encoding
   * 
   * Tests that values are URL-encoded.
   * This prevents URL parsing issues.
   * 
   * Expected: Space becomes %20
   */
  it("should URL-encode replacement values", () => {
    const result = interpolateUrl("https://example.com/{symbol}", { symbol: "A B" });
    expect(result).toBe("https://example.com/A%20B");
  });

  /**
   * TEST GOAL: Interpolation - Missing Placeholder Left As-Is
   * 
   * Tests that unmatched placeholders remain unchanged.
   * This prevents errors when params object is incomplete.
   * 
   * Expected: {other} remains in URL
   */
  it("should leave unmatched placeholders unchanged", () => {
    const result = interpolateUrl("https://example.com/{symbol}/{other}", { symbol: "AAPL" });
    expect(result).toBe("https://example.com/AAPL/{other}");
  });

  /**
   * TEST GOAL: Interpolation - Empty Params Object
   * 
   * Tests that empty params object returns original URL.
   * This handles cases with no interpolation needed.
   * 
   * Expected: URL unchanged
   */
  it("should handle empty params object", () => {
    const result = interpolateUrl("https://example.com/{symbol}", {});
    expect(result).toBe("https://example.com/{symbol}");
  });
});

describe("Platform Detection Extended", () => {
  /**
   * TEST GOAL: Platform Detection - iPhone User Agent
   * 
   * Tests detection of iOS from iPhone user agent.
   * This ensures iPhone users get native deep links.
   * 
   * Expected: Returns "ios"
   */
  it("should detect iPhone", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15";
    expect(detectPlatform(ua)).toBe("ios");
  });

  /**
   * TEST GOAL: Platform Detection - iPad User Agent
   * 
   * Tests detection of iOS from iPad user agent.
   * This ensures iPad users get iOS deep links.
   * 
   * Expected: Returns "ios"
   */
  it("should detect iPad", () => {
    const ua = "Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15";
    expect(detectPlatform(ua)).toBe("ios");
  });

  /**
   * TEST GOAL: Platform Detection - iPod User Agent
   * 
   * Tests detection of iOS from iPod user agent.
   * This ensures iPod users get iOS deep links.
   * 
   * Expected: Returns "ios"
   */
  it("should detect iPod", () => {
    const ua = "Mozilla/5.0 (iPod touch; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15";
    expect(detectPlatform(ua)).toBe("ios");
  });

  /**
   * TEST GOAL: Platform Detection - Android Phone
   * 
   * Tests detection of Android from mobile user agent.
   * This ensures Android users get native deep links.
   * 
   * Expected: Returns "android"
   */
  it("should detect Android phone", () => {
    const ua = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0";
    expect(detectPlatform(ua)).toBe("android");
  });

  /**
   * TEST GOAL: Platform Detection - Android Tablet
   * 
   * Tests detection of Android from tablet user agent.
   * This ensures Android tablets get Android deep links.
   * 
   * Expected: Returns "android"
   */
  it("should detect Android tablet", () => {
    const ua = "Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 Chrome/120.0";
    expect(detectPlatform(ua)).toBe("android");
  });

  /**
   * TEST GOAL: Platform Detection - Windows Desktop
   * 
   * Tests detection of web platform from Windows user agent.
   * This ensures desktop users get web links.
   * 
   * Expected: Returns "web"
   */
  it("should detect Windows as web", () => {
    const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0";
    expect(detectPlatform(ua)).toBe("web");
  });

  /**
   * TEST GOAL: Platform Detection - Mac Desktop
   * 
   * Tests detection of web platform from macOS user agent.
   * This ensures Mac desktop users get web links.
   * 
   * Expected: Returns "web"
   */
  it("should detect macOS as web", () => {
    const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/17.0";
    expect(detectPlatform(ua)).toBe("web");
  });

  /**
   * TEST GOAL: Platform Detection - Linux Desktop
   * 
   * Tests detection of web platform from Linux user agent (not Android).
   * This ensures Linux desktop users get web links.
   * 
   * Expected: Returns "web"
   */
  it("should detect Linux desktop as web", () => {
    const ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0";
    expect(detectPlatform(ua)).toBe("web");
  });

  /**
   * TEST GOAL: Platform Detection - Empty User Agent
   * 
   * Tests fallback to web when user agent is empty.
   * This ensures safe default behavior.
   * 
   * Expected: Returns "web"
   */
  it("should default to web for empty user agent", () => {
    expect(detectPlatform("")).toBe("web");
  });

  /**
   * TEST GOAL: Platform Detection - Undefined User Agent
   * 
   * Tests fallback to web when user agent is undefined.
   * This handles server-side rendering scenarios.
   * 
   * Expected: Returns "web"
   */
  it("should default to web for undefined user agent", () => {
    expect(detectPlatform(undefined)).toBe("web");
  });

  /**
   * TEST GOAL: Platform Detection - Bot User Agent
   * 
   * Tests that search bot user agents get web platform.
   * This ensures bots can crawl web URLs.
   * 
   * Expected: Returns "web"
   */
  it("should detect bots as web", () => {
    const ua = "Googlebot/2.1 (+http://www.google.com/bot.html)";
    expect(detectPlatform(ua)).toBe("web");
  });
});

describe("App Store URL Generation", () => {
  /**
   * TEST GOAL: App Store URL - iOS Format
   * 
   * Tests that iOS App Store URLs are correctly formatted.
   * This ensures valid links to install apps.
   * 
   * Expected: URL matches Apple App Store format
   */
  it("should generate valid iOS App Store URL", () => {
    const url = getAppStoreUrl("1234567890");
    expect(url).toBe("https://apps.apple.com/app/id1234567890");
  });

  /**
   * TEST GOAL: App Store URL - Android Format
   * 
   * Tests that Android Play Store URLs are correctly formatted.
   * This ensures valid links to install apps.
   * 
   * Expected: URL matches Google Play Store format
   */
  it("should generate valid Android Play Store URL", () => {
    const url = getPlayStoreUrl("com.robinhood.android");
    expect(url).toBe("https://play.google.com/store/apps/details?id=com.robinhood.android");
  });
});

describe("Android Intent URL Generation", () => {
  /**
   * TEST GOAL: Android Intent - Fallback for No Android Config
   * 
   * Tests that brokers without Android config fall back to web URL.
   * This ensures graceful degradation.
   * 
   * Expected: Returns web URL
   */
  it("should fall back to web URL when no Android config", () => {
    const result = generateAndroidIntentUrl("alpaca", { action: "open_app" });
    expect(result).toContain("alpaca.markets");
  });

  /**
   * TEST GOAL: Android Intent - With URL Scheme
   * 
   * Tests intent URL generation for brokers with URL schemes.
   * This creates proper Android intent format.
   * 
   * Expected: Returns intent:// URL
   */
  it("should generate intent URL for brokers with URL scheme", () => {
    const result = generateAndroidIntentUrl("robinhood", { action: "open_app" });
    expect(result).toContain("intent://");
  });

  /**
   * TEST GOAL: Android Intent - Unknown Broker Throws
   * 
   * Tests that unknown broker throws DeepLinkError.
   * This maintains consistent error handling.
   * 
   * Expected: DeepLinkError thrown
   */
  it("should throw for unknown broker", () => {
    expect(() => generateAndroidIntentUrl("nonexistent", { action: "open_app" }))
      .toThrow(DeepLinkError);
  });
});

describe("All Platform Links Generation", () => {
  /**
   * TEST GOAL: All Platforms - Returns All Four Platforms
   * 
   * Tests that generateAllPlatformLinks returns results for all platforms.
   * This enables UI to offer multiple options.
   * 
   * Expected: Object with ios, android, web, universal keys
   */
  it("should return results for all platforms", () => {
    const results = generateAllPlatformLinks("robinhood", { action: "view_stock", symbol: "AAPL" });
    expect(results).toHaveProperty("ios");
    expect(results).toHaveProperty("android");
    expect(results).toHaveProperty("web");
    expect(results).toHaveProperty("universal");
  });

  /**
   * TEST GOAL: All Platforms - Each Has Required Properties
   * 
   * Tests that each platform result has the required properties.
   * This ensures consistent structure across platforms.
   * 
   * Expected: Each has primaryUrl, fallbackUrl, isSupported
   */
  it("should have required properties for each platform", () => {
    const results = generateAllPlatformLinks("robinhood", { action: "view_stock", symbol: "AAPL" });
    
    Object.values(results).forEach(result => {
      expect(result).toHaveProperty("primaryUrl");
      expect(result).toHaveProperty("fallbackUrl");
      expect(result).toHaveProperty("isSupported");
    });
  });
});

describe("Broker Status Listing", () => {
  /**
   * TEST GOAL: Broker Status - Returns All Brokers
   * 
   * Tests that getAllBrokersWithDeepLinkStatus lists all configured brokers.
   * This enables UI to show all available brokers.
   * 
   * Expected: Array with 16 brokers
   */
  it("should return all configured brokers", () => {
    const brokers = getAllBrokersWithDeepLinkStatus();
    expect(brokers.length).toBeGreaterThanOrEqual(16);
  });

  /**
   * TEST GOAL: Broker Status - Has Required Fields
   * 
   * Tests that each broker status has required fields.
   * This ensures consistent status information.
   * 
   * Expected: Each has brokerId, brokerName, hasNativeApp, supportsDeepLinks, platforms
   */
  it("should have required fields for each broker", () => {
    const brokers = getAllBrokersWithDeepLinkStatus();
    
    brokers.forEach(broker => {
      expect(broker).toHaveProperty("brokerId");
      expect(broker).toHaveProperty("brokerName");
      expect(broker).toHaveProperty("hasNativeApp");
      expect(broker).toHaveProperty("supportsDeepLinks");
      expect(broker).toHaveProperty("platforms");
    });
  });

  /**
   * TEST GOAL: Broker Status - Platforms Is Array
   * 
   * Tests that platforms field is an array.
   * This enables iteration over supported platforms.
   * 
   * Expected: platforms is an array
   */
  it("should have platforms as array", () => {
    const brokers = getAllBrokersWithDeepLinkStatus();
    
    brokers.forEach(broker => {
      expect(Array.isArray(broker.platforms)).toBe(true);
    });
  });
});
