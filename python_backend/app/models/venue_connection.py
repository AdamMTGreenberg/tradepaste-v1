"""
Venue Connection models - CEX OAuth/API keys and DEX wallet connections
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from uuid import UUID, uuid4
from pydantic import BaseModel, Field

from app.models.executable_intent import Venue


class ConnectionType(str, Enum):
    """Type of venue connection"""
    OAUTH = "OAUTH"
    API_KEY = "API_KEY"
    WALLET = "WALLET"


class VenueConnection(BaseModel):
    """Connection to a trading venue (CEX or DEX wallet)"""
    connection_id: UUID = Field(default_factory=uuid4)
    user_id: UUID
    venue: Venue
    connection_type: ConnectionType
    
    # OAuth fields
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_expires_at: Optional[datetime] = None
    
    # API Key fields (encrypted in storage)
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    
    # Wallet fields
    wallet_address: Optional[str] = None
    chain_family: Optional[str] = None  # SOLANA or EVM
    
    # Metadata
    account_id: Optional[str] = None  # Exchange account ID
    account_label: Optional[str] = None  # User-friendly name
    is_active: bool = True
    last_used: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Error tracking
    last_error: Optional[str] = None
    error_count: int = 0
    
    class Config:
        use_enum_values = True
        json_encoders = {
            UUID: str,
            datetime: lambda v: v.isoformat(),
        }
    
    def is_cex(self) -> bool:
        return self.venue in [Venue.BINANCE, Venue.KRAKEN, Venue.COINBASE]
    
    def is_dex(self) -> bool:
        return self.venue in [Venue.JUPITER, Venue.ZEROX]
    
    def needs_token_refresh(self) -> bool:
        """Check if OAuth token needs refresh"""
        if self.connection_type != ConnectionType.OAUTH:
            return False
        if not self.token_expires_at:
            return False
        # Refresh 5 minutes before expiry
        return datetime.utcnow() >= self.token_expires_at


class VenueConnectionCreateRequest(BaseModel):
    """Request to create a venue connection"""
    venue: Venue
    connection_type: ConnectionType
    
    # OAuth - will trigger OAuth flow
    # API Key
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    
    # Wallet
    wallet_address: Optional[str] = None
    chain_family: Optional[str] = None
    
    account_label: Optional[str] = None
    
    class Config:
        use_enum_values = True


class VenueConnectionResponse(BaseModel):
    """Public venue connection response (no secrets)"""
    connection_id: UUID
    venue: Venue
    connection_type: ConnectionType
    account_id: Optional[str]
    account_label: Optional[str]
    wallet_address: Optional[str]
    is_active: bool
    last_used: Optional[datetime]
    created_at: datetime
    
    class Config:
        use_enum_values = True
        json_encoders = {
            UUID: str,
            datetime: lambda v: v.isoformat(),
        }
