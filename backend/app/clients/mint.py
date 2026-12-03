"""Client for MinT, Wikimedia's own machine translation service.

MinT runs open models (NLLB-200, OPUS, IndicTrans2, ...) on Wikimedia
infrastructure and supports Nigerian languages such as Yoruba (yo),
Hausa (ha) and Igbo (ig). We call it through cxserver, the same backend the
Content Translation tool on Wikipedia uses.
"""

import html
import os
import re
from typing import Any

import httpx

_TAG_RE = re.compile(r"<[^>]+>")


def _strip_tags(markup: str) -> str:
    return html.unescape(_TAG_RE.sub("", markup)).strip()


class MintClient:
    def __init__(self, timeout: float | None = None) -> None:
        self.timeout = timeout or float(os.getenv("MINT_TIMEOUT_SECONDS", "30"))
        self.base_url = os.getenv(
            "MINT_CXSERVER_URL", "https://cxserver.wikimedia.org/v2/translate"
        ).rstrip("/")
        self.headers = {
            "Content-Type": "application/json",
            "User-Agent": os.getenv(
                "WIKIBRIDGE_USER_AGENT",
                "WikiScope/0.1 (knowledge gap tool; contact: wikibridge@example.org)",
            ),
        }

    async def translate_paragraphs(
        self, paragraphs: list[str], source_language: str, target_language: str
    ) -> list[str]:
        """Translate plain-text paragraphs, keeping one output per input."""
        if not paragraphs:
            return []
        markup = "".join(
            f'<p id="p{i}">{html.escape(p)}</p>' for i, p in enumerate(paragraphs)
        )
        url = f"{self.base_url}/{source_language}/{target_language}/MinT"
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.post(url, json={"html": markup})
            response.raise_for_status()
            data: dict[str, Any] = response.json()
        contents = data.get("contents") or data.get("translation") or ""
        return split_translated_paragraphs(contents, len(paragraphs))


def split_translated_paragraphs(contents: str, expected: int) -> list[str]:
    """Pull the translated <p> blocks back out of MinT's HTML response."""
    blocks = re.findall(r"<p\b[^>]*>(.*?)</p>", contents, flags=re.DOTALL | re.IGNORECASE)
    texts = [_strip_tags(b) for b in blocks if _strip_tags(b)]
    if not texts:
        plain = _strip_tags(contents)
        texts = [plain] if plain else []
    if expected and len(texts) != expected and texts:
        # Fall back to one block rather than mis-aligning paragraphs.
        return [" ".join(texts)]
    return texts
