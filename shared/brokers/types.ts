import { z } from "zod";

export type AssetClass = "equity" | "option" | "crypto" | "future" | "forex";
export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop" | "stop_limit" | "trailing_stop";
export type TimeInForce = "day" | "gtc" | "ioc" | "fok" | "opg" | "cls" | "gtd";
export type OptionType = "call" | "put";
export type OptionAction = "buy_to_open" | "buy_to_close" | "sell_to_open" | "sell_to_close";
export type OrderStatus = "pending" | "open" | "partially_filled" | "filled" | "cancelled" | "rejected" | "expired";
export type PositionSide = "long" | "short";
export type Environment = "paper" | "live";

export interface BrokerCredentials {
  accessToken?: string;
  refreshToken?: string;
  apiKey?: string;
  apiSecret?: string;
  accountId?: string;
  deviceId?: string;
  tradePIN?: string;
  expiresAt?: Date;
  environment: Environment;
}

export interface BrokerConfig {
  name: string;
  displayName: string;
  supportsEquities: boolean;
  supportsOptions: boolean;
  supportsCrypto: boolean;
  supportsFutures: boolean;
  supportsForex: boolean;
  supportsPaperTrading: boolean;
  hasOfficialAPI: boolean;
  rateLimit: {
    requestsPerMinute: number;
    requestsPerSecond?: number;
  };
  authType: "oauth" | "api_key" | "session" | "none";
  baseUrls: {
    paper: string;
    live: string;
    auth?: string;
    crypto?: string;
  };
}

export interface Quote {
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  volume: number;
  timestamp: Date;
  bidSize?: number;
  askSize?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  change?: number;
  changePercent?: number;
}

export interface OptionQuote extends Quote {
  underlyingSymbol: string;
  strike: number;
  expiration: Date;
  optionType: OptionType;
  impliedVolatility?: number;
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  rho?: number;
  openInterest?: number;
}

export interface Position {
  symbol: string;
  quantity: number;
  side: PositionSide;
  averageEntryPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  assetClass: AssetClass;
  costBasis: number;
}

export interface OptionPosition extends Position {
  underlyingSymbol: string;
  strike: number;
  expiration: Date;
  optionType: OptionType;
  contractMultiplier: number;
}

export interface Account {
  accountId: string;
  accountType: string;
  buyingPower: number;
  cash: number;
  portfolioValue: number;
  equity: number;
  marginEnabled: boolean;
  optionsLevel?: number;
  patternDayTrader: boolean;
  dayTradeCount?: number;
  dayTradeBuyingPower?: number;
}

export interface Order {
  orderId: string;
  clientOrderId?: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  filledQuantity: number;
  price?: number;
  stopPrice?: number;
  trailPercent?: number;
  trailAmount?: number;
  timeInForce: TimeInForce;
  status: OrderStatus;
  assetClass: AssetClass;
  createdAt: Date;
  updatedAt: Date;
  filledAt?: Date;
  averageFillPrice?: number;
  commission?: number;
  fees?: number;
}

export interface OptionOrder extends Order {
  underlyingSymbol: string;
  strike: number;
  expiration: Date;
  optionType: OptionType;
  action: OptionAction;
  contractMultiplier: number;
}

export interface OptionLeg {
  symbol: string;
  action: OptionAction;
  quantity: number;
  strike: number;
  expiration: Date;
  optionType: OptionType;
  price?: number;
}

