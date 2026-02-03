"""
Intents Router - Create and retrieve ExecutableIntents
"""
from fastapi import APIRouter, HTTPException, status
from typing import Optional
from uuid import UUID, uuid4
import secrets
import string

from app.models.executable_intent import (
    ExecutableIntent,
    IntentCreateRequest,
    IntentResponse,
    RiskFlags,
    PriceType,
)

router = APIRouter()

# In-memory intent store (will be replaced with PostgreSQL)
intents_db: dict[str, ExecutableIntent] = {}
slugs_db: dict[str, str] = {}  # slug -> intent_id mapping


def generate_slug(size: int = 10) -> str:
    """Generate a unique short slug for sharing"""
    alphabet = string.ascii_lowercase + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(size))


@router.post("/", response_model=IntentResponse)
async def create_intent(request: IntentCreateRequest):
    """
    Create a new ExecutableIntent.
    
    This is the core of TradePaste - structured trade creation only.
    No free-text parsing. No influencer sizing.
    """
    # Validate limit orders have price
    if request.price_type == PriceType.LIMIT and request.price_value is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Limit orders require a price value"
        )
    
    # Create the intent
    slug = generate_slug()
    
    intent = ExecutableIntent(
        intent_type=request.intent_type,
        venue=request.venue,
        instrument_id=request.instrument_id,
        side=request.side,
        size_type=request.size_type,
        size_value=request.size_value,
        price_type=request.price_type,
        price_value=request.price_value,
        chain_context=request.chain_context,
        risk_flags=RiskFlags(degen_mode=request.degen_mode),
        notes=request.notes,
        slug=slug,
    )
    
    # Store
    intent_id = str(intent.intent_id)
    intents_db[intent_id] = intent
    slugs_db[slug] = intent_id
    
    # Generate share URL
    share_url = f"https://tradepaste.com/t/{slug}"
    
    return IntentResponse(
        intent=intent,
        share_url=share_url,
    )


@router.get("/{intent_id}", response_model=ExecutableIntent)
async def get_intent(intent_id: str):
    """Get an intent by ID"""
    intent = intents_db.get(intent_id)
    if not intent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Intent not found"
        )
    return intent


@router.get("/by-slug/{slug}", response_model=ExecutableIntent)
async def get_intent_by_slug(slug: str):
    """
    Get an intent by its share slug.
    
    This is the public endpoint for /t/:slug links.
    No authentication required to view.
    """
    intent_id = slugs_db.get(slug)
    if not intent_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trade link not found"
        )
    
    intent = intents_db.get(intent_id)
    if not intent:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Intent not found"
        )
    
    return intent


@router.get("/")
async def list_intents(limit: int = 20, offset: int = 0):
    """List intents (for authenticated user's created intents)"""
    # TODO: Filter by creator_id when auth is implemented
    all_intents = list(intents_db.values())
    return {
        "intents": all_intents[offset:offset + limit],
        "total": len(all_intents),
        "limit": limit,
        "offset": offset,
    }
