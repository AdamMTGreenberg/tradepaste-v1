import { DeepLinkConfig } from "./types";

/**
 * Deep Link Configurations for Major Brokerages
 * 
 * Note: Most brokerages do NOT publicly document their URL schemes.
 * This configuration uses:
 * - Known/discovered URL schemes where available
 * - Web URLs as universal fallback (always work)
 * - App store links for "Get App" functionality
 * 
 * URL Scheme Status:
 * - CONFIRMED: Tested and working
 * - DISCOVERED: Found via reverse engineering, may break
 * - UNKNOWN: Not publicly documented, using web fallback
 * - WEB_ONLY: No native URL scheme, web only
 */

export const BROKER_DEEPLINK_CONFIGS: Record<string, DeepLinkConfig> = {
  robinhood: {
    brokerId: "robinhood",
    brokerName: "Robinhood",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "robinhood://",
        universalLinkDomain: "robinhood.com",
        appStoreId: "1373471854",
      },
      android: {
        urlScheme: "robinhood://",
        appLinkDomain: "robinhood.com",
        playStoreId: "com.robinhood.android",
      },
    },
    webUrls: {
      base: "https://robinhood.com",
      stock: "https://robinhood.com/stocks/{symbol}",
      crypto: "https://robinhood.com/crypto/{symbol}",
      trade: "https://robinhood.com/stocks/{symbol}",
      login: "https://robinhood.com/login",
    },
    supportedActions: ["open_app", "view_stock", "view_crypto", "trade_stock", "trade_crypto"],
    notes: "URL scheme discovered but not officially documented. Web URLs are reliable.",
  },

  webull: {
    brokerId: "webull",
    brokerName: "Webull",
    hasNativeApp: true,
    supportsDeepLinks: true,
    hasOfficialApi: true,
    apiDocsUrl: "https://developer.webull.com/api-doc/",
    platforms: {
      ios: {
        urlScheme: "webull://",
        universalLinkDomain: "www.webull.com",
        appStoreId: "1179213067",
      },
      android: {
        urlScheme: "webull://",
        appLinkDomain: "www.webull.com",
        playStoreId: "com.webull.android",
      },
    },
    webUrls: {
      base: "https://www.webull.com",
      stock: "https://www.webull.com/quote/{symbol}",
      crypto: "https://www.webull.com/crypto/{symbol}",
      trade: "https://app.webull.com/trade?symbol={symbol}",
      login: "https://www.webull.com/login",
    },
    supportedActions: ["open_app", "view_stock", "view_crypto", "trade_stock", "trade_crypto", "view_portfolio"],
    notes: "Has official OpenAPI at developer.webull.com. Supports HTTP, GRPC, MQTT protocols. URL scheme for deep links not officially documented.",
  },

  schwab: {
    brokerId: "schwab",
    brokerName: "Charles Schwab",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "schwab://",
        universalLinkDomain: "www.schwab.com",
        appStoreId: "407358486",
      },
      android: {
        urlScheme: "schwab://",
        appLinkDomain: "www.schwab.com",
        playStoreId: "com.schwab.mobile",
      },
    },
    webUrls: {
      base: "https://www.schwab.com",
      stock: "https://client.schwab.com/app/trade/equity/entry?symbol={symbol}",
      option: "https://client.schwab.com/app/trade/options/optionChains498/optionChain?symbol={symbol}",
      trade: "https://client.schwab.com/app/trade/equity/entry?symbol={symbol}",
      login: "https://client.schwab.com/Login/SignOn/CustomerCenterLogin.aspx",
    },
    supportedActions: ["open_app", "view_stock", "view_option", "trade_stock", "trade_option", "view_portfolio"],
    notes: "Has official OAuth2 API. Web URLs work well for trading.",
  },

  fidelity: {
    brokerId: "fidelity",
    brokerName: "Fidelity Investments",
    hasNativeApp: true,
    supportsDeepLinks: false,
    platforms: {
      ios: {
        universalLinkDomain: "digital.fidelity.com",
        appStoreId: "348177453",
      },
      android: {
        appLinkDomain: "digital.fidelity.com",
        playStoreId: "com.fidelity.android",
      },
    },
    webUrls: {
      base: "https://www.fidelity.com",
      stock: "https://digital.fidelity.com/ftgw/digital/trade-equity/index/orderEntry?SECURITY_ID={symbol}",
      option: "https://digital.fidelity.com/ftgw/digital/options-trade",
      trade: "https://digital.fidelity.com/ftgw/digital/trade-equity/index/orderEntry?SECURITY_ID={symbol}",
      login: "https://digital.fidelity.com/prgw/digital/login/full-page",
    },
    supportedActions: ["view_stock", "view_option", "trade_stock", "trade_option", "view_portfolio"],
    notes: "No public trading API. Web URLs require authentication. No known URL scheme.",
  },

  vanguard: {
    brokerId: "vanguard",
    brokerName: "Vanguard",
    hasNativeApp: true,
    supportsDeepLinks: false,
    platforms: {
      ios: {
        universalLinkDomain: "investor.vanguard.com",
        appStoreId: "396310563",
      },
      android: {
        appLinkDomain: "investor.vanguard.com",
        playStoreId: "com.vanguard",
      },
    },
    webUrls: {
      base: "https://investor.vanguard.com",
      stock: "https://investor.vanguard.com/investment-products/stocks/profile/{symbol}",
      trade: "https://personal.vanguard.com/us/TradeTicket",
      login: "https://logon.vanguard.com/logon",
    },
    supportedActions: ["view_stock", "trade_stock", "view_portfolio"],
    notes: "No public trading API. Focused on long-term investing. No known URL scheme.",
  },

  ibkr: {
    brokerId: "ibkr",
    brokerName: "Interactive Brokers",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "ibkr://",
        universalLinkDomain: "www.interactivebrokers.com",
        appStoreId: "1406075498",
      },
      android: {
        urlScheme: "ibkr://",
        appLinkDomain: "www.interactivebrokers.com",
        playStoreId: "com.interactivebrokers.ibgateway",
      },
    },
    webUrls: {
      base: "https://www.interactivebrokers.com",
      stock: "https://www.interactivebrokers.com/en/trading/products-stocks.php",
      option: "https://www.interactivebrokers.com/en/trading/products-options.php",
      crypto: "https://www.interactivebrokers.com/en/trading/products-cryptocurrencies.php",
      trade: "https://portal.interactivebrokers.com/portal",
      login: "https://www.interactivebrokers.com/sso/Login",
    },
    supportedActions: ["open_app", "view_stock", "view_option", "view_crypto", "trade_stock", "trade_option", "trade_crypto", "view_portfolio"],
    notes: "Has official Client Portal API and TWS API. Most comprehensive trading support.",
  },

  etrade: {
    brokerId: "etrade",
    brokerName: "E*TRADE",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "etrade://",
        universalLinkDomain: "us.etrade.com",
        appStoreId: "313icons167",
      },
      android: {
        urlScheme: "etrade://",
        appLinkDomain: "us.etrade.com",
        playStoreId: "com.etrade.mobilepro.activity",
      },
    },
    webUrls: {
      base: "https://us.etrade.com",
      stock: "https://us.etrade.com/etx/mkt/quotes?symbol={symbol}",
      option: "https://us.etrade.com/etx/mkt/optionchainsalidate?symbol={symbol}",
      trade: "https://us.etrade.com/etx/pxy/trade",
      login: "https://us.etrade.com/e/t/user/login",
    },
    supportedActions: ["open_app", "view_stock", "view_option", "trade_stock", "trade_option", "view_portfolio"],
    notes: "Morgan Stanley owned. Has official API with OAuth.",
  },

  tdameritrade: {
    brokerId: "tdameritrade",
    brokerName: "TD Ameritrade (Schwab)",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "tdameritrade://",
        universalLinkDomain: "www.tdameritrade.com",
        appStoreId: "381360709",
      },
      android: {
        urlScheme: "tdameritrade://",
        appLinkDomain: "www.tdameritrade.com",
        playStoreId: "com.tdameritrade.mobile",
      },
    },
    webUrls: {
      base: "https://www.tdameritrade.com",
      stock: "https://research.tdameritrade.com/grid/public/research/stocks/summary?symbol={symbol}",
      option: "https://research.tdameritrade.com/grid/public/research/options/optionchain?symbol={symbol}",
      trade: "https://invest.tdameritrade.com/grid/p/site#r=jPage/cgi-bin/apps/u/TradeStocks",
      login: "https://invest.tdameritrade.com/grid/p/login",
    },
    supportedActions: ["open_app", "view_stock", "view_option", "trade_stock", "trade_option", "view_portfolio"],
    notes: "Being merged into Schwab. thinkorswim API still works but migrating to Schwab API.",
  },

  alpaca: {
    brokerId: "alpaca",
    brokerName: "Alpaca",
    hasNativeApp: false,
    supportsDeepLinks: false,
    platforms: {},
    webUrls: {
      base: "https://app.alpaca.markets",
      stock: "https://app.alpaca.markets/trade/{symbol}",
      crypto: "https://app.alpaca.markets/trade/{symbol}USD",
      trade: "https://app.alpaca.markets/trade/{symbol}",
      login: "https://app.alpaca.markets/login",
    },
    supportedActions: ["view_stock", "view_crypto", "trade_stock", "trade_crypto", "view_portfolio"],
    notes: "API-first broker. No native mobile app. Excellent official REST/WebSocket API.",
  },

  tradier: {
    brokerId: "tradier",
    brokerName: "Tradier",
    hasNativeApp: false,
    supportsDeepLinks: false,
    platforms: {},
    webUrls: {
      base: "https://dash.tradier.com",
      stock: "https://dash.tradier.com/trade?symbol={symbol}",
      option: "https://dash.tradier.com/optionchain?symbol={symbol}",
      trade: "https://dash.tradier.com/trade?symbol={symbol}",
      login: "https://dash.tradier.com/login",
    },
    supportedActions: ["view_stock", "view_option", "trade_stock", "trade_option", "view_portfolio"],
    notes: "Developer-friendly broker. Excellent official API with sandbox environment.",
  },

  publiccom: {
    brokerId: "publiccom",
    brokerName: "Public.com",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "publicapp://",
        universalLinkDomain: "public.com",
        appStoreId: "1494642600",
      },
      android: {
        urlScheme: "publicapp://",
        appLinkDomain: "public.com",
        playStoreId: "com.public.android",
      },
    },
    webUrls: {
      base: "https://public.com",
      stock: "https://public.com/stocks/{symbol}",
      crypto: "https://public.com/crypto/{symbol}",
      trade: "https://public.com/stocks/{symbol}",
      login: "https://public.com/login",
    },
    supportedActions: ["open_app", "view_stock", "view_crypto", "trade_stock", "trade_crypto", "view_portfolio"],
    notes: "Social investing platform. Has REST API for equities and options.",
  },

  coinbase: {
    brokerId: "coinbase",
    brokerName: "Coinbase",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "coinbase://",
        universalLinkDomain: "www.coinbase.com",
        appStoreId: "886427730",
      },
      android: {
        urlScheme: "coinbase://",
        appLinkDomain: "www.coinbase.com",
        playStoreId: "com.coinbase.android",
      },
    },
    webUrls: {
      base: "https://www.coinbase.com",
      crypto: "https://www.coinbase.com/price/{symbol}",
      trade: "https://www.coinbase.com/advanced-trade/spot/{symbol}-USD",
      login: "https://www.coinbase.com/signin",
    },
    supportedActions: ["open_app", "view_crypto", "trade_crypto", "view_portfolio"],
    notes: "Crypto-only. Excellent Advanced Trade API with OAuth 2.0.",
  },

  kraken: {
    brokerId: "kraken",
    brokerName: "Kraken",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "kraken://",
        universalLinkDomain: "www.kraken.com",
        appStoreId: "1481947260",
      },
      android: {
        urlScheme: "kraken://",
        appLinkDomain: "www.kraken.com",
        playStoreId: "com.kraken.trade",
      },
    },
    webUrls: {
      base: "https://www.kraken.com",
      crypto: "https://www.kraken.com/prices/{symbol}",
      trade: "https://pro.kraken.com/app/trade/{symbol}-usd",
      login: "https://www.kraken.com/sign-in",
    },
    supportedActions: ["open_app", "view_crypto", "trade_crypto", "view_portfolio"],
    notes: "Crypto exchange with excellent REST/WebSocket API. Supports spot and futures.",
  },

  sofi: {
    brokerId: "sofi",
    brokerName: "SoFi Invest",
    hasNativeApp: true,
    supportsDeepLinks: false,
    platforms: {
      ios: {
        universalLinkDomain: "www.sofi.com",
        appStoreId: "1191985736",
      },
      android: {
        appLinkDomain: "www.sofi.com",
        playStoreId: "com.sofi.mobile",
      },
    },
    webUrls: {
      base: "https://www.sofi.com",
      stock: "https://www.sofi.com/invest/stocks/{symbol}",
      crypto: "https://www.sofi.com/invest/crypto/{symbol}",
      trade: "https://www.sofi.com/invest/",
      login: "https://www.sofi.com/login",
    },
    supportedActions: ["view_stock", "view_crypto", "trade_stock", "trade_crypto", "view_portfolio"],
    notes: "All-in-one finance app. No public trading API. No known URL scheme.",
  },

  merrilledge: {
    brokerId: "merrilledge",
    brokerName: "Merrill Edge",
    hasNativeApp: true,
    supportsDeepLinks: false,
    platforms: {
      ios: {
        universalLinkDomain: "www.merrilledge.com",
        appStoreId: "517392827",
      },
      android: {
        appLinkDomain: "www.merrilledge.com",
        playStoreId: "com.bankofamerica.merrillmobile",
      },
    },
    webUrls: {
      base: "https://www.merrilledge.com",
      stock: "https://olui2.fs.ml.com/publish/mkt/research-reports/stock-screener/",
      trade: "https://olui2.fs.ml.com/publish/clientaccess/",
      login: "https://www.merrilledge.com/m/sign-in",
    },
    supportedActions: ["view_stock", "trade_stock", "view_portfolio"],
    notes: "Bank of America owned. No public trading API. No known URL scheme.",
  },

  cashapp: {
    brokerId: "cashapp",
    brokerName: "Cash App Investing",
    hasNativeApp: true,
    supportsDeepLinks: true,
    platforms: {
      ios: {
        urlScheme: "cashapp://",
        universalLinkDomain: "cash.app",
        appStoreId: "711923939",
      },
      android: {
        urlScheme: "cashapp://",
        appLinkDomain: "cash.app",
        playStoreId: "com.squareup.cash",
      },
    },
    webUrls: {
      base: "https://cash.app",
      stock: "https://cash.app/stocks/{symbol}",
      crypto: "https://cash.app/bitcoin",
      trade: "https://cash.app/stocks/{symbol}",
      login: "https://cash.app/login",
    },
    supportedActions: ["open_app", "view_stock", "view_crypto", "trade_stock", "trade_crypto"],
    notes: "Block (Square) owned. Limited trading features. No public trading API.",
  },
};

export function getBrokerDeepLinkConfig(brokerId: string): DeepLinkConfig | undefined {
  return BROKER_DEEPLINK_CONFIGS[brokerId.toLowerCase()];
}

export function getAllBrokerConfigs(): DeepLinkConfig[] {
  return Object.values(BROKER_DEEPLINK_CONFIGS);
}

export function getBrokersWithNativeApps(): DeepLinkConfig[] {
  return getAllBrokerConfigs().filter(c => c.hasNativeApp);
}

export function getBrokersWithDeepLinks(): DeepLinkConfig[] {
  return getAllBrokerConfigs().filter(c => c.supportsDeepLinks);
}

export function getBrokersWithWebOnly(): DeepLinkConfig[] {
  return getAllBrokerConfigs().filter(c => !c.hasNativeApp);
}
