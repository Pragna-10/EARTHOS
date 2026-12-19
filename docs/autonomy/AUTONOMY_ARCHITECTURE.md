# EARTHOS AUTONOMY — Architecture

Located in `backend/app/agents/`:
- `schemas.py`: Pydantic contracts for tasks, tool records, evidence claims, approvals, and project memory.
- `safety_guard.py`: Tool allowlisting, input sanitization, bounded steps/calls/retries, and human approval queue.
- `tool_registry.py` & `tool_executor.py`: 10 registered scientific tools backed by PREDICT, COOL, SENSORGRID, and curated evidence.
- `agent_planner.py`: Provider-independent planner supporting `Rule-based investigation` (default), `Ollama`, and `OpenAI-compatible` adapters.
- `agent_controller.py`: Orchestrates multi-step investigations, report exports, and Experiments A1–A5.
