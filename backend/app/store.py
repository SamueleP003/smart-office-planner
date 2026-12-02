import json
from datetime import date
from pathlib import Path
from typing import Any
from uuid import uuid4


class InMemoryStore:
    def __init__(self, data_dir: Path | None = None) -> None:
        seed_dir = data_dir or Path(__file__).resolve().parents[2] / "data"

        employee_records = self._read_records(seed_dir, "dipendenti.json")
        agenda_records = self._read_records(seed_dir, "agenda.json")
        task_records = self._read_records(seed_dir, "task.json")
        booking_records = self._read_records(seed_dir, "calendarioPrenotazioni.json")
        map_data = self._read_json(seed_dir / "mappaPostazioni.json")
        if not isinstance(map_data, dict) or not isinstance(map_data.get("sede"), list):
            raise ValueError("mappaPostazioni.json deve contenere l'elenco 'sede'.")

        self.employee_records = employee_records
        self.agenda_items = agenda_records
        self.tasks = task_records
        self.sites: list[dict[str, str]] = []

        employee_ids: dict[str, str] = {}
        self.users: dict[str, dict[str, Any]] = {}
        for index, employee in enumerate(employee_records, start=1):
            source_id = employee["idUnivoco"]
            if not isinstance(source_id, str) or source_id in employee_ids:
                raise ValueError("dipendenti.json contiene identificativi mancanti o duplicati.")
            user_id = f"user-{index}"
            employee_ids[source_id] = user_id
            self.users[user_id] = {
                "id": user_id,
                "name": f"{employee['nome']} {employee['cognome']}",
                "email": None,
            }

        for record in agenda_records:
            self._validate_employee_references(
                record["idDipendenti"], employee_ids, "agenda.json"
            )
        for record in task_records:
            self._validate_employee_references(
                record["idDipendenti"], employee_ids, "task.json"
            )

        workstation_ids: dict[int, str] = {}
        self.workstations: list[dict[str, Any]] = []
        for site_index, site in enumerate(map_data["sede"], start=1):
            site_id = f"site-{site_index}"
            site_name = site["posizione"]["citta"]
            self.sites.append({"id": site_id, "name": site_name})
            for floor in site["piani"]:
                for area in floor["aree"]:
                    area_id = str(area["id"])
                    for workstation in area["postazioni"]:
                        source_id = workstation["idPostazione"]
                        if not isinstance(source_id, int) or source_id in workstation_ids:
                            raise ValueError(
                                "mappaPostazioni.json contiene identificativi postazione mancanti o duplicati."
                            )
                        workstation_id = f"desk-{source_id}"
                        workstation_ids[source_id] = workstation_id
                        self.workstations.append(
                            {
                                "id": workstation_id,
                                "name": f"Postazione {source_id}",
                                "floor": floor["piano"],
                                "site_id": site_id,
                                "site_name": site_name,
                                "area_id": area_id,
                                "nearby_workstations": [
                                    f"desk-{nearby_id}"
                                    for nearby_id in workstation["postazioniVicine"]
                                ],
                            }
                        )

        known_workstation_ids = set(workstation_ids.values())
        if any(
            nearby_id not in known_workstation_ids
            for workstation in self.workstations
            for nearby_id in workstation["nearby_workstations"]
        ):
            raise ValueError("mappaPostazioni.json contiene riferimenti a postazioni inesistenti.")

        self.bookings: list[dict[str, Any]] = []
        for index, booking in enumerate(booking_records, start=1):
            source_employee_id = booking["idDipendente"]
            source_workstation_id = booking["idPostazione"]
            user_id = employee_ids.get(source_employee_id)
            workstation_id = workstation_ids.get(source_workstation_id)
            if user_id is None or workstation_id is None:
                raise ValueError(
                    "calendarioPrenotazioni.json contiene riferimenti non presenti nei dati anagrafici o nella mappa."
                )
            self.bookings.append(
                {
                    "id": f"booking-{index}",
                    "user_id": user_id,
                    "workstation_id": workstation_id,
                    "date": date.fromisoformat(booking["data"]),
                    "status": "confirmed",
                }
            )

        self.calendar_events: list[dict[str, Any]] = []

    @staticmethod
    def _read_json(path: Path) -> Any:
        with path.open(encoding="utf-8-sig") as source_file:
            return json.load(source_file)

    @classmethod
    def _read_records(cls, data_dir: Path, filename: str) -> list[dict[str, Any]]:
        records = cls._read_json(data_dir / filename)
        if not isinstance(records, list) or any(
            not isinstance(record, dict) for record in records
        ):
            raise ValueError(f"{filename} deve contenere un array di oggetti.")
        return records

    @staticmethod
    def _validate_employee_references(
        source_ids: list[str], employee_ids: dict[str, str], filename: str
    ) -> None:
        if any(source_id not in employee_ids for source_id in source_ids):
            raise ValueError(f"{filename} contiene riferimenti a dipendenti inesistenti.")

    def create_booking(
        self, user_id: str, workstation_id: str, booking_date: date
    ) -> dict:
        booking = {
            "id": str(uuid4()),
            "user_id": user_id,
            "workstation_id": workstation_id,
            "date": booking_date,
            "status": "confirmed",
        }
        self.bookings.append(booking)
        return booking
