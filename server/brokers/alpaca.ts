import { encrypt, decrypt } from "../encryption";

// Alpaca OAuth and API configuration
// Supports both paper trading (sandbox) and live trading environments

export const ALPACA_CONFIG = {
  // OAuth endpoints - same for both paper and live
  authUrl: "https://app.alpaca.markets/oauth/authorize",
  tokenUrl: "https://api.alpaca.markets/oauth/token",
  
  // API endpoints differ by environment
  paper: {
    apiBase: "https://paper-api.alpaca.markets",
    dataBase: "https://data.alpaca.markets", // Market data is same for both
  },
  live: {
    apiBase: "https://api.alpaca.markets",
    dataBase: "https://data.alpaca.markets",
  },
  
  // OAuth scopes
  scopes: ["account:write", "trading", "data"],
} as const;

export type AlpacaEnvironment = "paper" | "live";

export interface AlpacaTokens {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  tokenType: string;
  scope: string;
}

export interface AlpacaAccount {
  id: string;
  account_number: string;
  status: string;
  currency: string;
  buying_power: string;
  cash: string;
  portfolio_value: string;
  pattern_day_trader: boolean;
  trading_blocked: boolean;
  transfers_blocked: boolean;
  account_blocked: boolean;
  shorting_enabled: boolean;
  equity: string;
  last_equity: string;
  multiplier: string;
  initial_margin: string;
  maintenance_margin: string;
  daytrade_count: number;
  crypto_status?: string;
}

export interface AlpacaPosition {
  asset_id: string;
  symbol: string;
  exchange: string;
  asset_class: string;
  avg_entry_price: string;
  qty: string;
  side: string;
  market_value: string;
  cost_basis: string;
  unrealized_pl: string;
  unrealized_plpc: string;
  unrealized_intraday_pl: string;
  unrealized_intraday_plpc: string;
  current_price: string;
  lastday_price: string;
  change_today: string;
}

export interface AlpacaOrder {
  id: string;
  client_order_id: string;
  created_at: string;
  updated_at: string;
  submitted_at: string;
  filled_at?: string;
  expired_at?: string;
  canceled_at?: string;
  failed_at?: string;
  asset_id: string;
  symbol: string;
  asset_class: string;
  notional?: string;
  qty?: string;
  filled_qty: string;
  filled_avg_price?: string;
  order_class: string;
  order_type: string;
  type: string;
  side: string;
  time_in_force: string;
  limit_price?: string;
  stop_price?: string;
  status: string;
  extended_hours: boolean;
  legs?: AlpacaOrder[];
}

export interface PlaceOrderRequest {
  symbol: string;
  qty?: string;
  notional?: string;
  side: "buy" | "sell";
  type: "market" | "limit" | "stop" | "stop_limit" | "trailing_stop";
  time_in_force: "day" | "gtc" | "opg" | "cls" | "ioc" | "fok";
  limit_price?: string;
  stop_price?: string;
  extended_hours?: boolean;
  client_order_id?: string;
  order_class?: "simple" | "bracket" | "oco" | "oto";
  take_profit?: { limit_price: string };
  stop_loss?: { stop_price: string; limit_price?: string };
}

/**
 * Generate OAuth authorization URL for Alpaca
 * The URL is the same for both paper and live - environment is determined by user's account type
 */
export function getAuthorizationUrl(
  clientId: string,
  redirectUri: string,
  state: string
): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    state: state,
    scope: ALPACA_CONFIG.scopes.join(" "),
  });
  
  return `${ALPACA_CONFIG.authUrl}?${params.toString()}`;
}

/**
 * Exchange authorization code for access tokens
 */
export async function exchangeCodeForTokens(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<AlpacaTokens> {
  const response = await fetch(ALPACA_CONFIG.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to exchange code for tokens: ${error}`);
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    tokenType: data.token_type,
    scope: data.scope,
  };
}

/**
 * Refresh access token using refresh token
 */
export async function refreshAccessToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string
): Promise<AlpacaTokens> {
  const response = await fetch(ALPACA_CONFIG.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to refresh token: ${error}`);
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: data.expires_in,
    tokenType: data.token_type,
    scope: data.scope,
  };
}

