from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def run_tests():
    # Trigger startup seed
    with TestClient(app) as c:
        # 1. Demo merchant login
        r = c.post("/api/auth/login", json={"email": "demo@nexuscafe.com", "password": "demo1234"})
        assert r.status_code == 200, r.text
        demo_token = r.json()["access_token"]
        demo_headers = {"Authorization": f"Bearer {demo_token}"}

        # 2. Check demo home, card, customers, messages, shops, reports
        r = c.get("/api/dashboard/home", headers=demo_headers)
        assert r.status_code == 200 and r.json()["merchant"]["business_name"] == "Nexus Café"

        r = c.get("/api/reports", headers=demo_headers)
        assert r.status_code == 200 and len(r.json()["visits_per_week"]) == 12

        # 3. Register a brand-new multi-tenant merchant
        new_email = "brew@chaihouse.com"
        r = c.post(
            "/api/auth/register",
            json={"email": new_email, "password": "password123", "business_name": "Chai House"},
        )
        if r.status_code == 400:
            r = c.post("/api/auth/login", json={"email": new_email, "password": "password123"})
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 4. Update card design
        r = c.put(
            "/api/cards/current",
            headers=headers,
            json={
                "card_type": "stamps",
                "card_color": "#0F4C5C",
                "reward_title": "Masala Chai",
                "stamps_required": 5,
                "points_per_visit": 50,
                "points_required": 500,
            },
        )
        assert r.status_code == 200, r.text
        join_code = r.json()["join_code"]

        # 5. Public customer join via QR code
        r = c.get(f"/api/public/join/{join_code}")
        assert r.status_code == 200 and r.json()["business_name"] == "Chai House"

        r = c.post(
            f"/api/public/join/{join_code}",
            json={"name": "Priya S.", "email": "priya@example.com", "marketing_opt_in": True},
        )
        assert r.status_code == 200, r.text
        pass_token = r.json()["pass_token"]

        # 6. Public wallet pass + Google/Apple wallet stubs
        r = c.get(f"/api/public/pass/{pass_token}")
        assert r.status_code == 200
        assert "wallet_stubs" in r.json()
        assert "google" in r.json()["wallet_stubs"] and "apple" in r.json()["wallet_stubs"]

        # 7. Scan & stamp + duplicate cooldown check
        r = c.post("/api/scan/stamp", headers=headers, json={"pass_token": pass_token})
        assert r.status_code == 200, r.text
        assert r.json()["customer"]["stamps_count"] == 1

        # Second immediate stamp must return 409 "Already stamped a minute ago"
        r = c.post("/api/scan/stamp", headers=headers, json={"pass_token": pass_token})
        assert r.status_code == 409, f"Expected 409 cooldown, got {r.status_code}: {r.text}"
        assert "Already stamped a minute ago" in r.json()["detail"]

        # 8. Broadcast message & Geopush shop update
        r = c.post("/api/messages", headers=headers, json={"title": "Offer", "body": "Double stamps today!"})
        assert r.status_code == 200, r.text
        assert r.json()["recipients_count"] >= 1

        r = c.put(
            "/api/shops/current",
            headers=headers,
            json={
                "name": "Chai House",
                "address": "Law Garden",
                "latitude": 23.025,
                "longitude": 72.56,
                "radius_meters": 200,
                "nearby_enabled": True,
                "nearby_message": "Chai time! Drop in.",
            },
        )
        assert r.status_code == 200, r.text

        # 9. Phone-only customer join & lookup by phone number
        r = c.post(
            f"/api/public/join/{join_code}",
            json={"name": "Raju Bhai", "phone": "9898012345", "marketing_opt_in": True},
        )
        assert r.status_code == 200, r.text
        phone_token = r.json()["pass_token"]
        assert r.json()["customer"]["phone"] == "9898012345"

        r = c.get("/api/scan/lookup?token=9898012345", headers=headers)
        assert r.status_code == 200 and r.json()["customer"]["pass_token"] == phone_token, r.text

        # 10. Super Admin: list shops, lock shop -> 402, unlock + extend -> 200
        r = c.post("/api/auth/login", json={"email": "admin@bitepass.app", "password": "bitepassadmin123"})
        assert r.status_code == 200, r.text
        admin_headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

        r = c.get("/api/admin/merchants", headers=admin_headers)
        assert r.status_code == 200, r.text
        chai_row = next(m for m in r.json()["merchants"] if m["email"] == new_email)

        r = c.put(
            f"/api/admin/merchants/{chai_row['id']}",
            headers=admin_headers,
            json={"subscription_status": "suspended"},
        )
        assert r.status_code == 200 and not r.json()["subscription_active"], r.text

        # Locked merchant must receive 402 on stamp
        r = c.post("/api/scan/stamp", headers=headers, json={"pass_token": phone_token})
        assert r.status_code == 402, f"Expected 402 lock, got {r.status_code}: {r.text}"

        # Reactivate + extend 30 days Pro
        r = c.put(
            f"/api/admin/merchants/{chai_row['id']}",
            headers=admin_headers,
            json={"plan_name": "pro", "extend_days": 30, "subscription_status": "active"},
        )
        assert r.status_code == 200 and r.json()["subscription_active"], r.text

        r = c.post("/api/scan/stamp", headers=headers, json={"pass_token": phone_token})
        assert r.status_code == 200, r.text

        # 11. Customer 1-Tap Check-In -> appears in Live Queue -> cleared after stamp/dismiss
        r = c.get("/api/checkins", headers=headers)
        assert r.status_code == 200 and len(r.json()["checkins"]) == 0, r.text

        r = c.post(f"/api/public/pass/{pass_token}/checkin")
        assert r.status_code == 200 and r.json()["status"] == "pending", r.text

        r = c.get("/api/checkins", headers=headers)
        assert r.status_code == 200 and len(r.json()["checkins"]) == 1, r.text
        ci_id = r.json()["checkins"][0]["id"]

        r = c.delete(f"/api/checkins/{ci_id}", headers=headers)
        assert r.status_code == 200, r.text

        r = c.get("/api/checkins", headers=headers)
        assert r.status_code == 200 and len(r.json()["checkins"]) == 0, r.text

        # 12. Cashier / Staff Role: create staff -> login -> blocked on owner routes -> allowed on stamp
        r = c.post(
            "/api/staff",
            headers=headers,
            json={"name": "Counter Rahul", "email": "rahul@chaihouse.com", "password": "staffpass123"},
        )
        assert r.status_code == 200, r.text
        staff_id = r.json()["id"]

        r = c.post("/api/auth/login", json={"email": "rahul@chaihouse.com", "password": "staffpass123"})
        assert r.status_code == 200, r.text
        assert r.json()["merchant"]["role"] == "staff"
        assert r.json()["merchant"]["staff_name"] == "Counter Rahul"
        staff_headers = {"Authorization": f"Bearer {r.json()['access_token']}"}

        r = c.put(
            "/api/cards/current",
            headers=staff_headers,
            json={"card_type": "stamps", "card_color": "#0F4C5C", "reward_title": "Test", "stamps_required": 5},
        )
        assert r.status_code == 403, f"Expected 403 for staff on cards edit, got {r.status_code}: {r.text}"

        r = c.get("/api/reports", headers=staff_headers)
        assert r.status_code == 403, f"Expected 403 for staff on reports, got {r.status_code}: {r.text}"

        r = c.post(
            f"/api/public/join/{join_code}",
            json={"name": "Staff Scan Customer", "phone": "9898099999", "marketing_opt_in": True},
        )
        assert r.status_code == 200, r.text
        staff_scan_token = r.json()["pass_token"]

        r = c.post("/api/scan/stamp", headers=staff_headers, json={"pass_token": staff_scan_token})
        assert r.status_code == 200 and r.json()["customer"]["stamps_count"] == 1, r.text

        # 13. POS Menu, Quick Billing (Cash/UPI/Card + Auto-Stamp), Day Closing & Expenses/Profit
        r = c.post("/api/menu/seed-sample", headers=headers)
        assert r.status_code == 200 and r.json()["added"] > 0, r.text

        r = c.post(
            "/api/menu",
            headers=headers,
            json={"name": "Special Kulhad Chai", "category": "Beverages", "price": 50},
        )
        assert r.status_code == 200, r.text
        chai_item_id = r.json()["id"]

        # Staff cannot edit menu or view owner expenses/profit
        r = c.post(
            "/api/menu",
            headers=staff_headers,
            json={"name": "Hack Item", "category": "Beverages", "price": 10},
        )
        assert r.status_code == 403, f"Expected 403 for staff menu add, got {r.status_code}: {r.text}"

        r = c.get("/api/expenses", headers=staff_headers)
        assert r.status_code == 403, f"Expected 403 for staff expenses, got {r.status_code}: {r.text}"

        # Staff creates UPI bill with discount & new customer auto-stamp
        r = c.post(
            "/api/bills",
            headers=staff_headers,
            json={
                "items": [{"menu_item_id": chai_item_id, "qty": 3}],
                "payment_mode": "upi",
                "discount": 10,
                "table_label": "Table 4",
                "customer_lookup": "9898077777",
                "customer_name": "POS Guest",
                "award_loyalty": True,
            },
        )
        assert r.status_code == 200, r.text
        bill_res = r.json()
        assert bill_res["bill"]["subtotal"] == 150.0
        assert bill_res["bill"]["total_amount"] == 140.0
        assert bill_res["bill"]["loyalty_awarded"] is True
        assert bill_res["customer"]["stamps_count"] == 1

        # Staff can view Day Closing tally
        r = c.get("/api/billing/day-closing?tz_offset_minutes=330", headers=staff_headers)
        assert r.status_code == 200 and r.json()["upi_total"] >= 140.0, r.text

        # Staff dashboard home omits owner profit figures
        r = c.get("/api/dashboard/home?tz_offset_minutes=330", headers=staff_headers)
        assert r.status_code == 200 and r.json()["finance"] is None, r.text

        # Owner logs expense & verifies net profit + dashboard finance
        r = c.post(
            "/api/expenses?tz_offset_minutes=330",
            headers=headers,
            json={"title": "Milk Supply", "category": "Vendor", "amount": 40},
        )
        assert r.status_code == 200, r.text
        exp_id = r.json()["id"]

        r = c.get("/api/expenses?tz_offset_minutes=330", headers=headers)
        assert r.status_code == 200, r.text
        exp_summary = r.json()["summary"]
        assert exp_summary["today_sales"] >= 140.0
        assert exp_summary["today_expenses"] >= 40.0
        assert exp_summary["today_profit"] == round(exp_summary["today_sales"] - exp_summary["today_expenses"], 2)

        r = c.get("/api/dashboard/home?tz_offset_minutes=330", headers=headers)
        assert r.status_code == 200 and r.json()["finance"]["today_profit"] == exp_summary["today_profit"], r.text

        r = c.delete(f"/api/expenses/{exp_id}", headers=headers)
        assert r.status_code == 200, r.text
        r = c.delete(f"/api/menu/{chai_item_id}", headers=headers)
        assert r.status_code == 200, r.text

        # 14. Staff change password + Owner delete staff + Super Admin reset owner password
        r = c.post(
            "/api/auth/change-password",
            headers=staff_headers,
            json={"current_password": "staffpass123", "new_password": "staffpass999"},
        )
        assert r.status_code == 200, r.text

        r = c.post("/api/auth/login", json={"email": "rahul@chaihouse.com", "password": "staffpass999"})
        assert r.status_code == 200, r.text

        r = c.delete(f"/api/staff/{staff_id}", headers=headers)
        assert r.status_code == 200, r.text

        r = c.put(
            f"/api/admin/merchants/{chai_row['id']}",
            headers=admin_headers,
            json={"new_password": "resetpass123"},
        )
        assert r.status_code == 200, r.text

        r = c.post("/api/auth/login", json={"email": new_email, "password": "resetpass123"})
        assert r.status_code == 200 and r.json()["merchant"]["role"] == "owner", r.text

        print("ALL API INTEGRATION TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
