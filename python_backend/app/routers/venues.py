"""
Venues Router - Venue connections and status
"""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from uuid import UUID

from app.models.executable_intent import Venue, ChainFamily
from app.models.venue_connection import (
    VenueConnection,
    VenueConnectionCreateRequest,
    VenueConnectionResponse,
    ConnectionType,
)

router = APIRouter()

# In-memory connection store (will be replaced with PostgreSQL)
connections_db: dict[str, VenueConnection] = {}


class VenueInfo(BaseModel):
    """Information about a supported venue"""
    venue: Venue
    display_name: str
    venue_type: str  # CEX or DEX
    supported: bool
    auth_methods: list[str]
    chain_family: Optional[ChainFamily] = None
    notes: Optional[str] = None
    
    class Config:
        use_enum_values = True


# Venue configurations
VENUE_INFO: dict[Venue, VenueInfo] = {
    Venue.BINANCE: VenueInfo(
        venue=Venue.BINANCE,
        display_name="Binance",
        venue_type="CEX",
        supported=True,
        auth_methods=["oauth", "api_key"],
        notes="Spot only in V1. Perps blocked for US users.",
    ),
    Venue.KRAKEN: VenueInfo(
        venue=Venue.KRAKEN,
        display_name="Kraken",
        venue_type="CEX",
        supported=True,
        auth_methods=["oauth", "api_key"],
    ),
    Venue.COINBASE: VenueInfo(
        venue=Venue.COINBASE,
        display_name="Coinbase",
        venue_type="CEX",
        supported=True,
        auth_methods=["oauth"],
        notes="Uses Advanced Trade API",
    ),
    Venue.JUPITER: VenueInfo(
        venue=Venue.JUPITER,
        display_name="Jupiter (Solana)",
        venue_type="DEX",
        supported=True,
        auth_methods=["wallet"],
        chain_family=ChainFamily.SOLANA,
        notes="Supports Phantom and Solflare wallets",
    ),
    Venue.ZEROX: VenueInfo(
        venue=Venue.ZEROX,
        display_name="0x (Base)",
        venue_type="DEX",
        supported=True,
        auth_methods=["wallet"],
        chain_family=ChainFamily.EVM,
        notes="Base chain via WalletConnect",
    ),
    Venue.POLYMARKET: VenueInfo(
        venue=Venue.POLYMARKET,
        display_name="Polymarket",
        venue_type="PREDICTION",
        supported=False,
        auth_methods=["wallet"],
        notes="V2 - Prediction markets",
    ),
    Venue.KALSHI: VenueInfo(
        venue=Venue.KALSHI,
        display_name="Kalshi",
        venue_type="PREDICTION",
        supported=False,
        auth_methods=["oauth"],
        notes="V2 - Prediction markets",
    ),
}


@router.get("/")
async def list_venues():
    """List all supported venues"""
    return {
        "venues": list(VENUE_INFO.values()),
        "cex": [v for v in VENUE_INFO.values() if v.venue_type == "CEX"],
        "dex": [v for v in VENUE_INFO.values() if v.venue_type == "DEX"],
    }


@router.get("/{venue}", response_model=VenueInfo)
async def get_venue_info(venue: Venue):
    """Get info about a specific venue"""
    info = VENUE_INFO.get(venue)
    if not info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Venue not found: {venue}"
        )
    return info


class RegionCheckRequest(BaseModel):
    """Request to check region eligibility"""
    venue: Venue
    region: str  # ISO country code (e.g., "US", "EU", "JP")
    product: str = "spot"  # spot, perps, etc.


class RegionCheckResponse(BaseModel):
    """Region eligibility response"""
    venue: Venue
    region: str
    product: str
    allowed: bool
    reason: Optional[str] = None
    
    class Config:
        use_enum_values = True


# Region restrictions
REGION_RESTRICTIONS = {
    (Venue.BINANCE, "US", "perps"): (False, "Binance perps not available for US users"),
    (Venue.BINANCE, "US", "spot"): (True, None),  # Spot allowed
}


@router.post("/region-check", response_model=RegionCheckResponse)
async def check_region_eligibility(request: RegionCheckRequest):
    """
    Check if a user can access a venue/product in their region.
    
    Used for region gating (e.g., Binance perps blocked for US).
    """
    key = (request.venue, request.region, request.product)
    restriction = REGION_RESTRICTIONS.get(key)
    
    if restriction:
        allowed, reason = restriction
    else:
        # Default to allowed if no specific restriction
        allowed = True
        reason = None
    
    return RegionCheckResponse(
        venue=request.venue,
        region=request.region,
        product=request.product,
        allowed=allowed,
        reason=reason,
    )


# Venue connections (user-specific)
@router.post("/connections", response_model=VenueConnectionResponse)
async def create_connection(request: VenueConnectionCreateRequest):
    """Create a new venue connection"""
    # Create connection
    connection = VenueConnection(
        user_id=UUID("00000000-0000-0000-0000-000000000000"),  # TODO: Get from auth
        venue=request.venue,
        connection_type=request.connection_type,
        api_key=request.api_key,
        api_secret=request.api_secret,  # TODO: Encrypt
        wallet_address=request.wallet_address,
        chain_family=request.chain_family,
        account_label=request.account_label,
    )
    
    # Store
    connections_db[str(connection.connection_id)] = connection
    
    return VenueConnectionResponse(
        connection_id=connection.connection_id,
        venue=connection.venue,
        connection_type=connection.connection_type,
        account_id=connection.account_id,
        account_label=connection.account_label,
        wallet_address=connection.wallet_address,
        is_active=connection.is_active,
        last_used=connection.last_used,
        created_at=connection.created_at,
    )


@router.get("/connections")
async def list_connections():
    """List user's venue connections"""
    # TODO: Filter by authenticated user
    connections = list(connections_db.values())
    return {
        "connections": [
            VenueConnectionResponse(
                connection_id=c.connection_id,
                venue=c.venue,
                connection_type=c.connection_type,
                account_id=c.account_id,
                account_label=c.account_label,
                wallet_address=c.wallet_address,
                is_active=c.is_active,
                last_used=c.last_used,
                created_at=c.created_at,
            )
            for c in connections
        ]
    }


@router.delete("/connections/{connection_id}")
async def delete_connection(connection_id: str):
    """Delete a venue connection"""
    if connection_id not in connections_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found"
        )
    
    del connections_db[connection_id]
    return {"message": "Connection deleted"}
