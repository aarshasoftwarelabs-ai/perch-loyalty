import base64
from datetime import datetime, timedelta, timezone
import io
import json
import os
import re
import uuid
from typing import Optional, Tuple

import qrcode
from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session

from .auth import (
    compute_subscription_state,
    create_access_token,
    get_active_merchant,
    get_current_auth,
    get_current_merchant,
    get_owner_merchant,
    get_super_admin,
    hash_password,
    verify_password,
)
from .database import Base, IS_SQLITE, SessionLocal, UPLOAD_DIR, engine, get_db, run_safe_migrations
from .models import Bill, CheckIn, Customer, Expense, LoyaltyCard, MenuItem, Merchant, Message, Shop, StaffMember, Transaction
from .schemas import (
    AdminMerchantUpdate,
    BillCreate,
    BillOut,
    CardOut,
    CardUpdate,
    ChangePasswordRequest,
    CustomerOut,
    ExpenseCreate,
    ExpenseOut,
    MenuItemCreate,
    MenuItemOut,
    MenuItemUpdate,
    MerchantLogin,
    MerchantOut,
    MerchantRegister,
    MessageCreate,
    MessageOut,
    PublicJoinInfo,
    PublicJoinRequest,
    ScanActionRequest,
    ShopOut,
    ShopUpdate,
    StaffCreate,
    StaffOut,
    TokenOut,
)
from .seed import create_default_merchant_assets, seed_demo_merchant, seed_sample_menu_for_merchant, seed_super_admin
from .wallet_stubs import build_apple_wallet_stub, build_google_wallet_stub

Base.metadata.create_all(bind=engine)
run_safe_migrations()

app = FastAPI(title="BitePass Loyalty SaaS API", version="1.0.0")

