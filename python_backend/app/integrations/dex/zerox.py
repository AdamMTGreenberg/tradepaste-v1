"""
0x Protocol Integration (Base/EVM)

DEX execution for Base chain via 0x Swap API.

Supported wallets: WalletConnect (mobile-first)
"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
import httpx


@dataclass
class ZeroXQuote:
    """Quote from 0x API"""
    sell_token: str
    buy_token: str
    sell_amount: str
    buy_amount: str
    price: str
    guaranteed_price: str
    estimated_gas: int
    gas_price: str
    sources: list
    allowance_target: str


@dataclass
class ZeroXSwapData:
    """Swap calldata from 0x API"""
    to: str  # Contract address
    data: str  # Calldata
    value: str  # ETH value to send
    gas: int
    gas_price: str


class ZeroXSwap:
    """
    0x Protocol integration for Base (EVM).
    
    Flow:
    1. get_quote() - Fetch best route and pricing
    2. get_swap_data() - Build calldata for transaction
    3. Check/approve token allowance if needed
    4. (Frontend) Wallet signs and sends tx
    5. Return tx hash + explorer link
    """
    
    # Base chain (chain ID 8453)
    BASE_URL = "https://base.api.0x.org"
    CHAIN_ID = 8453
    
    def __init__(self, api_key: Optional[str] = None):
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["0x-api-key"] = api_key
        self.client = httpx.AsyncClient(timeout=30.0, headers=headers)
    
    async def get_quote(
        self,
        sell_token: str,
        buy_token: str,
        sell_amount: str,
        taker_address: Optional[str] = None,
        slippage_percentage: float = 0.01,  # 1% default
    ) -> ZeroXQuote:
        """
        Get a quote for a swap.
        
        Args:
            sell_token: Token address to sell (or symbol like 'ETH')
            buy_token: Token address to buy
            sell_amount: Amount in wei (smallest unit)
            taker_address: User's wallet address
            slippage_percentage: Slippage tolerance (0.01 = 1%)
        
        Returns:
            ZeroXQuote with route and pricing info
        """
        params = {
            "sellToken": sell_token,
            "buyToken": buy_token,
            "sellAmount": sell_amount,
            "slippagePercentage": str(slippage_percentage),
        }
        
        if taker_address:
            params["takerAddress"] = taker_address
        
        response = await self.client.get(f"{self.BASE_URL}/swap/v1/quote", params=params)
        response.raise_for_status()
        data = response.json()
        
        return ZeroXQuote(
            sell_token=data["sellTokenAddress"],
            buy_token=data["buyTokenAddress"],
            sell_amount=data["sellAmount"],
            buy_amount=data["buyAmount"],
            price=data["price"],
            guaranteed_price=data.get("guaranteedPrice", data["price"]),
            estimated_gas=int(data.get("estimatedGas", 0)),
            gas_price=data.get("gasPrice", "0"),
            sources=data.get("sources", []),
            allowance_target=data.get("allowanceTarget", ""),
        )
    
    async def get_swap_data(
        self,
        sell_token: str,
        buy_token: str,
        sell_amount: str,
        taker_address: str,
        slippage_percentage: float = 0.01,
    ) -> ZeroXSwapData:
        """
        Get swap calldata for transaction.
        
        Args:
            sell_token: Token address to sell
            buy_token: Token address to buy
            sell_amount: Amount in wei
            taker_address: User's wallet address
            slippage_percentage: Slippage tolerance
        
        Returns:
            ZeroXSwapData with transaction data
        """
        params = {
            "sellToken": sell_token,
            "buyToken": buy_token,
            "sellAmount": sell_amount,
            "takerAddress": taker_address,
            "slippagePercentage": str(slippage_percentage),
        }
        
        response = await self.client.get(f"{self.BASE_URL}/swap/v1/quote", params=params)
        response.raise_for_status()
        data = response.json()
        
        return ZeroXSwapData(
            to=data["to"],
            data=data["data"],
            value=data.get("value", "0"),
            gas=int(data.get("gas", 0)),
            gas_price=data.get("gasPrice", "0"),
        )
    
    def get_explorer_link(self, tx_hash: str) -> str:
        """Get Basescan explorer link for a transaction"""
        return f"https://basescan.org/tx/{tx_hash}"
    
    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()


# Common Base chain token addresses
BASE_TOKENS = {
    "ETH": "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE",  # Native ETH
    "WETH": "0x4200000000000000000000000000000000000006",
    "USDC": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    "USDT": "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    "DAI": "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
}
