from __future__ import annotations

import os
from typing import Literal

from app.agents.schemas import InvestigateRequest

LLM_PROVIDER = os.getenv("EARTHOS_LLM_PROVIDER", "deterministic").lower()


def detect_agent_mode() -> Literal[
    "Rule-based investigation",
    "Ollama LLM-assisted",
    "OpenAI-compatible LLM-assisted",
]:
    if LLM_PROVIDER == "ollama" and os.getenv("OLLAMA_MODEL"):
        return "Ollama LLM-assisted"
    if LLM_PROVIDER == "openai_compatible" and os.getenv("OPENAI_API_KEY"):
        return "OpenAI-compatible LLM-assisted"
    return "Rule-based investigation"


def build_investigation_plan(req: InvestigateRequest) -> list[str]:
    q = req.query.lower()
    steps = [
        "1. Retrieve Kolkata heat hotspot distribution and data coverage.",
        "2. Inspect SENSORGRID physical vs demo sensor coverage.",
        "3. Run EARTHOS PREDICT spatial heat estimation and uncertainty spread.",
        "4. Rank candidate localities using configurable multi-criteria weights.",
    ]
    if "salt lake" in q or "new town" in q or "howrah" in q or "central" in q:
        steps.append("5. Profile specifically requested Kolkata localities.")
    else:
        steps.append("5. Profile top-ranked hotspot locality morphology and vegetation.")
    steps.extend([
        "6. Simulate counterfactual cooling interventions in EARTHOS COOL.",
        "7. Estimate INR capital & lifecycle costs and compare saved strategies.",
        "8. Identify research gaps, retrieve curated literature, and generate report.",
    ])
    return steps
