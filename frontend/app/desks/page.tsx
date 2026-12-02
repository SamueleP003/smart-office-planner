"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bookWorkstation, getWorkstations } from "@/lib/api";
import { localDateString } from "@/lib/dates";
import type { Workstation } from "@/lib/types";

export default function DesksPage() {
  const [bookingDate, setBookingDate] = useState("");
  const [workstations, setWorkstations] = useState<Workstation[]>([]);
  const [selectedDesk, setSelectedDesk] = useState("");
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const queryDate = new URLSearchParams(window.location.search).get("date");
    setBookingDate(queryDate || localDateString());
  }, []);

  const loadWorkstations = useCallback(async (date: string) => {
    setLoading(true);
    setError("");
    try {
      setWorkstations(await getWorkstations(date));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossibile caricare le postazioni.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (bookingDate) void loadWorkstations(bookingDate);
  }, [bookingDate, loadWorkstations]);

  async function handleBooking() {
    if (!selectedDesk || !bookingDate) return;
    setBooking(true);
    setError("");
    setSuccess("");
    try {
      const reservation = await bookWorkstation(selectedDesk, bookingDate);
      setSuccess(`Postazione prenotata: ${reservation.workstation_id}.`);
      setSelectedDesk("");
      await loadWorkstations(bookingDate);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Prenotazione non riuscita.");
    } finally {
      setBooking(false);
    }
  }

  const sites = [
    ...new Map(
      workstations.map((desk) => [
        desk.site_id,
        { id: desk.site_id, name: desk.site_name },
      ]),
    ).values(),
  ];
  const availableCount = workstations.filter((desk) => desk.available).length;

  return (
    <div className="page-wrap">
      <header className="page-header desks-page-header">
        <div>
          <p className="eyebrow">SPAZI DI LAVORO</p>
          <h1>Prenota una scrivania<span className="title-spark">.</span></h1>
          <p className="page-subtitle">Scegli una data e trova il posto giusto per te.</p>
        </div>
        <label className="date-picker">
          <span>DATA DI PRENOTAZIONE</span>
          <input
            aria-label="Data di prenotazione"
            disabled={loading}
            onChange={(event) => {
              setBookingDate(event.target.value);
              setSelectedDesk("");
              setSuccess("");
            }}
            type="date"
            value={bookingDate}
          />
        </label>
      </header>

      {error && <div className="notice notice-error" role="alert"><span className="notice-symbol">!</span>{error}</div>}
      {success && <div className="notice notice-success" role="status"><span className="notice-symbol">✓</span>{success}</div>}

      <div className="desks-summary">
        <div>
          <h2>Mappa dell&apos;ufficio</h2>
          <p>{bookingDate ? new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${bookingDate}T12:00:00`)) : "Seleziona una data"}</p>
        </div>
        <div className="map-legend" aria-label="Legenda">
          <span><i className="legend-dot legend-free" /> Libera</span>
          <span><i className="legend-dot legend-reserved" /> Prenotata</span>
          <span><i className="legend-dot legend-selected" /> Selezionata</span>
        </div>
      </div>

      <section className="map-panel" aria-label="Mappa delle postazioni">
        <div className="map-topbar">
          <span className="map-window-label"><i /> FINESTRE</span>
          <span className="map-floor-label">
            PIANTA UFFICIO · {sites.length || 1} {sites.length === 1 ? "SEDE" : "SEDI"}
          </span>
          <span className="map-door-label">INGRESSO <b>↘</b></span>
        </div>

        {loading ? (
          <div className="map-loading"><span className="loading-spinner" /> Aggiornamento disponibilità…</div>
        ) : workstations.length ? (
          <div className="floor-list">
            {sites.map((site) => {
              const siteWorkstations = workstations.filter(
                (desk) => desk.site_id === site.id,
              );
              const siteFloors = [
                ...new Set(siteWorkstations.map((desk) => desk.floor)),
              ].sort((left, right) => left - right);

              return (
                <section className="site-group" key={site.id}>
                  <h3 className="site-group-title">{site.name}</h3>
                  {siteFloors.map((floor) => (
                    <div className="floor-row" key={floor}>
                      <div className="floor-label">
                        <span className="floor-number">{String(floor).padStart(2, "0")}</span>
                        <span>PIANO</span>
                      </div>
                      <div className="desk-grid">
                        {siteWorkstations
                          .filter((desk) => desk.floor === floor)
                          .map((desk) => {
                            const selected = selectedDesk === desk.id;
                            const state = !desk.available
                              ? "reserved"
                              : selected
                                ? "selected"
                                : "free";
                            const deskNumber = workstations.indexOf(desk) + 1;
                            return (
                              <button
                                aria-pressed={selected}
                                className={`desk-tile desk-${state}`}
                                disabled={!desk.available || booking}
                                key={desk.id}
                                onClick={() =>
                                  setSelectedDesk(selected ? "" : desk.id)
                                }
                                type="button"
                              >
                                <span className="desk-number">
                                  D{String(deskNumber).padStart(2, "0")}
                                </span>
                                <span className="desk-chair" aria-hidden="true" />
                                <strong>{desk.name}</strong>
                                <span className="desk-state">
                                  <i />
                                  {desk.available
                                    ? selected
                                      ? "Selezionata"
                                      : "Libera"
                                    : "Prenotata"}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        ) : (
          <div className="empty-state map-empty">
            <span className="empty-icon">▦</span>
            <strong>Nessuna postazione da mostrare</strong>
            <span>Prova a selezionare un altro giorno.</span>
          </div>
        )}
        <div className="map-bottombar">
          <span>SMART OFFICE · POSTAZIONI</span>
          <span>{availableCount} LIBERE <i /> {workstations.length - availableCount} PRENOTATE</span>
        </div>
      </section>

      <section className="booking-footer">
        <div>
          {selectedDesk ? (
            <>
              <span className="booking-footer-label">LA TUA SELEZIONE</span>
              <strong>{workstations.find((desk) => desk.id === selectedDesk)?.name}</strong>
            </>
          ) : (
            <>
              <span className="booking-footer-label">SCEGLI UNA POSTAZIONE</span>
              <strong>Seleziona una scrivania libera sulla mappa</strong>
            </>
          )}
        </div>
        <button
          className="button button-dark"
          disabled={!selectedDesk || booking || loading}
          onClick={handleBooking}
          type="button"
        >
          {booking ? "Prenotazione…" : "Conferma prenotazione"}
          {!booking && <span aria-hidden="true">→</span>}
        </button>
      </section>

      <div className="desk-help">
        <span>✦</span>
        <p>Vuoi prima un consiglio? <Link href="/">Scopri il giorno migliore suggerito dall&apos;assistente.</Link></p>
      </div>
    </div>
  );
}
