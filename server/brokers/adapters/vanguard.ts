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
} from "../../../shared/brokers/types";
import { BaseTradingBroker } from "../../../shared/brokers/interface";

/**
 * Vanguard Broker Adapter (STUB)
 * 
 * STATUS: NOT AVAILABLE - Vanguard does not provide a public trading API.
 * 
 * Vanguard is known for:
 * - Low-cost index funds and ETFs (VTI, VOO, etc.)
 * - Retirement accounts (401k, IRA, Roth IRA)
 * - Long-term buy-and-hold investing philosophy
 * - Institutional investment management
 * 
 * API Status:
 * - NO public API for individual investors
 * - Vanguard's philosophy discourages frequent trading
 * - Institutional APIs exist for fund managers only
 * - Screen scraping is against Terms of Service
 * 
 * Alternatives:
 * 1. Manual trading via vanguard.com or Vanguard mobile app
 * 2. Buy Vanguard ETFs through other brokers (IBKR, Schwab, Fidelity)
 * 3. Use Vanguard Personal Advisor Services for managed accounts
 * 
 * This adapter exists to:
 * - Document the limitation clearly
 * - Allow the broker registry to include Vanguard for UI display
 * - Throw clear errors if someone tries to use it programmatically
 */
const NOT_SUPPORTED_MSG = "Vanguard does not provide a public trading API. Manual trading via vanguard.com is required.";

export class VanguardBroker extends BaseTradingBroker {
  readonly config: BrokerConfig = {
    name: "vanguard",
    displayName: "Vanguard",
    supportsEquities: false,
    supportsOptions: false,
    supportsCrypto: false,
    supportsFutures: false,
    supportsForex: false,
    supportsPaperTrading: false,
    hasOfficialAPI: false,
    rateLimit: { requestsPerMinute: 0 },
    authType: "none",
    baseUrls: { paper: "", live: "" },
  };

  async initialize(credentials: BrokerCredentials): Promise<void> {
    throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED");
  }

  async disconnect(): Promise<void> {}
  isConnected(): boolean { return false; }

  async getAccount(): Promise<Account> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getPositions(): Promise<Position[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOptionPositions(): Promise<OptionPosition[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOrders(status?: string): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOrder(orderId: string): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getQuote(symbol: string): Promise<Quote> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getQuotes(symbols: string[]): Promise<Quote[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOptionQuote(symbol: string): Promise<OptionQuote> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOptionChain(symbol: string, expiration?: Date): Promise<OptionChain> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeMarketOrder(symbol: string, quantity: number, side: "buy" | "sell"): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeLimitOrder(symbol: string, quantity: number, price: number, side: "buy" | "sell"): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeStopOrder(symbol: string, quantity: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeStopLimitOrder(symbol: string, quantity: number, price: number, stopPrice: number, side: "buy" | "sell"): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeTrailingStopOrder(symbol: string, quantity: number, trailPercent: number, side: "buy" | "sell"): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeOrder(request: OrderRequest): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeBracketOrder(request: BracketOrderRequest): Promise<BracketOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeOCOOrder(primary: OrderRequest, secondary: OrderRequest): Promise<OCOOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async cancelOrder(orderId: string): Promise<boolean> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async cancelAllOrders(): Promise<number> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async replaceOrder(orderId: string, request: Partial<OrderRequest>): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async buyToOpen(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async buyToClose(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async sellToOpen(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async sellToClose(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeOptionOrder(request: OptionOrderRequest): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeMultiLegOrder(request: MultiLegOrderRequest): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeVerticalSpread(underlyingSymbol: string, expiration: Date, longStrike: number, shortStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeIronCondor(underlyingSymbol: string, expiration: Date, putLongStrike: number, putShortStrike: number, callShortStrike: number, callLongStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeStraddle(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeStrangle(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number, action: "buy" | "sell", netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeIronButterfly(underlyingSymbol: string, expiration: Date, lowerStrike: number, middleStrike: number, upperStrike: number, quantity: number, netCredit?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeCalendarSpread(underlyingSymbol: string, strike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeDiagonalSpread(underlyingSymbol: string, nearStrike: number, farStrike: number, nearExpiration: Date, farExpiration: Date, optionType: "call" | "put", quantity: number, netPrice?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeCoveredCall(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<{ stockOrder: Order; optionOrder: OptionOrder }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeCashSecuredPut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number, premium?: number): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeCollar(underlyingSymbol: string, expiration: Date, putStrike: number, callStrike: number, quantity: number): Promise<{ putOrder: OptionOrder; callOrder: OptionOrder }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async placeProtectivePut(underlyingSymbol: string, expiration: Date, strike: number, quantity: number): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async closePosition(request: PositionCloseRequest): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async closeAllPositions(): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async closeOptionPosition(symbol: string, quantity?: number): Promise<OptionOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async rollOption(request: RollOptionRequest): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async rollCoveredCall(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async rollCashSecuredPut(currentSymbol: string, newExpiration: Date, newStrike?: number): Promise<MultiLegOrder> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async exerciseOption(symbol: string, quantity: number): Promise<boolean> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async handleAssignment(symbol: string): Promise<Position> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async setStopLoss(symbol: string, stopPrice: number, quantity?: number): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async setTrailingStop(symbol: string, trailPercent: number, quantity?: number): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async setTakeProfit(symbol: string, targetPrice: number, quantity?: number): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async updateStopLoss(orderId: string, newStopPrice: number): Promise<Order> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async scaleIntoPosition(symbol: string, totalQuantity: number, tranches: number, priceRange?: { min: number; max: number }): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async scaleOutOfPosition(symbol: string, percentages: number[], prices?: number[]): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async pyramidPosition(symbol: string, baseQuantity: number, levels: number, multiplier: number): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async rebalancePortfolio(targetAllocations: Map<string, number>): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async setDividendReinvestment(symbol: string, enabled: boolean): Promise<boolean> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getMarginRequirement(symbol: string, quantity: number, side: "buy" | "sell"): Promise<MarginRequirement> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOptionMarginRequirement(request: OptionOrderRequest): Promise<MarginRequirement> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async checkBuyingPower(request: OrderRequest): Promise<{ hasEnough: boolean; required: number; available: number }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getRiskMetrics(): Promise<RiskMetrics> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getPositionRisk(symbol: string): Promise<{ beta: number; delta?: number; exposure: number }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getDividends(symbol: string): Promise<Dividend[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getCorporateActions(symbol: string): Promise<CorporateAction[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async checkPatternDayTrader(): Promise<{ isPDT: boolean; dayTradeCount: number; buyingPower: number }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getLocateAvailability(symbol: string): Promise<{ available: boolean; shares: number; rate?: number }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async requestLocate(symbol: string, quantity: number): Promise<{ confirmed: boolean; locateId?: string }> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getOrderHistory(startDate: Date, endDate: Date): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getTradeHistory(startDate: Date, endDate: Date): Promise<Order[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async getAccountHistory(startDate: Date, endDate: Date): Promise<{ date: Date; value: number; cashFlow: number }[]> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async subscribeToQuotes(symbols: string[], callback: (quote: Quote) => void): Promise<() => void> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async subscribeToOrders(callback: (order: Order) => void): Promise<() => void> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
  async subscribeToPositions(callback: (position: Position) => void): Promise<() => void> { throw new BrokerError(NOT_SUPPORTED_MSG, "NOT_SUPPORTED"); }
}

export function createVanguardBroker(): VanguardBroker {
  return new VanguardBroker();
}
