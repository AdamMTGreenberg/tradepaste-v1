"""
Coinbase Advanced Trade Integration (Stubbed)

CEX execution via Coinbase Advanced Trade API.
OAuth required.
"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
from enum import Enum


class CoinbaseOrderSide(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


class CoinbaseOrderType(str, Enum):
    MARKET = "MARKET"
    LIMIT = "LIMIT"


@dataclass
class CoinbaseOrder:
    """Coinbase order response"""
    order_id: str
    product_id: str
    side: CoinbaseOrderSide
    order_type: CoinbaseOrderType
    status: str
    price: Optional[Decimal]
    size: Decimal
    filled_size: Decimal
    created_at: str


class CoinbaseAdvanced:
    """
    Coinbase Advanced Trade API integration.
    
    STUBBED for V1 - will be implemented when credentials are configured.
    
    Features:
    - Market and Limit orders
    - Order status tracking
    - Account balance queries
    
    Notes:
    - Requires OAuth (no API key support in Advanced Trade)
    - Product IDs use format "BTC-USD"
    """
    
    BASE_URL = "https://api.coinbase.com/api/v3/brokerage"
    
    def __init__(self, access_token: Optional[str] = None):
        self.access_token = access_token
        self._is_stubbed = access_token is None
    
    @property
    def is_stubbed(self) -> bool:
        return self._is_stubbed
    
    async def place_order(
        self,
        product_id: str,
        side: CoinbaseOrderSide,
        order_type: CoinbaseOrderType,
        size: Decimal,
        price: Optional[Decimal] = None,
    ) -> CoinbaseOrder:
        """
        Place a spot order.
        
        STUBBED - Returns simulated order response.
        """
        if self._is_stubbed:
            return CoinbaseOrder(
                order_id=f"STUB_COINBASE_{product_id}_{side.value}",
                product_id=product_id,
                side=side,
                order_type=order_type,
                status="FILLED",
                price=price,
                size=size,
                filled_size=size,
                created_at="2024-01-01T00:00:00Z",
            )
        
        raise NotImplementedError("Real Coinbase API not yet implemented")
    
    async def get_order(self, order_id: str) -> CoinbaseOrder:
        """Get order status"""
        if self._is_stubbed:
            return CoinbaseOrder(
                order_id=order_id,
                product_id="BTC-USD",
                side=CoinbaseOrderSide.BUY,
                order_type=CoinbaseOrderType.MARKET,
                status="FILLED",
                price=None,
                size=Decimal("1"),
                filled_size=Decimal("1"),
                created_at="2024-01-01T00:00:00Z",
            )
        
        raise NotImplementedError("Real Coinbase API not yet implemented")
    
    async def get_balance(self, currency: str) -> Decimal:
        """Get balance for a currency"""
        if self._is_stubbed:
            return Decimal("1000.00")
        
        raise NotImplementedError("Real Coinbase API not yet implemented")
