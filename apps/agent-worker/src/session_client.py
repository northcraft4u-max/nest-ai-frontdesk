from datetime import datetime, timezone
from typing import Any
import httpx


class SessionClient:
    def __init__(self, api_base_url: str = "http://127.0.0.1:3000") -> None:
        self.api_base_url = api_base_url.rstrip("/")

    async def upsert_session(self, session_payload: dict[str, Any]) -> None:
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.post(f"{self.api_base_url}/api/sessions", json=session_payload)

    async def append_event(
        self,
        session_id: str,
        event_type: str,
        payload: dict[str, Any],
        updates: dict[str, Any] | None = None,
    ) -> None:
        body = {
            "id": session_id,
            "event": {
                "type": event_type,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "payload": payload,
            },
            "updates": updates or {},
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.patch(f"{self.api_base_url}/api/sessions", json=body)
