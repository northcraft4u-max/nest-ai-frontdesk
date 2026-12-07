import json
from pathlib import Path
from typing import Any


def load_niche_config(niche_name: str = "workshop_desk") -> dict[str, Any]:
    file_map = {
        "workshop_desk": "workshop-desk.json",
    }
    filename = file_map.get(niche_name, f"{niche_name.replace('_', '-')}.json")

    # Resolve relative to apps/agent-worker/src/config_loader.py -> repo root -> apps/web/configs
    repo_root = Path(__file__).resolve().parents[3]
    candidates = [
        repo_root / "apps" / "web" / "configs" / filename,
        Path(__file__).resolve().parents[1] / "configs" / filename,
    ]

    for candidate in candidates:
        if candidate.exists():
            with candidate.open("r", encoding="utf-8-sig") as f:
                return json.load(f)

    raise FileNotFoundError(f"Could not find niche config '{filename}' in: {candidates}")