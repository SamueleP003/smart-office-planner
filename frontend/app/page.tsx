"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CURRENT_USER_ID,
  getBestDay,
  getCalendar,
  getUser,
} from "@/lib/api";
import { addDays, formatDate, localDateString } from "@/lib/dates";
import type {
  BestDayRecommendation,
  CalendarEvent,
  UserProfile,
} from "@/lib/types";

export default function HomePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [recommendation, setRecommendation] =
    useState<BestDayRecommendation | null>(null);
  const [profileError, setProfileError] = useState("");
  const [aiError, setAiError] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const startDate = localDateString();
    const endDate = addDays(startDate, 14);

    Promise.allSettled([
      getUser(CURRENT_USER_ID),
      getCalendar(CURRENT_USER_ID, startDate, endDate),
    ]).then(([userResult, eventsResult]) => {
      if (!active) return;

      const errors: string[] = [];
      if (userResult.status === "fulfilled") setUser(userResult.value);
      else errors.push(userResult.reason.message);
      if (eventsResult.status === "fulfilled") setEvents(eventsResult.value);
      else errors.push(eventsResult.reason.message);
      setProfileError(errors[0] || "");
      setOverviewLoading(false);
    });

    getBestDay(CURRENT_USER_ID, startDate, endDate)
      .then((result) => {
        if (active) setRecommendation(result);
      })
      .catch((reason: Error) => {
        if (active) setAiError(reason.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const firstName = user?.name.split(" ")[0] || "collega";
  const today = localDateString();
  const greetingDate = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${today}T12:00:00`));

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <p className="eyebrow">{greetingDate}</p>
          <h1>Buongiorno, {firstName}<span className="title-spark">.</span></h1>
          <p className="page-subtitle">Ecco il tuo spazio di lavoro per questa settimana.</p>
        </div>
        <Link className="button button-dark" href="/desks">
          <span aria-hidden="true">＋</span> Prenota una scrivania
        </Link>
      </header>

      {profileError && (
        <div className="notice notice-error" role="alert">
          <span className="notice-symbol">!</span>
          <span>{profileError}</span>
        </div>
      )}

      <section className="hero-card">
        <div className="hero-content">
          <span className="hero-kicker"><span className="sparkle">✦</span> IL TUO ASSISTENTE SMART</span>
          {loading ? (
            <>
              <h2>Sto preparando la tua settimana</h2>
              <p>Controllo gli impegni e le postazioni disponibili.</p>
            </>
          ) : aiError ? (
            <>
              <h2>Non riesco a recuperare il consiglio</h2>
              <p>{aiError}</p>
            </>
          ) : recommendation?.recommended && recommendation.date ? (
            <>
              <h2>Il giorno migliore è <span>{formatDate(recommendation.date)}</span></h2>
              <p>{recommendation.reason}</p>
              <div className="hero-meta">
                <span><b>{recommendation.available_workstations}</b> postazioni libere</span>
                <span className="meta-divider" />
                <span><b>{recommendation.personal_events}</b> impegni personali</span>
              </div>
              <Link
                className="button button-light"
                href={`/desks?date=${recommendation.date}`}
              >
                Guarda le postazioni <span aria-hidden="true">→</span>
              </Link>
            </>
          ) : loading ? null : (
            <>
              <h2>Nessuna postazione disponibile</h2>
              <p>{recommendation?.reason || "Prova a scegliere un altro periodo."}</p>
            </>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-window">
            <div className="window-pane" />
            <div className="window-pane" />
            <div className="window-pane" />
            <div className="window-pane" />
          </div>
          <div className="art-plant">
            <i /><i /><i /><i />
            <span />
          </div>
          <div className="art-desk" />
          <div className="art-chair" />
          <div className="art-laptop"><span /></div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <p className="eyebrow">LA TUA SETTIMANA</p>
          <h2>Uno sguardo veloce</h2>
        </div>
        <Link className="text-link" href="/desks">Vai alle postazioni <span>→</span></Link>
      </div>

      <section className="overview-grid">
        <article className="overview-card availability-card">
          <div className="card-icon icon-green">▦</div>
          <div className="overview-copy">
            <span className="card-label">POSTAZIONI LIBERE</span>
            <strong className="overview-number">
              {loading ? "—" : recommendation?.available_workstations ?? "—"}
            </strong>
            <span className="card-detail">nel giorno consigliato</span>
          </div>
          <div className="mini-bars" aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i />
          </div>
        </article>
        <article className="overview-card events-card">
          <div className="card-icon icon-purple">◷</div>
          <div className="overview-copy">
            <span className="card-label">I TUOI IMPEGNI</span>
            <strong className="overview-number">{overviewLoading ? "—" : events.length}</strong>
            <span className="card-detail">nei prossimi 14 giorni</span>
          </div>
          <div className="event-bubbles" aria-hidden="true">
            <span>↗</span><span>◷</span><span>✦</span>
          </div>
        </article>
      </section>

      <div className="section-heading events-heading">
        <div>
          <p className="eyebrow">AGENDA PERSONALE</p>
          <h2>Prossimi impegni</h2>
        </div>
        <span className="subtle-count">{events.length} eventi</span>
      </div>

      <section className="agenda-card">
        {overviewLoading ? (
          <div className="empty-state">Caricamento agenda…</div>
        ) : events.length ? (
          <div className="agenda-list">
            {events.slice(0, 4).map((event) => (
              <article className="agenda-row" key={event.id}>
                <div className="agenda-date">
                  <strong>{new Date(`${event.date}T12:00:00`).getDate()}</strong>
                  <span>{new Intl.DateTimeFormat("it-IT", { month: "short" }).format(new Date(`${event.date}T12:00:00`))}</span>
                </div>
                <div className="agenda-event">
                  <strong>{event.title}</strong>
                  <span>{formatDate(event.date, { weekday: undefined })} · {event.start_time}–{event.end_time}</span>
                </div>
                <span className="event-type"><i /> Impegno</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon">✦</span>
            <strong>Agenda libera</strong>
            <span>Non hai impegni personali nel periodo selezionato.</span>
          </div>
        )}
      </section>
    </div>
  );
}
