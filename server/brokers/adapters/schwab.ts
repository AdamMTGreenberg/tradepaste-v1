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

export class SchwabBroker extends BaseTradingBroker {
  readonly config: BrokerConfig = {
    name: "schwab",
    displayName: "Charles Schwab / ThinkOrSwim",
    supportsEquities: true,
    supportsOptions: true,
    supportsCrypto: false,
    supportsFutures: true,
    supportsForex: true,
    supportsPaperTrading: true,
    hasOfficialAPI: true,
    rateLimit: {
      requestsPerMinute: 120,
      requestsPerSecond: 2,
    },
    authType: "oauth",
    baseUrls: {
      paper: "https://api.schwabapi.com/v1",
      live: "https://api.schwabapi.com/v1",
      auth: "https://api.schwabapi.com/v1/oauth",
    },
  };

  private baseUrl: string = "";
  private connected: boolean = false;

  async initialize(credentials: BrokerCredentials): Promise<void> {
    this._credentials = credentials;
    this.baseUrl = credentials.environment === "paper" 
      ? this.config.baseUrls.paper 
      : this.config.baseUrls.live;
    
    await this.validateConnection();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this._credentials = null;
  }

  isConnected(): boolean {
    return this.connected;
  }

  private async validateConnection(): Promise<void> {
    await this.request("GET", "/accounts");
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

    if (response.status === 401) {
      throw new AuthenticationError("Schwab session expired");
    }

    if (response.status === 429) {
      throw new RateLimitError("Schwab rate limit exceeded");
    }

    if (!response.ok) {
      const error = await response.text();
      throw new BrokerError(`Schwab API error: ${error}`, "API_ERROR", response.status);
    }

    return response.json();
  }

  async getAccount(): Promise<Account> {
    const accounts = await this.request("GET", "/accounts?fields=positions");
    const account = accounts[0]?.securitiesAccount;
    
    if (!account) {
      throw new BrokerError("No account found", "NO_ACCOUNT");
    }

    return {
      accountId: account.accountId,
      accountType: account.type || "individual",
      buyingPower: account.currentBalances?.buyingPower || 0,
      cash: account.currentBalances?.cashBalance || 0,
      portfolioValue: account.currentBalances?.liquidationValue || 0,
      equity: account.currentBalances?.equity || 0,
      marginEnabled: account.type === "MARGIN",
      optionsLevel: account.currentBalances?.optionBuyingPower ? 4 : 0,
      patternDayTrader: account.isDayTrader || false,
      dayTradeCount: account.roundTrips || 0,
      dayTradeBuyingPower: account.currentBalances?.dayTradingBuyingPower,
    };
  }

