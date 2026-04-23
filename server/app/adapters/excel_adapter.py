"""Excel data source adapter."""

import io
from openpyxl import load_workbook
from app.adapters import register_adapter


class ExcelAdapter:
    type = "excel"

    def parse(self, raw_data: bytes | str) -> list[dict]:
        if isinstance(raw_data, str):
            raw_data = raw_data.encode("utf-8")
        wb = load_workbook(io.BytesIO(raw_data), read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        wb.close()

        if len(rows) < 2:
            return []

        headers = [str(h or "") for h in rows[0]]
        records = []
        for row in rows[1:]:
            record = {}
            for i, header in enumerate(headers):
                if header:
                    val = row[i] if i < len(row) else None
                    record[header] = str(val) if val is not None else None
            records.append(record)
        return records

    def map_to_task(self, raw: dict, mapping: dict[str, str]) -> dict:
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


register_adapter(ExcelAdapter())
