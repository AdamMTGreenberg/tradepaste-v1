"""
Authentication Router - Email/Password, OAuth stubs, Wallet auth
"""
from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel
from typing import Optional
from uuid import UUID

from app.models.user import (
    User, 
    UserCreateRequest, 
    UserLoginRequest, 
    UserResponse,
    UserPreferences,
    DegenModeSettings,
)

router = APIRouter()

# In-memory user store (will be replaced with PostgreSQL)
users_db: dict[str, User] = {}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


@router.post("/signup", response_model=TokenResponse)
async def signup(request: UserCreateRequest):
    """Create a new user account"""
    if request.email in users_db:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create user (password hashing will be added with passlib)
    user = User(
        email=request.email,
        password_hash=request.password,  # TODO: Hash with bcrypt
    )
    
    users_db[request.email] = user
    
    # Generate token (simplified - will use JWT)
    token = f"token_{user.user_id}"
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            user_id=user.user_id,
            email=user.email,
            email_verified=user.email_verified,
            preferences=user.preferences,
            created_at=user.created_at,
        )
    )


@router.post("/login", response_model=TokenResponse)
async def login(request: UserLoginRequest):
    """Login with email and password"""
    user = users_db.get(request.email)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # TODO: Verify password with bcrypt
    if user.password_hash != request.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Generate token
    token = f"token_{user.user_id}"
    
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            user_id=user.user_id,
            email=user.email,
            email_verified=user.email_verified,
            preferences=user.preferences,
            created_at=user.created_at,
        )
    )


@router.post("/logout")
async def logout():
    """Logout current user"""
    # TODO: Invalidate token
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
async def get_current_user():
    """Get current authenticated user"""
    # TODO: Implement proper auth with JWT
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated"
    )


class DegenModeUpdateRequest(BaseModel):
    enabled: bool
    default_slippage_percent: Optional[float] = None
    reduced_warnings: Optional[bool] = None


@router.put("/preferences/degen-mode")
async def update_degen_mode(request: DegenModeUpdateRequest):
    """
    Update degen mode settings.
    
    IMPORTANT: Degen mode only affects UX friction.
    It NEVER bypasses the mandatory review screen.
    """
    # TODO: Get current user and update preferences
    return {
        "message": "Degen mode updated",
        "degen_mode": {
            "enabled": request.enabled,
            "note": "Degen mode only reduces warnings. Review is still required."
        }
    }


# OAuth stubs for CEX connections
@router.get("/oauth/binance/authorize")
async def binance_oauth_authorize():
    """Initiate Binance OAuth flow (stubbed)"""
    return {
        "status": "stubbed",
        "message": "Binance OAuth will be available when credentials are configured",
        "redirect_url": None
    }


@router.get("/oauth/kraken/authorize")
async def kraken_oauth_authorize():
    """Initiate Kraken OAuth flow (stubbed)"""
    return {
        "status": "stubbed",
        "message": "Kraken OAuth will be available when credentials are configured",
        "redirect_url": None
    }


@router.get("/oauth/coinbase/authorize")
async def coinbase_oauth_authorize():
    """Initiate Coinbase OAuth flow (stubbed)"""
    return {
        "status": "stubbed",
        "message": "Coinbase OAuth will be available when credentials are configured",
        "redirect_url": None
    }


# Wallet authentication for DEX
class WalletAuthRequest(BaseModel):
    wallet_address: str
    chain_family: str  # SOLANA or EVM
    signature: str
    message: str


@router.post("/wallet/verify")
async def verify_wallet(request: WalletAuthRequest):
    """
    Verify wallet ownership via signature.
    Used for DEX authentication (Phantom, Solflare, WalletConnect).
    """
    # TODO: Implement signature verification
    return {
        "verified": True,
        "wallet_address": request.wallet_address,
        "chain_family": request.chain_family,
        "message": "Wallet verification will be implemented with Solana/EVM signature verification"
    }
