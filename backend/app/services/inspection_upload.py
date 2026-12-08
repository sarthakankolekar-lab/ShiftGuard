import csv
import io
from datetime import datetime
from typing import List, Tuple

from openpyxl import load_workbook
from sqlalchemy.orm import Session

from app.db.models import DailyInspection, Machine

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}
ALLOWED_MIMES = {
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",  # some browsers send this for .csv/.xlsx
}
REQUIRED_COLUMNS = {"machineCode", "inspectionDate", "shift"}


def _parse_float(val: str) -> Tuple[float | None, bool]:
    s = val.strip()
    if s == "":
        return None, True
    try:
        return float(s), True
    except ValueError:
        return None, False


def _read_csv_rows(raw: bytes) -> Tuple[List[str], List[dict]]:
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("Invalid CSV encoding; please upload a UTF-8 CSV file.") from exc
    reader = csv.DictReader(io.StringIO(text))
    headers = list(reader.fieldnames or [])
    rows = [dict(r) for r in reader]
    return headers, rows


def _read_excel_rows(raw: bytes) -> Tuple[List[str], List[dict]]:
    try:
        wb = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    except Exception as exc:
        raise ValueError("Invalid or unsupported Excel file. Please upload a valid .xlsx or .csv file.") from exc
    ws = wb.active
    iterator = ws.iter_rows(values_only=True)
    header_row = next(iterator, None)
    if not header_row:
        return [], []
    headers = [str(h).strip() if h is not None else "" for h in header_row]
    rows: List[dict] = []
    for row in iterator:
        if all(cell is None or str(cell).strip() == "" for cell in row):
            continue
        item = {}
        for idx, h in enumerate(headers):
            if not h:
                continue
            val = row[idx] if idx < len(row) else None
            item[h] = "" if val is None else str(val).strip()
        rows.append(item)
    return headers, rows


def parse_and_validate_inspection_file(
    filename: str,
    content_type: str | None,
    raw: bytes,
    db: Session,
) -> Tuple[List[dict], int, int]:
    lower_name = (filename or "").lower()
    ext = ""
    for candidate in ALLOWED_EXTENSIONS:
        if lower_name.endswith(candidate):
            ext = candidate
            break
    if not ext:
        raise ValueError("Unsupported file format. Only .csv, .xlsx, and .xls are allowed.")

    if content_type and content_type.lower() not in ALLOWED_MIMES:
        raise ValueError(f"Unsupported MIME type: {content_type}")

    if ext == ".csv":
        headers, raw_rows = _read_csv_rows(raw)
    else:
        headers, raw_rows = _read_excel_rows(raw)

    missing_cols = REQUIRED_COLUMNS - set(h.strip() for h in headers)
    if missing_cols:
        raise ValueError(
            f"Missing required column(s): {', '.join(sorted(missing_cols))}"
        )

    if not raw_rows:
        raise ValueError("Uploaded file contains no data rows.")

    machines_by_code = {m.code.upper(): m for m in db.query(Machine).all()}
    seen_keys: set[tuple[str, str, str]] = set()

    validated_rows: List[dict] = []
    valid_count = 0
    error_count = 0

    for idx, row in enumerate(raw_rows, start=1):
        errors: List[str] = []
        machine_code = str(row.get("machineCode", "")).strip().upper()
        insp_date = str(row.get("inspectionDate", "")).strip()
        shift = str(row.get("shift", "")).strip()

        machine = machines_by_code.get(machine_code)
        if not machine_code:
            errors.append("machineCode is required")
        elif not machine:
            errors.append(f"Unknown machineCode '{machine_code}'")

        if not insp_date:
            errors.append("inspectionDate is required")
        else:
            try:
                datetime.strptime(insp_date, "%Y-%m-%d")
            except ValueError:
                errors.append("inspectionDate must be YYYY-MM-DD")

        if not shift:
            errors.append("shift is required")

        dup_key = (machine_code, insp_date, shift)
        if machine_code and insp_date and shift:
            if dup_key in seen_keys:
                errors.append("Duplicate row in uploaded file")
            seen_keys.add(dup_key)

            if machine:
                exists = (
                    db.query(DailyInspection)
                    .filter(
                        DailyInspection.machine_id == machine.id,
                        DailyInspection.inspection_date == insp_date,
                        DailyInspection.shift == shift,
                    )
                    .first()
                )
                if exists:
                    errors.append("Inspection already exists for this machine, date, and shift")

        for col_name in ["temperatureC", "vibrationMmS", "pressureBar", "rpm", "operatingHours"]:
            val_str = str(row.get(col_name, "")).strip()
            _, ok = _parse_float(val_str)
            if not ok:
                errors.append(f"{col_name} must be numeric")

        if errors:
            error_count += 1
        else:
            valid_count += 1

        validated_rows.append(
            {
                "rowIndex": idx,
                "machineCode": machine_code,
                "inspectionDate": insp_date,
                "shift": shift,
                "temperatureC": str(row.get("temperatureC", "")).strip(),
                "vibrationMmS": str(row.get("vibrationMmS", "")).strip(),
                "pressureBar": str(row.get("pressureBar", "")).strip(),
                "rpm": str(row.get("rpm", "")).strip(),
                "operatingHours": str(row.get("operatingHours", "")).strip(),
                "observations": str(row.get("observations", "")).strip(),
                "errors": errors,
            }
        )

    return validated_rows, valid_count, error_count
