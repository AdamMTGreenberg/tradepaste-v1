import { z } from 'zod';

export const CEX_VENUES = ['binance', 'kraken', 'coinbase'] as const;
export type CexVenue = typeof CEX_VENUES[number];

export const CexOrderSchema = z.object({
  venue: z.enum(CEX_VENUES),
  symbol: z.string().min(1),
  side: z.enum(['buy', 'sell']),
  type: z.enum(['market', 'limit']),
  quantity: z.number().positive(),
  price: z.number().positive().optional(),
  timeInForce: z.enum(['GTC', 'IOC', 'FOK']).optional(),
});

export type CexOrder = z.infer<typeof CexOrderSchema>;

export interface CexOrderResult {
  success: boolean;
  orderId?: string;
  venue: CexVenue;
  filledQty?: number;
  avgPrice?: number;
  status: 'new' | 'filled' | 'partially_filled' | 'cancelled' | 'rejected' | 'stubbed';
  error?: string;
  stub?: boolean;
  rawResponse?: unknown;
}

export interface CexCredentials {
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
}

export interface CexVenueConfig {
  name: CexVenue;
  displayName: string;
  supportsSpot: boolean;
  supportsPerps: boolean;
  perpsBlockedRegions: string[];
  oauthSupported: boolean;
  apiKeySupported: boolean;
  baseUrl: string;
  testnetUrl?: string;
}

export const CEX_VENUE_CONFIG: Record<CexVenue, CexVenueConfig> = {
  binance: {
    name: 'binance',
    displayName: 'Binance',
    supportsSpot: true,
    supportsPerps: true,
    perpsBlockedRegions: ['US'],
    oauthSupported: false,
    apiKeySupported: true,
    baseUrl: 'https://api.binance.com',
    testnetUrl: 'https://testnet.binance.vision',
  },
  kraken: {
    name: 'kraken',
    displayName: 'Kraken',
    supportsSpot: true,
    supportsPerps: true,
    perpsBlockedRegions: ['US'],
    oauthSupported: true,
    apiKeySupported: true,
    baseUrl: 'https://api.kraken.com',
  },
  coinbase: {
    name: 'coinbase',
    displayName: 'Coinbase',
    supportsSpot: true,
    supportsPerps: false,
    perpsBlockedRegions: [],
    oauthSupported: true,
    apiKeySupported: true,
    baseUrl: 'https://api.coinbase.com',
  },
};

export function isCexVenue(venue: string): venue is CexVenue {
  return CEX_VENUES.includes(venue.toLowerCase() as CexVenue);
}

export function normalizeInstrumentId(venue: CexVenue, instrumentId: string): string {
  const normalized = instrumentId.replace('/', '').toUpperCase();
  switch (venue) {
    case 'binance':
      return normalized;
    case 'kraken':
      return normalized.replace('BTC', 'XBT');
    case 'coinbase':
      return instrumentId.replace('/', '-').toUpperCase();
    default:
      return normalized;
  }
}

export async function submitCexOrder(
  order: CexOrder,
  credentials: CexCredentials | null
): Promise<CexOrderResult> {
  if (!credentials) {
    return {
      success: true,
      orderId: `STUB-${order.venue.toUpperCase()}-${Date.now()}`,
      venue: order.venue,
      status: 'stubbed',
      stub: true,
    };
  }

  switch (order.venue) {
    case 'binance':
      return submitBinanceOrder(order, credentials);
    case 'kraken':
      return submitKrakenOrder(order, credentials);
    case 'coinbase':
      return submitCoinbaseOrder(order, credentials);
    default:
      return {
        success: false,
        venue: order.venue,
        status: 'rejected',
        error: `Unknown CEX venue: ${order.venue}`,
      };
  }
}

async function submitBinanceOrder(
  order: CexOrder,
  _credentials: CexCredentials
): Promise<CexOrderResult> {
  console.log(`[Binance Stub] Would submit ${order.side} ${order.type} order for ${order.quantity} ${order.symbol}`);
  return {
    success: true,
    orderId: `BN-STUB-${Date.now()}`,
    venue: 'binance',
    filledQty: order.quantity,
    avgPrice: order.price || 0,
    status: 'stubbed',
    stub: true,
  };
}

