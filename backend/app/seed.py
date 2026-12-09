from datetime import datetime, timedelta, timezone
import json
import os
import random
import uuid
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import Bill, Customer, Expense, LoyaltyCard, MenuItem, Merchant, Message, Shop, Transaction

SAMPLE_CAFE_MENU = [
    ("Cold Coffee", "Beverages", 140),
    ("Masala Chai", "Beverages", 40),
    ("Cappuccino", "Beverages", 120),
    ("Iced Lemon Tea", "Beverages", 90),
    ("Paneer Grilled Sandwich", "Snacks", 160),
    ("Peri Peri Fries", "Snacks", 110),
    ("Classic Masala Maggi", "Snacks", 80),
    ("Cheese Garlic Bread", "Snacks", 130),
    ("Chocolate Brownie", "Desserts", 110),
]


def seed_sample_menu_for_merchant(db: Session, merchant_id: int) -> int:
    existing_names = {
        row[0].strip().lower()
        for row in db.query(MenuItem.name).filter(MenuItem.merchant_id == merchant_id).all()
    }
    added = 0
    for name, category, price in SAMPLE_CAFE_MENU:
        if name.lower() not in existing_names:
            db.add(
                MenuItem(
                    merchant_id=merchant_id,
                    name=name,
                    category=category,
                    price=float(price),
                    is_available=True,
                )
            )
            added += 1
    if added:
        db.commit()
    return added


def ensure_demo_pos_seed(db: Session, merchant: Merchant) -> None:
    if db.query(MenuItem).filter(MenuItem.merchant_id == merchant.id).count() == 0:
        seed_sample_menu_for_merchant(db, merchant.id)

    now = datetime.now(timezone.utc)
    if db.query(Bill).filter(Bill.merchant_id == merchant.id).count() == 0:
        sample_bills = [
            (
                "BP-0001",
                "Table 2",
                "upi",
                [{"name": "Cold Coffee", "category": "Beverages", "qty": 2, "unit_price": 140, "line_total": 280},
                 {"name": "Paneer Grilled Sandwich", "category": "Snacks", "qty": 1, "unit_price": 160, "line_total": 160}],
                440.0,
                0,
            ),
            (
                "BP-0002",
                "Counter",
                "cash",
                [{"name": "Masala Chai", "category": "Beverages", "qty": 3, "unit_price": 40, "line_total": 120},
                 {"name": "Classic Masala Maggi", "category": "Snacks", "qty": 2, "unit_price": 80, "line_total": 160}],
                280.0,
                1,
            ),
            (
                "BP-0003",
                "Table 5",
                "card",
                [{"name": "Cappuccino", "category": "Beverages", "qty": 2, "unit_price": 120, "line_total": 240},
                 {"name": "Chocolate Brownie", "category": "Desserts", "qty": 1, "unit_price": 110, "line_total": 110}],
                350.0,
                2,
            ),
        ]
        for num, tbl, mode, items, total, hrs_ago in sample_bills:
            db.add(
                Bill(
                    merchant_id=merchant.id,
                    bill_number=num,
                    table_label=tbl,
                    subtotal=total,
                    discount=0.0,
                    total_amount=total,
                    payment_mode=mode,
                    items_json=json.dumps(items),
                    loyalty_awarded=False,
                    created_by="Nexus Café",
                    created_at=now - timedelta(hours=hrs_ago),
                )
            )
        db.commit()

    if db.query(Expense).filter(Expense.merchant_id == merchant.id).count() == 0:
        db.add_all([
            Expense(
                merchant_id=merchant.id,
                title="Milk & Paneer (Morning Dairy)",
                category="Vendor",
                amount=420.0,
                note="Daily dairy supply",
                expense_date=now - timedelta(hours=4),
            ),
            Expense(
                merchant_id=merchant.id,
                title="Fresh Vegetables & Bread",
                category="Kitchen",
                amount=310.0,
                note="Sandwich & kitchen prep",
                expense_date=now - timedelta(hours=3),
            ),
        ])
        db.commit()


