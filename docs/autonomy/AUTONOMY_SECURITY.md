# EARTHOS AUTONOMY — Security & Safety Controls

- **Allowlisting**: Only the 10 registered read/simulation tools may execute. No arbitrary shell, SQL, or filesystem access.
- **Human Approval Gate**: Saving COOL scenarios (`save_cool_scenario`), changing models, or calibrating sensors requires explicit operator approval via `/api/agent/approvals/{id}/approve`.
- **Resource Limits**: `MAX_EXECUTION_STEPS = 12`, `MAX_TOOL_CALLS = 16`, `MAX_RETRIES_PER_TOOL = 2`.