export interface MultiLegOrder {
  orderId: string;
  clientOrderId?: string;
  underlyingSymbol: string;
  legs: OptionLeg[];
  strategy: OptionStrategy;
  type: OrderType;
  netPrice?: number;
  netDebit?: number;
  netCredit?: number;
  timeInForce: TimeInForce;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type OptionStrategy =
  | "single"
  | "covered_call"
  | "cash_secured_put"
  | "vertical_spread"
  | "horizontal_spread"
  | "diagonal_spread"
  | "straddle"
  | "strangle"
  | "iron_condor"
  | "iron_butterfly"
  | "butterfly"
  | "collar"
  | "calendar_spread"
  | "ratio_spread"
  | "back_spread"
  | "custom";

export interface BracketOrder {
  entryOrder: Order;
  takeProfitOrder?: Order;
  stopLossOrder?: Order;
}

export interface OCOOrder {
  orderId: string;
  primaryOrder: Order;
  secondaryOrder: Order;
}

export interface OptionChain {
  underlyingSymbol: string;
  underlyingPrice: number;
  expirations: Date[];
  strikes: number[];
  options: OptionQuote[];
}

export interface MarginRequirement {
  symbol: string;
  initialMargin: number;
  maintenanceMargin: number;
  buyingPowerEffect: number;
}

export interface RiskMetrics {
  portfolioBeta: number;
  portfolioDelta?: number;
  portfolioGamma?: number;
  portfolioTheta?: number;
  portfolioVega?: number;
  maxDrawdown?: number;
  sharpeRatio?: number;
  valueAtRisk?: number;
}

export interface Dividend {
  symbol: string;
  exDate: Date;
  payDate: Date;
  amount: number;
  frequency: string;
}

export interface CorporateAction {
  symbol: string;
  type: "split" | "reverse_split" | "merger" | "spinoff" | "dividend";
  exDate: Date;
  details: Record<string, unknown>;
}

export interface OrderRequest {
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  price?: number;
  stopPrice?: number;
  trailPercent?: number;
  trailAmount?: number;
  timeInForce: TimeInForce;
  clientOrderId?: string;
  extendedHours?: boolean;
}

export interface OptionOrderRequest {
  symbol: string;
  underlyingSymbol: string;
  strike: number;
  expiration: Date;
  optionType: OptionType;
  action: OptionAction;
  type: OrderType;
  quantity: number;
  price?: number;
  timeInForce: TimeInForce;
  clientOrderId?: string;
}

export interface MultiLegOrderRequest {
  underlyingSymbol: string;
  legs: OptionLeg[];
  strategy: OptionStrategy;
  type: OrderType;
  netPrice?: number;
  timeInForce: TimeInForce;
  clientOrderId?: string;
}

export interface BracketOrderRequest {
  entry: OrderRequest;
  takeProfit?: {
    price: number;
    type?: "limit";
  };
  stopLoss?: {
    price?: number;
    stopPrice?: number;
    trailPercent?: number;
    trailAmount?: number;
    type: "stop" | "stop_limit" | "trailing_stop";
  };
}

export interface PositionCloseRequest {
  symbol: string;
  quantity?: number;
  percentage?: number;
  type?: OrderType;
  price?: number;
}

export interface RollOptionRequest {
  currentSymbol: string;
  newExpiration: Date;
  newStrike?: number;
  netCredit?: number;
  netDebit?: number;
}

export const orderRequestSchema = z.object({
  symbol: z.string(),
  side: z.enum(["buy", "sell"]),
  type: z.enum(["market", "limit", "stop", "stop_limit", "trailing_stop"]),
  quantity: z.number().positive(),
  price: z.number().optional(),
  stopPrice: z.number().optional(),
  trailPercent: z.number().optional(),
  trailAmount: z.number().optional(),
  timeInForce: z.enum(["day", "gtc", "ioc", "fok", "opg", "cls", "gtd"]),
  clientOrderId: z.string().optional(),
  extendedHours: z.boolean().optional(),
});

export const optionOrderRequestSchema = z.object({
  symbol: z.string(),
  underlyingSymbol: z.string(),
  strike: z.number(),
  expiration: z.string().transform((s) => new Date(s)),
  optionType: z.enum(["call", "put"]),
  action: z.enum(["buy_to_open", "buy_to_close", "sell_to_open", "sell_to_close"]),
  type: z.enum(["market", "limit", "stop", "stop_limit"]),
  quantity: z.number().positive(),
  price: z.number().optional(),
  timeInForce: z.enum(["day", "gtc", "ioc", "fok"]),
  clientOrderId: z.string().optional(),
});

export class BrokerError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number,
    public brokerResponse?: unknown
  ) {
    super(message);
    this.name = "BrokerError";
  }
}

export class AuthenticationError extends BrokerError {
  constructor(message: string, brokerResponse?: unknown) {
    super(message, "AUTH_ERROR", 401, brokerResponse);
    this.name = "AuthenticationError";
  }
}

export class RateLimitError extends BrokerError {
  constructor(message: string, public retryAfter?: number) {
    super(message, "RATE_LIMIT", 429);
    this.name = "RateLimitError";
  }
}

export class InsufficientFundsError extends BrokerError {
  constructor(message: string, brokerResponse?: unknown) {
    super(message, "INSUFFICIENT_FUNDS", 400, brokerResponse);
    this.name = "InsufficientFundsError";
  }
}

export class OrderRejectedError extends BrokerError {
  constructor(message: string, public reason: string, brokerResponse?: unknown) {
    super(message, "ORDER_REJECTED", 400, brokerResponse);
    this.name = "OrderRejectedError";
  }
}
