from typing import Any, Dict, List, Optional
import httpx
from app.core.config import get_settings

settings = get_settings()

TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p"


class TMDBService:
    """Client for The Movie Database (TMDB) API v3."""

    def __init__(self) -> None:
        self.api_key = settings.TMDB_API_KEY
        self.base_url = settings.TMDB_BASE_URL

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    async def fetch_movie_details(self, tmdb_id: int) -> Optional[Dict[str, Any]]:
        if not self.is_configured:
            return None
        url = f"{self.base_url}/movie/{tmdb_id}"
        params = {"api_key": self.api_key, "append_to_response": "credits,videos"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            if resp.status_code != 200:
                return None
            data = resp.json()
            credits = data.get("credits", {})
            cast = [c["name"] for c in credits.get("cast", [])[:8]]
            directors = [c["name"] for c in credits.get("crew", []) if c.get("job") == "Director"]
            return {
                "tmdb_id": data.get("id"),
                "title": data.get("title"),
                "description": data.get("overview"),
                "release_year": int((data.get("release_date") or "2024")[:4]),
                "runtime_minutes": data.get("runtime") or 120,
                "rating": round(float(data.get("vote_average") or 7.5), 1),
                "poster_url": f"{TMDB_IMAGE_BASE}/w500{data['poster_path']}" if data.get("poster_path") else None,
                "backdrop_url": f"{TMDB_IMAGE_BASE}/original{data['backdrop_path']}" if data.get("backdrop_path") else None,
                "cast_list": ", ".join(cast),
                "director": directors[0] if directors else "",
            }

    async def search_tmdb(self, query: str) -> List[Dict[str, Any]]:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/search/multi"
        params = {"api_key": self.api_key, "query": query}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            if resp.status_code != 200:
                return []
            return resp.json().get("results", [])[:10]


tmdb_service = TMDBService()
