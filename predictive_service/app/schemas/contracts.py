from typing import List, Literal, Optional
from pydantic import BaseModel, Field

RiskClassification = Literal[
    "normal",
    "abnormal_trend",
    "maintenance_warning",
    "critical_finding",
    "insufficient_data",
]


class ReadingsIn(BaseModel):
    temperatureC: Optional[float] = None
    vibrationMmS: Optional[float] = None
    pressureBar: Optional[float] = None
    rpm: Optional[float] = None
    operatingHours: Optional[float] = None


class ChecklistItemIn(BaseModel):
    key: str
    label: str
    status: Literal["normal", "warning", "critical", "not_applicable"]
    notes: Optional[str] = None


class InspectionRecordIn(BaseModel):
    inspectionDate: str
    shift: str = ""
    inspectorName: Optional[str] = ""
    readings: Optional[ReadingsIn] = None
    temperatureC: Optional[float] = None
    vibrationMmS: Optional[float] = None
    pressureBar: Optional[float] = None
    rpm: Optional[float] = None
    operatingHours: Optional[float] = None
    checklist: List[ChecklistItemIn] = Field(default_factory=list)
    observations: Optional[str] = None

    def resolved_readings(self) -> ReadingsIn:
        if self.readings is not None:
            return self.readings
        return ReadingsIn(
            temperatureC=self.temperatureC,
            vibrationMmS=self.vibrationMmS,
            pressureBar=self.pressureBar,
            rpm=self.rpm,
            operatingHours=self.operatingHours,
        )


class BreakdownRecordIn(BaseModel):
    ticketNumber: Optional[str] = ""
    faultCategory: str = ""
    severity: str = "medium"
    status: str = "open"
    downtimeMinutes: int = 0
    isRepeatedFault: Optional[bool] = None
    reportedAt: Optional[str] = None


class MaintenanceTaskIn(BaseModel):
    taskCode: Optional[str] = ""
    priority: str = "normal"
    status: str = "pending"
    estimatedMinutes: Optional[int] = None
    actualMinutes: Optional[int] = None
    partsUsed: Optional[str] = None
    createdAt: Optional[str] = None


class MachineInfoIn(BaseModel):
    id: str
    code: str
    name: str
    line: str = ""
    category: str = "General Equipment"
    manufacturer: str = ""
    criticality: str = "medium"
    status: str = "running"
    enabledSensors: List[str] = Field(default_factory=list)


class OverviewMachineIn(BaseModel):
    machineId: str
    machineCode: str
    machineName: str
    line: str = ""
    category: str = "General Equipment"
    criticality: str = "medium"
    status: str = "running"
    enabledSensors: List[str] = Field(default_factory=list)
    inspections: List[InspectionRecordIn] = Field(default_factory=list)
    breakdowns: List[BreakdownRecordIn] = Field(default_factory=list)
    # Fallback summary fields if Server 1 sends aggregate counts
    inspectionsCount: Optional[int] = None
    breakdownsCount: Optional[int] = None
    breakdowns30d: Optional[int] = None
    checklistWarningsCount: Optional[int] = None
    repeatedAbnormalitiesCount: Optional[int] = None
    latestInspectionDate: Optional[str] = None


class OverviewRequest(BaseModel):
    machines: List[OverviewMachineIn] = Field(default_factory=list)


class MachineHealthSummaryOut(BaseModel):
    machineId: str
    machineCode: str
    machineName: str
    line: str
    category: str
    riskClassification: RiskClassification
    latestInspectionDate: Optional[str] = None
    checklistWarningsCount: int
    repeatedAbnormalitiesCount: int
    breakdowns30d: int
    dataPointsCount: int
    summaryNote: str


class ReportRequest(BaseModel):
    machine: MachineInfoIn
    inspections: List[InspectionRecordIn] = Field(default_factory=list)
    breakdowns: List[BreakdownRecordIn] = Field(default_factory=list)
    maintenanceTasks: List[MaintenanceTaskIn] = Field(default_factory=list)


class LatestInspectionMetaOut(BaseModel):
    date: str
    shift: str
    inspectorName: str
    operatingHours: Optional[float] = None


class AbnormalReadingOut(BaseModel):
    metric: str
    value: str
    baselineOrThreshold: str
    status: Literal["warning", "critical"]


class ChecklistFindingOut(BaseModel):
    key: str
    label: str
    status: Literal["normal", "warning", "critical", "not_applicable"]
    notes: Optional[str] = None


class PredictiveReportOut(BaseModel):
    id: str
    generatedAt: str
    machineId: str
    machineCode: str
    machineName: str
    line: str
    category: str
    riskClassification: RiskClassification
    latestInspection: Optional[LatestInspectionMetaOut] = None
    abnormalReadings: List[AbnormalReadingOut] = Field(default_factory=list)
    checklistFindings: List[ChecklistFindingOut] = Field(default_factory=list)
    historicalComparison: str
    possibleCauses: List[str] = Field(default_factory=list)
    recommendedActions: List[str] = Field(default_factory=list)
    aiExplanation: str
    dataSufficiencyNote: str
    predictionLimitations: str