/**
 * Alpaca API client that handles both paper and live environments
 */
export class AlpacaClient {
  private accessToken: string;
  private environment: AlpacaEnvironment;
  private apiBase: string;
  private dataBase: string;

  constructor(accessToken: string, environment: AlpacaEnvironment = "paper") {
    this.accessToken = accessToken;
    this.environment = environment;
    const config = environment === "paper" ? ALPACA_CONFIG.paper : ALPACA_CONFIG.live;
    this.apiBase = config.apiBase;
    this.dataBase = config.dataBase;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    useDataApi = false
  ): Promise<T> {
    const base = useDataApi ? this.dataBase : this.apiBase;
    const url = `${base}${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        "Authorization": `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Alpaca API error (${response.status}): ${error}`);
    }

    // Handle empty responses (e.g., DELETE requests)
    const text = await response.text();
    if (!text) return {} as T;
    
    return JSON.parse(text);
  }

  /**
   * Get account information
   */
  async getAccount(): Promise<AlpacaAccount> {
    return this.request<AlpacaAccount>("/v2/account");
  }

  /**
   * Get all positions
   */
  async getPositions(): Promise<AlpacaPosition[]> {
    return this.request<AlpacaPosition[]>("/v2/positions");
  }

  /**
   * Get a specific position by symbol
   */
  async getPosition(symbol: string): Promise<AlpacaPosition> {
    return this.request<AlpacaPosition>(`/v2/positions/${encodeURIComponent(symbol)}`);
  }

  /**
   * Close a position (sell all shares)
   */
  async closePosition(symbol: string): Promise<AlpacaOrder> {
    return this.request<AlpacaOrder>(
      `/v2/positions/${encodeURIComponent(symbol)}`,
      { method: "DELETE" }
    );
  }

  /**
   * Close all positions
   */
  async closeAllPositions(): Promise<{ id: string; status: number; body: AlpacaOrder }[]> {
    return this.request<{ id: string; status: number; body: AlpacaOrder }[]>(
      "/v2/positions",
      { method: "DELETE" }
    );
  }

  /**
   * Get all orders (optionally filter by status)
   */
  async getOrders(status?: "open" | "closed" | "all", limit = 50): Promise<AlpacaOrder[]> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (status) params.set("status", status);
    return this.request<AlpacaOrder[]>(`/v2/orders?${params.toString()}`);
  }

  /**
   * Get a specific order by ID
   */
  async getOrder(orderId: string): Promise<AlpacaOrder> {
    return this.request<AlpacaOrder>(`/v2/orders/${orderId}`);
  }

  /**
   * Place a new order
   */
  async placeOrder(order: PlaceOrderRequest): Promise<AlpacaOrder> {
    return this.request<AlpacaOrder>("/v2/orders", {
      method: "POST",
      body: JSON.stringify(order),
    });
  }

  /**
   * Cancel an order by ID
   */
  async cancelOrder(orderId: string): Promise<void> {
    await this.request<void>(`/v2/orders/${orderId}`, { method: "DELETE" });
  }

  /**
   * Cancel all open orders
   */
  async cancelAllOrders(): Promise<{ id: string; status: number }[]> {
    return this.request<{ id: string; status: number }[]>("/v2/orders", {
      method: "DELETE",
    });
  }

  /**
   * Get current environment
   */
  getEnvironment(): AlpacaEnvironment {
    return this.environment;
  }

  /**
   * Check if using paper trading
   */
  isPaperTrading(): boolean {
    return this.environment === "paper";
  }
}

/**
 * Helper to create an Alpaca client from encrypted tokens
 */
export async function createAlpacaClientFromEncryptedToken(
  encryptedAccessToken: string,
  environment: AlpacaEnvironment = "paper"
): Promise<AlpacaClient> {
  const accessToken = decrypt(encryptedAccessToken);
  return new AlpacaClient(accessToken, environment);
}
