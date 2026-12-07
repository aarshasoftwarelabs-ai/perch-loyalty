import os
from typing import Any, Dict
import jwt

from .models import Customer, LoyaltyCard, Merchant, Shop


def build_google_wallet_stub(
    merchant: Merchant,
    card: LoyaltyCard,
    customer: Customer,
    public_base_url: str,
) -> Dict[str, Any]:
    """
    Generates a Google Wallet LoyaltyObject + LoyaltyClass payload and unsigned/dev JWT stub.
    To enable live 'Save to Google Wallet' buttons in production:
    1. Set GOOGLE_WALLET_ISSUER_ID and GOOGLE_WALLET_SERVICE_ACCOUNT_KEY env vars.
    2. Sign the JWT with RS256 using your Google Cloud service account private key.
    """
    issuer_id = os.environ.get("GOOGLE_WALLET_ISSUER_ID", "3388000000000000000")
    class_id = f"{issuer_id}.perch_{merchant.slug}_{card.id}"
    object_id = f"{issuer_id}.{customer.pass_token}"

    loyalty_class = {
        "id": class_id,
        "issuerName": merchant.business_name,
        "programName": f"{merchant.business_name} Loyalty Card",
        "hexBackgroundColor": card.card_color,
        "reviewStatus": "UNDER_REVIEW",
    }

    points_label = (
        f"{customer.stamps_count}/{card.stamps_required} Stamps"
        if card.card_type == "stamps"
        else f"{customer.points_balance} Points"
        if card.card_type == "points"
        else f"{customer.tier_level} Member"
    )

    loyalty_object = {
        "id": object_id,
        "classId": class_id,
        "state": "ACTIVE",
        "accountId": customer.pass_token,
        "accountName": customer.name,
        "loyaltyPoints": {
            "label": "Progress",
            "balance": {"string": points_label},
        },
        "barcode": {
            "type": "QR_CODE",
            "value": customer.pass_token,
            "alternateText": customer.pass_token[:8].upper(),
        },
        "textModulesData": [
            {"header": "Next Reward", "body": card.reward_title},
            {"header": "Web Pass", "body": f"{public_base_url}/pass/{customer.pass_token}"},
        ],
    }

    claims = {
        "iss": os.environ.get("GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL", "stub@perch-loyalty.iam.gserviceaccount.com"),
        "aud": "google",
        "typ": "savetowallet",
        "origins": [public_base_url],
        "payload": {
            "loyaltyClasses": [loyalty_class],
            "loyaltyObjects": [loyalty_object],
        },
    }

    dev_jwt = jwt.encode(claims, "perch-dev-stub-signing-key-32-bytes-minimum", algorithm="HS256")
    configured = bool(os.environ.get("GOOGLE_WALLET_ISSUER_ID") and os.environ.get("GOOGLE_WALLET_PRIVATE_KEY"))

    return {
        "configured": configured,
        "mode": "production" if configured else "stub",
        "save_url": f"https://pay.google.com/gp/v/save/{dev_jwt}",
        "instructions": (
            "Set GOOGLE_WALLET_ISSUER_ID and RS256 service-account key to activate live Google Wallet saves."
            if not configured
            else "Live Google Wallet configured."
        ),
        "payload": claims["payload"],
    }


def build_apple_wallet_stub(
    merchant: Merchant,
    card: LoyaltyCard,
    customer: Customer,
    shop: Shop | None,
) -> Dict[str, Any]:
    """
    Generates an Apple Wallet pass.json structure ready for .pkpass bundling.
    To sign real .pkpass archives in production:
    1. Set APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, and Apple WWDR + Pass Type signing certificates.
    2. Zip pass.json, icon.png, logo.png, manifest.json, and PKCS#7 signature.
    """
    pass_type_id = os.environ.get("APPLE_PASS_TYPE_ID", "pass.com.perch.loyalty.stub")
    team_id = os.environ.get("APPLE_TEAM_ID", "TEAMIDSTUB")
    configured = bool(os.environ.get("APPLE_PASS_TYPE_ID") and os.environ.get("APPLE_CERT_PATH"))

    primary_value = (
        f"{customer.stamps_count} / {card.stamps_required}"
        if card.card_type == "stamps"
        else f"{customer.points_balance} pts"
        if card.card_type == "points"
        else customer.tier_level
    )

    pass_json = {
        "formatVersion": 1,
        "passTypeIdentifier": pass_type_id,
        "serialNumber": customer.pass_token,
        "teamIdentifier": team_id,
        "organizationName": merchant.business_name,
        "description": f"{merchant.business_name} Loyalty Card",
        "backgroundColor": card.card_color,
        "foregroundColor": "#FFFFFF",
        "labelColor": "#D1FAE5",
        "storeCard": {
            "primaryFields": [
                {"key": "balance", "label": "STATUS", "value": primary_value}
            ],
            "secondaryFields": [
                {"key": "holder", "label": "CARDHOLDER", "value": customer.name},
                {"key": "reward", "label": "NEXT REWARD", "value": card.reward_title},
            ],
        },
        "barcode": {
            "message": customer.pass_token,
            "format": "PKBarcodeFormatQR",
            "messageEncoding": "iso-8859-1",
        },
    }

    if shop and shop.nearby_enabled:
        pass_json["locations"] = [
            {
                "latitude": shop.latitude,
                "longitude": shop.longitude,
                "relevantText": shop.nearby_message,
            }
        ]

    return {
        "configured": configured,
        "mode": "production" if configured else "stub",
        "instructions": (
            "Set APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, and Apple signing cert paths to generate signed .pkpass files."
            if not configured
            else "Live Apple Wallet configured."
        ),
        "pass_json": pass_json,
    }