def seed_demo_merchant(db: Session) -> None:
    existing = db.query(Merchant).filter(Merchant.email == "demo@nexuscafe.com").first()
    if existing:
        ensure_demo_pos_seed(db, existing)
        return

    now = datetime.now(timezone.utc)
    merchant = Merchant(
        email="demo@nexuscafe.com",
        password_hash=hash_password("demo1234"),
        business_name="Nexus Café",
        slug="nexus-cafe",
        logo_url=None,
        plan_name="pro",
        subscription_status="active",
    )
    db.add(merchant)
    db.flush()

    card = LoyaltyCard(
        merchant_id=merchant.id,
        card_type="stamps",
        card_color="#143628",
        reward_title="Cold Coffee",
        stamps_required=10,
        points_per_visit=50,
        points_required=500,
        join_code="nexus-cafe-card",
        is_active=True,
    )
    db.add(card)
    db.flush()

    shop = Shop(
        merchant_id=merchant.id,
        name="Nexus Café",
        address="CG Road, Navrangpura, Ahmedabad",
        latitude=23.0301,
        longitude=72.5594,
        radius_meters=150,
        nearby_enabled=True,
        nearby_message="Paas hi ho? Aaj ki coffee pe stamp pakka.",
    )
    db.add(shop)

    sample_customers = [
        ("Aisha K.", "9876501001", "aisha.k@gmail.com", 3, 279, 6, "Silver", 0, 0, "aisha-nexus-demo-001"),
        ("Rohan Patel", "9876501002", "rohan.p@gmail.com", 8, 420, 14, "Gold", 1, 1, "rohan-nexus-demo-002"),
        ("Meera Shah", "9876501003", "meera.s@gmail.com", 5, 310, 8, "Silver", 1, 0, "meera-nexus-demo-003"),
        ("Kabir Mehta", "9876501004", "kabir.m@gmail.com", 2, 120, 2, "Bronze", 0, 0, "kabir-nexus-demo-004"),
        ("Zoya Khan", "9876501005", "zoya.k@gmail.com", 9, 460, 16, "Gold", 2, 1, "zoya-nexus-demo-005"),
        ("Devansh Joshi", "9876501006", "devansh.j@gmail.com", 6, 320, 9, "Silver", 1, 1, "devansh-nexus-demo-006"),
    ]

    created_customers = []
    for idx, (name, phone, email, stamps, pts, visits, tier, earned, redeemed, token) in enumerate(sample_customers):
        c = Customer(
            merchant_id=merchant.id,
            card_id=card.id,
            name=name,
            phone=phone,
            email=email,
            marketing_opt_in=True,
            pass_token=token,
            stamps_count=stamps,
            points_balance=pts,
            visits_count=visits,
            tier_level=tier,
            rewards_earned=earned,
            rewards_redeemed=redeemed,
            last_stamped_at=now - timedelta(hours=4 + idx * 5),
            last_visit_at=now - timedelta(hours=4 + idx * 5),
            created_at=now - timedelta(days=25 - idx * 3),
        )
        db.add(c)
        created_customers.append(c)
    db.flush()

    # Seed 12 weeks of realistic transactions for Reports chart (W1..W12)
    rng = random.Random(42)
    weekly_counts = [18, 22, 26, 29, 31, 35, 38, 36, 42, 46, 51, 58]
    for w_idx, count in enumerate(weekly_counts):
        weeks_ago = 11 - w_idx
        for i in range(count):
            cust = created_customers[i % len(created_customers)]
            tx_time = now - timedelta(weeks=weeks_ago, days=rng.randint(0, 6), hours=rng.randint(1, 12))
            tx = Transaction(
                merchant_id=merchant.id,
                customer_id=cust.id,
                card_id=card.id,
                type="stamp",
                delta=1,
                note="Visit stamp",
                created_at=tx_time,
            )
            db.add(tx)
            if i % 10 == 0:
                db.add(
                    Transaction(
                        merchant_id=merchant.id,
                        customer_id=cust.id,
                        card_id=card.id,
                        type="reward_redeemed",
                        delta=1,
                        note=f"Redeemed {card.reward_title}",
                        created_at=tx_time + timedelta(minutes=5),
                    )
                )

    msg = Message(
        merchant_id=merchant.id,
        title="Happy Hour",
        body="Aaj 5 baje tak har coffee pe double stamp. Aa jaiye!",
        audience="all",
        recipients_count=len(created_customers),
        sent_at=now - timedelta(hours=3),
    )
    db.add(msg)
    db.commit()
    ensure_demo_pos_seed(db, merchant)


def create_default_merchant_assets(db: Session, merchant: Merchant) -> LoyaltyCard:
    join_code = f"{merchant.slug}-{uuid.uuid4().hex[:6]}"
    card = LoyaltyCard(
        merchant_id=merchant.id,
        card_type="stamps",
        card_color="#143628",
        logo_url=merchant.logo_url,
        reward_title="Free Coffee",
        stamps_required=10,
        points_per_visit=50,
        points_required=500,
        join_code=join_code,
        is_active=True,
    )
    db.add(card)

    shop = Shop(
        merchant_id=merchant.id,
        name=merchant.business_name,
        address="Main Street",
        latitude=23.0225,
        longitude=72.5714,
        radius_meters=150,
        nearby_enabled=True,
        nearby_message=f"Near {merchant.business_name}? Drop in for your next stamp!",
    )
    db.add(shop)
    db.commit()
    db.refresh(card)
    return card


def seed_super_admin(db: Session) -> None:
    admin_email = os.environ.get("BITEPASS_ADMIN_EMAIL", "admin@bitepass.app").strip().lower()
    admin_password = os.environ.get("BITEPASS_ADMIN_PASSWORD", "bitepassadmin123")
    extra_admins = [
        e.strip().lower()
        for e in os.environ.get("BITEPASS_ADMIN_EMAILS", "").split(",")
        if e.strip()
    ]

    if admin_email:
        admin = db.query(Merchant).filter(Merchant.email == admin_email).first()
        if not admin:
            admin = Merchant(
                email=admin_email,
                password_hash=hash_password(admin_password),
                business_name="BitePass HQ",
                slug="bitepass-hq",
                is_super_admin=True,
                plan_name="pro",
                subscription_status="active",
            )
            db.add(admin)
            db.flush()
            create_default_merchant_assets(db, admin)
        elif not admin.is_super_admin or admin.subscription_status != "active":
            admin.is_super_admin = True
            admin.plan_name = "pro"
            admin.subscription_status = "active"
            db.commit()

    for extra_email in extra_admins:
        m = db.query(Merchant).filter(Merchant.email == extra_email).first()
        if m and not m.is_super_admin:
            m.is_super_admin = True
            m.subscription_status = "active"
            db.commit()
