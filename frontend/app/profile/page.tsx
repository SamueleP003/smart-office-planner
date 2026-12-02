"use client";

import { FormEvent, useEffect, useState } from "react";
import { CURRENT_USER_ID, getUser, updateUser } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getUser()
      .then((result) => {
        if (!active) return;
        setProfile(result);
        setName(result.name);
        setEmail(result.email ?? "");
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updates = {
        name,
        ...(email.trim() ? { email: email.trim() } : {}),
      };
      const updated = await updateUser(CURRENT_USER_ID, updates);
      setProfile(updated);
      setName(updated.name);
      setEmail(updated.email ?? "");
      setSuccess("Il profilo è stato aggiornato.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Salvataggio non riuscito.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h1>Il tuo profilo<span className="title-spark">.</span></h1>
          <p className="page-subtitle">Gestisci i tuoi dati personali.</p>
        </div>
      </header>

      {error && <div className="notice notice-error" role="alert"><span className="notice-symbol">!</span>{error}</div>}
      {success && <div className="notice notice-success" role="status"><span className="notice-symbol">✓</span>{success}</div>}

      <section className="profile-layout">
        <aside className="profile-summary">
          <div className="profile-avatar">{profile?.name.split(" ").map((part) => part[0]).slice(0, 2).join("") || "…"}</div>
          <h2>{profile?.name || (loading ? "Caricamento…" : "Profilo utente")}</h2>
          <p>{profile?.email || "Email non disponibile nei dati importati"}</p>
          <span className="profile-status"><i /> Profilo attivo</span>
          <div className="profile-summary-divider" />
          <div className="profile-summary-note">
            <span>✦</span>
            <p>I tuoi dati vengono usati per personalizzare la pianificazione delle giornate in ufficio.</p>
          </div>
        </aside>

        <form className="profile-form card-panel" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <div>
              <p className="eyebrow">INFORMAZIONI PERSONALI</p>
              <h2>Dati del profilo</h2>
            </div>
            <span className="edit-mark">✎</span>
          </div>
          <label className="form-field">
            <span>Nome completo</span>
            <input
              autoComplete="name"
              disabled={loading || saving}
              onChange={(event) => setName(event.target.value)}
              placeholder="Il tuo nome"
              required
              value={name}
            />
          </label>
          <label className="form-field">
            <span>Indirizzo email</span>
            <input
              autoComplete="email"
              disabled={loading || saving}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={
                profile?.email ? "nome@azienda.it" : "Non presente nei dati importati"
              }
              type="email"
              value={email}
            />
          </label>
          <div className="profile-form-footer">
            <span className="form-hint">ID utente · {profile?.id || "—"}</span>
            <button className="button button-dark" disabled={loading || saving} type="submit">
              {saving ? "Salvataggio…" : "Salva modifiche"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
