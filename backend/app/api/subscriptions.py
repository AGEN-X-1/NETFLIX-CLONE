import hashlib
import hmac
import json
import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Optional

import razorpay
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import verify_razorpay_signature, verify_razorpay_webhook_signature
from app.middleware.auth import get_current_user
from app.models.billing import Payment, Subscription, SubscriptionPlan
from app.models.user import User
from app.schemas.all import (
    CheckoutOrderOut,
    CheckoutRequest,
    PaymentOut,
    SubscriptionOut,
    SubscriptionPlanOut,
    VerifyPaymentRequest,
)

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions & Payments"])
settings = get_settings()

DEV_RAZORPAY_SECRET = "dev_razorpay_test_secret_streamflix"


def _plan_to_out(plan: SubscriptionPlan) -> SubscriptionPlanOut:
    return SubscriptionPlanOut(
        id=plan.id,
        name=plan.name,
        slug=plan.slug,
        price_inr=plan.price_inr,
        max_devices=plan.max_devices,
        video_quality=plan.video_quality,
        resolution=plan.resolution,
        features=[f.strip() for f in plan.features.split("|") if f.strip()],
    )


@router.get("/plans", response_model=List[SubscriptionPlanOut])
def list_plans(db: Session = Depends(get_db)):
    plans = (
        db.query(SubscriptionPlan)
        .filter(SubscriptionPlan.is_active == True)
        .order_by(SubscriptionPlan.price_inr.asc())
        .all()
    )
    return [_plan_to_out(p) for p in plans]


@router.get("/current", response_model=Optional[SubscriptionOut])
def get_current_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = (
        db.query(Subscription)
        .options(joinedload(Subscription.plan))
        .filter(Subscription.user_id == current_user.id, Subscription.status == "active")
        .order_by(Subscription.id.desc())
        .first()
    )
    if not sub:
        return None
    return SubscriptionOut(
        id=sub.id,
        plan=_plan_to_out(sub.plan),
        status=sub.status,
        current_period_start=sub.current_period_start,
        current_period_end=sub.current_period_end,
        cancel_at_period_end=sub.cancel_at_period_end,
    )


@router.post("/checkout", response_model=CheckoutOrderOut)
def create_checkout_order(
    payload: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan or not plan.is_active:
        raise HTTPException(status_code=404, detail="Subscription plan not found")

    amount_paise = plan.price_inr * 100
    use_live_razorpay = bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET and not settings.RAZORPAY_DEV_MODE)

    if use_live_razorpay:
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        order = client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"sf_{current_user.id}_{secrets.token_hex(4)}",
                "notes": {"user_id": str(current_user.id), "plan_id": str(plan.id)},
            }
        )
        order_id = order["id"]
        key_id = settings.RAZORPAY_KEY_ID
        dev_mode = False
        dev_payment_id = None
        dev_signature = None
    else:
        order_id = f"order_dev_{secrets.token_hex(8)}"
        key_id = "rzp_test_dev_mode"
        dev_mode = True
        dev_payment_id = f"pay_dev_{secrets.token_hex(8)}"
        dev_signature = hmac.new(
            DEV_RAZORPAY_SECRET.encode("utf-8"),
            f"{order_id}|{dev_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

    db.add(
        Payment(
            user_id=current_user.id,
            amount_inr=plan.price_inr,
            currency="INR",
            status="created",
            razorpay_order_id=order_id,
            payment_method="razorpay_test" if dev_mode else "razorpay",
        )
    )
    db.commit()

    return CheckoutOrderOut(
        order_id=order_id,
        amount_inr=plan.price_inr,
        amount_paise=amount_paise,
        currency="INR",
        key_id=key_id,
        dev_mode=dev_mode,
        plan=_plan_to_out(plan),
        dev_payment_id=dev_payment_id,
        dev_signature=dev_signature,
    )


@router.post("/verify", response_model=SubscriptionOut)
def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = (
        db.query(Payment)
        .filter(
            Payment.razorpay_order_id == payload.razorpay_order_id,
            Payment.user_id == current_user.id,
        )
        .first()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment order not found")

    secret = (
        settings.RAZORPAY_KEY_SECRET
        if (settings.RAZORPAY_KEY_SECRET and not settings.RAZORPAY_DEV_MODE)
        else DEV_RAZORPAY_SECRET
    )

    if not verify_razorpay_signature(
        payload.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
        secret,
    ):
        payment.status = "failed"
        db.commit()
        raise HTTPException(status_code=400, detail="Payment signature verification failed")

    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    # Deactivate previous active subscriptions
    db.query(Subscription).filter(
        Subscription.user_id == current_user.id,
        Subscription.status == "active",
    ).update({"status": "cancelled"})

    now = datetime.now(timezone.utc)
    sub = Subscription(
        user_id=current_user.id,
        plan_id=plan.id,
        status="active",
        current_period_start=now,
        current_period_end=now + timedelta(days=30),
        cancel_at_period_end=False,
    )
    db.add(sub)
    db.flush()

    payment.status = "captured"
    payment.razorpay_payment_id = payload.razorpay_payment_id
    payment.razorpay_signature = payload.razorpay_signature
    payment.subscription_id = sub.id
    db.commit()
    db.refresh(sub)

    return SubscriptionOut(
        id=sub.id,
        plan=_plan_to_out(plan),
        status=sub.status,
        current_period_start=sub.current_period_start,
        current_period_end=sub.current_period_end,
        cancel_at_period_end=sub.cancel_at_period_end,
    )


@router.post("/cancel")
def cancel_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = (
        db.query(Subscription)
        .filter(Subscription.user_id == current_user.id, Subscription.status == "active")
        .first()
    )
    if not sub:
        raise HTTPException(status_code=404, detail="No active subscription found")
    sub.cancel_at_period_end = True
    sub.status = "cancelled"
    db.commit()
    return {"message": "Subscription cancelled"}


@router.get("/payments", response_model=List[PaymentOut])
def get_payment_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Payment)
        .filter(Payment.user_id == current_user.id)
        .order_by(Payment.created_at.desc())
        .all()
    )


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    body = await request.body()
    secret = settings.RAZORPAY_WEBHOOK_SECRET or DEV_RAZORPAY_SECRET
    if not x_razorpay_signature or not verify_razorpay_webhook_signature(body, x_razorpay_signature, secret):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    event = json.loads(body.decode("utf-8"))
    if event.get("event") == "payment.captured":
        entity = event.get("payload", {}).get("payment", {}).get("entity", {})
        order_id = entity.get("order_id")
        if order_id:
            payment = db.query(Payment).filter(Payment.razorpay_order_id == order_id).first()
            if payment:
                payment.status = "captured"
                payment.razorpay_payment_id = entity.get("id")
                db.commit()
    return {"status": "ok"}
