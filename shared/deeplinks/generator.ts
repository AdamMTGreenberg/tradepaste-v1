import {
  DeepLinkConfig,
  DeepLinkRequest,
  DeepLinkResult,
  DeepLinkPlatform,
  DeepLinkError,
} from "./types";
import { getBrokerDeepLinkConfig, BROKER_DEEPLINK_CONFIGS } from "./configs";

export { DeepLinkError };

/**
 * Detects the current platform based on user agent
 */
export function detectPlatform(userAgent?: string): DeepLinkPlatform {
  if (!userAgent) return "web";
  
  const ua = userAgent.toLowerCase();
  
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  
  return "web";
}

/**
 * Replaces {symbol} and other placeholders in URL templates
 */
export function interpolateUrl(template: string, params: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(params)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), encodeURIComponent(value));
  }
  return result;
}

/**
 * Generates iOS App Store URL
 */
export function getAppStoreUrl(appStoreId: string): string {
  return `https://apps.apple.com/app/id${appStoreId}`;
}

/**
 * Generates Android Play Store URL
 */
export function getPlayStoreUrl(playStoreId: string): string {
  return `https://play.google.com/store/apps/details?id=${playStoreId}`;
}

/**
 * Generates a deep link for a specific broker and action
 */
export function generateDeepLink(
  brokerId: string,
  request: DeepLinkRequest,
  platform: DeepLinkPlatform = "web"
): DeepLinkResult {
  const config = getBrokerDeepLinkConfig(brokerId);
  
  if (!config) {
    throw new DeepLinkError(
      `Unknown broker: ${brokerId}`,
      "UNKNOWN_BROKER",
      brokerId
    );
  }

  const symbol = request.symbol?.toUpperCase() || "";
  const params = { symbol };

  // Check if action is supported
  const isSupported = config.supportedActions.includes(request.action);

  // Determine the appropriate web URL based on action
  let webUrl = config.webUrls.base;
  
  switch (request.action) {
    case "view_stock":
      webUrl = config.webUrls.stock || config.webUrls.base;
      break;
    case "trade_stock":
      webUrl = config.webUrls.trade || config.webUrls.stock || config.webUrls.base;
      break;
    case "view_option":
      webUrl = config.webUrls.option || config.webUrls.base;
      break;
    case "trade_option":
      webUrl = config.webUrls.trade || config.webUrls.option || config.webUrls.base;
      break;
    case "view_crypto":
      webUrl = config.webUrls.crypto || config.webUrls.base;
      break;
    case "trade_crypto":
      webUrl = config.webUrls.trade || config.webUrls.crypto || config.webUrls.base;
      break;
    case "view_portfolio":
    case "view_positions":
      webUrl = config.webUrls.trade || config.webUrls.base;
      break;
    case "open_app":
    default:
      webUrl = config.webUrls.base;
  }

  // Interpolate symbol into URL
  webUrl = interpolateUrl(webUrl, params);

  // Generate platform-specific URLs
  let primaryUrl = webUrl;
  let appStoreUrl: string | undefined;

  if (platform === "ios" && config.platforms.ios) {
    const iosConfig = config.platforms.ios;
    
    if (iosConfig.urlScheme && config.supportsDeepLinks) {
      // Generate native app URL
      primaryUrl = generateNativeUrl(config, request, "ios");
    } else if (iosConfig.universalLinkDomain) {
      // Use universal link (HTTPS that opens app)
      primaryUrl = webUrl;
    }
    
    if (iosConfig.appStoreId) {
      appStoreUrl = getAppStoreUrl(iosConfig.appStoreId);
    }
  } else if (platform === "android" && config.platforms.android) {
    const androidConfig = config.platforms.android;
    
    if (androidConfig.urlScheme && config.supportsDeepLinks) {
      // Generate native app URL
      primaryUrl = generateNativeUrl(config, request, "android");
    } else if (androidConfig.appLinkDomain) {
      // Use app link (HTTPS that opens app)
      primaryUrl = webUrl;
    }
    
    if (androidConfig.playStoreId) {
      appStoreUrl = getPlayStoreUrl(androidConfig.playStoreId);
    }
  }

  // Determine if manual entry is required
  const requiresManualEntry = !config.supportsDeepLinks || 
    request.action.startsWith("trade_") || 
    !isSupported;

  return {
    brokerId: config.brokerId,
    platform,
    primaryUrl,
    fallbackUrl: webUrl,
    appStoreUrl,
    isSupported,
    requiresManualEntry,
    notes: config.notes,
  };
}

