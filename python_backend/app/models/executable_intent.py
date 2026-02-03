"""
ExecutableIntent - Canonical Internal Model

This is the platform's moat. Everything becomes an ExecutableIntent.
Do NOT create alternate schemas. Do NOT diverge by venue.
"""
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional, Any
from uuid import UUID, uuid4
from pydantic import BaseModel, Field, field_validator


class IntentType(str, Enum):
    """Type of executable intent"""
    SPOT = "SPOT"
    PERP = "PERP"  # V1.5
    SWAP = "SWAP"
    PREDICTION = "PREDICTION"  # V2


class Venue(str, Enum):
    """Supported execution venues"""
    # CEX
    BINANCE = "BINANCE"
    KRAKEN = "KRAKEN"
    COINBASE = "COINBASE"
    # DEX - Solana
    JUPITER = "JUPITER"
    # DEX - EVM
    ZEROX = "ZEROX"
    # Future
    POLYMARKET = "POLYMARKET"
    KALSHI = "KALSHI"


class Side(str, Enum):
    """Trade side"""
    BUY = "BUY"
    SELL = "SELL"


class SizeType(str, Enum):
    """How size is specified"""
    NOTIONAL = "NOTIONAL"  # Dollar amount
    UNITS = "UNITS"  # Token/share quantity


class PriceType(str, Enum):
    """Order price type"""
    MARKET = "MARKET"
    LIMIT = "LIMIT"
    FIXED = "FIXED"  # For prediction markets


class ChainFamily(str, Enum):
    """Blockchain family for DEX execution"""
    SOLANA = "SOLANA"
    EVM = "EVM"


class ChainContext(BaseModel):
    """Blockchain-specific context for DEX execution"""
    chain_family: ChainFamily
    chain_id: Optional[int] = None  # EVM chain ID (e.g., 8453 for Base)
    
    class Config:
        use_enum_values = True


class RiskFlags(BaseModel):
    """Risk-related flags for the intent"""
    degen_mode: bool = False
    high_slippage: bool = False
    
    @field_validator('degen_mode', 'high_slippage')
    @classmethod
    def validate_bool(cls, v):
        return bool(v)


class ExecutableIntent(BaseModel):
    """
    Canonical internal representation for all executable actions.
    
    This is the unified model that everything compiles into.
    Trade Mode and Event Mode (V2) both produce ExecutableIntents.
    """
    intent_id: UUID = Field(default_factory=uuid4)
    intent_type: IntentType
    venue: Venue
    instrument_id: str = Field(..., description="Trading pair or market ID (e.g., 'BTC/USDT', 'SOL/USDC')")
    side: Side
    size_type: SizeType
    size_value: Decimal = Field(..., gt=0, description="Must be positive")
    price_type: PriceType
    price_value: Optional[Decimal] = Field(None, description="Required for LIMIT orders")
    chain_context: Optional[ChainContext] = None
    risk_flags: RiskFlags = Field(default_factory=RiskFlags)
    metadata: dict[str, Any] = Field(default_factory=dict)
    disclosures_version: str = Field(default="1.0.0")
    notes: Optional[str] = Field(None, max_length=500)
    slug: Optional[str] = None  # Generated for sharing
    creator_id: Optional[UUID] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    @field_validator('price_value')
    @classmethod
    def validate_price_for_limit(cls, v, info):
        # Will be validated in the context where price_type is known
        return v
    
    @field_validator('notes')
    @classmethod
    def validate_notes_compliance(cls, v):
        """Block prohibited language in notes"""
        if v is None:
            return v
        
        prohibited_words = [
            "guarantee",
            "sure thing", 
            "risk-free",
            "easy money",
            "you should",
        ]
        
        lower_notes = v.lower()
        for word in prohibited_words:
            if word in lower_notes:
                raise ValueError(f"Notes cannot contain prohibited language: '{word}'")
        
        return v
    
    def requires_chain_context(self) -> bool:
        """Check if this intent requires blockchain context"""
        return self.venue in [Venue.JUPITER, Venue.ZEROX]
    
    def is_dex(self) -> bool:
        """Check if this is a DEX execution"""
        return self.venue in [Venue.JUPITER, Venue.ZEROX]
    
    def is_cex(self) -> bool:
        """Check if this is a CEX execution"""
        return self.venue in [Venue.BINANCE, Venue.KRAKEN, Venue.COINBASE]

    class Config:
        use_enum_values = True
        json_encoders = {
            Decimal: str,
            UUID: str,
            datetime: lambda v: v.isoformat(),
        }


class IntentCreateRequest(BaseModel):
    """Request to create a new intent"""
    intent_type: IntentType = IntentType.SPOT
    venue: Venue
    instrument_id: str
    side: Side
    size_type: SizeType
    size_value: Decimal
    price_type: PriceType = PriceType.MARKET
    price_value: Optional[Decimal] = None
    chain_context: Optional[ChainContext] = None
    notes: Optional[str] = None
    degen_mode: bool = False
    
    class Config:
        use_enum_values = True


class IntentResponse(BaseModel):
    """Response after creating an intent"""
    intent: ExecutableIntent
    share_url: str
    
    class Config:
        use_enum_values = True
