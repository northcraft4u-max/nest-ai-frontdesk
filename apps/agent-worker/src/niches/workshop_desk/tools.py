import json
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any
import httpx
from livekit.agents import function_tool

from .intake import IntakeState

WORKSHOPS_CATALOG: list[dict[str, Any]] = [
    {
        "id": "ws_leadership_mar2027",
        "title": "Leadership Essentials for New Managers",
        "dates": "2027-03-18 to 2027-03-19",
        "format": "In-Person (Toronto) / Live Virtual",
        "price_cad": 895,
        "seats_remaining": 12,
    },
    {
        "id": "ws_difficult_conv_mar2027",
        "title": "Managing Difficult Conversations at Work",
        "dates": "2027-03-25",
        "format": "Live Virtual / In-Person (Toronto)",
        "price_cad": 545,
        "seats_remaining": 9,
    },
    {
        "id": "ws_hr_smb_apr2027",
        "title": "HR for Small Business & Growing Teams",
        "dates": "2027-04-08 & 2027-04-15",
        "format": "Live Virtual",
        "price_cad": 625,
        "seats_remaining": 14,
    },
    {
        "id": "ws_psych_safety_apr2027",
        "title": "Psychological Safety & High-Trust Hybrid Teams",
        "dates": "2027-04-22",
        "format": "In-Person (Toronto) / Live Virtual",
        "price_cad": 575,
        "seats_remaining": 15,
    },
]


