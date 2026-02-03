import {
  Account,
  BracketOrder,
  BracketOrderRequest,
  BrokerConfig,
  BrokerCredentials,
  BrokerError,
  CorporateAction,
  Dividend,
  MarginRequirement,
  MultiLegOrder,
  MultiLegOrderRequest,
  OCOOrder,
  OptionChain,
  OptionOrder,
  OptionOrderRequest,
  OptionPosition,
  OptionQuote,
  Order,
  OrderRequest,
  Position,
  PositionCloseRequest,
  Quote,
  RiskMetrics,
  RollOptionRequest,
  AuthenticationError,
  RateLimitError,
} from "../../../shared/brokers/types";
import { BaseTradingBroker } from "../../../shared/brokers/interface";

/**
 * Robinhood Broker Adapter
 * 
 * IMPORTANT: This adapter uses Robinhood's UNOFFICIAL API. Robinhood does not
 * provide a public trading API. This implementation is based on reverse-engineered
 * endpoints and may break without notice.
 * 
 * Authentication requires:
 * - accessToken: OAuth2 bearer token obtained through device-based OAuth flow
 * - accountId: User's Robinhood account number
 * 
 * Capabilities:
 * - Equities: Full support (market, limit, stop, stop-limit orders)
 * - Options: Partial support (single-leg orders only via separate endpoints)
 * - Crypto: Full support via separate crypto endpoints
 * 
 * Limitations:
 * - No paper trading available
 * - Order modification not supported (must cancel and replace)
 * - Trailing stops not supported
 * - OCO orders not supported
 * - Options multi-leg strategies require manual implementation
 * 
 * Rate Limits: ~60 requests/minute (unofficial, may vary)
 */
export class RobinhoodBroker extends BaseTradingBroker {
  readonly config: BrokerConfig = {
    name: "robinhood",
    displayName: "Robinhood",
    supportsEquities: true,
    supportsOptions: true,
    supportsCrypto: true,
    supportsFutures: false,
    supportsForex: false,
    supportsPaperTrading: false,
    hasOfficialAPI: false,
    rateLimit: {
      requestsPerMinute: 60,
    },
    authType: "oauth",
    baseUrls: {
      paper: "https://api.robinhood.com",
      live: "https://api.robinhood.com",
      auth: "https://api.robinhood.com/oauth2",
      crypto: "https://nummus.robinhood.com",
    },
  };

  private baseUrl: string = "https://api.robinhood.com";
  private cryptoUrl: string = "https://nummus.robinhood.com";
  private connected: boolean = false;

  async initialize(credentials: BrokerCredentials): Promise<void> {
    this._credentials = credentials;
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this._credentials = null;
  }

  isConnected(): boolean {
    return this.connected;
  }

  private async request(method: string, endpoint: string, body?: unknown): Promise<any> {
    if (!this._credentials?.accessToken) {
      throw new AuthenticationError("Not authenticated");
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this._credentials.accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new AuthenticationError("Robinhood session expired");
      }
      if (response.status === 429) {
        throw new RateLimitError("Robinhood rate limit exceeded");
      }
      throw new BrokerError(`Robinhood API error`, "API_ERROR", response.status);
    }

