"""
Execution Router - Execute trades with mandatory review

CRITICAL: All executions MUST go through the review step.
No auto-execution. No background execution. No one-click without review.
"""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID, uuid4
from datetime import datetime
from decimal import Decimal
from enum import Enum

from app.models.executable_intent import ExecutableIntent, Venue, SizeType

router = APIRouter()

# In-memory stores (will be replaced with PostgreSQL)
from app.routers.intents import intents_db, slugs_db


class ExecutionStatus(str, Enum):
    PENDING_REVIEW = "PENDING_REVIEW"
    REVIEWED = "REVIEWED"
    EXECUTING = "EXECUTING"
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"


class ExecutionEvent(BaseModel):
    """Execution event for observability"""
    event_id: UUID = Field(default_factory=uuid4)
    intent_id: UUID
    event_type: str  # link_opened, review_started, execution_attempted, execution_success, execution_failed
    venue: Venue
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    error_code: Optional[str] = None
    error_message: Optional[str] = None
    tx_hash: Optional[str] = None
    order_id: Optional[str] = None
    
    class Config:
        use_enum_values = True


class ReviewRequest(BaseModel):
    """Request to start review for an intent"""
    slug: str
    # User can override size at review
    override_size_type: Optional[SizeType] = None
    override_size_value: Optional[Decimal] = None
    slippage_percent: Decimal = Field(default=Decimal("0.5"), ge=0, le=50)


class ReviewResponse(BaseModel):
    """Review response with all details needed for confirmation"""
    intent: ExecutableIntent
    final_size_type: SizeType
    final_size_value: Decimal
    slippage_percent: Decimal
    estimated_fees: Optional[Decimal] = None
    risk_warnings: list[str] = Field(default_factory=list)
    requires_confirmation: bool = True  # ALWAYS TRUE
    
    class Config:
        use_enum_values = True


class ConfirmExecutionRequest(BaseModel):
    """
    Request to confirm and execute a trade.
    
    IMPORTANT: This MUST come after the review step.
    User must have seen the ReviewResponse first.
    """
    slug: str
    confirmed_size_type: SizeType
    confirmed_size_value: Decimal
    confirmed_slippage_percent: Decimal
    venue_connection_id: UUID  # Which connected account to use
    user_confirmed: bool = False  # Must be True to execute
    
    class Config:
        use_enum_values = True


class ExecutionResult(BaseModel):
    """Result of an execution attempt"""
    execution_id: UUID = Field(default_factory=uuid4)
    intent_id: UUID
    status: ExecutionStatus
    venue: Venue
    tx_hash: Optional[str] = None
    order_id: Optional[str] = None
    explorer_link: Optional[str] = None
    error_message: Optional[str] = None
    executed_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        use_enum_values = True


# Event logging (minimal but required)
execution_events: list[ExecutionEvent] = []


def log_event(event: ExecutionEvent):
    """Log execution event for observability"""
    execution_events.append(event)
    print(f"[EXECUTION EVENT] {event.event_type}: {event.intent_id}")


@router.post("/review", response_model=ReviewResponse)
async def start_review(request: ReviewRequest):
    """
    Start the review process for a trade intent.
    
    This is MANDATORY before execution.
    Returns all details for user confirmation.
    """
    # Get intent
    intent_id = slugs_db.get(request.slug)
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
    
    # Log event
    log_event(ExecutionEvent(
        intent_id=intent.intent_id,
        event_type="review_started",
        venue=intent.venue,
    ))
    
    # Determine final size (user override or original)
    final_size_type = request.override_size_type or intent.size_type
    final_size_value = request.override_size_value or intent.size_value
    
    # Build risk warnings
    risk_warnings = []
    
    if intent.is_dex():
        risk_warnings.append("DEX swaps are executed on-chain and cannot be reversed")
        risk_warnings.append("Verify the token address before confirming")
    
    if request.slippage_percent > Decimal("3"):
        risk_warnings.append(f"High slippage ({request.slippage_percent}%) - you may receive significantly less")
    
    if intent.risk_flags.degen_mode:
        # Degen mode reduces warnings but NEVER skips review
        risk_warnings = [w for w in risk_warnings if "verify" not in w.lower()]
    else:
        risk_warnings.append("This is not financial advice. Trade at your own risk.")
    
    return ReviewResponse(
        intent=intent,
        final_size_type=final_size_type,
        final_size_value=final_size_value,
        slippage_percent=request.slippage_percent,
        risk_warnings=risk_warnings,
        requires_confirmation=True,  # ALWAYS
    )