class WorkshopToolContext:
    def __init__(
        self,
        session_id: str,
        client_id: str,
        project: str,
        api_base_url: str = "http://127.0.0.1:3000",
    ) -> None:
        self.session_id = session_id
        self.client_id = client_id
        self.project = project
        self.api_base_url = api_base_url.rstrip("/")
        self.intake = IntakeState()
        self.citations: list[dict[str, Any]] = []
        self.workshops = [dict(w) for w in WORKSHOPS_CATALOG]
        self.waitlist: list[dict[str, Any]] = []
        self.discovery_calls: list[dict[str, Any]] = []

    def _local_doc_search(self, query: str) -> list[dict[str, Any]]:
        docs_dir = os.path.join(os.path.dirname(__file__), "docs")
        keywords = [w.lower() for w in re.findall(r"[a-zA-Z0-9]{3,}", query)]
        scored: list[tuple[int, str, str]] = []

        for fname in sorted(os.listdir(docs_dir)):
            if not fname.endswith(".md"):
                continue
            fpath = os.path.join(docs_dir, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                text = f.read()
            title = text.splitlines()[0].lstrip("# ").strip() if text.splitlines() else fname
            for block in text.split("\n## "):
                block_clean = block.strip()
                if not block_clean:
                    continue
                sec_name = block_clean.splitlines()[0].lstrip("# ").strip()[:80]
                haystack = block_clean.lower()
                score = sum(1 for kw in keywords if kw in haystack)
                if score > 0:
                    scored.append((score, title, f"{sec_name}: {block_clean[:550]}"))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [
            {"doc_title": doc_title, "snippet": snippet, "score": score}
            for score, doc_title, snippet in scored[:3]
        ]

    async def patch_session(
        self,
        event_type: str,
        payload: dict[str, Any],
        updates: dict[str, Any] | None = None,
    ) -> None:
        body = {
            "id": self.session_id,
            "event": {
                "type": event_type,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "payload": payload,
            },
            "updates": updates or {},
        }
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                await client.patch(f"{self.api_base_url}/api/sessions", json=body)
        except Exception:
            pass

    def create_tools(self) -> list[Any]:
        ctx = self

        @function_tool()
        async def search_company_docs(question: str) -> str:
            """Search Lakeshore People Academy's approved company documents for workshop details, pricing, policies, venue info, FAQs, and trainers."""
            matches = ctx._local_doc_search(question)
            now_iso = datetime.now(timezone.utc).isoformat()
            if not matches:
                await ctx.patch_session(
                    "knowledge.searched",
                    {"query": question, "matched_docs": [], "answered_from_docs": False},
                )
                return json.dumps({
                    "found": False,
                    "message": "No matching policy or workshop detail found in approved documents. Offer to have a coordinator or trainer confirm."
                })

            for m in matches:
                ctx.citations.append({
                    "doc_title": m["doc_title"],
                    "section": m["snippet"].split(":", 1)[0],
                    "question": question,
                    "timestamp": now_iso,
                })

            await ctx.patch_session(
                "knowledge.searched",
                {
                    "query": question,
                    "matched_docs": [m["doc_title"] for m in matches],
                    "answered_from_docs": True,
                },
                updates={"knowledge_citations": ctx.citations},
            )
            return json.dumps({"found": True, "matches": matches})

        @function_tool()
        async def list_upcoming_workshops() -> str:
            """List upcoming Lakeshore People Academy workshops, dates, formats, prices, and remaining seat counts."""
            await ctx.patch_session(
                "tool.executed",
                {"tool_name": "list_upcoming_workshops", "result_summary": f"{len(ctx.workshops)} workshops returned"},
            )
            return json.dumps({"workshops": ctx.workshops})

        @function_tool()
        async def register_attendee(
            attendee_name: str,
            attendee_email: str,
            workshop_id: str,
            seats: int = 1,
            role_in_org: str = "",
        ) -> str:
            """Register one or more seats for an upcoming workshop and update live seat availability."""
            workshop = next((w for w in ctx.workshops if w["id"] == workshop_id), None)
            if not workshop:
                return json.dumps({"ok": False, "error": "Workshop not found. Call list_upcoming_workshops first."})

            if seats >= 10:
                return json.dumps({
                    "ok": False,
                    "requires_corporate_flow": True,
                    "message": "For 10 or more seats, use book_discovery_call or transfer_to_trainer for a tailored corporate package."
                })

            if workshop["seats_remaining"] < seats:
                return json.dumps({
                    "ok": False,
                    "full": True,
                    "seats_remaining": workshop["seats_remaining"],
                    "message": "Not enough open seats for that count; offer add_to_waitlist or another cohort date."
                })

            workshop["seats_remaining"] -= seats
            ref_id = f"REG-LPA-{uuid.uuid4().hex[:6].upper()}"
            ctx.intake.update_field("program_interest", workshop["title"], confirmed=True)
            ctx.intake.update_field("preferred_date", workshop["dates"], confirmed=True)
            ctx.intake.update_field("attendee_count", seats, confirmed=True)
            if role_in_org:
                ctx.intake.update_field("role_in_org", role_in_org, confirmed=True)

            booking_data = {
                "status": "confirmed",
                "booking_type": "workshop_seat",
                "reference_id": ref_id,
                "workshop_id": workshop["id"],
                "title": workshop["title"],
                "scheduled_for": workshop["dates"],
                "payment_link_sent": False,
            }

            await ctx.patch_session(
                "booking.created",
                {
                    "booking_id": ref_id,
                    "title": workshop["title"],
                    "seats_delta": -seats,
                    "remaining_seats": workshop["seats_remaining"],
                },
                updates={
                    "intent": "workshop_registration",
                    "intake": ctx.intake.to_dict(),
                    "booking": booking_data,
                    "caller": {"name": attendee_name, "email": attendee_email, "role_in_org": role_in_org or None},
                    "outcome": "booked",
                },
            )
            return json.dumps({
                "ok": True,
                "reference_id": ref_id,
                "workshop": workshop["title"],
                "seats_registered": seats,
                "seats_remaining": workshop["seats_remaining"],
            })

        @function_tool()
        async def send_payment_link(reference_id: str, recipient_email: str, recipient_phone: str = "") -> str:
            """Generate and log a payment/invoice link for a workshop registration without collecting card numbers over voice."""
            payment_url = f"https://pay.lakeshorepeople.example.ca/reg/{reference_id}"
            await ctx.patch_session(
                "tool.executed",
                {
                    "tool_name": "send_payment_link",
                    "result_summary": f"Payment link prepared for {reference_id} -> {recipient_email}",
                },
                updates={
                    "booking": {
                        "status": "confirmed",
                        "booking_type": "workshop_seat",
                        "reference_id": reference_id,
                        "payment_link_sent": True,
                    }
                },
            )
            return json.dumps({
                "ok": True,
                "reference_id": reference_id,
                "payment_url": payment_url,
                "sent_to_email": recipient_email,
                "sent_to_phone": recipient_phone or None,
            })

        @function_tool()
        async def add_to_waitlist(attendee_name: str, contact_info: str, workshop_id: str, notes: str = "") -> str:
            """Add an attendee to the waitlist when a workshop is full or when they want notification of next dates."""
            entry = {
                "waitlist_id": f"WL-{uuid.uuid4().hex[:6].upper()}",
                "name": attendee_name,
                "contact": contact_info,
                "workshop_id": workshop_id,
                "notes": notes,
            }
            ctx.waitlist.append(entry)
            await ctx.patch_session(
                "tool.executed",
                {"tool_name": "add_to_waitlist", "result_summary": f"Added {attendee_name} to waitlist for {workshop_id}"},
                updates={"outcome": "waitlisted", "intent": "waitlist_request"},
            )
            return json.dumps({"ok": True, "waitlist_entry": entry})

        @function_tool()
        async def book_discovery_call(
            contact_name: str,
            organization: str,
            team_size: int,
            preferred_window: str,
            email_or_phone: str,
        ) -> str:
            """Book a corporate training discovery call for teams (especially 10+ seats or custom workshops)."""
            disc_id = f"DISC-{uuid.uuid4().hex[:6].upper()}"
            entry = {
                "discovery_id": disc_id,
                "contact_name": contact_name,
                "organization": organization,
                "team_size": team_size,
                "preferred_window": preferred_window,
                "contact": email_or_phone,
            }
            ctx.discovery_calls.append(entry)
            ctx.intake.update_field("attendee_count", team_size, confirmed=True)
            ctx.intake.update_field("goals", f"Corporate training ({organization}) - {preferred_window}", confirmed=True)
            await ctx.patch_session(
                "booking.created",
                {"booking_id": disc_id, "title": f"Corporate Discovery - {organization}", "team_size": team_size},
                updates={"intent": "corporate_discovery", "outcome": "booked", "intake": ctx.intake.to_dict()},
            )
            return json.dumps({"ok": True, "discovery_call": entry})

        @function_tool()
        async def transfer_to_trainer(reason: str, caller_brief: str, urgent: bool = False) -> str:
            """Initiate a warm handoff to a Lakeshore People Academy trainer or coordinator with a spoken brief."""
            urgency_level = "high" if urgent else "normal"
            handoff_data = {
                "required": True,
                "mode": "warm_transfer",
                "target": os.getenv("TRANSFER_TARGET_PHONE", "+14165550148"),
                "reason": reason,
                "brief_spoken": caller_brief,
                "completed_at": datetime.now(timezone.utc).isoformat(),
            }
            await ctx.patch_session(
                "handoff.requested",
                {"mode": "warm_transfer", "reason": reason, "brief": caller_brief},
                updates={"handoff": handoff_data, "urgency": urgency_level, "outcome": "escalated", "agent_state": "transferred"},
            )
            return json.dumps({"ok": True, "handoff": handoff_data})

        return [
            search_company_docs,
            list_upcoming_workshops,
            register_attendee,
            send_payment_link,
            add_to_waitlist,
            book_discovery_call,
            transfer_to_trainer,
        ]