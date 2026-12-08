from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class EmployeeOut(BaseModel):
    uid: str
    name: str
    email: str
    role: str
    department: str
    shift: str
    status: str
    avatarInitials: str
    createdAt: str


class EmployeeStatusPatch(BaseModel):
    status: Literal["active", "disabled"]


class BootstrapRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    department: str = Field(default="Management", max_length=120)
    shift: str = Field(default="Shift A (06:00–14:00)", max_length=64)
    bootstrapSecret: str = Field(min_length=8)


class InvitationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    role: str
    department: str = Field(default="Factory Floor", max_length=120)
    shift: str = Field(default="Shift A (06:00–14:00)", max_length=64)


class InvitationOut(BaseModel):
    id: str
    token: Optional[str] = None
    email: str
    name: str
    role: str
    department: str
    shift: str
    invitedByName: str
    createdAt: str
    expiresAt: str
    status: str


class InvitationVerifyOut(BaseModel):
    email: str
    name: str
    role: str
    department: str
    shift: str


class InvitationAcceptRequest(BaseModel):
    token: str = Field(min_length=6, max_length=64)
    name: str = Field(min_length=2, max_length=120)


class MachineCreate(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=2, max_length=160)
    line: str = Field(min_length=1, max_length=160)
    category: str = Field(default="General Equipment", max_length=100)
    manufacturer: str = Field(default="OEM", max_length=120)
    criticality: Literal["high", "medium", "low"] = "medium"
    enabledSensors: Optional[List[str]] = None


class MachinePatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    line: Optional[str] = Field(default=None, min_length=1, max_length=160)
    category: Optional[str] = Field(default=None, max_length=100)
    manufacturer: Optional[str] = Field(default=None, max_length=120)
    criticality: Optional[Literal["high", "medium", "low"]] = None
    status: Optional[Literal["running", "down", "maintenance", "idle"]] = None
    enabledSensors: Optional[List[str]] = None


class MachineOut(BaseModel):
    id: str
    code: str
    name: str
    line: str
    category: str
    manufacturer: str
    criticality: str
    status: str
    lastMaintenanceDate: str
    uptimePercent: float
    totalBreakdowns30d: int
    totalDowntimeMins30d: int
    enabledSensors: Optional[List[str]] = None


class BreakdownAttachmentOut(BaseModel):
    id: str
    name: str
    size: int
    type: str
    url: str = ""


class BreakdownOut(BaseModel):
    id: str
    ticketNumber: str
    machineId: str
    machineCode: str
    machineName: str
    line: str
    title: str
    description: str
    faultCategory: str
    severity: str
    status: str
    reportedByUid: str
    reportedByName: str
    reportedAt: str
    resolvedAt: Optional[str] = None
    downtimeMinutes: int
    isRepeatedFault: bool
    repeatCount30d: int
    assignedTechnicianUid: Optional[str] = None
    assignedTechnicianName: Optional[str] = None
    attachments: List[BreakdownAttachmentOut] = []


class BreakdownPatch(BaseModel):
    status: Optional[Literal["open", "acknowledged", "in_repair", "resolved"]] = None
    assignedTechnicianUid: Optional[str] = None


class MaintenanceNoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class MaintenanceNoteOut(BaseModel):
    id: str
    authorUid: str
    authorName: str
    authorRole: str
    text: str
    createdAt: str


class MaintenanceTaskCreate(BaseModel):
    machineId: str
    breakdownId: Optional[str] = None
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=2000)
    priority: Literal["urgent", "high", "normal", "low"] = "normal"
    assignedToUid: str
    dueDate: str = Field(min_length=8, max_length=20)
    estimatedMinutes: int = Field(default=60, ge=5, le=10080)


class MaintenanceTaskPatch(BaseModel):
    status: Optional[
        Literal["pending", "in_progress", "awaiting_parts", "completed"]
    ] = None
    partsUsed: Optional[str] = None
    actualMinutes: Optional[int] = Field(default=None, ge=1, le=10080)