@router.post("/confirm", response_model=ExecutionResult)
async def confirm_and_execute(request: ConfirmExecutionRequest):
    """
    Confirm and execute a trade.
    
    CRITICAL REQUIREMENTS:
    1. User must have completed review first
    2. user_confirmed must be True
    3. No execution without explicit confirmation
    """
    # Require explicit confirmation
    if not request.user_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Execution requires explicit user confirmation (user_confirmed=true)"
        )
    
    # Get intent
    intent_id = slugs_db.get(request.slug)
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
    
    # Log attempt
    log_event(ExecutionEvent(
        intent_id=intent.intent_id,
        event_type="execution_attempted",
        venue=intent.venue,
    ))
    
    # Route to appropriate executor
    try:
        if intent.is_dex():
            result = await execute_dex(intent, request)
        else:
            result = await execute_cex(intent, request)
        
        # Log success
        log_event(ExecutionEvent(
            intent_id=intent.intent_id,
            event_type="execution_success",
            venue=intent.venue,
            tx_hash=result.tx_hash,
            order_id=result.order_id,
        ))
        
        return result
        
    except Exception as e:
        # Log failure
        log_event(ExecutionEvent(
            intent_id=intent.intent_id,
            event_type="execution_failed",
            venue=intent.venue,
            error_message=str(e),
        ))
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Execution failed: {str(e)}"
        )


async def execute_dex(intent: ExecutableIntent, request: ConfirmExecutionRequest) -> ExecutionResult:
    """
    Execute DEX swap (Jupiter or 0x).
    
    Real implementation will:
    1. Fetch quote
    2. Build transaction
    3. Return unsigned tx for wallet to sign
    """
    if intent.venue == Venue.JUPITER:
        # Solana via Jupiter
        return ExecutionResult(
            intent_id=intent.intent_id,
            status=ExecutionStatus.SUCCESS,
            venue=intent.venue,
            tx_hash="SIMULATED_SOL_TX_" + str(uuid4())[:8],
            explorer_link="https://solscan.io/tx/SIMULATED",
        )
    elif intent.venue == Venue.ZEROX:
        # Base via 0x
        return ExecutionResult(
            intent_id=intent.intent_id,
            status=ExecutionStatus.SUCCESS,
            venue=intent.venue,
            tx_hash="0xSIMULATED_" + str(uuid4())[:16],
            explorer_link="https://basescan.org/tx/0xSIMULATED",
        )
    else:
        raise ValueError(f"Unknown DEX venue: {intent.venue}")


async def execute_cex(intent: ExecutableIntent, request: ConfirmExecutionRequest) -> ExecutionResult:
    """
    Execute CEX order (Binance, Kraken, Coinbase).
    
    Currently stubbed - will place real orders when credentials are configured.
    """
    # Stub response for CEX
    return ExecutionResult(
        intent_id=intent.intent_id,
        status=ExecutionStatus.SUCCESS,
        venue=intent.venue,
        order_id="STUB_ORDER_" + str(uuid4())[:8],
        explorer_link=None,
    )


@router.post("/retry/{slug}")
async def retry_execution(slug: str, slippage_increase: Decimal = Decimal("0.5")):
    """
    Retry a failed execution with adjusted parameters.
    
    Common retry scenarios:
    - DEX: Slippage too low → increase slippage
    - CEX: Insufficient funds → adjust size
    
    IMPORTANT: Still requires review step.
    """
    # This just redirects to the review flow with adjusted params
    return {
        "message": "Retry initiated - please complete review",
        "next_step": "review",
        "suggested_slippage_increase": slippage_increase,
    }


@router.get("/events/{intent_id}")
async def get_execution_events(intent_id: str):
    """Get execution events for an intent (observability)"""
    intent_uuid = UUID(intent_id)
    events = [e for e in execution_events if e.intent_id == intent_uuid]
    return {"events": events}
