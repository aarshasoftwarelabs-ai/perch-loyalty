from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class MerchantRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    business_name: str = Field(min_length=2, max_length=120)


class MerchantLogin(BaseModel):
    email: EmailStr
    password: str


class MerchantOut(BaseModel):
    id: int
    email: str
    business_name: str
    slug: str
    logo_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    merchant: MerchantOut


class LevelItem(BaseModel):
    name: str
    min_visits: int
    perk: str


class CardUpdate(BaseModel):
    card_type: str = Field(pattern="^(stamps|points|levels)$")
    card_color: str
    logo_url: Optional[str] = None
    reward_title: str = Field(min_length=1, max_length=120)
    stamps_required: int = Field(default=10, ge=3, le=20)
    points_per_visit: int = Field(default=50, ge=5, le=1000)
    points_required: int = Field(default=500, ge=50, le=10000)
    levels_config: Optional[List[LevelItem]] = None


class CardOut(BaseModel):
    id: int
    merchant_id: int
    card_type: str
    card_color: str
    logo_url: Optional[str] = None
    reward_title: str
    stamps_required: int
    points_per_visit: int
    points_required: int
    levels_config: str
    join_code: str
    is_active: bool

    class Config:
        from_attributes = True


class PublicJoinInfo(BaseModel):
    business_name: str
    logo_url: Optional[str] = None
    card_type: str
    card_color: str
    reward_title: str
    stamps_required: int
    points_per_visit: int
    points_required: int
    levels_config: str
    join_code: str


class PublicJoinRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    marketing_opt_in: bool = True


class CustomerOut(BaseModel):
    id: int
    name: str
    email: str
    marketing_opt_in: bool
    pass_token: str
    stamps_count: int
    points_balance: int
    visits_count: int
    tier_level: str
    rewards_earned: int
    rewards_redeemed: int
    last_stamped_at: Optional[datetime] = None
    last_visit_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ScanActionRequest(BaseModel):
    pass_token: str
    amount: Optional[int] = None


class MessageCreate(BaseModel):
    title: str = Field(default="Offer", max_length=120)
    body: str = Field(min_length=1, max_length=150)
    audience: str = Field(default="all")


class MessageOut(BaseModel):
    id: int
    title: str
    body: str
    audience: str
    recipients_count: int
    sent_at: datetime

    class Config:
        from_attributes = True


class ShopUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    address: str = ""
    latitude: float
    longitude: float
    radius_meters: int = Field(default=150, ge=50, le=2000)
    nearby_enabled: bool = True
    nearby_message: str = Field(min_length=1, max_length=150)


class ShopOut(BaseModel):
    id: int
    name: str
    address: str
    latitude: float
    longitude: float
    radius_meters: int
    nearby_enabled: bool
    nearby_message: str
    updated_at: datetime

    class Config:
        from_attributes = True
