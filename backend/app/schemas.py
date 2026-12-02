from datetime import date as Date
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, model_validator


class UserProfile(BaseModel):
    id: str
    name: str
    email: Optional[EmailStr] = None


class UserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = None
    email: Optional[EmailStr] = None

    @model_validator(mode="after")
    def reject_null_updates(self):
        if any(
            field in self.model_fields_set and getattr(self, field) is None
            for field in ("name", "email")
        ):
            raise ValueError("I campi del profilo non possono essere null.")
        return self


class CalendarEvent(BaseModel):
    id: str
    user_id: str
    title: str
    date: Date
    start_time: str
    end_time: str


class Workstation(BaseModel):
    id: str
    name: str
    floor: int
    site_id: str
    site_name: str
    area_id: str
    nearby_workstations: list[str]


class WorkstationAvailability(Workstation):
    date: Date
    available: bool


class BookingRequest(BaseModel):
    user_id: str
    workstation_id: str
    date: Date


class Booking(BaseModel):
    id: str
    user_id: str
    workstation_id: str
    date: Date
    status: str


class DayCandidate(BaseModel):
    date: Date
    personal_events: int
    available_workstations: int


class BestDayRecommendation(BaseModel):
    recommended: bool
    date: Optional[Date] = None
    available_workstations: int
    personal_events: int
    reason: str
    source: str
