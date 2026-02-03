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

export class IBKRBroker extends BaseTradingBroker {
  readonly config: BrokerConfig = {
    name: "ibkr",
    displayName: "Interactive Brokers",
    supportsEquities: true,
    supportsOptions: true,
    supportsCrypto: true,
    supportsFutures: true,
    supportsForex: true,
    supportsPaperTrading: true,
    hasOfficialAPI: true,
    rateLimit: {
      requestsPerMinute: 60,
      requestsPerSecond: 10,
    },
    authType: "oauth",
    baseUrls: {
      paper: "https://localhost:5000/v1/api",
      live: "https://localhost:5000/v1/api",
      auth: "https://www.interactivebrokers.com/oauth",
    },
  };

  private baseUrl: string = "";
  private connected: boolean = false;
  private sessionId: string = "";

  async initialize(credentials: BrokerCredentials): Promise<void> {
    this._credentials = credentials;
    this.baseUrl = credentials.environment === "paper" 
      ? this.config.baseUrls.paper 
      : this.config.baseUrls.live;
    
    await this.authenticate();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    if (this.sessionId) {
      await this.request("POST", "/logout");
    }
    this.connected = false;
    this._credentials = null;
  }

  isConnected(): boolean {
    return this.connected;
  }

  private async authenticate(): Promise<void> {
    const response = await this.request("POST", "/iserver/auth/status");
    if (!response.authenticated) {
      throw new AuthenticationError("IBKR authentication failed");
    }
    this.sessionId = response.session || "";
  }

  private async request(method: string, endpoint: string, body?: unknown): Promise<any> {
    if (!this._credentials?.accessToken && method !== "POST") {
      throw new AuthenticationError("Not authenticated");
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(this._credentials?.accessToken && {
          Authorization: `Bearer ${this._credentials.accessToken}`,
        }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (response.status === 401) {
      throw new AuthenticationError("IBKR session expired");
    }

    if (response.status === 429) {
      throw new RateLimitError("IBKR rate limit exceeded");
    }

    if (!response.ok) {
      const error = await response.text();
      throw new BrokerError(`IBKR API error: ${error}`, "API_ERROR", response.status);
    }

    return response.json();
  }

  async getAccount(): Promise<Account> {
    const accounts = await this.request("GET", "/portfolio/accounts");
    const accountId = accounts[0]?.accountId || this._credentials?.accountId;
    
    if (!accountId) {
      throw new BrokerError("No account found", "NO_ACCOUNT");
    }

    const summary = await this.request("GET", `/portfolio/${accountId}/summary`);
    
    return {
      accountId,
      accountType: summary.accountType?.value || "individual",
      buyingPower: parseFloat(summary.buyingPower?.value || "0"),
      cash: parseFloat(summary.cashBalance?.value || "0"),
      portfolioValue: parseFloat(summary.netLiquidation?.value || "0"),
      equity: parseFloat(summary.equity?.value || "0"),
      marginEnabled: true,
      optionsLevel: 4,
      patternDayTrader: false,
      dayTradeCount: 0,
    };
  }

  async getPositions(): Promise<Position[]> {
    const accountId = this._credentials?.accountId;
    if (!accountId) {
      throw new BrokerError("No account configured", "NO_ACCOUNT");
    }

    const positions = await this.request("GET", `/portfolio/${accountId}/positions/0`);
    
    return positions.map((pos: any) => ({
      symbol: pos.contractDesc || pos.ticker,
      quantity: pos.position,
      side: pos.position > 0 ? "long" : "short",
      averageEntryPrice: pos.avgCost,
      currentPrice: pos.mktPrice,
      marketValue: pos.mktValue,
      unrealizedPL: pos.unrealizedPnl,
      unrealizedPLPercent: (pos.unrealizedPnl / (pos.avgCost * Math.abs(pos.position))) * 100,
      assetClass: this.mapAssetClass(pos.assetClass),
      costBasis: pos.avgCost * Math.abs(pos.position),
    }));
  }

  async getOptionPositions(): Promise<OptionPosition[]> {
    const positions = await this.getPositions();
    return positions
      .filter((p) => p.assetClass === "option")
      .map((p) => {
        const parsed = this.parseOSISymbol(p.symbol);
        return {
          ...p,
          underlyingSymbol: parsed.underlying,
          strike: parsed.strike,
          expiration: parsed.expiration,
          optionType: parsed.optionType,
          contractMultiplier: 100,
        };
      });
  }

  async getOrders(status?: string): Promise<Order[]> {
    const orders = await this.request("GET", "/iserver/account/orders");
    
    return (orders.orders || [])
      .filter((o: any) => !status || o.status === status)
      .map((o: any) => this.mapOrder(o));
  }

  async getOrder(orderId: string): Promise<Order> {
    const orders = await this.getOrders();
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) {
      throw new BrokerError(`Order ${orderId} not found`, "ORDER_NOT_FOUND");
    }
    return order;
  }

  async getQuote(symbol: string): Promise<Quote> {
    const conid = await this.getConid(symbol);
    const snapshot = await this.request("GET", `/iserver/marketdata/snapshot?conids=${conid}&fields=31,84,85,86,87,88`);
    
    const data = snapshot[0] || {};
    return {
      symbol,
      bid: parseFloat(data["84"] || "0"),
      ask: parseFloat(data["86"] || "0"),
      last: parseFloat(data["31"] || "0"),
      volume: parseInt(data["87"] || "0"),
      timestamp: new Date(),
      bidSize: parseInt(data["85"] || "0"),
      askSize: parseInt(data["88"] || "0"),
    };
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    return Promise.all(symbols.map((s) => this.getQuote(s)));
  }

  async getOptionQuote(symbol: string): Promise<OptionQuote> {
    const quote = await this.getQuote(symbol);
    const parsed = this.parseOSISymbol(symbol);
    
    return {
      ...quote,
      underlyingSymbol: parsed.underlying,
      strike: parsed.strike,
      expiration: parsed.expiration,
      optionType: parsed.optionType,
    };
  }

  async getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain> {
    const conid = await this.getConid(symbol);
    const chain = await this.request("GET", `/iserver/secdef/info?conid=${conid}&secType=OPT`);
    
    const quote = await this.getQuote(symbol);
    
    const expirationStrs: string[] = (chain.expirations || []).map((e: string) => new Date(e).toISOString());
    const strikeNums: number[] = (chain.strikes || []).map((s: number) => s);
    
    return {
      underlyingSymbol: symbol,
      underlyingPrice: quote.last,
      expirations: Array.from(new Set(expirationStrs)).map(d => new Date(d)),
      strikes: Array.from(new Set(strikeNums)).sort((a, b) => a - b),
      options: [],
    };
  }

  async placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({
      symbol,
      quantity,
      side,
      type: "market",
      timeInForce: "day",
    });
  }

