import asyncio
import http.client
import json
import logging
import os
import re
from time import monotonic

from src.guide.evidence import TOPICS, Candidate
from src.guide.limits import WindowLimit


_limits = WindowLimit(maximum=48, seconds=3600)
_pending: set[asyncio.Task] = set()
_timeout = 5.0
_max_response_bytes = 16_384
_logger = logging.getLogger("uvicorn.error.leogid.guide")
_hosts = {"openai": "api.openai.com", "proxyapi": "api.proxyapi.ru"}
_model_name = re.compile(r"[a-z0-9][a-z0-9._-]{0,63}(?:/[a-z0-9][a-z0-9._-]{0,63})?")


def _choose_id(provider: str, model: str, api_key: str, topic: str, choices: list[dict]) -> int | None:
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
    started = monotonic()
    connection = http.client.HTTPSConnection(_hosts[provider], timeout=_timeout)
    status = 0
    outcome = "invalid_response"
    try:
        connection.request("POST", "/v1/chat/completions", body=json.dumps(payload), headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        })
        response = connection.getresponse()
        status = response.status
        if status != 200:
            outcome = "upstream_error"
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
        index = index_by_id.get(content.strip())
        if index is not None:
            outcome = "selected"
        return index
    except TimeoutError:
        outcome = "socket_timeout"
        return None
    except (OSError, http.client.HTTPException):
        outcome = "transport_error"
        return None
    except (AttributeError, IndexError, KeyError, TypeError, ValueError, RecursionError):
        return None
    finally:
        connection.close()
        _logger.info("guide_provider provider=%s outcome=%s upstream_status=%d elapsed_ms=%d",
                     provider, outcome, status, (monotonic() - started) * 1000)


async def rank_candidates(topic: str | None, candidates: list[Candidate]) -> tuple[int | None, bool]:
    if topic not in TOPICS or not candidates:
        return None, False
    if os.getenv("GUIDE_OPENAI_ENABLED") != "1":
        return None, False

    provider = os.getenv("GUIDE_PROVIDER", "openai").strip().lower()
    if provider not in _hosts:
        _logger.warning("guide_provider outcome=unknown_provider")
        return None, True
    if provider == "proxyapi":
        model = os.getenv("GUIDE_PROXYAPI_MODEL", "openai/gpt-4.1-mini").strip()
        api_key = os.getenv("GUIDE_PROXYAPI_API_KEY", "").strip()
    else:
        model = os.getenv("GUIDE_OPENAI_MODEL", "").strip()
        api_key = os.getenv("GUIDE_OPENAI_API_KEY", "").strip()
    if not api_key or not _model_name.fullmatch(model):
        _logger.warning("guide_provider provider=%s outcome=invalid_config", provider)
        return None, True
    if len(_pending) >= 2 or _limits.take():
        return None, False

    # Only request-local ordinals and fixed vocabulary leave the server.
    choices = [{"id": index, "tags": candidate.tags} for index, candidate in enumerate(candidates, 1)]
    task = asyncio.create_task(asyncio.to_thread(_choose_id, provider, model, api_key, topic, choices))
    _pending.add(task)
    task.add_done_callback(_pending.discard)
    try:
        index = await asyncio.wait_for(asyncio.shield(task), timeout=_timeout)
    except TimeoutError:
        _logger.info("guide_provider provider=%s outcome=deadline_exceeded timeout_ms=%d", provider, _timeout * 1000)
        return None, True
    return index, index is None