async function submitKrakenOrder(
  order: CexOrder,
  _credentials: CexCredentials
): Promise<CexOrderResult> {
  console.log(`[Kraken Stub] Would submit ${order.side} ${order.type} order for ${order.quantity} ${order.symbol}`);
  return {
    success: true,
    orderId: `KR-STUB-${Date.now()}`,
    venue: 'kraken',
    filledQty: order.quantity,
    avgPrice: order.price || 0,
    status: 'stubbed',
    stub: true,
  };
}

async function submitCoinbaseOrder(
  order: CexOrder,
  _credentials: CexCredentials
): Promise<CexOrderResult> {
  console.log(`[Coinbase Stub] Would submit ${order.side} ${order.type} order for ${order.quantity} ${order.symbol}`);
  return {
    success: true,
    orderId: `CB-STUB-${Date.now()}`,
    venue: 'coinbase',
    filledQty: order.quantity,
    avgPrice: order.price || 0,
    status: 'stubbed',
    stub: true,
  };
}

export async function getCexBalance(
  venue: CexVenue,
  _credentials: CexCredentials | null
): Promise<{ asset: string; free: number; locked: number }[]> {
  console.log(`[${venue} Stub] Would fetch balances`);
  return [
    { asset: 'USDT', free: 10000, locked: 0 },
    { asset: 'BTC', free: 0.5, locked: 0 },
    { asset: 'ETH', free: 5, locked: 0 },
  ];
}

export async function getCexOrderStatus(
  venue: CexVenue,
  orderId: string,
  _credentials: CexCredentials | null
): Promise<CexOrderResult> {
  console.log(`[${venue} Stub] Would check status for order ${orderId}`);
  return {
    success: true,
    orderId,
    venue,
    status: 'stubbed',
    stub: true,
  };
}

export function getCexExplorerUrl(venue: CexVenue, orderId: string): string | null {
  switch (venue) {
    case 'binance':
      return `https://www.binance.com/en/trade/orders`;
    case 'kraken':
      return `https://www.kraken.com/u/trade`;
    case 'coinbase':
      return `https://www.coinbase.com/orders`;
    default:
      return null;
  }
}

export function validateRegionAccess(
  venue: CexVenue,
  region: string,
  intentType: 'spot' | 'perp'
): { allowed: boolean; reason?: string } {
  const config = CEX_VENUE_CONFIG[venue];
  
  if (intentType === 'perp' && !config.supportsPerps) {
    return { 
      allowed: false, 
      reason: `${config.displayName} does not support perpetual contracts` 
    };
  }
  
  if (intentType === 'perp' && config.perpsBlockedRegions.includes(region.toUpperCase())) {
    return { 
      allowed: false, 
      reason: `Perpetual contracts are not available for ${region} users on ${config.displayName}` 
    };
  }
  
  return { allowed: true };
}

export const CexQuoteRequestSchema = z.object({
  venue: z.enum(CEX_VENUES),
  symbol: z.string().min(1),
  side: z.enum(['buy', 'sell']),
  quantity: z.number().positive(),
});

export type CexQuoteRequest = z.infer<typeof CexQuoteRequestSchema>;

export interface CexQuote {
  venue: CexVenue;
  symbol: string;
  side: 'buy' | 'sell';
  price: number;
  quantity: number;
  estimatedFee: number;
  feeCurrency: string;
  expiresAt: number;
  stub: boolean;
}

export async function getCexQuote(request: CexQuoteRequest): Promise<CexQuote> {
  const mockPrices: Record<string, number> = {
    'BTCUSDT': 45000,
    'ETHUSDT': 2800,
    'SOLUSDT': 120,
    'BTC-USD': 45000,
    'ETH-USD': 2800,
    'SOL-USD': 120,
  };

  const normalizedSymbol = normalizeInstrumentId(request.venue, request.symbol);
  const basePrice = mockPrices[normalizedSymbol] || mockPrices[request.symbol] || 100;
  
  const spreadBps = request.side === 'buy' ? 10 : -10;
  const price = basePrice * (1 + spreadBps / 10000);
  
  const feeRates: Record<CexVenue, number> = {
    binance: 0.001,
    kraken: 0.0016,
    coinbase: 0.005,
  };
  
  const feeRate = feeRates[request.venue];
  const estimatedFee = request.quantity * price * feeRate;

  return {
    venue: request.venue,
    symbol: request.symbol,
    side: request.side,
    price,
    quantity: request.quantity,
    estimatedFee,
    feeCurrency: 'USD',
    expiresAt: Date.now() + 30000,
    stub: true,
  };
}
