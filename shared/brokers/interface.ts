import {
  Account,
  BracketOrder,
  BracketOrderRequest,
  BrokerConfig,
  BrokerCredentials,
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
} from "./types";

export interface TradingBroker {
  readonly config: BrokerConfig;
  readonly credentials: BrokerCredentials | null;

  initialize(credentials: BrokerCredentials): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;

  getAccount(): Promise<Account>;
  getPositions(): Promise<Position[]>;
  getOptionPositions(): Promise<OptionPosition[]>;
  getOrders(status?: string): Promise<Order[]>;
  getOrder(orderId: string): Promise<Order>;

  getQuote(symbol: string): Promise<Quote>;
  getQuotes(symbols: string[]): Promise<Quote[]>;
  getOptionQuote(symbol: string): Promise<OptionQuote>;
  getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain>;

  placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order>;
  placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order>;
  placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order>;
  placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order>;
  placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order>;
  placeOrder(request: OrderRequest): Promise<Order>;
  placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder>;
  placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder>;
  cancelOrder(orderId: string): Promise<boolean>;
  cancelAllOrders(): Promise<number>;
  replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order>;

  buyToOpen(request: OptionOrderRequest): Promise<OptionOrder>;
  buyToClose(request: OptionOrderRequest): Promise<OptionOrder>;
  sellToOpen(request: OptionOrderRequest): Promise<OptionOrder>;
  sellToClose(request: OptionOrderRequest): Promise<OptionOrder>;
  placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder>;
  placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder>;

  placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder>;
  placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder>;
  placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder>;
  placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder>;
  placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;

  placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }>;
  placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder>;
  placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }>;
  placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder>;

  closePosition(request: PositionCloseRequest): Promise<Order>;
  closeAllPositions(): Promise<Order[]>;
  closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder>;

  rollOption(request: RollOptionRequest): Promise<MultiLegOrder>;
  rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder>;
  rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder>;

  exerciseOption(symbol: string, quantity: number): Promise<boolean>;
  handleAssignment(symbol: string): Promise<Position>;

  setStopLoss(symbol: string, stopPrice: number, quantity?: number): Promise<Order>;
  setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order>;
  setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order>;
  updateStopLoss(orderId: string, newStopPrice: number): Promise<Order>;

  scaleIntoPosition(symbol: string, totalQuantity: number, tranches: number, priceRange?: { min: number; max: number }): Promise<Order[]>;
  scaleOutOfPosition(symbol: string, percentages: number[], prices?: number[]): Promise<Order[]>;
  pyramidPosition(symbol: string, baseQuantity: number, levels: number, multiplier: number): Promise<Order[]>;

  rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]>;
  setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean>;

  getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement>;
  getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement>;
  checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }>;

  getRiskMetrics(): Promise<RiskMetrics>;
  getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }>;

  getDividends(symbol: string): Promise<Dividend[]>;
  getCorporateActions(symbol: string): Promise<CorporateAction[]>;

  checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }>;
  getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }>;
  requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }>;

  getOrderHistory(startDate: Date, endDate: Date): Promise<Order[]>;
  getTradeHistory(startDate: Date, endDate: Date): Promise<Order[]>;
  getAccountHistory(startDate: Date, endDate: Date): Promise<{ date: Date; value: number; cashFlow: number }[]>;

  subscribeToQuotes(symbols: string[], callback: (quote: Quote) => void): Promise<() => void>;
  subscribeToOrders(callback: (order: Order) => void): Promise<() => void>;
  subscribeToPositions(callback: (position: Position) => void): Promise<() => void>;
}

export abstract class BaseTradingBroker implements TradingBroker {
  abstract readonly config: BrokerConfig;
  protected _credentials: BrokerCredentials | null = null;

  get credentials(): BrokerCredentials | null {
    return this._credentials;
  }

  abstract initialize(credentials: BrokerCredentials): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract isConnected(): boolean;

  abstract getAccount(): Promise<Account>;
  abstract getPositions(): Promise<Position[]>;
  abstract getOptionPositions(): Promise<OptionPosition[]>;
  abstract getOrders(status?: string): Promise<Order[]>;
  abstract getOrder(orderId: string): Promise<Order>;

  abstract getQuote(symbol: string): Promise<Quote>;
  abstract getQuotes(symbols: string[]): Promise<Quote[]>;
  abstract getOptionQuote(symbol: string): Promise<OptionQuote>;
  abstract getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain>;