class MaintenanceTaskOut(BaseModel):
    id: str
    taskCode: str
    breakdownId: Optional[str] = None
    machineId: str
    machineCode: str
    machineName: str
    title: str
    description: str
    priority: str
    status: str
    assignedToUid: str
    assignedToName: str
    createdByName: str
    dueDate: str
    createdAt: str
    completedAt: Optional[str] = None
    estimatedMinutes: int
    actualMinutes: Optional[int] = None
    partsUsed: Optional[str] = None
    notes: List[MaintenanceNoteOut] = []


class MachineReadingsIn(BaseModel):
    temperatureC: Optional[float] = None
    vibrationMmS: Optional[float] = None
    pressureBar: Optional[float] = None
    rpm: Optional[float] = None
    operatingHours: Optional[float] = None


class ChecklistFindingIn(BaseModel):
    key: str
    label: str
    status: Literal["normal", "warning", "critical", "not_applicable"]
    notes: Optional[str] = None


class DailyInspectionCreate(BaseModel):
    machineId: str
    inspectionDate: str = Field(min_length=8, max_length=20)
    shift: str = Field(min_length=2, max_length=64)
    readings: MachineReadingsIn
    checklist: List[ChecklistFindingIn]
    observations: Optional[str] = None


class DailyInspectionOut(BaseModel):
    id: str
    machineId: str
    machineCode: str
    machineName: str
    inspectionDate: str
    shift: str
    inspectorUid: str
    inspectorName: str
    readings: MachineReadingsIn
    checklist: List[ChecklistFindingIn]
    observations: Optional[str] = None
    riskClassification: Optional[str] = None
    createdAt: str


class InspectionUploadRowSchema(BaseModel):
    rowIndex: int
    machineCode: str
    inspectionDate: str
    shift: str
    temperatureC: Optional[str] = ""
    vibrationMmS: Optional[str] = ""
    pressureBar: Optional[str] = ""
    rpm: Optional[str] = ""
    operatingHours: Optional[str] = ""
    observations: Optional[str] = ""
    errors: List[str] = []


class InspectionUploadPreviewOut(BaseModel):
    uploadId: str
    fileName: str
    totalRows: int
    validRows: int
    errorRows: int
    rows: List[InspectionUploadRowSchema]


class InspectionConfirmRequest(BaseModel):
    uploadId: str
    rows: List[InspectionUploadRowSchema]


class InspectionConfirmOut(BaseModel):
    insertedCount: int
    inspections: List[DailyInspectionOut]


class ShiftHandoverCreate(BaseModel):
    shiftName: str
    nextShiftName: str
    summary: str = Field(min_length=2, max_length=3000)
    unresolvedIssues: List[str] = []
    flaggedMachineIds: List[str] = []
    safetyNotes: Optional[str] = None


class ShiftHandoverPatch(BaseModel):
    status: Literal["open", "acknowledged", "resolved"]


class ShiftHandoverOut(BaseModel):
    id: str
    shiftName: str
    nextShiftName: str
    date: str
    submittedByUid: str
    submittedByName: str
    submittedByRole: str
    submittedAt: str
    summary: str
    unresolvedIssues: List[str]
    flaggedMachineIds: List[str]
    safetyNotes: Optional[str] = None
    status: str
    acknowledgedByName: Optional[str] = None
    acknowledgedAt: Optional[str] = None


class SettingsSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    factoryName: str = ""
    factoryCode: str = "ShiftGuard"
    location: str = ""
    timezone: str = "UTC"
    repeatFaultThreshold: int = Field(default=3, ge=2, le=50)
    repeatFaultWindowDays: int = Field(default=30, ge=1, le=365)
    shiftASchedule: str = "06:00 – 14:00"
    shiftBSchedule: str = "14:00 – 22:00"
    shiftCSchedule: str = "22:00 – 06:00"
    autoFlagCriticalDowntimeMins: int = Field(default=60, ge=5, le=1440)


class ActivityOut(BaseModel):
    id: str
    type: str
    title: str
    description: str
    actorName: str
    timestamp: str
    severity: str = "info"
