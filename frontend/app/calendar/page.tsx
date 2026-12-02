"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  bookWorkstation,
  CURRENT_USER_ID,
  getBestDay,
  getCalendar,
  getWorkstations,
} from "@/lib/api";
import { addDays, formatDate, localDateString } from "@/lib/dates";
import type {
  BestDayRecommendation,
  CalendarEvent,
  Workstation,
} from "@/lib/types";

function mondayOf(dateString: string) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localDateString(date);
}

function getWeekLabel(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  const sameMonth = start.getMonth() === end.getMonth();
  const startLabel = new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    ...(sameMonth ? {} : { month: "long" }),
  }).format(start);
  const endLabel = new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(end);
  return `${startLabel} – ${endLabel}`;
}

export default function CalendarPage() {
  const [weekStart, setWeekStart] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [recommendation, setRecommendation] =
    useState<BestDayRecommendation | null>(null);
  const [workstations, setWorkstations] = useState<Workstation[]>([]);
  const [selectedDesk, setSelectedDesk] = useState("");
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [recommendationLoading, setRecommendationLoading] = useState(true);
  const [workstationsLoading, setWorkstationsLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [calendarError, setCalendarError] = useState("");
  const [recommendationError, setRecommendationError] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);

  useEffect(() => {
    const start = mondayOf(localDateString());
    setWeekStart(start);
    setSelectedDate(start);
  }, []);

  const weekDays = useMemo(
    () => (weekStart ? Array.from({ length: 5 }, (_, index) => addDays(weekStart, index)) : []),
    [weekStart],
  );
  const weekEnd = weekDays[weekDays.length - 1] || "";

  useEffect(() => {
    if (!weekStart || !weekEnd) return;
    let active = true;
    setCalendarLoading(true);
    setRecommendationLoading(true);
    setCalendarError("");
    setRecommendationError("");
    setEvents([]);
    setRecommendation(null);

    getCalendar(CURRENT_USER_ID, weekStart, weekEnd)
      .then((result) => {
        if (active) setEvents(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setCalendarError(
            reason instanceof Error
              ? reason.message
              : "Impossibile caricare l'agenda.",
          );
        }
      })
      .finally(() => {
        if (active) setCalendarLoading(false);
      });

    getBestDay(CURRENT_USER_ID, weekStart, weekEnd)
      .then((result) => {
        if (active) setRecommendation(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setRecommendationError(
            reason instanceof Error
              ? reason.message
              : "Impossibile ottenere il consiglio.",
          );
        }
      })
      .finally(() => {
        if (active) setRecommendationLoading(false);
      });

    return () => {
      active = false;
    };
  }, [weekStart, weekEnd]);

  useEffect(() => {
    if (!selectedDate) return;
    let active = true;
    setWorkstationsLoading(true);
    setAvailabilityError("");
    setWorkstations([]);
    setSelectedDesk("");

    getWorkstations(selectedDate)
      .then((result) => {
        if (active) setWorkstations(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setAvailabilityError(
            reason instanceof Error
              ? reason.message
              : "Impossibile caricare le postazioni.",
          );
        }
      })
      .finally(() => {
        if (active) setWorkstationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate, availabilityRefresh]);

  const selectWeek = useCallback((start: string) => {
    setWeekStart(start);
    setSelectedDate(start);
    setBookingError("");
    setBookingSuccess("");
  }, []);

  function changeWeek(offset: number) {
    if (weekStart) selectWeek(addDays(weekStart, offset * 7));
  }

  async function handleBooking() {
    if (!selectedDesk || !selectedDate) return;
    setBooking(true);
    setBookingError("");
    setBookingSuccess("");
    try {
      const reservation = await bookWorkstation(selectedDesk, selectedDate);
      const deskName =
        workstations.find((desk) => desk.id === reservation.workstation_id)?.name ??
        reservation.workstation_id;
      setBookingSuccess(`Prenotazione confermata: ${deskName}.`);
      setSelectedDesk("");
      setAvailabilityRefresh((current) => current + 1);
    } catch (reason) {
      setBookingError(
        reason instanceof Error ? reason.message : "Prenotazione non riuscita.",
      );
    } finally {
      setBooking(false);
    }
  }

  const selectedEvents = events.filter((event) => event.date === selectedDate);
  const sites = [
    ...new Map(
      workstations.map((desk) => [
        desk.site_id,
        { id: desk.site_id, name: desk.site_name },
      ]),
    ).values(),
  ];
  const floorCount = new Set(
    workstations.map((desk) => `${desk.site_id}:${desk.floor}`),
  ).size;
  const availableCount = workstations.filter((desk) => desk.available).length;
  const recommendationDate =
    recommendation?.recommended && recommendation.date
      ? recommendation.date
      : null;

  return (
    <div className="page-wrap calendar-page">
      <header className="calendar-header">
        <div>
          <p className="eyebrow">PIANIFICAZIONE SETTIMANALE</p>
          <h1>Il tuo calendario<span className="title-spark">.</span></h1>
          <p className="page-subtitle">
            Scegli un giorno, controlla l&apos;agenda e prenota una postazione.
          </p>
        </div>
        <div className="calendar-week-controls" aria-label="Navigazione settimane">
          <button
            aria-label="Settimana precedente"
            className="calendar-week-arrow"
            disabled={!weekStart}
            onClick={() => changeWeek(-1)}
            type="button"
          >
            ‹
          </button>
          <strong>{weekEnd ? getWeekLabel(weekStart, weekEnd) : "Caricamento…"}</strong>
          <button
            aria-label="Settimana successiva"
            className="calendar-week-arrow"
            disabled={!weekStart}
            onClick={() => changeWeek(1)}
            type="button"
          >
            ›
          </button>
          <button
            className="calendar-today-button"
            disabled={!weekStart}
            onClick={() => selectWeek(mondayOf(localDateString()))}
            type="button"
          >
            Oggi
          </button>
        </div>
      </header>

      <nav className="calendar-day-picker" aria-label="Giorni della settimana">
        {weekDays.map((day) => {
          const date = new Date(`${day}T12:00:00`);
          const isSelected = selectedDate === day;
          const isRecommended = recommendationDate === day;
          const hasEvents = events.some((event) => event.date === day);
          return (
            <button
              aria-current={isSelected ? "date" : undefined}
              aria-pressed={isSelected}
              className={[
                "calendar-day-button",
                isSelected ? "calendar-day-selected" : "",
                isRecommended ? "calendar-day-recommended" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              key={day}
              onClick={() => {
                setSelectedDate(day);
                setBookingError("");
                setBookingSuccess("");
              }}
              type="button"
            >
              <span>
                {new Intl.DateTimeFormat("it-IT", { weekday: "short" })
                  .format(date)
                  .replace(".", "")}
              </span>
              <strong>{date.getDate()}</strong>
              {hasEvents && <i aria-label="Impegni in agenda" />}
            </button>
          );
        })}
      </nav>

      <div className="calendar-layout">
        <aside className="calendar-assistant">
          <div className="calendar-panel-heading">
            <span className="calendar-assistant-icon" aria-hidden="true">✦</span>
            <div>
              <p className="eyebrow">ASSISTENTE SMART</p>
              <h2>Il consiglio della settimana</h2>
            </div>
          </div>

          {recommendationLoading ? (
            <div className="calendar-panel-loading">
              <span className="loading-spinner" />
              Analizzo agenda e disponibilità…
            </div>
          ) : recommendationError ? (
            <div className="calendar-inline-error" role="alert">
              <strong>Consiglio non disponibile</strong>
              <p>{recommendationError}</p>
            </div>
          ) : recommendation?.recommended && recommendation.date ? (
            <div className="calendar-recommendation">
              <span className="calendar-recommendation-label">GIORNO CONSIGLIATO</span>
              <strong>{formatDate(recommendation.date)}</strong>
              <p>{recommendation.reason}</p>
              <div className="calendar-recommendation-stats">
                <span><b>{recommendation.available_workstations}</b> postazioni libere</span>
                <span><b>{recommendation.personal_events}</b> impegni</span>
              </div>
              <button
                className="calendar-select-recommendation"
                onClick={() => {
                  if (recommendationDate) {
                    setSelectedDate(recommendationDate);
                    setBookingError("");
                    setBookingSuccess("");
                  }
                }}
                type="button"
              >
                Vai al giorno consigliato <span aria-hidden="true">→</span>
              </button>
            </div>
          ) : (
            <div className="calendar-recommendation-empty">
              {recommendation?.reason || "Nessun consiglio disponibile per questa settimana."}
            </div>
          )}

          <div className="calendar-agenda">
            <div className="calendar-agenda-heading">
              <h3>Agenda del giorno</h3>
              <span>{selectedEvents.length}</span>
            </div>
            {calendarLoading ? (
              <p className="calendar-muted">Caricamento impegni…</p>
            ) : calendarError ? (
              <p className="calendar-inline-error" role="alert">{calendarError}</p>
            ) : selectedEvents.length ? (
              <ul>
                {selectedEvents.map((event) => (
                  <li key={event.id}>
                    <span className="calendar-event-time">{event.start_time}</span>
                    <span className="calendar-event-copy">
                      <strong>{event.title}</strong>
                      <small>{event.start_time}–{event.end_time}</small>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="calendar-muted">Nessun impegno personale in questo giorno.</p>
            )}
          </div>
          <p className="calendar-assistant-footnote">
            Il suggerimento considera i tuoi impegni personali e le postazioni libere.
          </p>
        </aside>

        <section className="calendar-map-section" aria-label="Disponibilità postazioni">
          <div className="calendar-map-heading">
            <div>
              <p className="eyebrow">DISPONIBILITÀ UFFICIO</p>
              <h2>{selectedDate ? formatDate(selectedDate) : "Seleziona un giorno"}</h2>
              <p>
                {sites.length
                  ? `${sites.length} ${sites.length === 1 ? "sede" : "sedi"} · ${floorCount} ${floorCount === 1 ? "piano" : "piani"}`
                  : "Nessuna sede disponibile"}
              </p>
            </div>
            <div className="calendar-map-legend" aria-label="Legenda">
              <span><i className="calendar-legend-free" /> Libera</span>
              <span><i className="calendar-legend-busy" /> Prenotata</span>
            </div>
          </div>

          {(availabilityError || bookingError) && (
            <div className="notice notice-error" role="alert">
              <span className="notice-symbol">!</span>
              {availabilityError || bookingError}
            </div>
          )}
          {bookingSuccess && (
            <div className="notice notice-success" role="status">
              <span className="notice-symbol">✓</span>
              {bookingSuccess}
            </div>
          )}

          <div className="calendar-floor-plan">
            <div className="calendar-plan-topbar">
              <span>PIANTA UFFICIO</span>
              <span>{selectedDate ? new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(new Date(`${selectedDate}T12:00:00`)) : ""}</span>
            </div>
            {workstationsLoading ? (
              <div className="calendar-plan-state">
                <span className="loading-spinner" />
                Caricamento postazioni…
              </div>
            ) : workstations.length ? (
              <div className="calendar-site-list">
                {sites.map((site) => {
                  const siteWorkstations = workstations.filter(
                    (desk) => desk.site_id === site.id,
                  );
                  const siteFloors = [
                    ...new Set(siteWorkstations.map((desk) => desk.floor)),
                  ].sort((left, right) => left - right);

                  return (
                    <section className="calendar-site-group" key={site.id}>
                      <h3 className="calendar-site-title">{site.name}</h3>
                      <div className="calendar-floor-list">
                        {siteFloors.map((floor) => (
                          <div className="calendar-floor" key={floor}>
                            <div className="calendar-floor-label">
                              <strong>{String(floor).padStart(2, "0")}</strong>
                              <span>PIANO</span>
                            </div>
                            <div className="calendar-seat-grid">
                              {siteWorkstations
                                .filter((desk) => desk.floor === floor)
                                .map((desk) => {
                                  const isSelected = selectedDesk === desk.id;
                                  return (
                                    <button
                                      aria-label={`${desk.name}, ${desk.available ? "libera" : "prenotata"}`}
                                      aria-pressed={isSelected}
                                      className={[
                                        "calendar-seat",
                                        desk.available
                                          ? "calendar-seat-free"
                                          : "calendar-seat-busy",
                                        isSelected ? "calendar-seat-selected" : "",
                                      ]
                                        .filter(Boolean)
                                        .join(" ")}
                                      disabled={!desk.available || booking}
                                      key={desk.id}
                                      onClick={() =>
                                        setSelectedDesk(isSelected ? "" : desk.id)
                                      }
                                      type="button"
                                    >
                                      <span
                                        className="calendar-seat-marker"
                                        aria-hidden="true"
                                      >
                                        {desk.available ? "✓" : "×"}
                                      </span>
                                      <strong>{desk.name}</strong>
                                      <small>
                                        {desk.available ? "Libera" : "Prenotata"}
                                      </small>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="calendar-plan-state">
                {availabilityError || "Nessuna postazione da mostrare per questo giorno."}
              </div>
            )}
            <div className="calendar-plan-footer">
              <span>SMART OFFICE · POSTAZIONI</span>
              <strong>{availableCount} LIBERE <i /> {workstations.length - availableCount} PRENOTATE</strong>
            </div>
          </div>

          <div className="booking-footer calendar-booking-footer">
            <div>
              <span className="booking-footer-label">
                {selectedDesk ? "LA TUA SELEZIONE" : "PRENOTAZIONE"}
              </span>
              <strong>
                {selectedDesk
                  ? workstations.find((desk) => desk.id === selectedDesk)?.name
                  : "Seleziona una postazione libera"}
              </strong>
            </div>
            <button
              className="button button-dark"
              disabled={!selectedDesk || booking || workstationsLoading}
              onClick={handleBooking}
              type="button"
            >
              {booking ? "Prenotazione…" : "Prenota postazione"}
              {!booking && <span aria-hidden="true">→</span>}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
