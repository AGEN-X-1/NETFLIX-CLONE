from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.billing import Subscription, SubscriptionPlan
from app.models.catalog import (
    Episode,
    Genre,
    Movie,
    MovieGenre,
    Season,
    Subtitle,
    TVShow,
    TVShowGenre,
)
from app.models.user import Profile, Role, User

# Real public-domain / open-source adaptive HLS streams (Mux & Blender Open Movies)
HLS_BIG_BUCK_BUNNY = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
HLS_TEARS_OF_STEEL = "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8"
HLS_SINTEL = "https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8"
HLS_APPLE_BIPBOP = "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8"


def seed_database(db: Session) -> None:
    """Idempotent seed for roles, demo accounts, plans, genres, movies, and TV shows."""
    # 1. Roles
    user_role = db.query(Role).filter(Role.name == "user").first()
    if not user_role:
        user_role = Role(name="user", description="Standard streaming subscriber")
        db.add(user_role)
    admin_role = db.query(Role).filter(Role.name == "admin").first()
    if not admin_role:
        admin_role = Role(name="admin", description="Platform administrator")
        db.add(admin_role)
    db.flush()

    # 2. Demo Users (Admin + Regular User)
    admin_user = db.query(User).filter(User.email == "admin@streamflix.io").first()
    if not admin_user:
        admin_user = User(
            email="admin@streamflix.io",
            password_hash=hash_password("Admin@1234"),
            full_name="StreamFlix Admin",
            role_id=admin_role.id,
            is_verified=True,
            is_active=True,
        )
        db.add(admin_user)
        db.flush()
        db.add(
            Profile(
                user_id=admin_user.id,
                name="Admin",
                avatar_url="https://api.dicebear.com/9.x/avataaars/svg?seed=Admin&backgroundColor=b91c1c",
                is_kids=False,
                maturity_rating="TV-MA",
            )
        )

    demo_user = db.query(User).filter(User.email == "demo@streamflix.io").first()
    if not demo_user:
        demo_user = User(
            email="demo@streamflix.io",
            password_hash=hash_password("Demo@1234"),
            full_name="Aarav Sharma",
            role_id=user_role.id,
            is_verified=True,
            is_active=True,
        )
        db.add(demo_user)
        db.flush()
        db.add_all(
            [
                Profile(
                    user_id=demo_user.id,
                    name="Aarav",
                    avatar_url="https://api.dicebear.com/9.x/avataaars/svg?seed=Aarav&backgroundColor=1d4ed8",
                    is_kids=False,
                    maturity_rating="TV-MA",
                ),
                Profile(
                    user_id=demo_user.id,
                    name="Riya",
                    avatar_url="https://api.dicebear.com/9.x/avataaars/svg?seed=Riya&backgroundColor=7e22ce",
                    is_kids=False,
                    maturity_rating="TV-14",
                ),
                Profile(
                    user_id=demo_user.id,
                    name="Kids",
                    avatar_url="https://api.dicebear.com/9.x/avataaars/svg?seed=Kids&backgroundColor=15803d",
                    is_kids=True,
                    maturity_rating="PG",
                ),
            ]
        )

    # 3. Subscription Plans
    plans_data = [
        {
            "name": "Basic",
            "slug": "basic",
            "price_inr": 199,
            "max_devices": 1,
            "video_quality": "Good",
            "resolution": "480p (SD)",
            "features": "Watch on 1 supported device at a time|Standard Definition (480p)|Unlimited movies, TV shows & mobile games|Cancel anytime",
        },
        {
            "name": "Standard",
            "slug": "standard",
            "price_inr": 499,
            "max_devices": 2,
            "video_quality": "Great",
            "resolution": "1080p (Full HD)",
            "features": "Watch on 2 supported devices at a time|Full HD (1080p) streaming|Download on 2 devices|Ad-free viewing",
        },
        {
            "name": "Premium",
            "slug": "premium",
            "price_inr": 649,
            "max_devices": 4,
            "video_quality": "Best",
            "resolution": "4K (Ultra HD) + HDR",
            "features": "Watch on 4 supported devices at a time|4K Ultra HD + Spatial Audio|Download on 6 devices|Priority early access",
        },
    ]
    plan_objs = {}
    for p in plans_data:
        existing = db.query(SubscriptionPlan).filter(SubscriptionPlan.slug == p["slug"]).first()
        if not existing:
            existing = SubscriptionPlan(**p)
            db.add(existing)
            db.flush()
        plan_objs[p["slug"]] = existing

    if demo_user and not db.query(Subscription).filter(Subscription.user_id == demo_user.id).first():
        now = datetime.now(timezone.utc)
        db.add(
            Subscription(
                user_id=demo_user.id,
                plan_id=plan_objs["premium"].id,
                status="active",
                current_period_start=now,
                current_period_end=now + timedelta(days=30),
            )
        )

    # 4. Genres
    genres_data = [
        ("Action", "action", 28),
        ("Sci-Fi", "sci-fi", 878),
        ("Thriller", "thriller", 53),
        ("Drama", "drama", 18),
        ("Comedy", "comedy", 35),
        ("Romance", "romance", 10749),
        ("Documentary", "documentary", 99),
        ("Animation", "animation", 16),
    ]
    genre_map: dict[str, Genre] = {}
    for name, slug, tmdb_id in genres_data:
        g = db.query(Genre).filter(Genre.slug == slug).first()
        if not g:
            g = Genre(name=name, slug=slug, tmdb_id=tmdb_id)
            db.add(g)
            db.flush()
        genre_map[slug] = g

    # 5. Movies
    if db.query(Movie).count() == 0:
        movies_seed = [
            {
                "title": "Tears of Steel",
                "slug": "tears-of-steel",
                "description": "In a dystopian Amsterdam, a group of warriors and scientists gather at the Oude Kerk to stage a desperate stand against an army of relentless robots.",
                "release_year": 2024,
                "runtime_minutes": 12,
                "age_rating": "PG-13",
                "rating": 8.7,
                "popularity_score": 98.5,
                "is_featured": True,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&q=80",
                "stream_url": HLS_TEARS_OF_STEEL,
                "cast_list": "Derek de Lint, Sergio Hasselbaink, Vanja Rukavina",
                "director": "Ian Hubert",
                "genres": ["sci-fi", "action", "thriller"],
            },
            {
                "title": "Sintel: The Dragon Quest",
                "slug": "sintel-dragon-quest",
                "description": "A lone wanderer embarks on a perilous journey across icy peaks and ancient ruins to reunite with a young dragon she once rescued.",
                "release_year": 2023,
                "runtime_minutes": 15,
                "age_rating": "PG",
                "rating": 8.9,
                "popularity_score": 95.0,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=80",
                "stream_url": HLS_SINTEL,
                "cast_list": "Halina Reijn, Thom Hoffman",
                "director": "Colin Levy",
                "genres": ["animation", "action", "drama"],
            },
            {
                "title": "Big Buck Bunny",
                "slug": "big-buck-bunny",
                "description": "A gentle giant rabbit's peaceful morning in the forest is disrupted by three mischievous rodents, sparking an unforgettable battle of wits.",
                "release_year": 2023,
                "runtime_minutes": 10,
                "age_rating": "G",
                "rating": 8.4,
                "popularity_score": 91.2,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1600&q=80",
                "stream_url": HLS_BIG_BUCK_BUNNY,
                "cast_list": "Sacha Goedegebure, Nathan Vegdahl",
                "director": "Sacha Goedegebure",
                "genres": ["animation", "comedy"],
            },
            {
                "title": "Midnight Protocol",
                "slug": "midnight-protocol",
                "description": "When an encrypted satellite network is hijacked over Mumbai, a former cyber-intelligence analyst has 12 hours to stop a global blackout.",
                "release_year": 2025,
                "runtime_minutes": 128,
                "age_rating": "TV-MA",
                "rating": 8.6,
                "popularity_score": 94.0,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1600&q=80",
                "stream_url": HLS_BIG_BUCK_BUNNY,
                "cast_list": "Vikramaditya Rao, Meera Nair, Kabir Bedi",
                "director": "Rohan Malhotra",
                "genres": ["thriller", "action"],
            },
            {
                "title": "Monsoon Letters",
                "slug": "monsoon-letters",
                "description": "Two strangers exchanging misplaced letters in a coastal bookstore discover their lives have been intertwined for decades.",
                "release_year": 2024,
                "runtime_minutes": 114,
                "age_rating": "PG-13",
                "rating": 8.2,
                "popularity_score": 82.0,
                "is_featured": False,
                "is_trending": False,
                "poster_url": "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80",
                "stream_url": HLS_SINTEL,
                "cast_list": "Ananya Deshmukh, Arjun Kapoor",
                "director": "Zoya Sen",
                "genres": ["romance", "drama"],
            },
            {
                "title": "The Deep Frontier",
                "slug": "the-deep-frontier",
                "description": "An unprecedented deep-sea expedition documents bioluminescent ecosystems three miles beneath the Indian Ocean.",
                "release_year": 2025,
                "runtime_minutes": 92,
                "age_rating": "G",
                "rating": 9.1,
                "popularity_score": 88.0,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=1600&q=80",
                "stream_url": HLS_TEARS_OF_STEEL,
                "cast_list": "Dr. Maya Krishnan, David Atten",
                "director": "Elena Vance",
                "genres": ["documentary"],
            },
            {
                "title": "Flatline Express",
                "slug": "flatline-express",
                "description": "A wedding caterer accidentally boards a high-speed sleeper train with a suitcase full of counterfeit art and three rival syndicates.",
                "release_year": 2024,
                "runtime_minutes": 106,
                "age_rating": "PG-13",
                "rating": 7.9,
                "popularity_score": 79.5,
                "is_featured": False,
                "is_trending": False,
                "poster_url": "https://images.unsplash.com/photo-1474487548417-781cb71495f3?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1515165562839-978bbcf18277?w=1600&q=80",
                "stream_url": HLS_APPLE_BIPBOP,
                "cast_list": "Karan Johar, Tanya Verma, Dev Patel",
                "director": "Siddharth Roy",
                "genres": ["comedy", "action"],
            },
            {
                "title": "Orbital Horizon",
                "slug": "orbital-horizon",
                "description": "After losing contact with Earth, the crew of a lunar relay station uncovers a signal older than humanity.",
                "release_year": 2025,
                "runtime_minutes": 138,
                "age_rating": "PG-13",
                "rating": 8.8,
                "popularity_score": 93.1,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&q=80",
                "stream_url": HLS_TEARS_OF_STEEL,
                "cast_list": "Rhea Kapoor, Marcus Vance, Yuki Sato",
                "director": "Nolan Sterling",
                "genres": ["sci-fi", "drama", "thriller"],
            },
        ]

        for m_data in movies_seed:
            genre_slugs = m_data.pop("genres")
            movie = Movie(**m_data)
            db.add(movie)
            db.flush()
            for slug in genre_slugs:
                if slug in genre_map:
                    db.add(MovieGenre(movie_id=movie.id, genre_id=genre_map[slug].id))
            # Add English & Spanish WebVTT subtitles served by our backend
            db.add_all(
                [
                    Subtitle(
                        movie_id=movie.id,
                        language_code="en",
                        language_label="English",
                        vtt_url="/api/v1/stream/subtitles/sample-en.vtt",
                        is_default=True,
                    ),
                    Subtitle(
                        movie_id=movie.id,
                        language_code="hi",
                        language_label="Hindi",
                        vtt_url="/api/v1/stream/subtitles/sample-hi.vtt",
                        is_default=False,
                    ),
                ]
            )

    # 6. TV Shows, Seasons & Episodes
    if db.query(TVShow).count() == 0:
        shows_seed = [
            {
                "title": "Neon Syndicate",
                "slug": "neon-syndicate",
                "description": "In 2049 Neo-Bengaluru, a rogue neural architect and a homicide detective investigate memory-trafficking cartels.",
                "release_year": 2025,
                "age_rating": "TV-MA",
                "rating": 9.0,
                "popularity_score": 96.4,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=1600&q=80",
                "cast_list": "Kabir Mehta, Tara Singh, Kenji Sato",
                "director": "Anurag Kashyap",
                "genres": ["sci-fi", "thriller", "action"],
                "episodes": [
                    ("Ghost in the Circuit", "A routine memory audit uncovers an erased witness.", HLS_TEARS_OF_STEEL),
                    ("Chrome Rain", "The syndicate strikes back during a city-wide power surge.", HLS_BIG_BUCK_BUNNY),
                    ("Zero Sum", "An uneasy alliance forms inside the orbital server vault.", HLS_SINTEL),
                ],
            },
            {
                "title": "Chai & Chaos",
                "slug": "chai-and-chaos",
                "description": "Three siblings inherit a struggling heritage café in Jaipur and accidentally turn it into the city's hottest underground comedy club.",
                "release_year": 2024,
                "age_rating": "TV-14",
                "rating": 8.5,
                "popularity_score": 87.3,
                "is_featured": False,
                "is_trending": True,
                "poster_url": "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600&q=80",
                "cast_list": "Rohan Joshi, Prajakta Koli, Neena Gupta",
                "director": "Shakun Batra",
                "genres": ["comedy", "drama", "romance"],
                "episodes": [
                    ("Open Mic Disaster", "The grand opening draws a tough crowd and a food critic.", HLS_BIG_BUCK_BUNNY),
                    ("The Viral Roast", "A late-night set unexpectedly trends across the country.", HLS_APPLE_BIPBOP),
                ],
            },
            {
                "title": "Wild Himalayas",
                "slug": "wild-himalayas",
                "description": "An intimate 4K chronicle of snow leopards, red pandas, and high-altitude nomads surviving Earth's highest mountain range.",
                "release_year": 2024,
                "age_rating": "TV-G",
                "rating": 9.3,
                "popularity_score": 89.9,
                "is_featured": False,
                "is_trending": False,
                "poster_url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=600&q=80",
                "backdrop_url": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600&q=80",
                "cast_list": "Narrated by Irrfan",
                "director": "Sandesh Kadur",
                "genres": ["documentary"],
                "episodes": [
                    ("The Ghost Cat", "Tracking elusive snow leopards across Spiti Valley.", HLS_SINTEL),
                    ("Above the Clouds", "Monsoon arrives at 16,000 feet.", HLS_TEARS_OF_STEEL),
                ],
            },
        ]

        for s_data in shows_seed:
            genre_slugs = s_data.pop("genres")
            ep_list = s_data.pop("episodes")
            show = TVShow(**s_data)
            db.add(show)
            db.flush()
            for slug in genre_slugs:
                if slug in genre_map:
                    db.add(TVShowGenre(tv_show_id=show.id, genre_id=genre_map[slug].id))
            season = Season(
                tv_show_id=show.id,
                season_number=1,
                title="Season 1",
                description=f"First season of {show.title}",
            )
            db.add(season)
            db.flush()
            for idx, (ep_title, ep_desc, ep_stream) in enumerate(ep_list, start=1):
                ep = Episode(
                    season_id=season.id,
                    episode_number=idx,
                    title=ep_title,
                    description=ep_desc,
                    runtime_minutes=42,
                    thumbnail_url=show.backdrop_url,
                    stream_url=ep_stream,
                    intro_start_seconds=5,
                    intro_end_seconds=25,
                )
                db.add(ep)
                db.flush()
                db.add(
                    Subtitle(
                        episode_id=ep.id,
                        language_code="en",
                        language_label="English",
                        vtt_url="/api/v1/stream/subtitles/sample-en.vtt",
                        is_default=True,
                    )
                )

    db.commit()
