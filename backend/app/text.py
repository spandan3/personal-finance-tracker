"""Text normalisation shared by training and inference."""

import re

_NOISE = re.compile(r"[#*/\\]+|\b\d[\d\-]*\b|\.com\b", re.IGNORECASE)
_SPACES = re.compile(r"\s+")


def normalize(description: str) -> str:
    """Lower-case a transaction description and strip store numbers, IDs and punctuation noise.

    >>> normalize("STARBUCKS STORE #08123")
    'starbucks store'
    """
    text = _NOISE.sub(" ", description.lower())
    text = re.sub(r"[^a-z&' ]", " ", text)
    return _SPACES.sub(" ", text).strip()
