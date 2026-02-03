// 0x API v2 Integration for Base Chain DEX Swaps
// This module handles quote fetching and transaction building for 0x swaps on Base

const ZEROX_API_BASE = 'https://api.0x.org';
const BASE_CHAIN_ID = '8453';

// Common token addresses on Base
export const BASE_TOKENS: Record<string, string> = {
  ETH: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', // Native ETH
  WETH: '0x4200000000000000000000000000000000000006',
  USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  USDbC: '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA', // Bridged USDC
  DAI: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb',
  cbETH: '0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22',
  rETH: '0xB6fe221Fe9EeF5aBa221c348bA20A1Bf5e73624c',
};

export interface ZeroxQuote {
  transaction: {
    to: string;
    data: string;
    gas: string;
    gasPrice: string;
    value: string;
  };
  buyAmount: string;
  buyToken: string;
  sellAmount: string;
  sellToken: string;
  issues?: {
    allowance?: {
      spender: string;
      amount: string;
    };
  };
  minBuyAmount?: string;
  liquidityAvailable: boolean;
  permit2?: {
    eip712: unknown;
  };
}

export interface ZeroxPrice {
  buyAmount: string;
  buyToken: string;
  sellAmount: string;
  sellToken: string;
  liquidityAvailable: boolean;
  issues?: {
    allowance?: {
      spender: string;
      amount: string;
    };
  };
}

export interface ZeroxError {
  error: string;
  message?: string;
  code?: string;
}

// Get an indicative price (no transaction data)
export async function getZeroxPrice(params: {
  sellToken: string;
  buyToken: string;
  sellAmount: string;
  taker: string;
  slippageBps?: number;
  apiKey?: string;
}): Promise<ZeroxPrice | ZeroxError> {
  const { sellToken, buyToken, sellAmount, taker, slippageBps = 100, apiKey } = params;
  
  if (!apiKey) {
    return { error: 'API_KEY_REQUIRED', message: '0x API key is required' };
  }

  const queryParams = new URLSearchParams({
    chainId: BASE_CHAIN_ID,
    sellToken,
    buyToken,
    sellAmount,
    taker,
    slippageBps: slippageBps.toString(),
  });

  try {
    const response = await fetch(`${ZEROX_API_BASE}/swap/allowance-holder/price?${queryParams.toString()}`, {
      headers: {
        '0x-api-key': apiKey,
        '0x-version': 'v2',
      },
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('[0x] Price error:', response.status, errorText);
      try {
        const errorJson = JSON.parse(errorText);
        return { error: 'PRICE_FAILED', message: errorJson.reason || errorText, code: errorJson.code };
      } catch {
        return { error: 'PRICE_FAILED', message: errorText };
      }
    }

    const price = await response.json();
    return price as ZeroxPrice;
  } catch (error) {
    console.error('[0x] Price fetch error:', error);
    return { error: 'NETWORK_ERROR', message: String(error) };
  }
}

// Get a firm quote with transaction data
export async function getZeroxQuote(params: {
  sellToken: string;
  buyToken: string;
  sellAmount: string;
  taker: string;
  slippageBps?: number;
  apiKey?: string;
}): Promise<ZeroxQuote | ZeroxError> {
  const { sellToken, buyToken, sellAmount, taker, slippageBps = 100, apiKey } = params;
  
  if (!apiKey) {
    return { error: 'API_KEY_REQUIRED', message: '0x API key is required' };
  }

  const queryParams = new URLSearchParams({
    chainId: BASE_CHAIN_ID,
    sellToken,
    buyToken,
    sellAmount,
    taker,
    slippageBps: slippageBps.toString(),
  });

  try {
    const response = await fetch(`${ZEROX_API_BASE}/swap/allowance-holder/quote?${queryParams.toString()}`, {
      headers: {
        '0x-api-key': apiKey,
        '0x-version': 'v2',
      },
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('[0x] Quote error:', response.status, errorText);
      try {
        const errorJson = JSON.parse(errorText);
        return { error: 'QUOTE_FAILED', message: errorJson.reason || errorText, code: errorJson.code };
      } catch {
        return { error: 'QUOTE_FAILED', message: errorText };
      }
    }

    const quote = await response.json();
    return quote as ZeroxQuote;
  } catch (error) {
    console.error('[0x] Quote fetch error:', error);
    return { error: 'NETWORK_ERROR', message: String(error) };
  }
}

// Helper to resolve token symbol to address
export function resolveTokenAddress(symbolOrAddress: string): string {
  const upperSymbol = symbolOrAddress.toUpperCase();
  return BASE_TOKENS[upperSymbol] || symbolOrAddress;
}

// Parse instrument ID like "ETH/USDC" to sell/buy tokens
export function parseInstrumentId(instrumentId: string): { sellToken: string; buyToken: string } | null {
  const parts = instrumentId.split('/');
  if (parts.length !== 2) return null;
  
  const sellToken = resolveTokenAddress(parts[0].trim());
  const buyToken = resolveTokenAddress(parts[1].trim());
  
  return { sellToken, buyToken };
}

// Convert decimal amount to wei (base units)
export function toWei(amount: number, decimals: number = 18): string {
  return Math.floor(amount * Math.pow(10, decimals)).toString();
}

// Get decimals for known tokens
export function getTokenDecimals(tokenAddress: string): number {
  const decimalsMap: Record<string, number> = {
    [BASE_TOKENS.ETH]: 18,
    [BASE_TOKENS.WETH]: 18,
    [BASE_TOKENS.USDC]: 6,
    [BASE_TOKENS.USDbC]: 6,
    [BASE_TOKENS.DAI]: 18,
    [BASE_TOKENS.cbETH]: 18,
    [BASE_TOKENS.rETH]: 18,
  };
  return decimalsMap[tokenAddress.toLowerCase()] || decimalsMap[tokenAddress] || 18;
}

// AllowanceHolder contract address for Base (Cancun hardfork)
export const ALLOWANCE_HOLDER_ADDRESS = '0x0000000000001fF3684f28c67538d4D072C22734';
