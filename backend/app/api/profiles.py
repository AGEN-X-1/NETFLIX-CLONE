from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.middleware.auth import get_current_user
from app.models.user import Profile, User
from app.schemas.all import ProfileCreate, ProfileOut, ProfileUpdate

router = APIRouter(prefix="/profiles", tags=["Profiles"])

MAX_PROFILES_PER_USER = 5


@router.get("", response_model=List[ProfileOut])
def list_profiles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Profile)
        .filter(Profile.user_id == current_user.id)
        .order_by(Profile.id.asc())
        .all()
    )


@router.post("", response_model=ProfileOut, status_code=status.HTTP_201_CREATED)
def create_profile(
    payload: ProfileCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    count = db.query(Profile).filter(Profile.user_id == current_user.id).count()
    if count >= MAX_PROFILES_PER_USER:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_PROFILES_PER_USER} profiles allowed per account",
        )
    maturity = "PG" if payload.is_kids else payload.maturity_rating
    profile = Profile(
        user_id=current_user.id,
        name=payload.name.strip(),
        avatar_url=payload.avatar_url,
        is_kids=payload.is_kids,
        maturity_rating=maturity,
        preferred_language=payload.preferred_language,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.patch("/{profile_id}", response_model=ProfileOut)
def update_profile(
    profile_id: int,
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = (
        db.query(Profile)
        .filter(Profile.id == profile_id, Profile.user_id == current_user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    if payload.name is not None:
        profile.name = payload.name.strip()
    if payload.avatar_url is not None:
        profile.avatar_url = payload.avatar_url
    if payload.is_kids is not None:
        profile.is_kids = payload.is_kids
        if payload.is_kids:
            profile.maturity_rating = "PG"
    if payload.maturity_rating is not None and not profile.is_kids:
        profile.maturity_rating = payload.maturity_rating
    if payload.preferred_language is not None:
        profile.preferred_language = payload.preferred_language

    db.commit()
    db.refresh(profile)
    return profile


@router.delete("/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(
    profile_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total = db.query(Profile).filter(Profile.user_id == current_user.id).count()
    if total <= 1:
        raise HTTPException(status_code=400, detail="Cannot delete your last remaining profile")

    profile = (
        db.query(Profile)
        .filter(Profile.id == profile_id, Profile.user_id == current_user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    db.delete(profile)
    db.commit()
