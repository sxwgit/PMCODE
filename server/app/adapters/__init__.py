"""Data source adapter registry - extension point for new data sources.

To add a new source type:
1. Create a new adapter file (e.g., jira_adapter.py)
2. Implement the SourceAdapter interface
3. Call register_adapter() at module level
"""

from typing import Protocol, Any


class SourceAdapter(Protocol):
    type: str

    def parse(self, raw_data: bytes | str) -> list[dict[str, Any]]:
        ...

    def map_to_task(self, raw: dict[str, Any], mapping: dict[str, str]) -> dict[str, Any]:
        ...

    def validate(self, task: dict[str, Any]) -> tuple[bool, list[str]]:
        ...


_registry: dict[str, Any] = {}


def register_adapter(adapter: Any) -> None:
    _registry[adapter.type] = adapter


def get_adapter(source_type: str) -> Any | None:
    return _registry.get(source_type)


def list_adapter_types() -> list[str]:
    return list(_registry.keys())


# Auto-load built-in adapters
import app.adapters.csv_adapter  # noqa: F401, E402
import app.adapters.excel_adapter  # noqa: F401, E402
