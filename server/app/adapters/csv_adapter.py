"""CSV data source adapter."""

import csv
import io
from app.adapters import register_adapter


class CSVAdapter:
    type = "csv"

    def parse(self, raw_data: bytes | str) -> list[dict]:
        if isinstance(raw_data, bytes):
            raw_data = raw_data.decode("utf-8-sig")  # handle BOM
        reader = csv.DictReader(io.StringIO(raw_data))
        return [row for row in reader]

    def map_to_task(self, raw: dict, mapping: dict[str, str]) -> dict:
        """Map source columns to task fields using the provided mapping."""
        result = {}
        for source_col, task_field in mapping.items():
            value = raw.get(source_col)
            if value is not None and value != "":
                result[task_field] = value
        return result

    def validate(self, task: dict) -> tuple[bool, list[str]]:
        errors = []
        if not task.get("title"):
            errors.append("title is required")
        return (len(errors) == 0, errors)


register_adapter(CSVAdapter())
