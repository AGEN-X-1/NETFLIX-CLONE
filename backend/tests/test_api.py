import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.services.seed_service import seed_database

TEST_DB_URL = "sqlite:///./test_streamflix.db"
engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_database(db)
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_landing_catalog(client: AsyncClient):
    res = await client.get("/api/v1/catalog/landing")
    assert res.status_code == 200
    data = res.json()
    assert data["featured"] is not None
    assert len(data["rows"]) >= 3


@pytest.mark.asyncio
async def test_register_login_and_profiles(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@streamflix.io",
            "password": "StrongPassword123!",
            "full_name": "Test Viewer",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    prof_res = await client.get("/api/v1/profiles", headers=headers)
    assert prof_res.status_code == 200
    profiles = prof_res.json()
    assert len(profiles) == 1
    profile_id = profiles[0]["id"]

    kids_res = await client.post(
        "/api/v1/profiles",
        headers=headers,
        json={
            "name": "Kiddo",
            "avatar_url": "https://api.dicebear.com/9.x/avataaars/svg?seed=Kiddo",
            "is_kids": True,
        },
    )
    assert kids_res.status_code == 201
    assert kids_res.json()["is_kids"] is True

    home_res = await client.get(
        "/api/v1/catalog/home",
        headers={**headers, "X-Profile-Id": str(profile_id)},
    )
    assert home_res.status_code == 200
    assert len(home_res.json()["rows"]) >= 3


@pytest.mark.asyncio
async def test_streaming_progress_and_watchlist(client: AsyncClient):
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "demo@streamflix.io", "password": "Demo@1234"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    profiles = (await client.get("/api/v1/profiles", headers=headers)).json()
    pid = profiles[0]["id"]
    p_headers = {**headers, "X-Profile-Id": str(pid)}

    play = await client.get("/api/v1/stream/play/movie/1", headers=p_headers)
    assert play.status_code == 200
    assert ".m3u8" in play.json()["signed_stream_url"]
    assert "sig=" in play.json()["signed_stream_url"]

    prog = await client.post(
        "/api/v1/stream/progress",
        headers=p_headers,
        json={
            "media_type": "movie",
            "content_id": 1,
            "position_seconds": 120.0,
            "duration_seconds": 600.0,
        },
    )
    assert prog.status_code == 200
    assert prog.json()["progress_percent"] == 20.0

    wl_add = await client.post(
        "/api/v1/watchlist",
        headers=p_headers,
        json={"media_type": "movie", "content_id": 1},
    )
    assert wl_add.status_code == 200
    wl_list = await client.get("/api/v1/watchlist", headers=p_headers)
    assert wl_list.status_code == 200
    assert any(item["id"] == 1 for item in wl_list.json())


@pytest.mark.asyncio
async def test_subscription_checkout_and_verify(client: AsyncClient):
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "demo@streamflix.io", "password": "Demo@1234"},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    plans = (await client.get("/api/v1/subscriptions/plans")).json()
    assert len(plans) == 3
    plan_id = plans[1]["id"]

    order = await client.post(
        "/api/v1/subscriptions/checkout",
        headers=headers,
        json={"plan_id": plan_id},
    )
    assert order.status_code == 200
    order_data = order.json()
    assert order_data["dev_mode"] is True

    verify = await client.post(
        "/api/v1/subscriptions/verify",
        headers=headers,
        json={
            "razorpay_order_id": order_data["order_id"],
            "razorpay_payment_id": order_data["dev_payment_id"],
            "razorpay_signature": order_data["dev_signature"],
            "plan_id": plan_id,
        },
    )
    assert verify.status_code == 200
    assert verify.json()["status"] == "active"


@pytest.mark.asyncio
async def test_admin_rbac_and_crud(client: AsyncClient):
    user_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "demo@streamflix.io", "password": "Demo@1234"},
    )
    user_headers = {"Authorization": f"Bearer {user_login.json()['access_token']}"}
    forbidden = await client.get("/api/v1/admin/analytics", headers=user_headers)
    assert forbidden.status_code == 403

    admin_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@streamflix.io", "password": "Admin@1234"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    analytics = await client.get("/api/v1/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    assert analytics.json()["total_movies"] >= 8
