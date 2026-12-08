from enum import Enum
from typing import Set


class Role(str, Enum):
    MAIN_EMPLOYEE = "main_employee"
    SUPERVISOR = "supervisor"
    OPERATOR = "operator"
    TECHNICIAN = "technician"


ROLE_ALIASES = {
    "main_employee": Role.MAIN_EMPLOYEE,
    "supervisor": Role.SUPERVISOR,
    "operator": Role.OPERATOR,
    "technician": Role.TECHNICIAN,
    "maintenance_technician": Role.TECHNICIAN,
}


def normalize_role(value: str) -> Role:
    key = value.strip().lower()
    if key not in ROLE_ALIASES:
        raise ValueError(f"Unsupported role: {value}")
    return ROLE_ALIASES[key]


# Granular capability permissions enforced server-side
ROLE_PERMISSIONS: dict[Role, Set[str]] = {
    Role.MAIN_EMPLOYEE: {
        "team:manage",
        "settings:write",
        "machines:read",
        "machines:write",
        "breakdowns:read",
        "breakdowns:create",
        "breakdowns:update",
        "maintenance:read",
        "maintenance:create",
        "maintenance:update",
        "inspections:read",
        "inspections:create",
        "predictive:read",
        "predictive:generate",
        "handovers:read",
        "handovers:create",
        "handovers:review",
        "analytics:read",
    },
    Role.SUPERVISOR: {
        "machines:read",
        "machines:write",
        "breakdowns:read",
        "breakdowns:create",
        "breakdowns:update",
        "maintenance:read",
        "maintenance:create",
        "maintenance:update",
        "inspections:read",
        "inspections:create",
        "predictive:read",
        "predictive:generate",
        "handovers:read",
        "handovers:create",
        "handovers:review",
        "analytics:read",
        "settings:write",
    },
    Role.OPERATOR: {
        "machines:read",
        "breakdowns:read",
        "breakdowns:create",
        "inspections:read",
        "inspections:create",
        "handovers:read",
        "handovers:create",
    },
    Role.TECHNICIAN: {
        "machines:read",
        "breakdowns:read",
        "breakdowns:update",
        "maintenance:read",
        "maintenance:update",
        "inspections:read",
        "inspections:create",
        "predictive:read",
        "handovers:read",
        "handovers:create",
        "handovers:review",
    },
}


def has_permission(role_str: str, permission: str) -> bool:
    try:
        role = normalize_role(role_str)
    except ValueError:
        return False
    return permission in ROLE_PERMISSIONS.get(role, set())
