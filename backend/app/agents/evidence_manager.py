from __future__ import annotations

from typing import Any

# Curated, verified scientific references (never invent papers or DOIs)
CURATED_EVIDENCE_LIBRARY: list[dict[str, Any]] = [
    {
        "id": "ref-oke-1982",
        "title": "The energetic basis of the urban heat island",
        "author": "T. R. Oke",
        "year": 1982,
        "source_url": "https://doi.org/10.1002/qj.49710845502",
        "topic": "urban_morphology",
        "finding": "Urban canyon geometry, reduced sky-view factor, anthropogenic heat, and impervious surfaces drive nocturnal and diurnal urban heat islands.",
        "evidence_quality": "Foundational peer-reviewed urban climatology",
        "limitations": "General physical framework; local magnitude depends on climate zone and morphology.",
    },
    {
        "id": "ref-santamouris-2014",
        "title": "Cooling the cities – A review of reflective and green roof mitigation technologies to fight heat island and improve comfort in urban environments",
        "author": "M. Santamouris",
        "year": 2014,
        "source_url": "https://doi.org/10.1016/j.solener.2012.07.003",
        "topic": "cool_roofs",
        "finding": "High-albedo cool roofs substantially lower roof surface temperatures and building cooling loads; city-scale air-temperature effects depend on treated area fraction and boundary-layer mixing.",
        "evidence_quality": "Peer-reviewed synthesis",
        "limitations": "Surface temperature reductions cannot be equated 1:1 with pedestrian-level air temperature drops.",
    },
    {
        "id": "ref-bowler-2010",
        "title": "Urban greening to cool towns and cities: A systematic review of the empirical evidence",
        "author": "D. E. Bowler et al.",
        "year": 2010,
        "source_url": "https://doi.org/10.1016/j.landurbplan.2010.05.006",
        "topic": "tree_planting",
        "finding": "Urban parks and tree canopy provide localized daytime cooling via shading and evapotranspiration, with effect size varying by park size, canopy density, and background climate.",
        "evidence_quality": "Systematic review",
        "limitations": "Newly planted saplings require years to reach mature canopy shading.",
    },
    {
        "id": "ref-usgs-c2l2",
        "title": "Landsat Collection 2 Level-2 Science Products Guide",
        "author": "U.S. Geological Survey (USGS)",
        "year": 2021,
        "source_url": "https://www.usgs.gov/landsat-missions/landsat-collection-2-level-2-science-products",
        "topic": "lst",
        "finding": "Surface temperature Band 10 requires documented scale factor (0.00341802) and offset (149.0 K) plus QA_PIXEL cloud masking.",
        "evidence_quality": "Official satellite mission documentation",
        "limitations": "Measures land surface skin temperature (LST), not 2m ambient air temperature.",
    },
]


def query_curated_evidence(topic_query: str) -> dict[str, Any]:
    q = topic_query.lower()
    matches = [
        ref
        for ref in CURATED_EVIDENCE_LIBRARY
        if ref["topic"] in q
        or any(tok in ref["title"].lower() or tok in ref["finding"].lower() for tok in q.split())
    ]
    if not matches:
        return {
            "references": [],
            "note": "No curated reference in the local library matched this query; external peer-reviewed verification is needed.",
        }
    return {
        "references": matches,
        "note": f"Retrieved {len(matches)} curated references from local EARTHOS evidence library.",
    }