  async getPositions(): Promise<Position[]> {
    const accounts = await this.request("GET", "/accounts?fields=positions");
    const positions = accounts[0]?.securitiesAccount?.positions || [];
    
    return positions.map((pos: any) => ({
      symbol: pos.instrument?.symbol,
      quantity: pos.longQuantity - pos.shortQuantity,
      side: pos.longQuantity > 0 ? "long" : "short",
      averageEntryPrice: pos.averagePrice,
      currentPrice: pos.currentDayProfitLossPercentage ? pos.averagePrice * (1 + pos.currentDayProfitLossPercentage / 100) : pos.averagePrice,
      marketValue: pos.marketValue,
      unrealizedPL: pos.currentDayProfitLoss || 0,
      unrealizedPLPercent: pos.currentDayProfitLossPercentage || 0,
      assetClass: this.mapAssetClass(pos.instrument?.assetType),
      costBasis: pos.averagePrice * Math.abs(pos.longQuantity - pos.shortQuantity),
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
    const accountId = this._credentials?.accountId;
    const orders = await this.request("GET", `/accounts/${accountId}/orders`);
    
    return (orders || [])
      .filter((o: any) => !status || o.status === status.toUpperCase())
      .map((o: any) => this.mapOrder(o));
  }

  async getOrder(orderId: string): Promise<Order> {
    const accountId = this._credentials?.accountId;
    const order = await this.request("GET", `/accounts/${accountId}/orders/${orderId}`);
    return this.mapOrder(order);
  }

  async getQuote(symbol: string): Promise<Quote> {
    const quote = await this.request("GET", `/marketdata/${symbol}/quotes`);
    const data = quote[symbol] || {};
    
    return {
      symbol,
      bid: data.bidPrice || 0,
      ask: data.askPrice || 0,
      last: data.lastPrice || 0,
      volume: data.totalVolume || 0,
      timestamp: new Date(),
      bidSize: data.bidSize || 0,
      askSize: data.askSize || 0,
      open: data.openPrice,
      high: data.highPrice,
      low: data.lowPrice,
      close: data.closePrice,
      change: data.netChange,
      changePercent: data.netPercentChangeInDouble,
    };
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    const symbolList = symbols.join(",");
    const quotes = await this.request("GET", `/marketdata/quotes?symbols=${symbolList}`);
    
    return symbols.map((symbol) => {
      const data = quotes[symbol] || {};
      return {
        symbol,
        bid: data.bidPrice || 0,
        ask: data.askPrice || 0,
        last: data.lastPrice || 0,
        volume: data.totalVolume || 0,
        timestamp: new Date(),
      };
    });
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
    let url = `/marketdata/chains?symbol=${symbol}`;
    if (expiration) {
      url += `&toDate=${expiration.toISOString().split("T")[0]}`;
    }
    
    const chain = await this.request("GET", url);
    const quote = await this.getQuote(symbol);
    
    const options: OptionQuote[] = [];
    
    for (const [exp, strikes] of Object.entries(chain.callExpDateMap || {})) {
      for (const [strike, contracts] of Object.entries(strikes as Record<string, any[]>)) {
        const contract = contracts[0];
        options.push({
          symbol: contract.symbol,
          underlyingSymbol: symbol,
          strike: parseFloat(strike),
          expiration: new Date(exp.split(":")[0]),
          optionType: "call",
          bid: contract.bid,
          ask: contract.ask,
          last: contract.last,
          volume: contract.totalVolume,
          timestamp: new Date(),
          impliedVolatility: contract.volatility,
          delta: contract.delta,
          gamma: contract.gamma,
          theta: contract.theta,
          vega: contract.vega,
          openInterest: contract.openInterest,
        });
      }
    }

    for (const [exp, strikes] of Object.entries(chain.putExpDateMap || {})) {
      for (const [strike, contracts] of Object.entries(strikes as Record<string, any[]>)) {
        const contract = contracts[0];
        options.push({
          symbol: contract.symbol,
          underlyingSymbol: symbol,
          strike: parseFloat(strike),
          expiration: new Date(exp.split(":")[0]),
          optionType: "put",
          bid: contract.bid,
          ask: contract.ask,
          last: contract.last,
          volume: contract.totalVolume,
          timestamp: new Date(),
          impliedVolatility: contract.volatility,
          delta: contract.delta,
          gamma: contract.gamma,
          theta: contract.theta,
          vega: contract.vega,
          openInterest: contract.openInterest,
        });
      }
    }

    const expirationStrs: string[] = options.map((o) => o.expiration.toISOString());
    const strikeNums: number[] = options.map((o) => o.strike);
    
    return {
      underlyingSymbol: symbol,
      underlyingPrice: quote.last,
      expirations: Array.from(new Set(expirationStrs)).map((d) => new Date(d)),
      strikes: Array.from(new Set(strikeNums)).sort((a, b) => a - b),
      options,
    };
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
    return this.placeOrder({ symbol, quantity, side, type: "trailing_stop", trailPercent, timeInForce: "day" });
  }

  async placeOrder(request: OrderRequest): Promise<Order> {
    const accountId = this._credentials?.accountId;
    
    const orderBody = {
      orderType: this.mapOrderType(request.type),
      session: "NORMAL",
      duration: this.mapTimeInForce(request.timeInForce),
      orderStrategyType: "SINGLE",
      orderLegCollection: [
        {
          instruction: request.side === "buy" ? "BUY" : "SELL",
          quantity: request.quantity,
          instrument: {
            symbol: request.symbol,
            assetType: "EQUITY",
          },
        },
      ],
      ...(request.price && { price: request.price }),
      ...(request.stopPrice && { stopPrice: request.stopPrice }),
    };

    const response = await this.request("POST", `/accounts/${accountId}/orders`, orderBody);
    
    const orderId = response?.orderId || this.extractOrderIdFromLocation(response);
    return this.getOrder(orderId);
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

    if (request.stopLoss?.stopPrice) {
      bracketOrder.stopLossOrder = await this.placeStopOrder(
        request.entry.symbol,
        request.entry.quantity,
        request.stopLoss.stopPrice,
        request.entry.side === "buy" ? "sell" : "buy"
      );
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
    await this.request("DELETE", `/accounts/${accountId}/orders/${orderId}`);
    return true;
  }

  async cancelAllOrders(): Promise<number> {
    const orders = await this.getOrders("WORKING");
    await Promise.all(orders.map((o) => this.cancelOrder(o.orderId)));
    return orders.length;
  }

  async replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order> {
    const accountId = this._credentials?.accountId;
    const existingOrder = await this.getOrder(orderId);
    
    const orderBody = {
      orderType: request.type ? this.mapOrderType(request.type) : this.mapOrderType(existingOrder.type),
      session: "NORMAL",
      duration: request.timeInForce ? this.mapTimeInForce(request.timeInForce) : this.mapTimeInForce(existingOrder.timeInForce),
      orderStrategyType: "SINGLE",
      orderLegCollection: [
        {
          instruction: existingOrder.side === "buy" ? "BUY" : "SELL",
          quantity: request.quantity || existingOrder.quantity,
          instrument: {
            symbol: existingOrder.symbol,
            assetType: "EQUITY",
          },
        },
      ],
      ...(request.price && { price: request.price }),
      ...(request.stopPrice && { stopPrice: request.stopPrice }),
    };

    await this.request("PUT", `/accounts/${accountId}/orders/${orderId}`, orderBody);
    return this.getOrder(orderId);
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
    const accountId = this._credentials?.accountId;
    
    const osiSymbol = this.formatOSISymbol(
      request.underlyingSymbol,
      request.expiration,
      request.optionType,
      request.strike
    );

    const instruction = this.mapOptionAction(request.action);
    
    const orderBody = {
      orderType: this.mapOrderType(request.type),
      session: "NORMAL",
      duration: this.mapTimeInForce(request.timeInForce),
      orderStrategyType: "SINGLE",
      orderLegCollection: [
        {
          instruction,
          quantity: request.quantity,
          instrument: {
            symbol: osiSymbol,
            assetType: "OPTION",
          },
        },
      ],
      ...(request.price && { price: request.price }),
    };

    const response = await this.request("POST", `/accounts/${accountId}/orders`, orderBody);
    const orderId = response?.orderId || this.extractOrderIdFromLocation(response);
    const order = await this.getOrder(orderId);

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
    
    const orderLegCollection = request.legs.map((leg) => {
      const osiSymbol = this.formatOSISymbol(
        request.underlyingSymbol,
        leg.expiration,
        leg.optionType,
        leg.strike
      );
      
      return {
        instruction: this.mapOptionAction(leg.action),
        quantity: leg.quantity,
        instrument: {
          symbol: osiSymbol,
          assetType: "OPTION",
        },
      };
    });

    const orderBody = {
      orderType: this.mapOrderType(request.type),
      session: "NORMAL",
      duration: this.mapTimeInForce(request.timeInForce),
      orderStrategyType: "SINGLE",
      complexOrderStrategyType: this.mapStrategy(request.strategy),
      orderLegCollection,
      ...(request.netPrice && { price: request.netPrice }),
    };

    const response = await this.request("POST", `/accounts/${accountId}/orders`, orderBody);

    return {
      orderId: response?.orderId || this.extractOrderIdFromLocation(response),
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
    return Promise.all(positions.map((p) => this.closePosition({ symbol: p.symbol })));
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
    return this.rollOption({ currentSymbol, newExpiration, newStrike });
  }

  async rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> {
    return this.rollOption({ currentSymbol, newExpiration, newStrike });
  }

  async exerciseOption(symbol: string, quantity: number): Promise<boolean> {
    throw new BrokerError("Exercise must be done through Schwab website", "NOT_SUPPORTED");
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
    return { portfolioBeta: 1.0 };
  }

  async getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }> {
    const positions = await this.getPositions();
    const position = positions.find((p) => p.symbol === symbol);
    
    if (!position) {
      throw new BrokerError(`Position ${symbol} not found`, "POSITION_NOT_FOUND");
    }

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
        } catch (e) {}
      }
    }, 1000);
    return () => clearInterval(intervalId);
  }

