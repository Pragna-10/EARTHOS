# EARTHOS AUTONOMY — Project Memory

Stored in `backend/models_registry/agent_memory.json` via `memory_manager.py`.
Tracks investigated regions, stored assumptions, and saved report summaries, and allows operators to inspect, patch (`PATCH /api/agent/memory/{id}`), or delete (`DELETE /api/agent/memory/{id}`) entries.
