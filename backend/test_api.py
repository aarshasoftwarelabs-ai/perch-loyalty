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

        print("ALL API INTEGRATION TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