  async subscribeToOrders(callback: (order: Order) => void): Promise<() => void> {
    const intervalId = setInterval(async () => {
      try {
        const orders = await this.getOrders();
        orders.forEach(callback);
      } catch (e) {}
    }, 5000);
    return () => clearInterval(intervalId);
  }

  async subscribeToPositions(callback: (position: Position) => void): Promise<() => void> {
    const intervalId = setInterval(async () => {
      try {
        const positions = await this.getPositions();
        positions.forEach(callback);
      } catch (e) {}
    }, 5000);
    return () => clearInterval(intervalId);
  }

  private mapOrderType(type: string): string {
    const mapping: Record<string, string> = {
      market: "MARKET",
      limit: "LIMIT",
      stop: "STOP",
      stop_limit: "STOP_LIMIT",
      trailing_stop: "TRAILING_STOP",
    };
    return mapping[type] || "MARKET";
  }

  private mapTimeInForce(tif: string): string {
    const mapping: Record<string, string> = {
      day: "DAY",
      gtc: "GOOD_TILL_CANCEL",
      ioc: "IMMEDIATE_OR_CANCEL",
      fok: "FILL_OR_KILL",
    };
    return mapping[tif] || "DAY";
  }

  private mapAssetClass(assetType: string): "equity" | "option" | "crypto" | "future" | "forex" {
    const mapping: Record<string, "equity" | "option" | "crypto" | "future" | "forex"> = {
      EQUITY: "equity",
      OPTION: "option",
      FUTURE: "future",
      FOREX: "forex",
    };
    return mapping[assetType] || "equity";
  }

