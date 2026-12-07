from dataclasses import dataclass, field
from typing import Any


@dataclass
class IntakeState:
    fields: dict[str, dict[str, Any]] = field(
        default_factory=lambda: {
            "program_interest": {"value": None, "status": "empty", "source_turn": None},
            "preferred_date": {"value": None, "status": "empty", "source_turn": None},
            "attendee_count": {"value": None, "status": "empty", "source_turn": None},
            "role_in_org": {"value": None, "status": "empty", "source_turn": None},
            "goals": {"value": None, "status": "empty", "source_turn": None},
        }
    )

    def update_field(self, key: str, value: Any, confirmed: bool = True, turn: int | None = None) -> dict[str, Any]:
        if key not in self.fields:
            self.fields[key] = {"value": None, "status": "empty", "source_turn": None}
        status = "confirmed" if (confirmed and value is not None) else ("partial" if value is not None else "empty")
        self.fields[key] = {
            "value": value,
            "status": status,
            "source_turn": turn,
        }
        return self.fields[key]

    def to_dict(self) -> dict[str, dict[str, Any]]:
        return self.fields