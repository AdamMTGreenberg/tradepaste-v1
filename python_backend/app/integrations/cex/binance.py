"""
Binance Integration (Stubbed)

CEX execution for Binance Spot.
OAuth preferred, API keys allowed.

IMPORTANT: Perps blocked for US users (region gating enforced).
"""
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
from enum import Enum


class BinanceOrderType(str, Enum):
    MARKET = "MARKET"
    LIMIT = "LIMIT"


class BinanceOrderSide(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


@dataclass
class BinanceOrder:
    """Binance order response"""
    order_id: str
    symbol: str
    side: BinanceOrderSide
    order_type: BinanceOrderType
    status: str
    price: Optional[Decimal]
    quantity: Decimal
    executed_quantity: Decimal
    created_at: str


class BinanceSpot:
    """
    Binance Spot API integration.
    
    STUBBED for V1 - will be implemented when credentials are configured.
    
    Features:
    - Market and Limit orders
    - Order status tracking
    - Account balance queries
    
    Region gating:
    - Spot: Available worldwide
    - Perps: Blocked for US users
    """
    
    BASE_URL = "https://api.binance.com"
    
    def __init__(self, api_key: Optional[str] = None, api_secret: Optional[str] = None):
        self.api_key = api_key
        self.api_secret = api_secret
        self._is_stubbed = api_key is None
    
    @property
    def is_stubbed(self) -> bool:
        return self._is_stubbed
    
    async def place_order(
        self,
        symbol: str,
        side: BinanceOrderSide,
        order_type: BinanceOrderType,
        quantity: Decimal,
        price: Optional[Decimal] = None,
    ) -> BinanceOrder:
        """
        Place a spot order.
        
        STUBBED - Returns simulated order response.
        """
        if self._is_stubbed:
            return BinanceOrder(
                order_id=f"STUB_BINANCE_{symbol}_{side.value}",
                symbol=symbol,
                side=side,
                order_type=order_type,
                status="FILLED",  # Simulate instant fill
                price=price,
                quantity=quantity,
                executed_quantity=quantity,
                created_at="2024-01-01T00:00:00Z",
            )
        
        # Real implementation would go here
        raise NotImplementedError("Real Binance API not yet implemented")
    
    async def get_order(self, symbol: str, order_id: str) -> BinanceOrder:
        """Get order status"""
        if self._is_stubbed:
            return BinanceOrder(
                order_id=order_id,
                symbol=symbol,
                side=BinanceOrderSide.BUY,
                order_type=BinanceOrderType.MARKET,
                status="FILLED",
                price=None,
                quantity=Decimal("1"),
                executed_quantity=Decimal("1"),
                created_at="2024-01-01T00:00:00Z",
            )
        
        raise NotImplementedError("Real Binance API not yet implemented")
    
    async def get_balance(self, asset: str) -> Decimal:
        """Get balance for an asset"""
        if self._is_stubbed:
            return Decimal("1000.00")  # Simulated balance
        
        raise NotImplementedError("Real Binance API not yet implemented")
    
    def check_region_eligibility(self, region: str, product: str) -> tuple[bool, Optional[str]]:
        """
        Check if user can access product in their region.
        
        Returns: (allowed, reason_if_blocked)
        """
        if product == "perps" and region == "US":
            return False, "Binance perps not available for US users"
        return True, None
