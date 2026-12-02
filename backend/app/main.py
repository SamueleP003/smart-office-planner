import os
from datetime import date

from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware

from app.recommendations import (
    recommend_heuristically,
    recommend_with_azure_openai,
    recommend_with_ollama,
)
from app.schemas import (
    BestDayRecommendation,
    Booking,
    BookingRequest,
    CalendarEvent,
    DayCandidate,
    UserProfile,
    UserUpdate,
    WorkstationAvailability,
)
from app.store import InMemoryStore


def create_app(store: InMemoryStore | None = None) -> FastAPI:
    data = store or InMemoryStore()
    app = FastAPI(
        title="Smart Office Planner API",
        description="API POC per profili, calendario, postazioni e suggerimenti.",
        version="0.1.0",
    )
    app.state.store = data
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            origin.strip()
            for origin in os.getenv(
                "FRONTEND_ORIGINS",
                "http://localhost:3000,http://127.0.0.1:3000",
            ).split(",")
            if origin.strip()
        ],
        allow_methods=["GET", "PATCH", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.get("/api/users/{user_id}", response_model=UserProfile)
    def get_user(user_id: str, request: Request):
        user = request.app.state.store.users.get(user_id)
        if user is None:
            raise HTTPException(status_code=404, detail="Utente non trovato.")
        return user

    @app.patch("/api/users/{user_id}", response_model=UserProfile)
    def update_user(user_id: str, update: UserUpdate, request: Request):
        store = request.app.state.store
        user = store.users.get(user_id)
        if user is None:
            raise HTTPException(status_code=404, detail="Utente non trovato.")
        updates = update.model_dump(exclude_unset=True)
        if not updates:
            raise HTTPException(status_code=400, detail="Nessun campo da aggiornare.")
        user.update(updates)
        return user

    @app.get("/api/calendar", response_model=list[CalendarEvent])
    def get_calendar(
        request: Request,
        user_id: str = Query(...),
        start_date: date = Query(...),
        end_date: date = Query(...),
    ):
        if end_date < start_date:
            raise HTTPException(
                status_code=400, detail="end_date non può precedere start_date."
            )
        store = request.app.state.store
        if user_id not in store.users:
            raise HTTPException(status_code=404, detail="Utente non trovato.")
        return sorted(
            (
                event
                for event in store.calendar_events
                if event["user_id"] == user_id
                and start_date <= event["date"] <= end_date
            ),
            key=lambda event: (event["date"], event["start_time"]),
        )

    @app.get("/api/workstations", response_model=list[WorkstationAvailability])
    def get_workstations(request: Request, booking_date: date = Query(..., alias="date")):
        store = request.app.state.store
        booked_ids = {
            booking["workstation_id"]
            for booking in store.bookings
            if booking["date"] == booking_date
        }
        return [
            {
                **workstation,
                "date": booking_date,
                "available": workstation["id"] not in booked_ids,
            }
            for workstation in store.workstations
        ]

    @app.post(
        "/api/bookings",
        response_model=Booking,
        status_code=status.HTTP_201_CREATED,
    )
    def book_workstation(payload: BookingRequest, request: Request):
        store = request.app.state.store
        if payload.user_id not in store.users:
            raise HTTPException(status_code=404, detail="Utente non trovato.")
        if not any(
            workstation["id"] == payload.workstation_id
            for workstation in store.workstations
        ):
            raise HTTPException(status_code=404, detail="Postazione non trovata.")
        if any(
            booking["workstation_id"] == payload.workstation_id
            and booking["date"] == payload.date
            for booking in store.bookings
        ):
            raise HTTPException(
                status_code=409, detail="La postazione è già prenotata per questa data."
            )
        if any(
            booking["user_id"] == payload.user_id and booking["date"] == payload.date
            for booking in store.bookings
        ):
            raise HTTPException(
                status_code=409,
                detail="Hai già prenotato una postazione per questa data.",
            )
        return store.create_booking(
            payload.user_id, payload.workstation_id, payload.date
        )

    @app.get("/api/recommendations/best-day", response_model=BestDayRecommendation)
    async def get_best_day(
        request: Request,
        user_id: str = Query(...),
        start_date: date = Query(...),
        end_date: date = Query(...),
    ):
        if end_date < start_date:
            raise HTTPException(
                status_code=400, detail="end_date non può precedere start_date."
            )
        store = request.app.state.store
        if user_id not in store.users:
            raise HTTPException(status_code=404, detail="Utente non trovato.")

        candidates = []
        current = start_date
        while current <= end_date:
            if current.weekday() < 5:
                booked_ids = {
                    booking["workstation_id"]
                    for booking in store.bookings
                    if booking["date"] == current
                }
                candidates.append(
                    DayCandidate(
                        date=current,
                        personal_events=sum(
                            event["user_id"] == user_id and event["date"] == current
                            for event in store.calendar_events
                        ),
                        available_workstations=len(store.workstations) - len(booked_ids),
                    )
                )
            current = date.fromordinal(current.toordinal() + 1)

        provider = os.getenv("AI_PROVIDER", "heuristic").lower()
        if provider == "ollama":
            try:
                return await recommend_with_ollama(candidates)
            except RuntimeError as error:
                raise HTTPException(status_code=502, detail=str(error)) from error
        if provider == "azure_openai":
            try:
                return await recommend_with_azure_openai(candidates)
            except RuntimeError as error:
                raise HTTPException(status_code=502, detail=str(error)) from error
        if provider == "heuristic":
            return recommend_heuristically(candidates)
        raise HTTPException(
            status_code=500,
            detail=(
                "AI_PROVIDER deve essere 'ollama', 'azure_openai' oppure "
                "'heuristic'."
            ),
        )

    return app


app = create_app()
