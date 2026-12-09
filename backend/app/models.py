from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Merchant(Base):
    __tablename__ = "merchants"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    business_name = Column(String(255), nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    logo_url = Column(Text, nullable=True)
    is_super_admin = Column(Boolean, default=False, nullable=False)
    plan_name = Column(String(40), default="trial", nullable=False)  # trial | starter | pro
    subscription_status = Column(String(20), default="active", nullable=False)  # active | suspended
    trial_ends_at = Column(DateTime, nullable=True)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    cards = relationship("LoyaltyCard", back_populates="merchant", cascade="all, delete-orphan")
    customers = relationship("Customer", back_populates="merchant", cascade="all, delete-orphan")
    messages = relationship("Message", back_populates="merchant", cascade="all, delete-orphan")
    shops = relationship("Shop", back_populates="merchant", cascade="all, delete-orphan")


class LoyaltyCard(Base):
    __tablename__ = "loyalty_cards"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    card_type = Column(String(20), default="stamps", nullable=False)  # stamps | points | levels
    card_color = Column(String(20), default="#143628", nullable=False)
    logo_url = Column(Text, nullable=True)
    reward_title = Column(String(255), default="Cold Coffee", nullable=False)
    stamps_required = Column(Integer, default=10, nullable=False)
    points_per_visit = Column(Integer, default=50, nullable=False)
    points_required = Column(Integer, default=500, nullable=False)
    levels_config = Column(
        Text,
        default='[{"name":"Bronze","min_visits":0,"perk":"Welcome drink"},{"name":"Silver","min_visits":5,"perk":"5% off every order"},{"name":"Gold","min_visits":12,"perk":"Free oat milk"}]',
        nullable=False,
    )
    join_code = Column(String(64), unique=True, index=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    merchant = relationship("Merchant", back_populates="cards")
    customers = relationship("Customer", back_populates="card", cascade="all, delete-orphan")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    card_id = Column(Integer, ForeignKey("loyalty_cards.id"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    phone = Column(String(30), nullable=True, index=True)
    email = Column(String(255), nullable=True, index=True)
    marketing_opt_in = Column(Boolean, default=True, nullable=False)
    pass_token = Column(String(64), unique=True, index=True, nullable=False)
    stamps_count = Column(Integer, default=0, nullable=False)
    points_balance = Column(Integer, default=0, nullable=False)
    visits_count = Column(Integer, default=0, nullable=False)
    tier_level = Column(String(40), default="Bronze", nullable=False)
    rewards_earned = Column(Integer, default=0, nullable=False)
    rewards_redeemed = Column(Integer, default=0, nullable=False)
    last_stamped_at = Column(DateTime, nullable=True)
    last_visit_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    merchant = relationship("Merchant", back_populates="customers")
    card = relationship("LoyaltyCard", back_populates="customers")
    transactions = relationship("Transaction", back_populates="customer", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    card_id = Column(Integer, ForeignKey("loyalty_cards.id"), nullable=False)
    type = Column(String(32), nullable=False)  # stamp | points | reward_redeemed | tier_upgrade
    delta = Column(Integer, default=1, nullable=False)
    note = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utcnow, index=True)

    customer = relationship("Customer", back_populates="transactions")


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    title = Column(String(120), default="Special Offer", nullable=False)
    body = Column(String(200), nullable=False)
    audience = Column(String(40), default="all", nullable=False)
    recipients_count = Column(Integer, default=0, nullable=False)
    sent_at = Column(DateTime, default=utcnow, index=True)

    merchant = relationship("Merchant", back_populates="messages")


class Shop(Base):
    __tablename__ = "shops"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    name = Column(String(150), nullable=False)
    address = Column(String(300), default="", nullable=False)
    latitude = Column(Float, default=23.0225, nullable=False)
    longitude = Column(Float, default=72.5714, nullable=False)
    radius_meters = Column(Integer, default=150, nullable=False)
    nearby_enabled = Column(Boolean, default=True, nullable=False)
    nearby_message = Column(
        String(200),
        default="Paas hi ho? Aaj ki coffee pe stamp pakka.",
        nullable=False,
    )
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    merchant = relationship("Merchant", back_populates="shops")


class CheckIn(Base):
    __tablename__ = "check_ins"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    card_id = Column(Integer, ForeignKey("loyalty_cards.id"), nullable=False)
    status = Column(String(20), default="pending", nullable=False, index=True)  # pending | completed | dismissed
    created_at = Column(DateTime, default=utcnow, index=True)
    resolved_at = Column(DateTime, nullable=True)


class StaffMember(Base):
    __tablename__ = "staff_members"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    category = Column(String(60), default="Beverages", nullable=False)
    price = Column(Float, nullable=False)
    is_available = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow)


class Bill(Base):
    __tablename__ = "bills"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    bill_number = Column(String(40), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    customer_name = Column(String(120), nullable=True)
    customer_phone = Column(String(30), nullable=True)
    table_label = Column(String(40), nullable=True)
    subtotal = Column(Float, default=0.0, nullable=False)
    discount = Column(Float, default=0.0, nullable=False)
    total_amount = Column(Float, default=0.0, nullable=False)
    payment_mode = Column(String(20), default="cash", nullable=False)
    items_json = Column(Text, default="[]", nullable=False)
    loyalty_awarded = Column(Boolean, default=False, nullable=False)
    created_by = Column(String(120), nullable=True)
    created_at = Column(DateTime, default=utcnow, index=True)


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    category = Column(String(60), default="Other", nullable=False)
    amount = Column(Float, nullable=False)
    note = Column(String(255), nullable=True)
    expense_date = Column(DateTime, default=utcnow, index=True)
    created_at = Column(DateTime, default=utcnow)
