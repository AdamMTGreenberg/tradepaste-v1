"""
User models for TradePaste
"""
from datetime import datetime
from typing import Optional
from uuid import UUID, uuid4
from pydantic import BaseModel, Field, EmailStr
from decimal import Decimal

from app.models.executable_intent import Venue, SizeType


class DegenModeSettings(BaseModel):
    """Degen mode configuration - UX friction only"""
    enabled: bool = False
    default_slippage_percent: Decimal = Field(default=Decimal("1.0"), ge=0, le=50)
    reduced_warnings: bool = False
    
    # IMPORTANT: Degen mode NEVER bypasses review screen
    # It only affects:
    # - Warning display frequency
    # - Default slippage values
    # - Confirmation step verbosity


class VenueSizingDefaults(BaseModel):
    """Default sizing for a specific venue"""
    venue: Venue
    size_type: SizeType
    size_value: Decimal = Field(gt=0)
    
    class Config:
        use_enum_values = True


class UserPreferences(BaseModel):
    """User preferences including sizing defaults and degen mode"""
    degen_mode: DegenModeSettings = Field(default_factory=DegenModeSettings)
    default_sizing: list[VenueSizingDefaults] = Field(default_factory=list)
    region: Optional[str] = None  # For region gating (e.g., "US", "EU")
    
    def get_default_for_venue(self, venue: Venue) -> Optional[VenueSizingDefaults]:
        """Get default sizing for a venue"""
        for default in self.default_sizing:
            if default.venue == venue:
                return default
        return None


class User(BaseModel):
    """User account"""
    user_id: UUID = Field(default_factory=uuid4)
    email: EmailStr
    password_hash: Optional[str] = None  # None for wallet-only users
    email_verified: bool = False
    preferences: UserPreferences = Field(default_factory=UserPreferences)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_login: Optional[datetime] = None
    failed_login_attempts: int = 0
    lockout_until: Optional[datetime] = None
    account_status: str = "active"  # active, suspended, deleted
    
    class Config:
        json_encoders = {
            UUID: str,
            datetime: lambda v: v.isoformat(),
        }


class UserCreateRequest(BaseModel):
    """Request to create a new user"""
    email: EmailStr
    password: str = Field(min_length=8)


class UserLoginRequest(BaseModel):
    """Login request"""
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    """Public user response (no sensitive data)"""
    user_id: UUID
    email: EmailStr
    email_verified: bool
    preferences: UserPreferences
    created_at: datetime
    
    class Config:
        json_encoders = {
            UUID: str,
            datetime: lambda v: v.isoformat(),
        }
