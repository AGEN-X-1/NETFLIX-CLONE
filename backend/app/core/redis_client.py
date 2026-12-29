import json
import time
from typing import Any, Optional
import redis
from app.core.config import get_settings

settings = get_settings()


class CacheClient:
    """Redis wrapper with graceful in-memory fallback for local/test environments."""

    def __init__(self) -> None:
        self._memory: dict[str, tuple[str, float]] = {}
        self._redis: Optional[redis.Redis] = None
        if settings.APP_ENV != "test":
            try:
                client = redis.from_url(
                    settings.REDIS_URL,
                    decode_responses=True,
                    socket_connect_timeout=0.3,
                    socket_timeout=0.3,
                )
                client.ping()
                self._redis = client
            except Exception:
                self._redis = None

    def get(self, key: str) -> Optional[Any]:
        if self._redis:
            try:
                val = self._redis.get(key)
                return json.loads(val) if val else None
            except Exception:
                pass
        entry = self._memory.get(key)
        if not entry:
            return None
        val, expires_at = entry
        if expires_at and time.time() > expires_at:
            self._memory.pop(key, None)
            return None
        return json.loads(val)

    def set(self, key: str, value: Any, ttl_seconds: int = 300) -> None:
        serialized = json.dumps(value, default=str)
        if self._redis:
            try:
                self._redis.setex(key, ttl_seconds, serialized)
                return
            except Exception:
                pass
        expires_at = time.time() + ttl_seconds if ttl_seconds > 0 else 0
        self._memory[key] = (serialized, expires_at)

    def delete(self, key: str) -> None:
        if self._redis:
            try:
                self._redis.delete(key)
            except Exception:
                pass
        self._memory.pop(key, None)

    def delete_prefix(self, prefix: str) -> None:
        if self._redis:
            try:
                for k in self._redis.scan_iter(f"{prefix}*"):
                    self._redis.delete(k)
            except Exception:
                pass
        for k in list(self._memory.keys()):
            if k.startswith(prefix):
                self._memory.pop(k, None)


cache = CacheClient()
