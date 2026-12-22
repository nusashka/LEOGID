from math import ceil
from time import monotonic


class WindowLimit:
    """Per-worker counters without user identifiers or a request log."""

    def __init__(self, maximum: int, seconds: int):
        self.maximum = maximum
        self.seconds = seconds
        self._reset_at = 0.0
        self._count = 0

    def take(self) -> int:
        """Consume one slot, or return the seconds until another slot is available."""
        now = monotonic()
        if now >= self._reset_at:
            self._reset_at = now + self.seconds
            self._count = 0
        if self._count >= self.maximum:
            return ceil(self._reset_at - now)
        self._count += 1
        return 0