cors_origins_env = os.environ.get("CORS_ORIGINS", "*").strip()
cors_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [o.strip().rstrip("/") for o in cors_origins_env.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/api/health")
def health_check():
    return {"status": "ok", "database": "sqlite" if IS_SQLITE else "postgresql"}


@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        seed_demo_merchant(db)
        seed_super_admin(db)
    finally:
        db.close()


def serialize_merchant(
    merchant: Merchant,
    role: str = "owner",
    staff_name: Optional[str] = None,
) -> MerchantOut:
    is_active, days_left = compute_subscription_state(merchant)
    out = MerchantOut.model_validate(merchant)
    out.subscription_active = is_active
    out.days_remaining = days_left
    out.role = role
    out.staff_name = staff_name
    return out


def create_or_bump_checkin(db: Session, customer: Customer) -> CheckIn:
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(minutes=15)
    existing = (
        db.query(CheckIn)
        .filter(
            CheckIn.customer_id == customer.id,
            CheckIn.status == "pending",
            CheckIn.created_at >= cutoff,
        )
        .order_by(CheckIn.created_at.desc())
        .first()
    )
    if existing:
        existing.created_at = now
        return existing

    checkin = CheckIn(
        merchant_id=customer.merchant_id,
        customer_id=customer.id,
        card_id=customer.card_id,
        status="pending",
        created_at=now,
    )
    db.add(checkin)
    return checkin


def resolve_pending_checkins(db: Session, customer_id: int, now: datetime) -> None:
    (
        db.query(CheckIn)
        .filter(CheckIn.customer_id == customer_id, CheckIn.status == "pending")
        .update({"status": "completed", "resolved_at": now}, synchronize_session=False)
    )


def normalize_phone(raw: Optional[str]) -> Optional[str]:
    if not raw or not raw.strip():
        return None
    digits = re.sub(r"\D", "", raw)
    if len(digits) < 7 or len(digits) > 15:
        raise HTTPException(status_code=400, detail="Please enter a valid mobile number (7-15 digits)")
    return digits


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "shop"


def compute_tier(visits_count: int, levels_json: str) -> str:
    try:
        levels = json.loads(levels_json)
        levels_sorted = sorted(levels, key=lambda x: x.get("min_visits", 0))
        current = levels_sorted[0]["name"] if levels_sorted else "Bronze"
        for lvl in levels_sorted:
            if visits_count >= int(lvl.get("min_visits", 0)):
                current = lvl["name"]
        return current
    except Exception:
        return "Bronze"


def apply_visit_loyalty(
    db: Session,
    merchant: Merchant,
    customer: Customer,
    amount: Optional[int] = None,
    now: Optional[datetime] = None,
) -> Tuple[str, LoyaltyCard]:
    """Award stamps/points/tier for one visit; caller handles cooldown checks and commit."""
    now = now or datetime.now(timezone.utc)
    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()
    if not card:
        card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    if not card:
        card = create_default_merchant_assets(db, merchant)

    customer.visits_count += 1
    customer.last_stamped_at = now
    customer.last_visit_at = now

    if card.card_type == "stamps":
        delta = amount or 1
        customer.stamps_count += delta
        if customer.stamps_count >= card.stamps_required:
            customer.rewards_earned += 1
        tx_type = "stamp"
        note = f"+{delta} Stamp"
    elif card.card_type == "points":
        delta = amount or card.points_per_visit
        customer.points_balance += delta
        if customer.points_balance >= card.points_required:
            customer.rewards_earned += 1
        tx_type = "points"
        note = f"+{delta} Points"
    else:
        delta = 1
        old_tier = customer.tier_level
        new_tier = compute_tier(customer.visits_count, card.levels_config)
        customer.tier_level = new_tier
        customer.stamps_count += 1
        tx_type = "tier_upgrade" if new_tier != old_tier else "stamp"
        note = f"Upgraded to {new_tier}" if new_tier != old_tier else "Visit recorded"

    db.add(
        Transaction(
            merchant_id=merchant.id,
            customer_id=customer.id,
            card_id=card.id,
            type=tx_type,
            delta=delta,
            note=note,
            created_at=now,
        )
    )
    resolve_pending_checkins(db, customer.id, now)
    return note, card


def get_local_day_bounds_utc(
    date_str: Optional[str],
    tz_offset_minutes: int,
) -> Tuple[datetime, datetime, str]:
    offset = timedelta(minutes=tz_offset_minutes)
    if date_str and date_str.strip():
        try:
            local_day = datetime.strptime(date_str.strip(), "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format (expected YYYY-MM-DD)")
    else:
        local_now = datetime.now(timezone.utc) + offset
        local_day = local_now.replace(hour=0, minute=0, second=0, microsecond=0)

    start_utc = local_day - offset
    end_utc = start_utc + timedelta(days=1)
    return start_utc, end_utc, local_day.strftime("%Y-%m-%d")


def get_local_month_bounds_utc(tz_offset_minutes: int) -> Tuple[datetime, datetime]:
    offset = timedelta(minutes=tz_offset_minutes)
    local_now = datetime.now(timezone.utc) + offset
    local_month_start = local_now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if local_month_start.month == 12:
        local_next_month = local_month_start.replace(year=local_month_start.year + 1, month=1)
    else:
        local_next_month = local_month_start.replace(month=local_month_start.month + 1)
    return local_month_start - offset, local_next_month - offset


def serialize_bill(bill: Bill) -> BillOut:
    try:
        parsed_items = json.loads(bill.items_json or "[]")
    except Exception:
        parsed_items = []
    return BillOut(
        id=bill.id,
        bill_number=bill.bill_number,
        customer_id=bill.customer_id,
        customer_name=bill.customer_name,
        customer_phone=bill.customer_phone,
        table_label=bill.table_label,
        subtotal=round(float(bill.subtotal or 0), 2),
        discount=round(float(bill.discount or 0), 2),
        total_amount=round(float(bill.total_amount or 0), 2),
        payment_mode=bill.payment_mode,
        items=parsed_items,
        loyalty_awarded=bool(bill.loyalty_awarded),
        created_by=bill.created_by,
        created_at=bill.created_at,
    )


def compute_bills_summary(
    db: Session,
    merchant_id: int,
    start_utc: datetime,
    end_utc: datetime,
) -> dict:
    bills = (
        db.query(Bill)
        .filter(
            Bill.merchant_id == merchant_id,
            Bill.created_at >= start_utc,
            Bill.created_at < end_utc,
        )
        .order_by(Bill.created_at.desc())
        .all()
    )
    cash_total = 0.0
    upi_total = 0.0
    card_total = 0.0
    item_counts: dict[str, dict] = {}

    for bill in bills:
        amt = float(bill.total_amount or 0)
        if bill.payment_mode == "upi":
            upi_total += amt
        elif bill.payment_mode == "card":
            card_total += amt
        else:
            cash_total += amt

        try:
            for item in json.loads(bill.items_json or "[]"):
                name = str(item.get("name") or "Item")
                qty = int(item.get("qty") or 0)
                rev = float(item.get("line_total") or 0)
                if name not in item_counts:
                    item_counts[name] = {"name": name, "qty": 0, "revenue": 0.0}
                item_counts[name]["qty"] += qty
                item_counts[name]["revenue"] += rev
        except Exception:
            pass

    total_sales = round(cash_total + upi_total + card_total, 2)
    bills_count = len(bills)
    top_items = sorted(item_counts.values(), key=lambda x: x["qty"], reverse=True)[:5]
    for t in top_items:
        t["revenue"] = round(t["revenue"], 2)

    return {
        "total_sales": total_sales,
        "cash_total": round(cash_total, 2),
        "upi_total": round(upi_total, 2),
        "card_total": round(card_total, 2),
        "bills_count": bills_count,
        "average_bill": round(total_sales / bills_count, 2) if bills_count else 0.0,
        "top_items": top_items,
        "bills": [serialize_bill(b) for b in bills],
    }


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


# ─── Auth Routes ────────────────────────────────────────────────────────────────

@app.post("/api/auth/register", response_model=TokenOut)
def register(payload: MerchantRegister, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if (
        db.query(Merchant).filter(Merchant.email == email).first()
        or db.query(StaffMember).filter(StaffMember.email == email).first()
    ):
        raise HTTPException(status_code=400, detail="Email is already registered")

    base_slug = slugify(payload.business_name)
    slug = base_slug
    counter = 1
    while db.query(Merchant).filter(Merchant.slug == slug).first():
        slug = f"{base_slug}-{counter}"
        counter += 1

    admin_emails = {
        e.strip().lower()
        for e in os.environ.get("BITEPASS_ADMIN_EMAILS", "").split(",")
        if e.strip()
    }
    now = datetime.now(timezone.utc)
    merchant = Merchant(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        business_name=payload.business_name.strip(),
        slug=slug,
        is_super_admin=payload.email.lower() in admin_emails,
        plan_name="pro" if payload.email.lower() in admin_emails else "trial",
        subscription_status="active",
        trial_ends_at=None if payload.email.lower() in admin_emails else now + timedelta(days=14),
    )
    db.add(merchant)
    db.flush()

    create_default_merchant_assets(db, merchant)
    db.refresh(merchant)

    token = create_access_token(merchant.id)
    return TokenOut(access_token=token, merchant=serialize_merchant(merchant))


@app.post("/api/auth/login", response_model=TokenOut)
def login(payload: MerchantLogin, db: Session = Depends(get_db)):
    email = payload.email.lower()
    merchant = db.query(Merchant).filter(Merchant.email == email).first()
    if merchant and verify_password(payload.password, merchant.password_hash):
        token = create_access_token(merchant.id)
        return TokenOut(access_token=token, merchant=serialize_merchant(merchant))

    staff = db.query(StaffMember).filter(StaffMember.email == email).first()
    if staff and verify_password(payload.password, staff.password_hash):
        if not staff.is_active:
            raise HTTPException(status_code=403, detail="Staff account is disabled")
        owner = db.query(Merchant).filter(Merchant.id == staff.merchant_id).first()
        if not owner:
            raise HTTPException(status_code=401, detail="Invalid email or password")
        token = create_access_token(
            owner.id,
            role="staff",
            staff_id=staff.id,
            staff_name=staff.name,
        )
        return TokenOut(
            access_token=token,
            merchant=serialize_merchant(owner, role="staff", staff_name=staff.name),
        )

    raise HTTPException(status_code=401, detail="Invalid email or password")


@app.get("/api/auth/me", response_model=MerchantOut)
def get_me(auth_info: Tuple[Merchant, str, Optional[str]] = Depends(get_current_auth)):
    merchant, role, staff_name = auth_info
    return serialize_merchant(merchant, role=role, staff_name=staff_name)


@app.post("/api/auth/change-password")
def change_password(
    payload: ChangePasswordRequest,
    auth_info: Tuple[Merchant, str, Optional[str]] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    merchant, role, staff_name = auth_info
    if role == "staff":
        staff_rows = (
            db.query(StaffMember)
            .filter(
                StaffMember.merchant_id == merchant.id,
                StaffMember.name == staff_name,
                StaffMember.is_active.is_(True),
            )
            .all()
        )
        target_staff = next(
            (s for s in staff_rows if verify_password(payload.current_password, s.password_hash)),
            None,
        )
        if not target_staff:
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        target_staff.password_hash = hash_password(payload.new_password)
        db.commit()
        return {"ok": True, "message": "Password updated"}

    if not verify_password(payload.current_password, merchant.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    merchant.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"ok": True, "message": "Password updated"}


# ─── Staff / Cashier Logins (Owner Only) ─────────────────────────────────────────

@app.get("/api/staff", response_model=list[StaffOut])
def list_staff(
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(StaffMember)
        .filter(StaffMember.merchant_id == merchant.id)
        .order_by(StaffMember.created_at.desc())
        .all()
    )
    return [StaffOut.model_validate(s) for s in rows]


@app.post("/api/staff", response_model=StaffOut)
def create_staff(
    payload: StaffCreate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    email = payload.email.lower()
    if (
        db.query(Merchant).filter(Merchant.email == email).first()
        or db.query(StaffMember).filter(StaffMember.email == email).first()
    ):
        raise HTTPException(status_code=400, detail="Email is already in use")

    staff = StaffMember(
        merchant_id=merchant.id,
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return StaffOut.model_validate(staff)


@app.delete("/api/staff/{staff_id}")
def delete_staff(
    staff_id: int,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    staff = (
        db.query(StaffMember)
        .filter(StaffMember.id == staff_id, StaffMember.merchant_id == merchant.id)
        .first()
    )
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    db.delete(staff)
    db.commit()
    return {"ok": True}


# ─── Dashboard Home ─────────────────────────────────────────────────────────────

@app.get("/api/dashboard/home")
def dashboard_home(
    tz_offset_minutes: int = Query(default=330, ge=-720, le=840),
    auth_info: Tuple[Merchant, str, Optional[str]] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    merchant, role, staff_name = auth_info
    card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    total_customers = db.query(Customer).filter(Customer.merchant_id == merchant.id).count()
    total_stamps = (
        db.query(func.coalesce(func.sum(Transaction.delta), 0))
        .filter(Transaction.merchant_id == merchant.id, Transaction.type == "stamp")
        .scalar()
    )
    total_rewards = (
        db.query(Transaction)
        .filter(Transaction.merchant_id == merchant.id, Transaction.type == "reward_redeemed")
        .count()
    )
    recent_txs = (
        db.query(Transaction, Customer.name)
        .join(Customer, Customer.id == Transaction.customer_id)
        .filter(Transaction.merchant_id == merchant.id)
        .order_by(Transaction.created_at.desc())
        .limit(8)
        .all()
    )
    finance = None
    if role == "owner":
        start_utc, end_utc, _ = get_local_day_bounds_utc(None, tz_offset_minutes)
        day_sales = (
            db.query(func.coalesce(func.sum(Bill.total_amount), 0.0))
            .filter(Bill.merchant_id == merchant.id, Bill.created_at >= start_utc, Bill.created_at < end_utc)
            .scalar()
        )
        day_bills = (
            db.query(Bill)
            .filter(Bill.merchant_id == merchant.id, Bill.created_at >= start_utc, Bill.created_at < end_utc)
            .count()
        )
        day_expenses = (
            db.query(func.coalesce(func.sum(Expense.amount), 0.0))
            .filter(Expense.merchant_id == merchant.id, Expense.expense_date >= start_utc, Expense.expense_date < end_utc)
            .scalar()
        )
        s_val = round(float(day_sales or 0), 2)
        e_val = round(float(day_expenses or 0), 2)
        finance = {
            "today_sales": s_val,
            "today_expenses": e_val,
            "today_profit": round(s_val - e_val, 2),
            "today_bills": day_bills,
        }

    return {
        "merchant": serialize_merchant(merchant, role=role, staff_name=staff_name),
        "card": CardOut.model_validate(card) if card else None,
        "stats": {
            "total_customers": total_customers,
            "total_stamps": int(total_stamps or 0),
            "total_rewards": total_rewards,
        },
        "finance": finance,
        "recent_activity": [
            {
                "id": tx.id,
                "customer_name": cust_name,
                "type": tx.type,
                "delta": tx.delta,
                "note": tx.note,
                "created_at": tx.created_at,
            }
            for tx, cust_name in recent_txs
        ],
    }


# ─── Card Design & Logo Upload ──────────────────────────────────────────────────

@app.get("/api/cards/current", response_model=CardOut)
def get_current_card(
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    if not card:
        card = create_default_merchant_assets(db, merchant)
    return CardOut.model_validate(card)


@app.put("/api/cards/current", response_model=CardOut)
def update_current_card(
    payload: CardUpdate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    if not card:
        card = create_default_merchant_assets(db, merchant)

    card.card_type = payload.card_type
    card.card_color = payload.card_color
    if payload.logo_url is not None:
        card.logo_url = payload.logo_url
        merchant.logo_url = payload.logo_url
    card.reward_title = payload.reward_title.strip()
    card.stamps_required = payload.stamps_required
    card.points_per_visit = payload.points_per_visit
    card.points_required = payload.points_required
    if payload.levels_config is not None:
        card.levels_config = json.dumps([lvl.model_dump() for lvl in payload.levels_config])

    db.commit()
    db.refresh(card)
    return CardOut.model_validate(card)


@app.post("/api/upload-logo")
async def upload_logo(
    file: UploadFile = File(...),
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    ext = (file.filename or "logo.png").split(".")[-1].lower()
    mime_map = {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "svg": "image/svg+xml",
    }
    if ext not in mime_map:
        raise HTTPException(status_code=400, detail="Unsupported image format")

    content = await file.read()
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Logo must be under 2MB")

    # Store as a data URI so uploaded logos survive ephemeral cloud container restarts.
    encoded = base64.b64encode(content).decode("ascii")
    logo_url = f"data:{mime_map[ext]};base64,{encoded}"
    merchant.logo_url = logo_url
    card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    if card:
        card.logo_url = logo_url
    db.commit()
    return {"logo_url": logo_url}


# ─── QR Code PNG Helper ─────────────────────────────────────────────────────────

@app.get("/api/qr")
def generate_qr_png(data: str = Query(..., min_length=1)):
    img = qrcode.make(data)
    buf = io.BytesIO()
    img.save(buf)
    return Response(content=buf.getvalue(), media_type="image/png")


# ─── Public Customer Join & Wallet Pass ─────────────────────────────────────────

@app.get("/api/public/join/{join_code}", response_model=PublicJoinInfo)
def get_public_join_info(join_code: str, db: Session = Depends(get_db)):
    card = db.query(LoyaltyCard).filter(LoyaltyCard.join_code == join_code).first()
    if not card:
        raise HTTPException(status_code=404, detail="Loyalty card not found")
    merchant = db.query(Merchant).filter(Merchant.id == card.merchant_id).first()
    return PublicJoinInfo(
        business_name=merchant.business_name,
        logo_url=card.logo_url or merchant.logo_url,
        card_type=card.card_type,
        card_color=card.card_color,
        reward_title=card.reward_title,
        stamps_required=card.stamps_required,
        points_per_visit=card.points_per_visit,
        points_required=card.points_required,
        levels_config=card.levels_config,
        join_code=card.join_code,
    )


@app.post("/api/public/join/{join_code}")
def join_loyalty_card(
    join_code: str,
    payload: PublicJoinRequest,
    db: Session = Depends(get_db),
):
    card = db.query(LoyaltyCard).filter(LoyaltyCard.join_code == join_code).first()
    if not card:
        raise HTTPException(status_code=404, detail="Loyalty card not found")

    merchant = db.query(Merchant).filter(Merchant.id == card.merchant_id).first()
    if merchant:
        is_active, _ = compute_subscription_state(merchant)
        if not is_active:
            raise HTTPException(status_code=403, detail="This shop's loyalty card is currently paused")

    clean_phone = normalize_phone(payload.phone)
    clean_email = payload.email.lower().strip() if payload.email else None

    existing = None
    if clean_phone:
        tail = clean_phone[-10:]
        existing = (
            db.query(Customer)
            .filter(
                Customer.card_id == card.id,
                (Customer.phone == clean_phone) | (Customer.phone.endswith(tail)),
            )
            .first()
        )
    if not existing and clean_email:
        existing = (
            db.query(Customer)
            .filter(
                Customer.card_id == card.id,
                Customer.email == clean_email,
            )
            .first()
        )
    if existing:
        existing.name = payload.name.strip()
        if clean_phone:
            existing.phone = clean_phone
        if clean_email:
            existing.email = clean_email
        existing.marketing_opt_in = payload.marketing_opt_in
        create_or_bump_checkin(db, existing)
        db.commit()
        db.refresh(existing)
        return {"pass_token": existing.pass_token, "customer": CustomerOut.model_validate(existing)}

    customer = Customer(
        merchant_id=card.merchant_id,
        card_id=card.id,
        name=payload.name.strip(),
        phone=clean_phone,
        email=clean_email,
        marketing_opt_in=payload.marketing_opt_in,
        pass_token=uuid.uuid4().hex[:16],
        stamps_count=0,
        points_balance=0,
        visits_count=0,
        tier_level=compute_tier(0, card.levels_config),
    )
    db.add(customer)
    db.flush()
    create_or_bump_checkin(db, customer)
    db.commit()
    db.refresh(customer)
    return {"pass_token": customer.pass_token, "customer": CustomerOut.model_validate(customer)}


@app.post("/api/public/pass/{pass_token}/checkin")
def public_customer_checkin(pass_token: str, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.pass_token == pass_token).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Pass not found")

    merchant = db.query(Merchant).filter(Merchant.id == customer.merchant_id).first()
    if merchant:
        is_active, _ = compute_subscription_state(merchant)
        if not is_active:
            raise HTTPException(status_code=403, detail="This shop's loyalty card is currently paused")

    checkin = create_or_bump_checkin(db, customer)
    db.commit()
    db.refresh(checkin)
    return {
        "checkin_id": checkin.id,
        "status": checkin.status,
        "message": "Checked in! Ready at the counter.",
    }


@app.get("/api/public/pass/{pass_token}")
def get_public_pass(pass_token: str, request: Request, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.pass_token == pass_token).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Pass not found")

    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()
    merchant = db.query(Merchant).filter(Merchant.id == customer.merchant_id).first()
    shop = db.query(Shop).filter(Shop.merchant_id == customer.merchant_id).first()
    messages = (
        db.query(Message)
        .filter(Message.merchant_id == customer.merchant_id)
        .order_by(Message.sent_at.desc())
        .limit(5)
        .all()
    )

    public_base = os.environ.get("PUBLIC_APP_URL", "").strip().rstrip("/") or str(request.base_url).rstrip("/")
    return {
        "customer": CustomerOut.model_validate(customer),
        "card": CardOut.model_validate(card),
        "merchant": {
            "business_name": merchant.business_name,
            "slug": merchant.slug,
            "logo_url": card.logo_url or merchant.logo_url,
        },
        "shop": ShopOut.model_validate(shop) if shop else None,
        "messages": [MessageOut.model_validate(m) for m in messages],
        "wallet_stubs": {
            "google": build_google_wallet_stub(merchant, card, customer, public_base),
            "apple": build_apple_wallet_stub(merchant, card, customer, shop),
        },
    }


@app.get("/api/wallet/google/{pass_token}")
def get_google_wallet_payload(pass_token: str, request: Request, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.pass_token == pass_token).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Pass not found")
    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()
    merchant = db.query(Merchant).filter(Merchant.id == customer.merchant_id).first()
    public_base = os.environ.get("PUBLIC_APP_URL", "").strip().rstrip("/") or str(request.base_url).rstrip("/")
    return build_google_wallet_stub(merchant, card, customer, public_base)


@app.get("/api/wallet/apple/{pass_token}")
def get_apple_wallet_payload(pass_token: str, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.pass_token == pass_token).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Pass not found")
    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()
    merchant = db.query(Merchant).filter(Merchant.id == customer.merchant_id).first()
    shop = db.query(Shop).filter(Shop.merchant_id == customer.merchant_id).first()
    return build_apple_wallet_stub(merchant, card, customer, shop)


# ─── Merchant Scan & Stamp ──────────────────────────────────────────────────────

def resolve_customer_for_merchant(token_or_url: str, merchant_id: int, db: Session) -> Customer:
    clean = token_or_url.strip()
    if "/pass/" in clean:
        clean = clean.split("/pass/")[-1].split("?")[0].strip("/")

    digits = re.sub(r"\D", "", clean)
    filters = [
        (Customer.pass_token == clean),
        (Customer.email == clean.lower()),
    ]
    if len(digits) >= 7:
        filters.append(Customer.phone == digits)
        filters.append(Customer.phone.endswith(digits[-10:]))

    combined = filters[0]
    for f in filters[1:]:
        combined = combined | f

    customer = (
        db.query(Customer)
        .filter(Customer.merchant_id == merchant_id, combined)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Cardholder not found for this shop")
    return customer


@app.get("/api/scan/lookup")
def scan_lookup(
    token: str = Query(..., min_length=1),
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    customer = resolve_customer_for_merchant(token, merchant.id, db)
    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()
    return {
        "customer": CustomerOut.model_validate(customer),
        "card": CardOut.model_validate(card),
    }


@app.post("/api/scan/stamp")
def scan_stamp(
    payload: ScanActionRequest,
    merchant: Merchant = Depends(get_active_merchant),
    db: Session = Depends(get_db),
):
    customer = resolve_customer_for_merchant(payload.pass_token, merchant.id, db)

    now = datetime.now(timezone.utc)
    last_stamped = ensure_utc(customer.last_stamped_at)
    if last_stamped and (now - last_stamped) < timedelta(seconds=60):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Already stamped a minute ago",
        )

    note, card = apply_visit_loyalty(db, merchant, customer, amount=payload.amount, now=now)
    db.commit()
    db.refresh(customer)

    return {
        "message": f"{note} added",
        "customer": CustomerOut.model_validate(customer),
        "card": CardOut.model_validate(card),
    }


@app.post("/api/scan/redeem")
def scan_redeem(
    payload: ScanActionRequest,
    merchant: Merchant = Depends(get_active_merchant),
    db: Session = Depends(get_db),
):
    customer = resolve_customer_for_merchant(payload.pass_token, merchant.id, db)
    card = db.query(LoyaltyCard).filter(LoyaltyCard.id == customer.card_id).first()

    if card.card_type == "stamps":
        if customer.stamps_count < card.stamps_required:
            raise HTTPException(
                status_code=400,
                detail=f"Needs {card.stamps_required - customer.stamps_count} more stamps to redeem",
            )
        customer.stamps_count -= card.stamps_required
    elif card.card_type == "points":
        if customer.points_balance < card.points_required:
            raise HTTPException(
                status_code=400,
                detail=f"Needs {card.points_required - customer.points_balance} more points to redeem",
            )
        customer.points_balance -= card.points_required

    customer.rewards_redeemed += 1
    tx = Transaction(
        merchant_id=merchant.id,
        customer_id=customer.id,
        card_id=card.id,
        type="reward_redeemed",
        delta=1,
        note=f"Redeemed: {card.reward_title}",
    )
    db.add(tx)
    resolve_pending_checkins(db, customer.id, datetime.now(timezone.utc))
    db.commit()
    db.refresh(customer)

    return {
        "message": f"Reward given: {card.reward_title}",
        "customer": CustomerOut.model_validate(customer),
    }


@app.get("/api/checkins")
def list_pending_checkins(
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(hours=4)
    rows = (
        db.query(CheckIn, Customer)
        .join(Customer, Customer.id == CheckIn.customer_id)
        .filter(
            CheckIn.merchant_id == merchant.id,
            CheckIn.status == "pending",
            CheckIn.created_at >= cutoff,
        )
        .order_by(CheckIn.created_at.desc())
        .all()
    )
    card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
    return {
        "card": CardOut.model_validate(card) if card else None,
        "checkins": [
            {
                "id": ci.id,
                "created_at": ci.created_at,
                "customer": CustomerOut.model_validate(cust),
            }
            for ci, cust in rows
        ],
    }


@app.delete("/api/checkins/{checkin_id}")
def dismiss_checkin(
    checkin_id: int,
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    ci = (
        db.query(CheckIn)
        .filter(CheckIn.id == checkin_id, CheckIn.merchant_id == merchant.id)
        .first()
    )
    if not ci:
        raise HTTPException(status_code=404, detail="Check-in not found")
    ci.status = "dismissed"
    ci.resolved_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


# ─── Customers ──────────────────────────────────────────────────────────────────

@app.get("/api/customers")
def list_customers(
    q: str = Query(default=""),
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    query = db.query(Customer).filter(Customer.merchant_id == merchant.id)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            (Customer.name.ilike(like))
            | (Customer.email.ilike(like))
            | (Customer.phone.ilike(like))
        )
    customers = query.order_by(Customer.created_at.desc()).all()
    return [CustomerOut.model_validate(c) for c in customers]


# ─── Messages (Push Offers) ─────────────────────────────────────────────────────

@app.get("/api/messages")
def list_messages(
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    opt_in_customers = (
        db.query(Customer)
        .filter(Customer.merchant_id == merchant.id, Customer.marketing_opt_in.is_(True))
        .order_by(Customer.created_at.desc())
        .all()
    )
    msgs = (
        db.query(Message)
        .filter(Message.merchant_id == merchant.id)
        .order_by(Message.sent_at.desc())
        .all()
    )
    return {
        "audience_count": len(opt_in_customers),
        "whatsapp_recipients": [
            {
                "id": c.id,
                "name": c.name,
                "phone": c.phone,
                "pass_token": c.pass_token,
            }
            for c in opt_in_customers
            if c.phone
        ],
        "messages": [MessageOut.model_validate(m) for m in msgs],
    }


@app.post("/api/messages", response_model=MessageOut)
def send_message(
    payload: MessageCreate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    recipients = (
        db.query(Customer)
        .filter(Customer.merchant_id == merchant.id, Customer.marketing_opt_in.is_(True))
        .count()
    )
    msg = Message(
        merchant_id=merchant.id,
        title=payload.title.strip() or merchant.business_name,
        body=payload.body.strip(),
        audience=payload.audience,
        recipients_count=recipients,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return MessageOut.model_validate(msg)


# ─── Shops (Geopush) ────────────────────────────────────────────────────────────

@app.get("/api/shops/current", response_model=ShopOut)
def get_current_shop(
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    shop = db.query(Shop).filter(Shop.merchant_id == merchant.id).first()
    if not shop:
        shop = Shop(
            merchant_id=merchant.id,
            name=merchant.business_name,
            address="",
            latitude=23.0225,
            longitude=72.5714,
            radius_meters=150,
            nearby_enabled=True,
            nearby_message="Paas hi ho? Aaj ki coffee pe stamp pakka.",
        )
        db.add(shop)
        db.commit()
        db.refresh(shop)
    return ShopOut.model_validate(shop)


@app.put("/api/shops/current", response_model=ShopOut)
def update_current_shop(
    payload: ShopUpdate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    shop = db.query(Shop).filter(Shop.merchant_id == merchant.id).first()
    if not shop:
        shop = Shop(merchant_id=merchant.id, name=payload.name)
        db.add(shop)

    shop.name = payload.name.strip()
    shop.address = payload.address.strip()
    shop.latitude = payload.latitude
    shop.longitude = payload.longitude
    shop.radius_meters = payload.radius_meters
    shop.nearby_enabled = payload.nearby_enabled
    shop.nearby_message = payload.nearby_message.strip()

    db.commit()
    db.refresh(shop)
    return ShopOut.model_validate(shop)


# ─── Reports & Analytics ────────────────────────────────────────────────────────

@app.get("/api/reports")
def get_reports(
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)
    sixty_days_ago = now - timedelta(days=60)

    new_customers_30 = (
        db.query(Customer)
        .filter(Customer.merchant_id == merchant.id, Customer.created_at >= thirty_days_ago)
        .count()
    )
    prev_customers_30 = (
        db.query(Customer)
        .filter(
            Customer.merchant_id == merchant.id,
            Customer.created_at >= sixty_days_ago,
            Customer.created_at < thirty_days_ago,
        )
        .count()
    )

    stamps_30 = (
        db.query(func.coalesce(func.sum(Transaction.delta), 0))
        .filter(
            Transaction.merchant_id == merchant.id,
            Transaction.type.in_(["stamp", "tier_upgrade"]),
            Transaction.created_at >= thirty_days_ago,
        )
        .scalar()
    )
    prev_stamps_30 = (
        db.query(func.coalesce(func.sum(Transaction.delta), 0))
        .filter(
            Transaction.merchant_id == merchant.id,
            Transaction.type.in_(["stamp", "tier_upgrade"]),
            Transaction.created_at >= sixty_days_ago,
            Transaction.created_at < thirty_days_ago,
        )
        .scalar()
    )

    rewards_30 = (
        db.query(Transaction)
        .filter(
            Transaction.merchant_id == merchant.id,
            Transaction.type == "reward_redeemed",
            Transaction.created_at >= thirty_days_ago,
        )
        .count()
    )
    prev_rewards_30 = (
        db.query(Transaction)
        .filter(
            Transaction.merchant_id == merchant.id,
            Transaction.type == "reward_redeemed",
            Transaction.created_at >= sixty_days_ago,
            Transaction.created_at < thirty_days_ago,
        )
        .count()
    )

    def pct_change(curr: int, prev: int) -> int:
        if prev <= 0:
            return 100 if curr > 0 else 0
        return round(((curr - prev) / prev) * 100)

    # 12-week bar chart (W1..W12)
    txs = (
        db.query(Transaction)
        .filter(
            Transaction.merchant_id == merchant.id,
            Transaction.created_at >= now - timedelta(weeks=12),
        )
        .all()
    )
    weekly = [0] * 12
    for tx in txs:
        created = ensure_utc(tx.created_at)
        days_ago = max(0, (now - created).days)
        week_from_end = min(11, days_ago // 7)
        idx = 11 - week_from_end
        weekly[idx] += 1

    return {
        "period_label": now.strftime("%B %Y"),
        "kpis": {
            "new_customers": {
                "value": new_customers_30,
                "change_pct": pct_change(new_customers_30, prev_customers_30),
            },
            "stamps_given": {
                "value": int(stamps_30 or 0),
                "change_pct": pct_change(int(stamps_30 or 0), int(prev_stamps_30 or 0)),
            },
            "rewards": {
                "value": rewards_30,
                "change_pct": pct_change(rewards_30, prev_rewards_30),
            },
        },
        "visits_per_week": [
            {"label": f"W{i + 1}", "visits": weekly[i], "is_current": i == 11}
            for i in range(12)
        ],
    }


# ─── Super Admin (Platform Owner Controls) ───────────────────────────────────────

@app.get("/api/admin/merchants")
def admin_list_merchants(
    _admin: Merchant = Depends(get_super_admin),
    db: Session = Depends(get_db),
):
    merchants = db.query(Merchant).order_by(Merchant.created_at.desc()).all()

    customer_counts = dict(
        db.query(Customer.merchant_id, func.count(Customer.id))
        .group_by(Customer.merchant_id)
        .all()
    )
    stamp_counts = dict(
        db.query(Transaction.merchant_id, func.coalesce(func.sum(Transaction.delta), 0))
        .filter(Transaction.type.in_(["stamp", "tier_upgrade"]))
        .group_by(Transaction.merchant_id)
        .all()
    )

    items = []
    active_paid = 0
    on_trial = 0
    locked_count = 0

    for m in merchants:
        is_active, days_left = compute_subscription_state(m)
        if not m.is_super_admin and m.email != "demo@nexuscafe.com":
            if not is_active:
                locked_count += 1
            elif m.plan_name == "trial":
                on_trial += 1
            else:
                active_paid += 1

        items.append(
            {
                "id": m.id,
                "business_name": m.business_name,
                "email": m.email,
                "slug": m.slug,
                "is_super_admin": m.is_super_admin,
                "plan_name": m.plan_name,
                "subscription_status": m.subscription_status,
                "trial_ends_at": m.trial_ends_at,
                "subscription_active": is_active,
                "days_remaining": days_left,
                "notes": m.notes or "",
                "customers_count": int(customer_counts.get(m.id, 0)),
                "stamps_count": int(stamp_counts.get(m.id, 0) or 0),
                "created_at": m.created_at,
            }
        )

    return {
        "summary": {
            "total_shops": len(merchants),
            "active_paid": active_paid,
            "on_trial": on_trial,
            "locked": locked_count,
            "total_customers": sum(customer_counts.values()),
        },
        "merchants": items,
    }


@app.put("/api/admin/merchants/{merchant_id}")
def admin_update_merchant(
    merchant_id: int,
    payload: AdminMerchantUpdate,
    _admin: Merchant = Depends(get_super_admin),
    db: Session = Depends(get_db),
):
    target = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Merchant not found")

    if payload.plan_name is not None:
        target.plan_name = payload.plan_name
    if payload.subscription_status is not None:
        target.subscription_status = payload.subscription_status
    if payload.notes is not None:
        target.notes = payload.notes.strip()
    if payload.extend_days is not None:
        now = datetime.now(timezone.utc)
        current_end = ensure_utc(target.trial_ends_at)
        base = current_end if (current_end and current_end > now) else now
        target.trial_ends_at = base + timedelta(days=payload.extend_days)
        target.subscription_status = "active"
    if payload.new_password:
        target.password_hash = hash_password(payload.new_password)

    db.commit()
    db.refresh(target)
    is_active, days_left = compute_subscription_state(target)
    return {
        "id": target.id,
        "plan_name": target.plan_name,
        "subscription_status": target.subscription_status,
        "trial_ends_at": target.trial_ends_at,
        "subscription_active": is_active,
        "days_remaining": days_left,
        "notes": target.notes or "",
    }


# ─── POS Menu Management ────────────────────────────────────────────────────────

@app.get("/api/menu", response_model=list[MenuItemOut])
def list_menu_items(
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(MenuItem)
        .filter(MenuItem.merchant_id == merchant.id)
        .order_by(MenuItem.category.asc(), MenuItem.name.asc())
        .all()
    )
    return [MenuItemOut.model_validate(r) for r in rows]


@app.post("/api/menu", response_model=MenuItemOut)
def create_menu_item(
    payload: MenuItemCreate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    item = MenuItem(
        merchant_id=merchant.id,
        name=payload.name.strip(),
        category=payload.category.strip() or "Beverages",
        price=round(float(payload.price), 2),
        is_available=payload.is_available,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return MenuItemOut.model_validate(item)


@app.post("/api/menu/seed-sample")
def seed_menu_sample(
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    added = seed_sample_menu_for_merchant(db, merchant.id)
    return {"added": added}


@app.put("/api/menu/{item_id}", response_model=MenuItemOut)
def update_menu_item(
    item_id: int,
    payload: MenuItemUpdate,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    item = (
        db.query(MenuItem)
        .filter(MenuItem.id == item_id, MenuItem.merchant_id == merchant.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    if payload.name is not None:
        item.name = payload.name.strip()
    if payload.category is not None:
        item.category = payload.category.strip() or item.category
    if payload.price is not None:
        item.price = round(float(payload.price), 2)
    if payload.is_available is not None:
        item.is_available = payload.is_available
    db.commit()
    db.refresh(item)
    return MenuItemOut.model_validate(item)


@app.delete("/api/menu/{item_id}")
def delete_menu_item(
    item_id: int,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    item = (
        db.query(MenuItem)
        .filter(MenuItem.id == item_id, MenuItem.merchant_id == merchant.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    db.delete(item)
    db.commit()
    return {"ok": True}


# ─── Quick Billing & Day Closing ────────────────────────────────────────────────

@app.post("/api/bills")
def create_bill(
    payload: BillCreate,
    auth_info: Tuple[Merchant, str, Optional[str]] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    merchant, role, staff_name = auth_info
    is_active, _ = compute_subscription_state(merchant)
    if not is_active:
        raise HTTPException(
            status_code=402,
            detail="Your BitePass trial or subscription has expired. Contact BitePass support to renew.",
        )

    line_items = []
    subtotal = 0.0
    for line in payload.items:
        if line.menu_item_id is not None:
            menu_item = (
                db.query(MenuItem)
                .filter(MenuItem.id == line.menu_item_id, MenuItem.merchant_id == merchant.id)
                .first()
            )
            if not menu_item:
                raise HTTPException(status_code=404, detail="One of the selected menu items was not found")
            item_name = menu_item.name
            item_cat = menu_item.category
            unit_price = float(menu_item.price)
        else:
            if not line.name or not line.name.strip() or line.unit_price is None:
                raise HTTPException(status_code=400, detail="Custom item requires name and unit_price")
            item_name = line.name.strip()
            item_cat = "Custom"
            unit_price = float(line.unit_price)

        line_total = round(unit_price * line.qty, 2)
        subtotal += line_total
        line_items.append({
            "menu_item_id": line.menu_item_id,
            "name": item_name,
            "category": item_cat,
            "qty": line.qty,
            "unit_price": round(unit_price, 2),
            "line_total": line_total,
        })

    subtotal = round(subtotal, 2)
    discount = round(float(payload.discount or 0.0), 2)
    if discount > subtotal:
        raise HTTPException(status_code=400, detail="Discount cannot exceed subtotal")
    total_amount = round(subtotal - discount, 2)

    customer: Optional[Customer] = None
    loyalty_awarded = False
    loyalty_note: Optional[str] = None
    now = datetime.now(timezone.utc)

    lookup_val = (payload.customer_lookup or "").strip()
    if lookup_val:
        try:
            customer = resolve_customer_for_merchant(lookup_val, merchant.id, db)
        except HTTPException:
            digits = re.sub(r"\D", "", lookup_val)
            if len(digits) >= 7:
                card = db.query(LoyaltyCard).filter(LoyaltyCard.merchant_id == merchant.id).first()
                if not card:
                    card = create_default_merchant_assets(db, merchant)
                guest_name = (payload.customer_name or "").strip() or f"Guest {digits[-4:]}"
                customer = Customer(
                    merchant_id=merchant.id,
                    card_id=card.id,
                    name=guest_name,
                    phone=digits,
                    email=None,
                    marketing_opt_in=True,
                    pass_token=uuid.uuid4().hex[:16],
                    stamps_count=0,
                    points_balance=0,
                    visits_count=0,
                    tier_level=compute_tier(0, card.levels_config),
                )
                db.add(customer)
                db.flush()
                loyalty_note = "New loyalty card created"

    if customer and payload.award_loyalty:
        last_stamped = ensure_utc(customer.last_stamped_at)
        if last_stamped and (now - last_stamped) < timedelta(seconds=60):
            loyalty_note = "Bill paid (customer was already stamped within 60s)"
        else:
            note, _ = apply_visit_loyalty(db, merchant, customer, now=now)
            loyalty_awarded = True
            loyalty_note = f"{note} awarded to {customer.name}"

    existing_count = db.query(Bill).filter(Bill.merchant_id == merchant.id).count()
    bill_number = f"BP-{existing_count + 1:04d}"
    creator = f"Staff: {staff_name}" if role == "staff" and staff_name else merchant.business_name

    bill = Bill(
        merchant_id=merchant.id,
        bill_number=bill_number,
        customer_id=customer.id if customer else None,
        customer_name=customer.name if customer else (payload.customer_name.strip() if payload.customer_name else None),
        customer_phone=customer.phone if customer else None,
        table_label=payload.table_label.strip() if payload.table_label and payload.table_label.strip() else "Counter",
        subtotal=subtotal,
        discount=discount,
        total_amount=total_amount,
        payment_mode=payload.payment_mode,
        items_json=json.dumps(line_items),
        loyalty_awarded=loyalty_awarded,
        created_by=creator,
        created_at=now,
    )
    db.add(bill)
    db.commit()
    db.refresh(bill)
    if customer:
        db.refresh(customer)

    return {
        "bill": serialize_bill(bill),
        "customer": CustomerOut.model_validate(customer) if customer else None,
        "loyalty_note": loyalty_note,
    }


@app.get("/api/billing/day-closing")
def get_day_closing(
    date: Optional[str] = Query(default=None),
    tz_offset_minutes: int = Query(default=330, ge=-720, le=840),
    merchant: Merchant = Depends(get_current_merchant),
    db: Session = Depends(get_db),
):
    start_utc, end_utc, resolved_date = get_local_day_bounds_utc(date, tz_offset_minutes)
    summary = compute_bills_summary(db, merchant.id, start_utc, end_utc)
    summary["date"] = resolved_date
    return summary


# ─── Expenses & Profit (Owner Only) ─────────────────────────────────────────────

@app.get("/api/expenses")
def list_expenses_and_profit(
    tz_offset_minutes: int = Query(default=330, ge=-720, le=840),
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    day_start, day_end, today_str = get_local_day_bounds_utc(None, tz_offset_minutes)
    month_start, month_end = get_local_month_bounds_utc(tz_offset_minutes)

    day_sales_summary = compute_bills_summary(db, merchant.id, day_start, day_end)
    month_sales_summary = compute_bills_summary(db, merchant.id, month_start, month_end)

    month_expenses = (
        db.query(Expense)
        .filter(
            Expense.merchant_id == merchant.id,
            Expense.expense_date >= month_start,
            Expense.expense_date < month_end,
        )
        .order_by(Expense.expense_date.desc(), Expense.id.desc())
        .all()
    )
    recent_expenses = (
        db.query(Expense)
        .filter(Expense.merchant_id == merchant.id)
        .order_by(Expense.expense_date.desc(), Expense.id.desc())
        .limit(50)
        .all()
    )

    today_exp_total = 0.0
    month_exp_total = 0.0
    category_totals: dict[str, float] = {}
    for exp in month_expenses:
        amt = round(float(exp.amount or 0), 2)
        month_exp_total += amt
        category_totals[exp.category] = round(category_totals.get(exp.category, 0.0) + amt, 2)
        exp_dt = ensure_utc(exp.expense_date)
        if exp_dt and day_start <= exp_dt < day_end:
            today_exp_total += amt

    today_exp_total = round(today_exp_total, 2)
    month_exp_total = round(month_exp_total, 2)
    today_sales = day_sales_summary["total_sales"]
    month_sales = month_sales_summary["total_sales"]

    return {
        "today_date": today_str,
        "summary": {
            "today_sales": today_sales,
            "today_expenses": today_exp_total,
            "today_profit": round(today_sales - today_exp_total, 2),
            "month_sales": month_sales,
            "month_expenses": month_exp_total,
            "month_profit": round(month_sales - month_exp_total, 2),
            "cash_today": day_sales_summary["cash_total"],
            "upi_today": day_sales_summary["upi_total"],
            "card_today": day_sales_summary["card_total"],
        },
        "expense_by_category": [
            {"category": cat, "amount": amt}
            for cat, amt in sorted(category_totals.items(), key=lambda kv: kv[1], reverse=True)
        ],
        "top_items": month_sales_summary["top_items"],
        "expenses": [ExpenseOut.model_validate(e) for e in recent_expenses],
    }


@app.post("/api/expenses", response_model=ExpenseOut)
def create_expense(
    payload: ExpenseCreate,
    tz_offset_minutes: int = Query(default=330, ge=-720, le=840),
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    if payload.expense_date and payload.expense_date.strip():
        start_utc, _, _ = get_local_day_bounds_utc(payload.expense_date, tz_offset_minutes)
        exp_dt = start_utc + timedelta(hours=12)
    else:
        exp_dt = datetime.now(timezone.utc)

    exp = Expense(
        merchant_id=merchant.id,
        title=payload.title.strip(),
        category=payload.category.strip() or "Other",
        amount=round(float(payload.amount), 2),
        note=payload.note.strip() if payload.note else None,
        expense_date=exp_dt,
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return ExpenseOut.model_validate(exp)


@app.delete("/api/expenses/{expense_id}")
def delete_expense(
    expense_id: int,
    merchant: Merchant = Depends(get_owner_merchant),
    db: Session = Depends(get_db),
):
    exp = (
        db.query(Expense)
        .filter(Expense.id == expense_id, Expense.merchant_id == merchant.id)
        .first()
    )
    if not exp:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(exp)
    db.commit()
    return {"ok": True}
