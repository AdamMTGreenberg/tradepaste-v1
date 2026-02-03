"""
Jupiter DEX Integration (Solana)

This is the primary DEX execution path for V1.
Jupiter v6 Swap API for Solana token swaps.

Supported wallets: Phantom, Solflare
"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
import httpx


@dataclass
class JupiterQuote:
    """Quote from Jupiter API"""
    input_mint: str
    output_mint: str
    in_amount: int  # In lamports/smallest unit
    out_amount: int
    slippage_bps: int
    price_impact_pct: float
    route_plan: list
    other_amount_threshold: int  # Minimum received after slippage


@dataclass
class JupiterSwapTransaction:
    """Unsigned swap transaction from Jupiter"""
    swap_transaction: str  # Base64 encoded transaction
    last_valid_block_height: int
    prioritization_fee_lamports: int


class JupiterSwap:
    """
    Jupiter v6 Swap API integration for Solana.
    
    Flow:
    1. get_quote() - Fetch best route and pricing
    2. get_swap_transaction() - Build unsigned transaction
    3. (Frontend) Wallet signs the transaction
    4. (Frontend) Submit to Solana RPC
    5. Return tx hash + explorer link
    """
    
    BASE_URL = "https://quote-api.jup.ag/v6"
    
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)
    
    async def get_quote(
        self,
        input_mint: str,
        output_mint: str,
        amount: int,
        slippage_bps: int = 50,  # 0.5% default
    ) -> JupiterQuote:
        """
        Get a quote for a swap.
        
        Args:
            input_mint: Token mint address to sell
            output_mint: Token mint address to buy
            amount: Amount in smallest unit (lamports for SOL, etc.)
            slippage_bps: Slippage tolerance in basis points (50 = 0.5%)
        
        Returns:
            JupiterQuote with route and pricing info
        """
        params = {
            "inputMint": input_mint,
            "outputMint": output_mint,
            "amount": str(amount),
            "slippageBps": slippage_bps,
            "onlyDirectRoutes": False,
            "asLegacyTransaction": False,
        }
        
        response = await self.client.get(f"{self.BASE_URL}/quote", params=params)
        response.raise_for_status()
        data = response.json()
        
        return JupiterQuote(
            input_mint=data["inputMint"],
            output_mint=data["outputMint"],
            in_amount=int(data["inAmount"]),
            out_amount=int(data["outAmount"]),
            slippage_bps=data["slippageBps"],
            price_impact_pct=float(data.get("priceImpactPct", 0)),
            route_plan=data.get("routePlan", []),
            other_amount_threshold=int(data.get("otherAmountThreshold", data["outAmount"])),
        )
    
    async def get_swap_transaction(
        self,
        quote: JupiterQuote,
        user_public_key: str,
        wrap_unwrap_sol: bool = True,
        compute_unit_price_micro_lamports: Optional[int] = None,
    ) -> JupiterSwapTransaction:
        """
        Build an unsigned swap transaction.
        
        Args:
            quote: Quote from get_quote()
            user_public_key: User's wallet public key
            wrap_unwrap_sol: Auto wrap/unwrap SOL
            compute_unit_price_micro_lamports: Priority fee
        
        Returns:
            JupiterSwapTransaction with unsigned tx for wallet signing
        """
        payload = {
            "quoteResponse": {
                "inputMint": quote.input_mint,
                "outputMint": quote.output_mint,
                "inAmount": str(quote.in_amount),
                "outAmount": str(quote.out_amount),
                "slippageBps": quote.slippage_bps,
                "otherAmountThreshold": str(quote.other_amount_threshold),
                "routePlan": quote.route_plan,
            },
            "userPublicKey": user_public_key,
            "wrapAndUnwrapSol": wrap_unwrap_sol,
            "asLegacyTransaction": False,
        }
        
        if compute_unit_price_micro_lamports:
            payload["computeUnitPriceMicroLamports"] = compute_unit_price_micro_lamports
        
        response = await self.client.post(f"{self.BASE_URL}/swap", json=payload)
        response.raise_for_status()
        data = response.json()
        
        return JupiterSwapTransaction(
            swap_transaction=data["swapTransaction"],
            last_valid_block_height=data.get("lastValidBlockHeight", 0),
            prioritization_fee_lamports=data.get("prioritizationFeeLamports", 0),
        )
    
    def get_explorer_link(self, tx_hash: str) -> str:
        """Get Solscan explorer link for a transaction"""
        return f"https://solscan.io/tx/{tx_hash}"
    
    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()


# Common Solana token mints
SOLANA_TOKENS = {
    "SOL": "So11111111111111111111111111111111111111112",
    "USDC": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "USDT": "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    "BONK": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    "WIF": "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    "JUP": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
}