  async placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({
      symbol,
      quantity,
      side,
      type: "limit",
      price,
      timeInForce: "day",
    });
  }

  async placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({
      symbol,
      quantity,
      side,
      type: "stop",
      stopPrice,
      timeInForce: "day",
    });
  }

  async placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({
      symbol,
      quantity,
      side,
      type: "stop_limit",
      price,
      stopPrice,
      timeInForce: "day",
    });
  }

  async placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order> {
    return this.placeOrder({
      symbol,
      quantity,
      side,
      type: "trailing_stop",
      trailPercent,
      timeInForce: "day",
    });
  }

  async placeOrder(request: OrderRequest): Promise<Order> {
    const conid = await this.getConid(request.symbol);
    const accountId = this._credentials?.accountId;

    const orderBody = {
      acctId: accountId,
      conid,
      orderType: this.mapOrderType(request.type),
      side: request.side.toUpperCase(),
      quantity: request.quantity,
      tif: request.timeInForce.toUpperCase(),
      ...(request.price && { price: request.price }),
      ...(request.stopPrice && { auxPrice: request.stopPrice }),
    };

    const response = await this.request("POST", `/iserver/account/${accountId}/orders`, { orders: [orderBody] });
    
    if (response.error) {
      throw new BrokerError(response.error, "ORDER_REJECTED");
    }

    if (response[0]?.message) {
      const confirmed = await this.request("POST", `/iserver/reply/${response[0].id}`, { confirmed: true });
      return this.mapOrder(confirmed[0] || response[0]);
    }

    return this.mapOrder(response[0]);
  }

  async placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder> {
    const entryOrder = await this.placeOrder(request.entry);
    
    const bracketOrder: BracketOrder = { entryOrder };

    if (request.takeProfit) {
      bracketOrder.takeProfitOrder = await this.placeLimitOrder(
        request.entry.symbol,
        request.entry.quantity,
        request.takeProfit.price,
        request.entry.side === "buy" ? "sell" : "buy"
      );
    }

    if (request.stopLoss) {
      if (request.stopLoss.type === "trailing_stop" && request.stopLoss.trailPercent) {
        bracketOrder.stopLossOrder = await this.placeTrailingStopOrder(
          request.entry.symbol,
          request.entry.quantity,
          request.stopLoss.trailPercent,
          request.entry.side === "buy" ? "sell" : "buy"
        );
      } else if (request.stopLoss.stopPrice) {
        bracketOrder.stopLossOrder = await this.placeStopOrder(
          request.entry.symbol,
          request.entry.quantity,
          request.stopLoss.stopPrice,
          request.entry.side === "buy" ? "sell" : "buy"
        );
      }
    }

    return bracketOrder;
  }

  async placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder> {
    const primaryOrder = await this.placeOrder(primary);
    const secondaryOrder = await this.placeOrder(secondary);
    
    return {
      orderId: `${primaryOrder.orderId}_${secondaryOrder.orderId}`,
      primaryOrder,
      secondaryOrder,
    };
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    const accountId = this._credentials?.accountId;
    await this.request("DELETE", `/iserver/account/${accountId}/order/${orderId}`);
    return true;
  }

  async cancelAllOrders(): Promise<number> {
    const orders = await this.getOrders("open");
    await Promise.all(orders.map((o) => this.cancelOrder(o.orderId)));
    return orders.length;
  }

  async replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order> {
    const accountId = this._credentials?.accountId;
    
    const modifyBody: any = {};
    if (request.quantity) modifyBody.quantity = request.quantity;
    if (request.price) modifyBody.price = request.price;
    if (request.stopPrice) modifyBody.auxPrice = request.stopPrice;

    const response = await this.request("POST", `/iserver/account/${accountId}/order/${orderId}`, modifyBody);
    return this.mapOrder(response);
  }

  async buyToOpen(request: OptionOrderRequest): Promise<OptionOrder> {
    return this.placeOptionOrder({ ...request, action: "buy_to_open" });
  }

  async buyToClose(request: OptionOrderRequest): Promise<OptionOrder> {
    return this.placeOptionOrder({ ...request, action: "buy_to_close" });
  }

  async sellToOpen(request: OptionOrderRequest): Promise<OptionOrder> {
    return this.placeOptionOrder({ ...request, action: "sell_to_open" });
  }

  async sellToClose(request: OptionOrderRequest): Promise<OptionOrder> {
    return this.placeOptionOrder({ ...request, action: "sell_to_close" });
  }

  async placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder> {
    const osiSymbol = this.formatOSISymbol(
      request.underlyingSymbol,
      request.expiration,
      request.optionType,
      request.strike
    );

    const side = request.action.startsWith("buy") ? "buy" : "sell";
    
    const order = await this.placeOrder({
      symbol: osiSymbol,
      quantity: request.quantity,
      side,
      type: request.type,
      price: request.price,
      timeInForce: request.timeInForce,
      clientOrderId: request.clientOrderId,
    });

    return {
      ...order,
      underlyingSymbol: request.underlyingSymbol,
      strike: request.strike,
      expiration: request.expiration,
      optionType: request.optionType,
      action: request.action,
      contractMultiplier: 100,
    };
  }

  async placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder> {
    const accountId = this._credentials?.accountId;
    
    const legs = await Promise.all(
      request.legs.map(async (leg) => {
        const osiSymbol = this.formatOSISymbol(
          request.underlyingSymbol,
          leg.expiration,
          leg.optionType,
          leg.strike
        );
        const conid = await this.getConid(osiSymbol);
        return {
          conid,
          side: leg.action.startsWith("buy") ? "BUY" : "SELL",
          ratio: leg.quantity,
        };
      })
    );

    const orderBody = {
      acctId: accountId,
      orderType: this.mapOrderType(request.type),
      tif: request.timeInForce.toUpperCase(),
      legs,
      ...(request.netPrice && { price: request.netPrice }),
    };

    const response = await this.request("POST", `/iserver/account/${accountId}/orders`, { orders: [orderBody] });

    return {
      orderId: response[0]?.orderId || response[0]?.id,
      underlyingSymbol: request.underlyingSymbol,
      legs: request.legs,
      strategy: request.strategy,
      type: request.type,
      netPrice: request.netPrice,
      timeInForce: request.timeInForce,
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "vertical_spread",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "buy_to_open", quantity, strike: longStrike, expiration, optionType },
        { symbol: "", action: "sell_to_open", quantity, strike: shortStrike, expiration, optionType },
      ],
    });
  }

  async placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "iron_condor",
      type: netCredit ? "limit" : "market",
      netPrice: netCredit,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "buy_to_open", quantity, strike: putLongStrike, expiration, optionType: "put" },
        { symbol: "", action: "sell_to_open", quantity, strike: putShortStrike, expiration, optionType: "put" },
        { symbol: "", action: "sell_to_open", quantity, strike: callShortStrike, expiration, optionType: "call" },
        { symbol: "", action: "buy_to_open", quantity, strike: callLongStrike, expiration, optionType: "call" },
      ],
    });
  }

  async placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> {
    const optionAction = action === "buy" ? "buy_to_open" : "sell_to_open";
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "straddle",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: optionAction, quantity, strike, expiration, optionType: "call" },
        { symbol: "", action: optionAction, quantity, strike, expiration, optionType: "put" },
      ],
    });
  }

  async placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> {
    const optionAction = action === "buy" ? "buy_to_open" : "sell_to_open";
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "strangle",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: optionAction, quantity, strike: callStrike, expiration, optionType: "call" },
        { symbol: "", action: optionAction, quantity, strike: putStrike, expiration, optionType: "put" },
      ],
    });
  }

  async placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "butterfly",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "buy_to_open", quantity, strike: lowerStrike, expiration, optionType },
        { symbol: "", action: "sell_to_open", quantity: quantity * 2, strike: middleStrike, expiration, optionType },
        { symbol: "", action: "buy_to_open", quantity, strike: upperStrike, expiration, optionType },
      ],
    });
  }

  async placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "iron_butterfly",
      type: netCredit ? "limit" : "market",
      netPrice: netCredit,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "buy_to_open", quantity, strike: lowerStrike, expiration, optionType: "put" },
        { symbol: "", action: "sell_to_open", quantity, strike: middleStrike, expiration, optionType: "put" },
        { symbol: "", action: "sell_to_open", quantity, strike: middleStrike, expiration, optionType: "call" },
        { symbol: "", action: "buy_to_open", quantity, strike: upperStrike, expiration, optionType: "call" },
      ],
    });
  }

  async placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "calendar_spread",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "sell_to_open", quantity, strike, expiration: nearExpiration, optionType },
        { symbol: "", action: "buy_to_open", quantity, strike, expiration: farExpiration, optionType },
      ],
    });
  }

  async placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> {
    return this.placeMultiLegOrder({
      underlyingSymbol,
      strategy: "diagonal_spread",
      type: netPrice ? "limit" : "market",
      netPrice,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "sell_to_open", quantity, strike: nearStrike, expiration: nearExpiration, optionType },
        { symbol: "", action: "buy_to_open", quantity, strike: farStrike, expiration: farExpiration, optionType },
      ],
    });
  }

  async placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }> {
    const stockOrder = await this.placeMarketOrder(underlyingSymbol, quantity * 100, "buy");
    const optionOrder = await this.sellToOpen({
      symbol: "",
      underlyingSymbol,
      strike,
      expiration,
      optionType: "call",
      action: "sell_to_open",
      type: premium ? "limit" : "market",
      quantity,
      price: premium,
      timeInForce: "day",
    });
    return { stockOrder, optionOrder };
  }

  async placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder> {
    return this.sellToOpen({
      symbol: "",
      underlyingSymbol,
      strike,
      expiration,
      optionType: "put",
      action: "sell_to_open",
      type: premium ? "limit" : "market",
      quantity,
      price: premium,
      timeInForce: "day",
    });
  }

  async placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }> {
    const putOrder = await this.buyToOpen({
      symbol: "",
      underlyingSymbol,
      strike: putStrike,
      expiration,
      optionType: "put",
      action: "buy_to_open",
      type: "market",
      quantity,
      timeInForce: "day",
    });

    const callOrder = await this.sellToOpen({
      symbol: "",
      underlyingSymbol,
      strike: callStrike,
      expiration,
      optionType: "call",
      action: "sell_to_open",
      type: "market",
      quantity,
      timeInForce: "day",
    });

    return { putOrder, callOrder };
  }

  async placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder> {
    return this.buyToOpen({
      symbol: "",
      underlyingSymbol,
      strike,
      expiration,
      optionType: "put",
      action: "buy_to_open",
      type: "market",
      quantity,
      timeInForce: "day",
    });
  }

  async closePosition(request: PositionCloseRequest): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === request.symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${request.symbol} not found`, "POSITION_NOT_FOUND");
    }

    let quantity = Math.abs(position.quantity);
    if (request.quantity) {
      quantity = Math.min(request.quantity, quantity);
    } else if (request.percentage) {
      quantity = Math.floor(quantity * (request.percentage / 100));
    }

    const side = position.side === "long" ? "sell" : "buy";
    
    return this.placeOrder({
      symbol: request.symbol,
      quantity,
      side,
      type: request.type || "market",
      price: request.price,
      timeInForce: "day",
    });
  }

  async closeAllPositions(): Promise<Order[]> {
    const positions = await this.getPositions();
    return Promise.all(
      positions.map((p) => this.closePosition({ symbol: p.symbol }))
    );
  }

  async closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder> {
    const positions = await this.getOptionPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Option position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    const qty = quantity || Math.abs(position.quantity);
    const action = position.side === "long" ? "sell_to_close" : "buy_to_close";

    return this.placeOptionOrder({
      symbol,
      underlyingSymbol: position.underlyingSymbol,
      strike: position.strike,
      expiration: position.expiration,
      optionType: position.optionType,
      action,
      type: "market",
      quantity: qty,
      timeInForce: "day",
    });
  }

  async rollOption(request: RollOptionRequest): Promise<MultiLegOrder> {
    const parsed = this.parseOSISymbol(request.currentSymbol);
    
    return this.placeMultiLegOrder({
      underlyingSymbol: parsed.underlying,
      strategy: "custom",
      type: request.netCredit || request.netDebit ? "limit" : "market",
      netPrice: request.netCredit || request.netDebit,
      timeInForce: "day",
      legs: [
        { symbol: "", action: "buy_to_close", quantity: 1, strike: parsed.strike, expiration: parsed.expiration, optionType: parsed.optionType },
        { symbol: "", action: "sell_to_open", quantity: 1, strike: request.newStrike || parsed.strike, expiration: request.newExpiration, optionType: parsed.optionType },
      ],
    });
  }

  async rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> {
    return this.rollOption({
      currentSymbol,
      newExpiration,
      newStrike,
    });
  }

  async rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> {
    return this.rollOption({
      currentSymbol,
      newExpiration,
      newStrike,
    });
  }

  async exerciseOption(symbol: string, quantity: number): Promise<boolean> {
    const accountId = this._credentials?.accountId;
    await this.request("POST", `/iserver/account/${accountId}/exercise`, {
      symbol,
      quantity,
    });
    return true;
  }

  async handleAssignment(symbol: string): Promise<Position> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    if (!position) {
      throw new BrokerError("Position not found after assignment", "POSITION_NOT_FOUND");
    }
    return position;
  }

  async setStopLoss(symbol: string, stopPrice: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    const qty = quantity || Math.abs(position.quantity);
    const side = position.side === "long" ? "sell" : "buy";

    return this.placeStopOrder(symbol, qty, stopPrice, side);
  }

  async setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    const qty = quantity || Math.abs(position.quantity);
    const side = position.side === "long" ? "sell" : "buy";

    return this.placeTrailingStopOrder(symbol, qty, trailPercent, side);
  }

  async setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    const qty = quantity || Math.abs(position.quantity);
    const side = position.side === "long" ? "sell" : "buy";

    return this.placeLimitOrder(symbol, qty, targetPrice, side);
  }

  async updateStopLoss(orderId: string, newStopPrice: number): Promise<Order> {
    return this.replaceOrder(orderId, { stopPrice: newStopPrice });
  }

  async scaleIntoPosition(symbol: string, totalQuantity: number, tranches: number, priceRange?: { min: number; max: number }): Promise<Order[]> {
    const quantityPerTranche = Math.floor(totalQuantity / tranches);
    const orders: Order[] = [];

    for (let i = 0; i < tranches; i++) {
      if (priceRange) {
        const price = priceRange.min + ((priceRange.max - priceRange.min) * i) / (tranches - 1);
        orders.push(await this.placeLimitOrder(symbol, quantityPerTranche, price, "buy"));
      } else {
        orders.push(await this.placeMarketOrder(symbol, quantityPerTranche, "buy"));
      }
    }

    return orders;
  }

  async scaleOutOfPosition(symbol: string, percentages: number[], prices?: number[]): Promise<Order[]> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    const orders: Order[] = [];
    const totalQuantity = Math.abs(position.quantity);

    for (let i = 0; i < percentages.length; i++) {
      const quantity = Math.floor(totalQuantity * (percentages[i] / 100));
      if (prices && prices[i]) {
        orders.push(await this.placeLimitOrder(symbol, quantity, prices[i], "sell"));
      } else {
        orders.push(await this.placeMarketOrder(symbol, quantity, "sell"));
      }
    }

    return orders;
  }

  async pyramidPosition(symbol: string, baseQuantity: number, levels: number, multiplier: number): Promise<Order[]> {
    const orders: Order[] = [];
    let currentQuantity = baseQuantity;

    for (let i = 0; i < levels; i++) {
      orders.push(await this.placeMarketOrder(symbol, currentQuantity, "buy"));
      currentQuantity = Math.floor(currentQuantity * multiplier);
    }

    return orders;
  }

  async rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]> {
    const account = await this.getAccount();
    const positions = await this.getPositions();
    const orders: Order[] = [];

    const currentAllocations = new Map<string, number>();
    for (const position of positions) {
      currentAllocations.set(position.symbol, position.marketValue / account.portfolioValue);
    }

    for (const [symbol, targetAllocation] of Array.from(targetAllocations.entries())) {
      const currentAllocation = currentAllocations.get(symbol) || 0;
      const allocationDiff = targetAllocation - currentAllocation;
      
      if (Math.abs(allocationDiff) > 0.01) {
        const quote = await this.getQuote(symbol);
        const dollarAmount = allocationDiff * account.portfolioValue;
        const quantity = Math.abs(Math.floor(dollarAmount / quote.last));
        
        if (quantity > 0) {
          const side = allocationDiff > 0 ? "buy" : "sell";
          orders.push(await this.placeMarketOrder(symbol, quantity, side));
        }
      }
    }

    return orders;
  }

  async setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean> {
    return true;
  }

  async getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement> {
    const quote = await this.getQuote(symbol);
    const notionalValue = quote.last * quantity;
    
    return {
      symbol,
      initialMargin: notionalValue * 0.5,
      maintenanceMargin: notionalValue * 0.25,
      buyingPowerEffect: notionalValue,
    };
  }

  async getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement> {
    const quote = await this.getQuote(request.underlyingSymbol);
    const notionalValue = quote.last * request.quantity * 100;
    
    return {
      symbol: request.symbol,
      initialMargin: notionalValue * 0.2,
      maintenanceMargin: notionalValue * 0.15,
      buyingPowerEffect: notionalValue * 0.2,
    };
  }

  async checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }> {
    const account = await this.getAccount();
    const quote = await this.getQuote(request.symbol);
    const required = quote.last * request.quantity;
    
    return {
      hasEnough: account.buyingPower >= required,
      required,
      available: account.buyingPower,
    };
  }

  async getRiskMetrics(): Promise<RiskMetrics> {
    return {
      portfolioBeta: 1.0,
      portfolioDelta: 0,
      portfolioGamma: 0,
      portfolioTheta: 0,
      portfolioVega: 0,
    };
  }

  async getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

    return {
      beta: 1.0,
      exposure: position.marketValue,
    };
  }

  async getDividends(symbol: string): Promise<Dividend[]> {
    return [];
  }

  async getCorporateActions(symbol: string): Promise<CorporateAction[]> {
    return [];
  }

  async checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }> {
    const account = await this.getAccount();
    return {
      isPDT: account.patternDayTrader,
      dayTradeCount: account.dayTradeCount || 0,
      buyingPower: account.dayTradeBuyingPower || account.buyingPower,
    };
  }

  async getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }> {
    return { available: true, shares: 1000000 };
  }

  async requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }> {
    return { confirmed: true, locateId: `LOC_${Date.now()}` };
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
    const intervalId = setInterval(async () => {
      for (const symbol of symbols) {
        try {
          const quote = await this.getQuote(symbol);
          callback(quote);
        } catch (e) {
        }
      }
    }, 1000);

    return () => clearInterval(intervalId);
  }

  async subscribeToOrders(callback: (order: Order) => void): Promise<() => void> {
    const intervalId = setInterval(async () => {
      try {
        const orders = await this.getOrders();
        orders.forEach(callback);
      } catch (e) {
      }
    }, 5000);

    return () => clearInterval(intervalId);
  }

  async subscribeToPositions(callback: (position: Position) => void): Promise<() => void> {
    const intervalId = setInterval(async () => {
      try {
        const positions = await this.getPositions();
        positions.forEach(callback);
      } catch (e) {
      }
    }, 5000);

    return () => clearInterval(intervalId);
  }

  private async getConid(symbol: string): Promise<number> {
    const search = await this.request("GET", `/iserver/secdef/search?symbol=${encodeURIComponent(symbol)}`);
    if (!search || search.length === 0) {
      throw new BrokerError(`Symbol ${symbol} not found`, "SYMBOL_NOT_FOUND");
    }
    return search[0].conid;
  }

  private mapOrderType(type: string): string {
    const mapping: Record<string, string> = {
      market: "MKT",
      limit: "LMT",
      stop: "STP",
      stop_limit: "STP LMT",
      trailing_stop: "TRAIL",
    };
    return mapping[type] || "MKT";
  }

  private mapAssetClass(assetClass: string): "equity" | "option" | "crypto" | "future" | "forex" {
    const mapping: Record<string, "equity" | "option" | "crypto" | "future" | "forex"> = {
      STK: "equity",
      OPT: "option",
      CRYPTO: "crypto",
      FUT: "future",
      CASH: "forex",
    };
    return mapping[assetClass] || "equity";
  }

  private mapOrder(o: any): Order {
    return {
      orderId: o.orderId?.toString() || o.id?.toString(),
      clientOrderId: o.clientOrderId,
      symbol: o.ticker || o.symbol,
      side: o.side?.toLowerCase() === "buy" ? "buy" : "sell",
      type: this.reverseMapOrderType(o.orderType),
      quantity: o.totalSize || o.quantity,
      filledQuantity: o.filledQuantity || 0,
      price: o.price,
      stopPrice: o.auxPrice,
      timeInForce: o.tif?.toLowerCase() || "day",
      status: this.mapOrderStatus(o.status),
      assetClass: "equity",
      createdAt: new Date(o.lastExecutionTime || Date.now()),
      updatedAt: new Date(),
    };
  }

  private reverseMapOrderType(type: string): "market" | "limit" | "stop" | "stop_limit" | "trailing_stop" {
    const mapping: Record<string, "market" | "limit" | "stop" | "stop_limit" | "trailing_stop"> = {
      MKT: "market",
      LMT: "limit",
      STP: "stop",
      "STP LMT": "stop_limit",
      TRAIL: "trailing_stop",
    };
    return mapping[type] || "market";
  }

  private mapOrderStatus(status: string): "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired" {
    const mapping: Record<string, "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired"> = {
      PreSubmitted: "pending",
      Submitted: "open",
      Filled: "filled",
      Cancelled: "cancelled",
      Inactive: "expired",
    };
    return mapping[status] || "pending";
  }
}

export function createIBKRBroker(): IBKRBroker {
  return new IBKRBroker();
}
