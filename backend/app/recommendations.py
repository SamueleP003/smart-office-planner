import json
import os
from datetime import date
from typing import Sequence
from urllib.parse import quote

import httpx

from app.schemas import BestDayRecommendation, DayCandidate


def recommend_heuristically(
    candidates: Sequence[DayCandidate],
) -> BestDayRecommendation:
    eligible = [candidate for candidate in candidates if candidate.available_workstations]
    if not eligible:
        return BestDayRecommendation(
            recommended=False,
            available_workstations=0,
            personal_events=0,
            reason="Nel periodo selezionato non ci sono postazioni libere.",
            source="heuristic",
        )

    best = min(
        eligible,
        key=lambda candidate: (
            candidate.personal_events,
            -candidate.available_workstations,
            candidate.date,
        ),
    )
    return BestDayRecommendation(
        recommended=True,
        date=best.date,
        available_workstations=best.available_workstations,
        personal_events=best.personal_events,
        reason=(
            f"È il giorno con meno impegni personali "
            f"({best.personal_events}) e {best.available_workstations} "
            "postazioni libere."
        ),
        source="heuristic",
    )


async def recommend_with_ollama(
    candidates: Sequence[DayCandidate],
) -> BestDayRecommendation:
    eligible = [candidate for candidate in candidates if candidate.available_workstations]
    if not eligible:
        return recommend_heuristically(candidates)

    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "llama3.2")

    candidate_data = [
        {
            "date": candidate.date.isoformat(),
            "personal_events": candidate.personal_events,
            "available_workstations": candidate.available_workstations,
        }
        for candidate in eligible
    ]
    payload = {
        "model": model,
        "stream": False,
        "format": "json",
        "messages": [
            {
                "role": "system",
                "content": (
                    "Scegli il giorno lavorativo migliore: privilegia pochi "
                    "impegni personali e molte postazioni libere. Rispondi "
                    'solo con JSON: {"date":"YYYY-MM-DD","reason":"..."}'
                ),
            },
            {
                "role": "user",
                "content": json.dumps(candidate_data),
            },
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(f"{base_url}/api/chat", json=payload)
            response.raise_for_status()
            content = response.json()["message"]["content"]
            result = json.loads(content)
            recommended_date = date.fromisoformat(result["date"])
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
        raise RuntimeError(f"Servizio AI non disponibile o risposta non valida: {error}") from error

    selected = next(
        (candidate for candidate in eligible if candidate.date == recommended_date),
        None,
    )
    if selected is None:
        raise RuntimeError("Il servizio AI ha scelto una data non disponibile.")

    return BestDayRecommendation(
        recommended=True,
        date=selected.date,
        available_workstations=selected.available_workstations,
        personal_events=selected.personal_events,
        reason=str(result.get("reason", "Giorno consigliato da Ollama.")),
        source="ollama",
    )


async def recommend_with_azure_openai(
    candidates: Sequence[DayCandidate],
) -> BestDayRecommendation:
    eligible = [candidate for candidate in candidates if candidate.available_workstations]
    if not eligible:
        return recommend_heuristically(candidates)

    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT", "").rstrip("/")
    deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT", "")
    api_key = os.getenv("AZURE_OPENAI_API_KEY", "")
    token = os.getenv("AZURE_OPENAI_TOKEN", "")
    api_version = os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21")

    missing = [
        name
        for name, value in (
            ("AZURE_OPENAI_ENDPOINT", endpoint),
            ("AZURE_OPENAI_DEPLOYMENT", deployment),
        )
        if not value
    ]
    if not api_key and not token:
        missing.append("AZURE_OPENAI_API_KEY oppure AZURE_OPENAI_TOKEN")
    if missing:
        raise RuntimeError(
            "Configurazione Azure OpenAI mancante: " + ", ".join(missing) + "."
        )

    candidate_data = [
        {
            "date": candidate.date.isoformat(),
            "personal_events": candidate.personal_events,
            "available_workstations": candidate.available_workstations,
        }
        for candidate in eligible
    ]
    payload = {
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": (
                    "Scegli il giorno lavorativo migliore: privilegia pochi "
                    "impegni personali e molte postazioni libere. Rispondi "
                    'solo con JSON: {"date":"YYYY-MM-DD","reason":"..."}'
                ),
            },
            {
                "role": "user",
                "content": json.dumps(candidate_data),
            },
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                f"{endpoint}/openai/deployments/{quote(deployment, safe='')}/chat/completions",
                params={"api-version": api_version},
                headers=(
                    {"api-key": api_key}
                    if api_key
                    else {"Authorization": f"Bearer {token}"}
                ),
                json=payload,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            result = json.loads(content)
            recommended_date = date.fromisoformat(result["date"])
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
        raise RuntimeError(
            f"Servizio Azure OpenAI non disponibile o risposta non valida: {error}"
        ) from error

    selected = next(
        (candidate for candidate in eligible if candidate.date == recommended_date),
        None,
    )
    if selected is None:
        raise RuntimeError("Il servizio AI ha scelto una data non disponibile.")

    return BestDayRecommendation(
        recommended=True,
        date=selected.date,
        available_workstations=selected.available_workstations,
        personal_events=selected.personal_events,
        reason=str(result.get("reason", "Giorno consigliato da Azure OpenAI.")),
        source="azure_openai",
    )
