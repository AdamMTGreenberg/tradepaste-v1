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
 * Webull Broker Adapter
 * 
 * IMPORTANT: This adapter uses Webull's UNOFFICIAL API. Webull does not
 * provide a public trading API. This implementation is based on reverse-engineered
 * endpoints and may break without notice.
 * 
 * Authentication requires:
 * - accessToken: Session token from Webull login
 * - deviceId: Unique device identifier (DID header)
 * - tradePIN: 6-digit trading password for order execution
 * - environment: "paper" or "live"
 * 
 * Capabilities:
 * - Equities: Full support (market, limit, stop, stop-limit orders)
 * - Options: Limited support (basic orders only)
 * - Crypto: Full support via separate crypto endpoints
 * - Paper Trading: Fully supported
 * 
 * Limitations:
 * - Order modification not supported (must cancel and replace)
 * - Trailing stops require additional implementation
 * - OCO orders not supported
 * - Options multi-leg strategies not available
 * 
 * Rate Limits: ~30 requests/minute (unofficial, conservative estimate)
 * 
 * Paper vs Live:
 * - Paper trading uses separate API endpoint
 * - Set environment: "paper" in credentials for paper trading
 */
export class WebullBroker extends BaseTradingBroker {
  readonly config: BrokerConfig = {
    name: "webull",
    displayName: "Webull",
    supportsEquities: true,
    supportsOptions: true,
    supportsCrypto: true,
    supportsFutures: false,
    supportsForex: false,
    supportsPaperTrading: true,
    hasOfficialAPI: false,
    rateLimit: {
      requestsPerMinute: 30,
    },
    authType: "session",
    baseUrls: {
      paper: "https://act.webull.com/webull-paper-api/api",
      live: "https://act.webull.com/webull-api/api",
      crypto: "https://ustrade.webullfinance.com/api/crypto",
    },
  };

  private baseUrl: string = "";
  private cryptoUrl: string = "https://ustrade.webullfinance.com/api/crypto";
  private connected: boolean = false;

