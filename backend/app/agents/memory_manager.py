from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.agents.schemas import ProjectMemoryItem

MEMORY_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "agent_memory.json"


def _load_memory() -> list[ProjectMemoryItem]:
    if not MEMORY_FILE.exists():
        return [
            ProjectMemoryItem(
                memory_id="mem-default-city",
                category="region",
                key="primary_study_area",
                value="Kolkata, West Bengal, India (16x16 EPSG:32645 grid)",
                source_type="stored_assumption",
                updated_utc="2026-12-19T06:00:00Z",
            ),
            ProjectMemoryItem(
                memory_id="mem-default-currency",
                category="assumption",
                key="cost_currency",
                value="Indian Rupees (INR ₹) using editable EARTHOS COOL defaults",
                source_type="stored_assumption",
                updated_utc="2026-12-19T06:00:00Z",
            ),
        ]
    with MEMORY_FILE.open("r", encoding="utf-8") as f:
        return [ProjectMemoryItem(**item) for item in json.load(f)]


def _save_memory(items: list[ProjectMemoryItem]) -> None:
    MEMORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    with MEMORY_FILE.open("w", encoding="utf-8") as f:
        json.dump([i.model_dump() for i in items], f, indent=2)


def list_project_memory() -> list[ProjectMemoryItem]:
    return _load_memory()


def upsert_project_memory(
    category: str,
    key: str,
    value: str,
    source_type: str = "agent_investigation",
) -> ProjectMemoryItem:
    items = _load_memory()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for idx, item in enumerate(items):
        if item.key == key and item.category == category:
            updated = item.model_copy(
                update={"value": value, "source_type": source_type, "updated_utc": now}
            )
            items[idx] = updated
            _save_memory(items)
            return updated

    new_item = ProjectMemoryItem(
        memory_id=f"mem-{uuid.uuid4().hex[:8]}",
        category=category,  # type: ignore[arg-type]
        key=key,
        value=value,
        source_type=source_type,  # type: ignore[arg-type]
        updated_utc=now,
    )
    items.insert(0, new_item)
    _save_memory(items[:40])
    return new_item


def patch_project_memory(memory_id: str, value: str) -> Optional[ProjectMemoryItem]:
    items = _load_memory()
    for idx, item in enumerate(items):
        if item.memory_id == memory_id:
            updated = item.model_copy(
                update={
                    "value": value,
                    "source_type": "user_confirmed",
                    "updated_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                }
            )
            items[idx] = updated
            _save_memory(items)
            return updated
    return None


def delete_project_memory(memory_id: str) -> bool:
    items = _load_memory()
    filtered = [i for i in items if i.memory_id != memory_id]
    if len(filtered) == len(items):
        return False
    _save_memory(filtered)
    return True