  private mapOptionAction(action: string): string {
    const mapping: Record<string, string> = {
      buy_to_open: "BUY_TO_OPEN",
      buy_to_close: "BUY_TO_CLOSE",
      sell_to_open: "SELL_TO_OPEN",
      sell_to_close: "SELL_TO_CLOSE",
    };
    return mapping[action] || "BUY_TO_OPEN";
  }

  private mapStrategy(strategy: string): string {
    const mapping: Record<string, string> = {
      vertical_spread: "VERTICAL",
      iron_condor: "IRON_CONDOR",
      straddle: "STRADDLE",
      strangle: "STRANGLE",
      butterfly: "BUTTERFLY",
      iron_butterfly: "IRON_BUTTERFLY",
      calendar_spread: "CALENDAR",
      diagonal_spread: "DIAGONAL",
    };
    return mapping[strategy] || "NONE";
  }

  private mapOrder(o: any): Order {
    return {
      orderId: o.orderId?.toString(),
      symbol: o.orderLegCollection?.[0]?.instrument?.symbol || "",
      side: o.orderLegCollection?.[0]?.instruction?.toLowerCase().includes("buy") ? "buy" : "sell",
      type: this.reverseMapOrderType(o.orderType),
      quantity: o.quantity || o.orderLegCollection?.[0]?.quantity || 0,
      filledQuantity: o.filledQuantity || 0,
      price: o.price,
      stopPrice: o.stopPrice,
      timeInForce: o.duration?.toLowerCase() || "day",
      status: this.mapOrderStatus(o.status),
      assetClass: this.mapAssetClass(o.orderLegCollection?.[0]?.instrument?.assetType),
      createdAt: new Date(o.enteredTime || Date.now()),
      updatedAt: new Date(),
    };
  }

  private reverseMapOrderType(type: string): "market" | "limit" | "stop" | "stop_limit" | "trailing_stop" {
    const mapping: Record<string, "market" | "limit" | "stop" | "stop_limit" | "trailing_stop"> = {
      MARKET: "market",
      LIMIT: "limit",
      STOP: "stop",
      STOP_LIMIT: "stop_limit",
      TRAILING_STOP: "trailing_stop",
    };
    return mapping[type] || "market";
  }

  private mapOrderStatus(status: string): "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired" {
    const mapping: Record<string, "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired"> = {
      AWAITING_PARENT_ORDER: "pending",
      AWAITING_CONDITION: "pending",
      WORKING: "open",
      PENDING_ACTIVATION: "pending",
      QUEUED: "pending",
      FILLED: "filled",
      CANCELED: "cancelled",
      REJECTED: "rejected",
      EXPIRED: "expired",
    };
    return mapping[status] || "pending";
  }

  private extractOrderIdFromLocation(response: any): string {
    return response?.orderId?.toString() || `${Date.now()}`;
  }
}

export function createSchwabBroker(): SchwabBroker {
  return new SchwabBroker();
}
