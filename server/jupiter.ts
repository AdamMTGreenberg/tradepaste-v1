// Jupiter v6 API Integration for Solana DEX Swaps
// This module handles quote fetching and transaction building for Jupiter swaps

const JUPITER_API_BASE = 'https://quote-api.jup.ag/v6';

// Common token mints on Solana
export const SOLANA_TOKENS: Record<string, string> = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  BONK: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  JTO: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  WIF: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  PYTH: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
};

export interface JupiterQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: 'ExactIn' | 'ExactOut';
  slippageBps: number;
  platformFee?: {
    amount: string;
    feeBps: number;
  };
  priceImpactPct: string;
  routePlan: Array<{
    swapInfo: {
      ammKey: string;
      label: string;
      inputMint: string;
      outputMint: string;
      inAmount: string;
      outAmount: string;
      feeAmount: string;
      feeMint: string;
    };
    percent: number;
  }>;
  contextSlot: number;
  timeTaken: number;
}

export interface JupiterSwapResponse {
  swapTransaction: string; // Base64 encoded versioned transaction
  lastValidBlockHeight: number;
  prioritizationFeeLamports: number;
}

export interface JupiterError {
  error: string;
  message?: string;
}

export async function getJupiterQuote(params: {
  inputMint: string;
  outputMint: string;
  amount: string; // Amount in base units (lamports for SOL, etc.)
  slippageBps?: number;
  swapMode?: 'ExactIn' | 'ExactOut';
}): Promise<JupiterQuote | JupiterError> {
  const { inputMint, outputMint, amount, slippageBps = 50, swapMode = 'ExactIn' } = params;
  
  const queryParams = new URLSearchParams({
    inputMint,
    outputMint,
    amount,
    slippageBps: slippageBps.toString(),
    swapMode,
  });

  try {
    const response = await fetch(`${JUPITER_API_BASE}/quote?${queryParams.toString()}`);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Jupiter] Quote error:', response.status, errorText);
      return { error: 'QUOTE_FAILED', message: errorText };
    }

    const quote = await response.json();
    return quote as JupiterQuote;
  } catch (error) {
    console.error('[Jupiter] Quote fetch error:', error);
    return { error: 'NETWORK_ERROR', message: String(error) };
  }
}

export async function buildJupiterSwapTransaction(params: {
  userPublicKey: string;
  quoteResponse: JupiterQuote | Record<string, unknown>;
  wrapAndUnwrapSol?: boolean;
  dynamicComputeUnitLimit?: boolean;
  prioritizationFeeLamports?: number;
}): Promise<JupiterSwapResponse | JupiterError> {
  const {
    userPublicKey,
    quoteResponse,
    wrapAndUnwrapSol = true,
    dynamicComputeUnitLimit = true,
    prioritizationFeeLamports = 10000, // 0.00001 SOL default priority fee
  } = params;

  try {
    const response = await fetch(`${JUPITER_API_BASE}/swap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userPublicKey,
        quoteResponse,
        wrapAndUnwrapSol,
        dynamicComputeUnitLimit,
        prioritizationFeeLamports: {
          jitoTipLamports: prioritizationFeeLamports,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Jupiter] Swap transaction build error:', response.status, errorText);
      return { error: 'SWAP_BUILD_FAILED', message: errorText };
    }

    const swapResponse = await response.json();
    return swapResponse as JupiterSwapResponse;
  } catch (error) {
    console.error('[Jupiter] Swap transaction build fetch error:', error);
    return { error: 'NETWORK_ERROR', message: String(error) };
  }
}

// Helper to resolve token symbol to mint address
export function resolveTokenMint(symbolOrMint: string): string {
  const upperSymbol = symbolOrMint.toUpperCase();
  return SOLANA_TOKENS[upperSymbol] || symbolOrMint;
}

// Parse instrument ID like "SOL/USDC" to input/output mints
export function parseInstrumentId(instrumentId: string): { inputMint: string; outputMint: string } | null {
  const parts = instrumentId.split('/');
  if (parts.length !== 2) return null;
  
  const inputMint = resolveTokenMint(parts[0].trim());
  const outputMint = resolveTokenMint(parts[1].trim());
  
  return { inputMint, outputMint };
}

// Convert decimal amount to base units (lamports, etc.)
// For SOL: 9 decimals, for USDC: 6 decimals
export function toBaseUnits(amount: number, decimals: number = 9): string {
  return Math.floor(amount * Math.pow(10, decimals)).toString();
}

// Get decimals for known tokens
export function getTokenDecimals(mintAddress: string): number {
  const decimalsMap: Record<string, number> = {
    [SOLANA_TOKENS.SOL]: 9,
    [SOLANA_TOKENS.USDC]: 6,
    [SOLANA_TOKENS.USDT]: 6,
    [SOLANA_TOKENS.BONK]: 5,
    [SOLANA_TOKENS.JTO]: 9,
    [SOLANA_TOKENS.WIF]: 6,
    [SOLANA_TOKENS.PYTH]: 6,
    [SOLANA_TOKENS.JUP]: 6,
  };
  return decimalsMap[mintAddress] ?? 9; // Default to 9 (SOL decimals)
}