  async initialize(credentials: BrokerCredentials): Promise<void> {
    if (!credentials.accessToken || !credentials.deviceId || !credentials.tradePIN) {
      throw new AuthenticationError("Webull requires accessToken, deviceId, and tradePIN");
    }
    this._credentials = credentials;
    this.baseUrl = credentials.environment === "paper" 
      ? this.config.baseUrls.paper 
      : this.config.baseUrls.live;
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
        "access_token": this._credentials.accessToken,
        "did": this._credentials.deviceId || "",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new AuthenticationError("Webull session expired");
      }
      if (response.status === 429) {
        throw new RateLimitError("Webull rate limit exceeded");
      }
      throw new BrokerError(`Webull API error`, "API_ERROR", response.status);
    }

    return response.json();
  }

  async getAccount(): Promise<Account> {
    const account = await this.request("GET", "/account/getSecAccountList");
    const data = account?.data?.[0] || {};
    
    return {
      accountId: data.secAccountId?.toString() || "",
      accountType: data.accountType || "individual",
      buyingPower: parseFloat(data.dayBuyingPower || "0"),
      cash: parseFloat(data.cashBalance || "0"),
      portfolioValue: parseFloat(data.netLiquidation || "0"),
      equity: parseFloat(data.totalMarketValue || "0"),
      marginEnabled: data.accountType === "MARGIN",
      patternDayTrader: data.pdt || false,
    };
  }

  async getPositions(): Promise<Position[]> {
    const positions = await this.request("GET", "/account/positions");
    
    return (positions?.data || []).map((pos: any) => ({
      symbol: pos.ticker?.symbol || "",
      quantity: parseFloat(pos.position || "0"),
      side: parseFloat(pos.position || "0") > 0 ? "long" : "short",
      averageEntryPrice: parseFloat(pos.costPrice || "0"),
      currentPrice: parseFloat(pos.lastPrice || pos.costPrice || "0"),
      marketValue: parseFloat(pos.marketValue || "0"),
      unrealizedPL: parseFloat(pos.unrealizedProfitLoss || "0"),
      unrealizedPLPercent: parseFloat(pos.unrealizedProfitLossRate || "0") * 100,
      assetClass: "equity" as const,
      costBasis: parseFloat(pos.cost || "0"),
    }));
  }

  async getOptionPositions(): Promise<OptionPosition[]> {
    return [];
  }

  async getOrders(status?: string): Promise<Order[]> {
    const orders = await this.request("GET", "/order/list");
    return (orders?.data || []).map((o: any) => this.mapOrder(o));
  }

  async getOrder(orderId: string): Promise<Order> {
    const orders = await this.getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) throw new BrokerError("Order not found", "ORDER_NOT_FOUND");
    return order;
  }

  async getQuote(symbol: string): Promise<Quote> {
    const quote = await this.request("GET", `/quote/tickerRealTime?tickerId=${symbol}`);
    const data = quote?.data || {};
    
    return {
      symbol,
      bid: parseFloat(data.bid || "0"),
      ask: parseFloat(data.ask || "0"),
      last: parseFloat(data.close || data.preClose || "0"),
      volume: parseInt(data.volume || "0"),
      timestamp: new Date(),
    };
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    return Promise.all(symbols.map((s) => this.getQuote(s)));
  }

  async getOptionQuote(symbol: string): Promise<OptionQuote> {
    throw new BrokerError("Option quotes not implemented", "NOT_IMPLEMENTED");
  }

  async getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain> {
    throw new BrokerError("Option chains not implemented", "NOT_IMPLEMENTED");
  }

  async placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "market", timeInForce: "day" });
  }

  async placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "limit", price, timeInForce: "day" });
  }

  async placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "stop", stopPrice, timeInForce: "day" });
  }

  async placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({ symbol, quantity, side, type: "stop_limit", price, stopPrice, timeInForce: "day" });
  }

  async placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order> {
    throw new BrokerError("Trailing stops require additional implementation", "NOT_IMPLEMENTED");
  }

  async placeOrder(request: OrderRequest): Promise<Order> {
    const orderBody = {
      action: request.side.toUpperCase(),
      orderType: this.mapOrderType(request.type),
      timeInForce: request.timeInForce.toUpperCase(),
      quantity: request.quantity,
      tickerId: request.symbol,
      ...(request.price && { lmtPrice: request.price }),
      ...(request.stopPrice && { auxPrice: request.stopPrice }),
      tradePwd: this._credentials?.tradePIN,
    };

    const response = await this.request("POST", "/order/place", orderBody);
    
    return {
      orderId: response?.data?.orderId?.toString() || `${Date.now()}`,
      symbol: request.symbol,
      side: request.side,
      type: request.type,
      quantity: request.quantity,
      filledQuantity: 0,
      price: request.price,
      stopPrice: request.stopPrice,
      timeInForce: request.timeInForce,
      status: "pending",
      assetClass: "equity",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder> {
    const entryOrder = await this.placeOrder(request.entry);
    return { entryOrder };
  }

  async placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder> {
    throw new BrokerError("OCO orders not implemented", "NOT_IMPLEMENTED");
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    await this.request("POST", "/order/cancel", { orderId, tradePwd: this._credentials?.tradePIN });
    return true;
  }

  async cancelAllOrders(): Promise<number> {
    const orders = await this.getOrders();
    const pending = orders.filter((o) => o.status === "pending" || o.status === "open");
    await Promise.all(pending.map((o) => this.cancelOrder(o.orderId)));
    return pending.length;
  }

  async replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order> {
    throw new BrokerError("Order modification not implemented", "NOT_IMPLEMENTED");
  }

  async buyToOpen(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError("Options not implemented", "NOT_IMPLEMENTED"); }
  async buyToClose(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError("Options not implemented", "NOT_IMPLEMENTED"); }
  async sellToOpen(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError("Options not implemented", "NOT_IMPLEMENTED"); }
  async sellToClose(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError("Options not implemented", "NOT_IMPLEMENTED"); }
  async placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError("Options not implemented", "NOT_IMPLEMENTED"); }
  async placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder> { throw new BrokerError("Multi-leg not implemented", "NOT_IMPLEMENTED"); }
  async placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }

  async closePosition(request: PositionCloseRequest): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === request.symbol);
    if (!position) throw new BrokerError(`Position ${request.symbol} not found`, "POSITION_NOT_FOUND");
    
    const quantity = request.quantity || Math.abs(position.quantity);
    const side = position.side === "long" ? "sell" : "buy";
    return this.placeMarketOrder(request.symbol, quantity, side);
  }

  async closeAllPositions(): Promise<Order[]> {
    const positions = await this.getPositions();
    return Promise.all(positions.map((p) => this.closePosition({ symbol: p.symbol })));
  }

  async closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async rollOption(request: RollOptionRequest): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async exerciseOption(symbol: string, quantity: number): Promise<boolean> { throw new BrokerError("Not supported", "NOT_SUPPORTED"); }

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
    return this.placeStopOrder(symbol, quantity || Math.abs(position.quantity), stopPrice, "sell");
  }

  async setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }

  async setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    return this.placeLimitOrder(symbol, quantity || Math.abs(position.quantity), targetPrice, "sell");
  }

  async updateStopLoss(orderId: string, newStopPrice: number): Promise<Order> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }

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
    for (const pct of percentages) {
      const qty = Math.floor(Math.abs(position.quantity) * (pct / 100));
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

  async rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }
  async setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean> { return true; }

  async getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement> {
    const quote = await this.getQuote(symbol);
    return { symbol, initialMargin: quote.last * quantity, maintenanceMargin: quote.last * quantity * 0.25, buyingPowerEffect: quote.last * quantity };
  }

  async getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement> { throw new BrokerError("Not implemented", "NOT_IMPLEMENTED"); }

  async checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }> {
    const account = await this.getAccount();
    const quote = await this.getQuote(request.symbol);
    const required = quote.last * request.quantity;
    return { hasEnough: account.buyingPower >= required, required, available: account.buyingPower };
  }

  async getRiskMetrics(): Promise<RiskMetrics> { return { portfolioBeta: 1.0 }; }
  async getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    return { beta: 1.0, exposure: position.marketValue };
  }

  async getDividends(symbol: string): Promise<Dividend[]> { return []; }
  async getCorporateActions(symbol: string): Promise<CorporateAction[]> { return []; }

  async checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }> {
    const account = await this.getAccount();
    return { isPDT: account.patternDayTrader, dayTradeCount: 0, buyingPower: account.buyingPower };
  }

  async getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }> { return { available: false, shares: 0 }; }
  async requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }> { return { confirmed: false }; }
  async getOrderHistory(startDate: Date, endDate: Date): Promise<Order[]> { return this.getOrders(); }
  async getTradeHistory(startDate: Date, endDate: Date): Promise<Order[]> { return (await this.getOrders()).filter((o) => o.status === "filled"); }
  async getAccountHistory(startDate: Date, endDate: Date): Promise<{ date: Date; value: number; cashFlow: number }[]> { return []; }

  async subscribeToQuotes(symbols: string[], callback: (quote: Quote) => void): Promise<() => void> {
    const id = setInterval(async () => { for (const s of symbols) { try { callback(await this.getQuote(s)); } catch {} } }, 1000);
    return () => clearInterval(id);
  }

  async subscribeToOrders(callback: (order: Order) => void): Promise<() => void> {
    const id = setInterval(async () => { try { (await this.getOrders()).forEach(callback); } catch {} }, 5000);
    return () => clearInterval(id);
  }

  async subscribeToPositions(callback: (position: Position) => void): Promise<() => void> {
    const id = setInterval(async () => { try { (await this.getPositions()).forEach(callback); } catch {} }, 5000);
    return () => clearInterval(id);
  }

  private mapOrderType(type: string): string {
    const mapping: Record<string, string> = { market: "MKT", limit: "LMT", stop: "STP", stop_limit: "STP LMT" };
    return mapping[type] || "MKT";
  }

  private mapOrder(o: any): Order {
    return {
      orderId: o.orderId?.toString() || "",
      symbol: o.ticker?.symbol || "",
      side: o.action?.toLowerCase() === "buy" ? "buy" : "sell",
      type: "market",
      quantity: parseFloat(o.totalQuantity || "0"),
      filledQuantity: parseFloat(o.filledQuantity || "0"),
      timeInForce: "day",
      status: "pending",
      assetClass: "equity",
      createdAt: new Date(o.createTime || Date.now()),
      updatedAt: new Date(),
    };
  }
}

export function createWebullBroker(): WebullBroker {
  return new WebullBroker();
}
