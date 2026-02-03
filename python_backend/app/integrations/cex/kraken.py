"""
Kraken Integration (Stubbed)

CEX execution for Kraken Spot.
OAuth preferred.
"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
from enum import Enum


class KrakenOrderType(str, Enum):
    MARKET = "market"
    LIMIT = "limit"


class KrakenOrderSide(str, Enum):
    BUY = "buy"
    SELL = "sell"


@dataclass
class KrakenOrder:
    """Kraken order response"""
    order_id: str
    pair: str
    side: KrakenOrderSide
    order_type: KrakenOrderType
    status: str
    price: Optional[Decimal]
    volume: Decimal
    executed_volume: Decimal
    created_at: str


class KrakenSpot:
    """
    Kraken Spot API integration.
    
    STUBBED for V1 - will be implemented when credentials are configured.
    
    Features:
    - Market and Limit orders
    - Order status tracking
    - Account balance queries
    """
    
    BASE_URL = "https://api.kraken.com"
    
    def __init__(self, api_key: Optional[str] = None, api_secret: Optional[str] = None):
        self.api_key = api_key
        self.api_secret = api_secret
        self._is_stubbed = api_key is None
    
    @property
    def is_stubbed(self) -> bool:
        return self._is_stubbed
    
    async def place_order(
        self,
        pair: str,
        side: KrakenOrderSide,
        order_type: KrakenOrderType,
        volume: Decimal,
        price: Optional[Decimal] = None,
    ) -> KrakenOrder:
        """
        Place a spot order.
        
        STUBBED - Returns simulated order response.
        """
        if self._is_stubbed:
            return KrakenOrder(
                order_id=f"STUB_KRAKEN_{pair}_{side.value}",
                pair=pair,
                side=side,
                order_type=order_type,
                status="closed",  # Kraken uses "closed" for filled
                price=price,
                volume=volume,
                executed_volume=volume,
                created_at="2024-01-01T00:00:00Z",
            )
        
        raise NotImplementedError("Real Kraken API not yet implemented")
    
    async def get_order(self, order_id: str) -> KrakenOrder:
        """Get order status"""
        if self._is_stubbed:
            return KrakenOrder(
                order_id=order_id,
                pair="XXBTZUSD",
                side=KrakenOrderSide.BUY,
                order_type=KrakenOrderType.MARKET,
                status="closed",
                price=None,
                volume=Decimal("1"),
                executed_volume=Decimal("1"),
                created_at="2024-01-01T00:00:00Z",
            )
        
        raise NotImplementedError("Real Kraken API not yet implemented")
    
    async def get_balance(self, asset: str) -> Decimal:
        """Get balance for an asset"""
        if self._is_stubbed:
            return Decimal("1000.00")
        
        raise NotImplementedError("Real Kraken API not yet implemented")