/**
 * Generates a native app URL scheme link
 */
function generateNativeUrl(
  config: DeepLinkConfig,
  request: DeepLinkRequest,
  platform: "ios" | "android"
): string {
  const platformConfig = platform === "ios" ? config.platforms.ios : config.platforms.android;
  
  if (!platformConfig?.urlScheme) {
    return config.webUrls.base;
  }

  const scheme = platformConfig.urlScheme.replace(/\/$/, "");
  const symbol = request.symbol?.toUpperCase() || "";

  // Generate platform-specific deep link paths
  // Note: These are educated guesses based on common patterns
  // Actual URL schemes may differ and need testing
  switch (request.action) {
    case "view_stock":
      return `${scheme}/stock/${symbol}`;
    case "trade_stock":
      return `${scheme}/trade/${symbol}`;
    case "view_crypto":
      return `${scheme}/crypto/${symbol}`;
    case "trade_crypto":
      return `${scheme}/crypto/trade/${symbol}`;
    case "view_option":
      return `${scheme}/options/${symbol}`;
    case "trade_option":
      return `${scheme}/options/trade/${symbol}`;
    case "view_portfolio":
      return `${scheme}/portfolio`;
    case "view_positions":
      return `${scheme}/positions`;
    case "open_app":
    default:
      return scheme;
  }
}

/**
 * Generates deep links for all platforms
 */
export function generateAllPlatformLinks(
  brokerId: string,
  request: DeepLinkRequest
): Record<DeepLinkPlatform, DeepLinkResult> {
  return {
    ios: generateDeepLink(brokerId, request, "ios"),
    android: generateDeepLink(brokerId, request, "android"),
    web: generateDeepLink(brokerId, request, "web"),
    universal: generateDeepLink(brokerId, request, "web"), // Universal uses web URLs
  };
}

/**
 * Generates an intent URL for Android (opens app or falls back to Play Store)
 */
export function generateAndroidIntentUrl(
  brokerId: string,
  request: DeepLinkRequest
): string {
  const config = getBrokerDeepLinkConfig(brokerId);
  
  if (!config) {
    throw new DeepLinkError(
      `Unknown broker: ${brokerId}`,
      "UNKNOWN_BROKER",
      brokerId
    );
  }
  
  // Fall back to web URL if no Android configuration
  if (!config.platforms.android) {
    const webLink = generateDeepLink(brokerId, request, "web");
    return webLink.fallbackUrl;
  }

  const androidConfig = config.platforms.android;
  const deepLink = generateDeepLink(brokerId, request, "android");
  
  // Android Intent URL format:
  // intent://path#Intent;scheme=myapp;package=com.example.app;S.browser_fallback_url=https://example.com;end
  
  if (!androidConfig.playStoreId) {
    return deepLink.fallbackUrl;
  }

  const fallbackUrl = encodeURIComponent(deepLink.fallbackUrl);
  const playStoreUrl = encodeURIComponent(getPlayStoreUrl(androidConfig.playStoreId));
  
  if (androidConfig.urlScheme) {
    const scheme = androidConfig.urlScheme.replace("://", "");
    return `intent://${scheme}#Intent;scheme=${scheme};package=${androidConfig.playStoreId};S.browser_fallback_url=${fallbackUrl};end`;
  }

  return deepLink.fallbackUrl;
}

/**
 * Gets all available brokers with their deep link capabilities
 */
export function getAllBrokersWithDeepLinkStatus(): Array<{
  brokerId: string;
  brokerName: string;
  hasNativeApp: boolean;
  supportsDeepLinks: boolean;
  platforms: string[];
}> {
  return Object.values(BROKER_DEEPLINK_CONFIGS).map(config => ({
    brokerId: config.brokerId,
    brokerName: config.brokerName,
    hasNativeApp: config.hasNativeApp,
    supportsDeepLinks: config.supportsDeepLinks,
    platforms: [
      ...(config.platforms.ios ? ["ios"] : []),
      ...(config.platforms.android ? ["android"] : []),
      "web",
    ],
  }));
}