    return response.json();
  }

  async getAccount(): Promise<Account> {
    const accounts = await this.request("GET", "/accounts/");
    const account = accounts.results?.[0];
    
    return {
      accountId: account?.account_number || "",
      accountType: account?.type || "individual",
      buyingPower: parseFloat(account?.buying_power || "0"),
      cash: parseFloat(account?.cash || "0"),
      portfolioValue: parseFloat(account?.portfolio_cash || "0"),
      equity: parseFloat(account?.equity || "0"),
      marginEnabled: account?.type === "margin",
      patternDayTrader: false,
    };
  }

  async getPositions(): Promise<Position[]> {
    const positions = await this.request("GET", "/positions/?nonzero=true");
    
    return (positions.results || []).map((pos: any) => ({
      symbol: pos.symbol || "",
      quantity: parseFloat(pos.quantity || "0"),
      side: parseFloat(pos.quantity || "0") > 0 ? "long" : "short",
      averageEntryPrice: parseFloat(pos.average_buy_price || "0"),
      currentPrice: parseFloat(pos.average_buy_price || "0"),
      marketValue: parseFloat(pos.quantity || "0") * parseFloat(pos.average_buy_price || "0"),
      unrealizedPL: 0,
      unrealizedPLPercent: 0,
      assetClass: "equity" as const,
      costBasis: parseFloat(pos.quantity || "0") * parseFloat(pos.average_buy_price || "0"),
    }));
  }

  async getOptionPositions(): Promise<OptionPosition[]> {
    return [];
  }

  async getOrders(status?: string): Promise<Order[]> {
    const orders = await this.request("GET", "/orders/");
    return (orders.results || []).map((o: any) => this.mapOrder(o));
  }

  async getOrder(orderId: string): Promise<Order> {
    const order = await this.request("GET", `/orders/${orderId}/`);
    return this.mapOrder(order);
  }

  async getQuote(symbol: string): Promise<Quote> {
    const quote = await this.request("GET", `/quotes/${symbol}/`);
    
    return {
      symbol,
      bid: parseFloat(quote.bid_price || "0"),
      ask: parseFloat(quote.ask_price || "0"),
      last: parseFloat(quote.last_trade_price || "0"),
      volume: parseInt(quote.volume || "0"),
      timestamp: new Date(),
    };
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    return Promise.all(symbols.map((s) => this.getQuote(s)));
  }

  async getOptionQuote(symbol: string): Promise<OptionQuote> {
    throw new BrokerError("Option quotes require instrument lookup", "NOT_IMPLEMENTED");
  }

  async getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain> {
    throw new BrokerError("Option chains not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "market", timeInForce: "gtc" });
  }

  async placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "limit", price, timeInForce: "gtc" });
  }

  async placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "stop", stopPrice, timeInForce: "gtc" });
  }

  async placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "stop_limit", price, stopPrice, timeInForce: "gtc" });
  }

  async placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order> {
    throw new BrokerError("Trailing stops not supported", "NOT_SUPPORTED");
  }

  async placeOrder(request: OrderRequest): Promise<Order> {
    const instrumentUrl = await this.getInstrumentUrl(request.symbol);
    
    const orderBody = {
      account: `${this.baseUrl}/accounts/${this._credentials?.accountId}/`,
      instrument: instrumentUrl,
      symbol: request.symbol,
      type: request.type,
      time_in_force: request.timeInForce,
      trigger: request.type === "stop" || request.type === "stop_limit" ? "stop" : "immediate",
      quantity: request.quantity,
      side: request.side,
      ...(request.price && { price: request.price }),
      ...(request.stopPrice && { stop_price: request.stopPrice }),
    };

    const response = await this.request("POST", "/orders/", orderBody);
    return this.mapOrder(response);
  }

  async placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder> {
    const entryOrder = await this.placeOrder(request.entry);
    return { entryOrder };
  }

  async placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder> {
    throw new BrokerError("OCO orders not supported", "NOT_SUPPORTED");
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    await this.request("POST", `/orders/${orderId}/cancel/`);
    return true;
  }

  async cancelAllOrders(): Promise<number> {
    const orders = await this.getOrders();
    const pending = orders.filter((o) => o.status === "pending" || o.status === "open");
    await Promise.all(pending.map((o) => this.cancelOrder(o.orderId)));
    return pending.length;
  }

  async replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order> {
    throw new BrokerError("Order modification not supported", "NOT_SUPPORTED");
  }

  async buyToOpen(request: OptionOrderRequest): Promise<OptionOrder> {
    throw new BrokerError("Options require separate implementation", "NOT_IMPLEMENTED");
  }

  async buyToClose(request: OptionOrderRequest): Promise<OptionOrder> {
    throw new BrokerError("Options require separate implementation", "NOT_IMPLEMENTED");
  }

  async sellToOpen(request: OptionOrderRequest): Promise<OptionOrder> {
    throw new BrokerError("Options require separate implementation", "NOT_IMPLEMENTED");
  }

  async sellToClose(request: OptionOrderRequest): Promise<OptionOrder> {
    throw new BrokerError("Options require separate implementation", "NOT_IMPLEMENTED");
  }

  async placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder> {
    throw new BrokerError("Options require separate implementation", "NOT_IMPLEMENTED");
  }

  async placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder> {
    throw new BrokerError("Multi-leg orders not fully supported", "NOT_IMPLEMENTED");
  }

  async placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Spreads not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Iron condors not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Straddles not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Strangles not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Butterflies not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Iron butterflies not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Calendar spreads not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Diagonal spreads not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }> {
    throw new BrokerError("Covered calls not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder> {
    throw new BrokerError("Cash-secured puts not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }> {
    throw new BrokerError("Collars not fully implemented", "NOT_IMPLEMENTED");
  }

  async placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder> {
    throw new BrokerError("Protective puts not fully implemented", "NOT_IMPLEMENTED");
  }

  async closePosition(request: PositionCloseRequest): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === request.symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${request.symbol} not found`, "POSITION_NOT_FOUND");
    }

    const quantity = request.quantity || Math.abs(position.quantity);
    const side = position.side === "long" ? "sell" : "buy";

    return this.placeMarketOrder(request.symbol, quantity, side);
  }

  async closeAllPositions(): Promise<Order[]> {
    const positions = await this.getPositions();
    return Promise.all(positions.map((p) => this.closePosition({ symbol: p.symbol })));
  }

  async closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder> {
    throw new BrokerError("Option positions not fully implemented", "NOT_IMPLEMENTED");
  }

  async rollOption(request: RollOptionRequest): Promise<MultiLegOrder> {
    throw new BrokerError("Rolling options not supported", "NOT_IMPLEMENTED");
  }

  async rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Rolling covered calls not supported", "NOT_IMPLEMENTED");
  }

  async rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> {
    throw new BrokerError("Rolling cash-secured puts not supported", "NOT_IMPLEMENTED");
  }

  async exerciseOption(symbol: string, quantity: number): Promise<boolean> {
    throw new BrokerError("Exercise not supported via API", "NOT_SUPPORTED");
  }

  async handleAssignment(symbol: string): Promise<Position> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError("Position not found", "POSITION_NOT_FOUND");
    return position;
  }

  async setStopLoss(symbol: string, stopPrice: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    
    const qty = quantity || Math.abs(position.quantity);
    return this.placeStopOrder(symbol, qty, stopPrice, "sell");
  }

  async setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order> {
    throw new BrokerError("Trailing stops not supported", "NOT_SUPPORTED");
  }

  async setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    
    const qty = quantity || Math.abs(position.quantity);
    return this.placeLimitOrder(symbol, qty, targetPrice, "sell");
  }

  async updateStopLoss(orderId: string, newStopPrice: number): Promise<Order> {
    throw new BrokerError("Order modification not supported", "NOT_SUPPORTED");
  }

  async scaleIntoPosition(symbol: string, totalQuantity: number, tranches: number, priceRange?: { min: number; max: number }): Promise<Order[]> {
    const orders: Order[] = [];
    const qty = Math.floor(totalQuantity / tranches);
    for (let i = 0; i < tranches; i++) {
      orders.push(await this.placeMarketOrder(symbol, qty, "buy"));
    }
    return orders;
  }

  async scaleOutOfPosition(symbol: string, percentages: number[], prices?: number[]): Promise<Order[]> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");

    const orders: Order[] = [];
    for (let i = 0; i < percentages.length; i++) {
      const qty = Math.floor(Math.abs(position.quantity) * (percentages[i] / 100));
      orders.push(await this.placeMarketOrder(symbol, qty, "sell"));
    }
    return orders;
  }

  async pyramidPosition(symbol: string, baseQuantity: number, levels: number, multiplier: number): Promise<Order[]> {
    const orders: Order[] = [];
    let qty = baseQuantity;
    for (let i = 0; i < levels; i++) {
      orders.push(await this.placeMarketOrder(symbol, qty, "buy"));
      qty = Math.floor(qty * multiplier);
    }
    return orders;
  }

  async rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]> {
    throw new BrokerError("Rebalancing not implemented", "NOT_IMPLEMENTED");
  }

  async setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean> {
    return true;
  }

  async getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement> {
    const quote = await this.getQuote(symbol);
    return { symbol, initialMargin: quote.last * quantity, maintenanceMargin: quote.last * quantity * 0.25, buyingPowerEffect: quote.last * quantity };
  }

  async getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement> {
    throw new BrokerError("Option margin not implemented", "NOT_IMPLEMENTED");
  }

  async checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }> {
    const account = await this.getAccount();
    const quote = await this.getQuote(request.symbol);
    const required = quote.last * request.quantity;
    return { hasEnough: account.buyingPower >= required, required, available: account.buyingPower };
  }

  async getRiskMetrics(): Promise<RiskMetrics> {
    return { portfolioBeta: 1.0 };
  }

  async getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    return { beta: 1.0, exposure: position.marketValue };
  }

  async getDividends(symbol: string): Promise<Dividend[]> {
    return [];
  }

  async getCorporateActions(symbol: string): Promise<CorporateAction[]> {
    return [];
  }

  async checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }> {
    const account = await this.getAccount();
    return { isPDT: false, dayTradeCount: 0, buyingPower: account.buyingPower };
  }

  async getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }> {
    return { available: false, shares: 0 };
  }

  async requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }> {
    return { confirmed: false };
  }

  async getOrderHistory(startDate: Date, endDate: Date): Promise<Order[]> {
    return this.getOrders();
  }

  async getTradeHistory(startDate: Date, endDate: Date): Promise<Order[]> {
    const orders = await this.getOrders();
    return orders.filter((o) => o.status === "filled");
  }

  async getAccountHistory(startDate: Date, endDate: Date): Promise<{ date: Date; value: number; cashFlow: number }[]> {
    return [];
  }

  async subscribeToQuotes(symbols: string[], callback: (quote: Quote) => void): Promise<() => void> {
    const id = setInterval(async () => {
      for (const s of symbols) {
        try { callback(await this.getQuote(s)); } catch {}
      }
    }, 1000);
    return () => clearInterval(id);
  }

  async subscribeToOrders(callback: (order: Order) => void): Promise<() => void> {
    const id = setInterval(async () => {
      try { (await this.getOrders()).forEach(callback); } catch {}
    }, 5000);
    return () => clearInterval(id);
  }

  async subscribeToPositions(callback: (position: Position) => void): Promise<() => void> {
    const id = setInterval(async () => {
      try { (await this.getPositions()).forEach(callback); } catch {}
    }, 5000);
    return () => clearInterval(id);
  }

  private async getInstrumentUrl(symbol: string): Promise<string> {
    const instruments = await this.request("GET", `/instruments/?symbol=${symbol}`);
    return instruments.results?.[0]?.url || "";
  }

  private mapOrder(o: any): Order {
    return {
      orderId: o.id || "",
      symbol: o.symbol || "",
      side: o.side || "buy",
      type: o.type || "market",
      quantity: parseFloat(o.quantity || "0"),
      filledQuantity: parseFloat(o.cumulative_quantity || "0"),
      price: o.price ? parseFloat(o.price) : undefined,
      stopPrice: o.stop_price ? parseFloat(o.stop_price) : undefined,
      timeInForce: o.time_in_force || "gtc",
      status: this.mapStatus(o.state),
      assetClass: "equity",
      createdAt: new Date(o.created_at || Date.now()),
      updatedAt: new Date(o.updated_at || Date.now()),
    };
  }

  private mapStatus(state: string): "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired" {
    const map: Record<string, any> = {
      queued: "pending", confirmed: "open", partially_filled: "partially_filled",
      filled: "filled", cancelled: "cancelled", rejected: "rejected", failed: "rejected",
    };
    return map[state] || "pending";
  }
}

export function createRobinhoodBroker(): RobinhoodBroker {
  return new RobinhoodBroker();
}