  abstract placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order>;
  abstract placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order>;
  abstract placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order>;
  abstract placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order>;
  abstract placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order>;
  abstract placeOrder(request: OrderRequest): Promise<Order>;
  abstract placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder>;
  abstract placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder>;
  abstract cancelOrder(orderId: string): Promise<boolean>;
  abstract cancelAllOrders(): Promise<number>;
  abstract replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order>;

  abstract buyToOpen(request: OptionOrderRequest): Promise<OptionOrder>;
  abstract buyToClose(request: OptionOrderRequest): Promise<OptionOrder>;
  abstract sellToOpen(request: OptionOrderRequest): Promise<OptionOrder>;
  abstract sellToClose(request: OptionOrderRequest): Promise<OptionOrder>;
  abstract placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder>;
  abstract placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder>;

  abstract placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  abstract placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder>;
  abstract placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder>;
  abstract placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder>;
  abstract placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  abstract placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder>;
  abstract placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;
  abstract placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder>;

  abstract placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }>;
  abstract placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder>;
  abstract placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }>;
  abstract placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder>;

  abstract closePosition(request: PositionCloseRequest): Promise<Order>;
  abstract closeAllPositions(): Promise<Order[]>;
  abstract closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder>;

  abstract rollOption(request: RollOptionRequest): Promise<MultiLegOrder>;
  abstract rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder>;
  abstract rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder>;

  abstract exerciseOption(symbol: string, quantity: number): Promise<boolean>;
  abstract handleAssignment(symbol: string): Promise<Position>;

  abstract setStopLoss(symbol: string, stopPrice: number, quantity?: number): Promise<Order>;
  abstract setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order>;
  abstract setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order>;
  abstract updateStopLoss(orderId: string, newStopPrice: number): Promise<Order>;

  abstract scaleIntoPosition(symbol: string, totalQuantity: number, tranches: number, priceRange?: { min: number; max: number }): Promise<Order[]>;
  abstract scaleOutOfPosition(symbol: string, percentages: number[], prices?: number[]): Promise<Order[]>;
  abstract pyramidPosition(symbol: string, baseQuantity: number, levels: number, multiplier: number): Promise<Order[]>;

  abstract rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]>;
  abstract setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean>;

  abstract getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement>;
  abstract getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement>;
  abstract checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }>;

  abstract getRiskMetrics(): Promise<RiskMetrics>;
  abstract getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }>;

  abstract getDividends(symbol: string): Promise<Dividend[]>;
  abstract getCorporateActions(symbol: string): Promise<CorporateAction[]>;

  abstract checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }>;
  abstract getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }>;
  abstract requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }>;

  abstract getOrderHistory(startDate: Date, endDate: Date): Promise<Order[]>;
  abstract getTradeHistory(startDate: Date, endDate: Date): Promise<Order[]>;
  abstract getAccountHistory(startDate: Date, endDate: Date): Promise<{ date: Date; value: number; cashFlow: number }[]>;

  abstract subscribeToQuotes(symbols: string[], callback: (quote: Quote) => void): Promise<() => void>;
  abstract subscribeToOrders(callback: (order: Order) => void): Promise<() => void>;
  abstract subscribeToPositions(callback: (position: Position) => void): Promise<() => void>;

  protected generateClientOrderId(): string {
    return `${this.config.name}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  protected formatOSISymbol(underlying: string, expiration: Date, optionType: "call" | "put", strike: number): string {
    const exp = expiration.toISOString().slice(2, 10).replace(/-/g, "");
    const type = optionType === "call" ? "C" : "P";
    const strikeStr = (strike * 1000).toFixed(0).padStart(8, "0");
    return `${underlying.padEnd(6, " ")}${exp}${type}${strikeStr}`;
  }

  protected parseOSISymbol(osiSymbol: string): { underlying: string; expiration: Date; optionType: "call" | "put"; strike: number } {
    const underlying = osiSymbol.slice(0, 6).trim();
    const expStr = osiSymbol.slice(6, 12);
    const optionType = osiSymbol[12] === "C" ? "call" : "put";
    const strike = parseInt(osiSymbol.slice(13, 21)) / 1000;
    const expiration = new Date(`20${expStr.slice(0, 2)}-${expStr.slice(2, 4)}-${expStr.slice(4, 6)}`);
    return { underlying, expiration, optionType, strike };
  }
}
