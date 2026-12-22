import asyncio
import http.client
import json
import os
import re

from src.guide.evidence import TOPICS, Candidate
from src.guide.limits import WindowLimit


_limits = WindowLimit(maximum=48, seconds=3600)
_pending: set[asyncio.Task] = set()
_timeout = 3.0
_max_response_bytes = 16_384


def _choose_id(model: str, api_key: str, topic: str, choices: list[dict]) -> int | None:
    payload = {
        "model": model,
        "store": False,
        "max_completion_tokens": 32,
        "messages": [
            {
                "role": "system",
                "content": "Select the candidate whose tags best support the topic. Prefer a named field if tied. Reply with only the candidate id.",
            },
            {"role": "user", "content": json.dumps({"topic": topic, "candidates": choices})},
        ],
    }
    # One fixed HTTPS destination; no redirects or automatic retries.
    connection = http.client.HTTPSConnection("api.openai.com", timeout=_timeout)
    try:
        connection.request("POST", "/v1/chat/completions", body=json.dumps(payload), headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        })
        response = connection.getresponse()
        if response.status != 200:
            return None
        body = response.read(_max_response_bytes + 1)
        if len(body) > _max_response_bytes:
            return None
        choice = json.loads(body)["choices"][0]
        message = choice["message"]
        content = message.get("content")
        if choice["finish_reason"] != "stop" or message.get("refusal") or not isinstance(content, str):
            return None
        index_by_id = {str(candidate["id"]): index for index, candidate in enumerate(choices)}
        return index_by_id.get(content.strip())
    except (AttributeError, IndexError, KeyError, TypeError, ValueError, RecursionError, OSError, http.client.HTTPException):
        return None
    finally:
        connection.close()


async def rank_candidates(topic: str | None, candidates: list[Candidate]) -> tuple[int | None, bool]:
    if topic not in TOPICS or len({candidate.tags for candidate in candidates}) < 2:
        return None, False
    if os.getenv("GUIDE_OPENAI_ENABLED") != "1":
        return None, False

    model = os.getenv("GUIDE_OPENAI_MODEL", "")
    api_key = os.getenv("GUIDE_OPENAI_API_KEY", "").strip()
    if not api_key or not re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,63}", model):
        return None, True
    if len(_pending) >= 2 or _limits.take():
        return None, False

    # Only request-local ordinals and fixed vocabulary leave the server.
    choices = [{"id": index, "tags": candidate.tags} for index, candidate in enumerate(candidates, 1)]
    task = asyncio.create_task(asyncio.to_thread(_choose_id, model, api_key, topic, choices))
    _pending.add(task)
    task.add_done_callback(_pending.discard)
    try:
        index = await asyncio.wait_for(asyncio.shield(task), timeout=_timeout)
    except TimeoutError:
        return None, True
    return index, index is None
