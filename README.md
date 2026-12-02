# Simple PlAIn – Smart Office Planner

**Organizza il lavoro ibrido, scegli il giorno migliore per andare in ufficio e prenota la tua postazione.**

Simple PlAIn è una web application sviluppata dalla Squadra 4 in occasione dell'hackathon **R-FACTOR**, organizzato da Randstad Digital e ITS TTF il 26 novembre 2026 a Milano.

Il progetto nasce dalla sfida *Should I Stay or Should I Go? (The Clash) – Smart Office Planner*, con l'obiettivo di rendere più intelligente e proattiva la gestione degli spazi di lavoro nelle aziende che adottano lo smart working.

## Il progetto

Nel lavoro ibrido, scegliere quando andare in ufficio non è sempre semplice: le postazioni possono essere occupate e i giorni scelti potrebbero non coincidere con quelli dei propri colleghi.

Simple PlAIn propone un sistema di prenotazione che integra l'intelligenza artificiale per suggerire il giorno più conveniente in base agli impegni personali e alla disponibilità delle scrivanie. L'obiettivo a lungo termine è favorire la collaborazione tra colleghi e migliorare la distribuzione delle presenze in ufficio.

## Funzionalità

- **Dashboard:** visualizzazione del giorno consigliato e dei prossimi impegni personali.
- **Calendario settimanale:** consultazione dell'agenda e dei suggerimenti per la presenza in ufficio.
- **Mappa delle postazioni:** visualizzazione interattiva delle scrivanie, suddivise per sede e piano.
- **Prenotazione:** selezione di una data e di una postazione disponibile, con controllo delle prenotazioni duplicate.
- **Profilo personale:** consultazione e aggiornamento di nome ed email.
- **Motore di raccomandazione:** supporto a modelli AI locali tramite Ollama, Azure OpenAI e modalità euristica senza AI.

## Stack tecnologico

| Area | Tecnologie |
| --- | --- |
| Frontend | Next.js, React, TypeScript, CSS |
| Backend | Python, FastAPI, Uvicorn |
| Validazione dati | Pydantic |
| Comunicazione | REST API, JSON, HTTPX |
| Intelligenza artificiale | Ollama, Azure OpenAI |
| Dati del prototipo | File JSON e storage in memoria |

## Architettura

```mermaid
flowchart LR
    U[Utente] --> F[Frontend Next.js]
    F -->|REST API| B[Backend FastAPI]
    B --> S[Store in memoria]
    D[Dataset JSON] --> S
    B --> R[Motore di raccomandazione]
    R --> O[Ollama]
    R --> A[Azure OpenAI]
    R --> H[Modalità euristica]
```

Il backend carica i dati dimostrativi all'avvio, espone le API per il frontend e gestisce la disponibilità delle postazioni. Il motore di raccomandazione è separato dalla logica di prenotazione e consente di scegliere il provider AI tramite configurazione.

### Come funziona la raccomandazione

1. Il backend individua i giorni lavorativi nel periodo selezionato.
2. Calcola il numero di impegni personali e di postazioni disponibili per ogni giorno.
3. Esclude i giorni senza postazioni libere e invia i dati dei giorni candidati al provider AI, se configurato.
4. Il sistema restituisce la data consigliata, la motivazione e il numero di postazioni disponibili.
5. L'utente può scegliere una scrivania libera e confermare la prenotazione.

Nella modalità euristica vengono privilegiati i giorni con meno impegni personali, poi quelli con più postazioni libere e, a parità di condizioni, la prima data disponibile. Ai provider AI vengono inviati soltanto date e conteggi, non i titoli degli impegni.

## Struttura del progetto

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── recommendations.py
│   │   ├── schemas.py
│   │   └── store.py
│   └── requirements.txt
├── data/
│   ├── agenda.json
│   ├── calendarioPrenotazioni.json
│   ├── dipendenti.json
│   ├── mappaPostazioni.json
│   ├── task.json
│   └── type/
│       └── types.ts
├── frontend/
│   ├── app/
│   │   ├── calendar/
│   │   ├── desks/
│   │   ├── profile/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── lib/
│   ├── .env.local.example
│   └── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Installazione e avvio

### Prerequisiti

- Node.js 20.9 o superiore e npm
- Python 3.10 o superiore
- Ollama o accesso ad Azure OpenAI (facoltativi)

I comandi seguenti sono per Windows PowerShell, partendo dalla cartella principale del repository.

### 1. Backend

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Crea il file `.env` nella cartella principale del progetto partendo dal file di esempio. Dalla cartella `backend`, esegui il comando seguente (solo se il file `.env` non esiste già):

```powershell
Copy-Item ../.env.example ../.env
```

Per avviare il progetto senza credenziali AI, imposta nel file `.env`:

```dotenv
AI_PROVIDER=heuristic
```

Avvia il server dalla cartella `backend`:

```powershell
uvicorn --env-file ../.env app.main:app --reload
```

- Backend: <http://127.0.0.1:8000>
- Documentazione Swagger: <http://127.0.0.1:8000/docs>

### 2. Frontend

Apri un secondo terminale nella cartella principale del progetto:

```powershell
cd frontend
npm ci
Copy-Item .env.local.example .env.local
npm run dev
```

Apri <http://localhost:3000> nel browser.

Per cambiare l'indirizzo del backend, modifica `frontend/.env.local` e riavvia Next.js:

```dotenv
NEXT_PUBLIC_BACKEND_API_URL=http://127.0.0.1:8000/api
```

## Configurazione AI

Il provider viene selezionato nel file `.env`, situato nella cartella principale del progetto, tramite la variabile `AI_PROVIDER`.

### Ollama

Installa e avvia [Ollama](https://ollama.com/), quindi scarica un modello locale, ad esempio:

```powershell
ollama pull llama3.2
```

```dotenv
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

È possibile configurare un altro modello disponibile nell'installazione locale.

### Azure OpenAI

```dotenv
AI_PROVIDER=azure_openai
AZURE_OPENAI_ENDPOINT=https://<risorsa>.openai.azure.com
AZURE_OPENAI_DEPLOYMENT=<nome-deployment>
AZURE_OPENAI_API_VERSION=2024-10-21
AZURE_OPENAI_API_KEY=<api-key>
```

Il nome del deployment deve corrispondere a quello configurato nella risorsa Azure. In alternativa alla chiave è possibile utilizzare `AZURE_OPENAI_TOKEN` con un token valido. Riavvia il backend dopo ogni modifica alla configurazione.

### Modalità euristica

```dotenv
AI_PROVIDER=heuristic
```

Permette di utilizzare il prototipo senza un modello AI o credenziali esterne.

> Non pubblicare file `.env` o credenziali nel repository. Le chiavi dei servizi AI devono rimanere esclusivamente nel backend.

## API REST

| Metodo | Endpoint | Descrizione |
| --- | --- | --- |
| GET | `/api/users/{user_id}` | Recupera il profilo utente |
| PATCH | `/api/users/{user_id}` | Aggiorna il profilo |
| GET | `/api/calendar` | Recupera gli impegni nel periodo selezionato |
| GET | `/api/workstations` | Recupera le postazioni e la disponibilità per data |
| POST | `/api/bookings` | Prenota una postazione |
| GET | `/api/recommendations/best-day` | Restituisce il giorno consigliato |

Esempio di richiesta di prenotazione a `POST /api/bookings`:

```json
{
  "user_id": "user-1",
  "workstation_id": "desk-2",
  "date": "2026-12-07"
}
```

## Stato del progetto

Il progetto è un proof of concept (PoC). Utilizza dati dimostrativi e un utente predefinito (`user-1`), senza autenticazione. Le nuove prenotazioni e le modifiche al profilo vengono mantenute in memoria e perse al riavvio del backend.

I dati di agenda e task sono caricati dai file JSON, ma non vengono convertiti in eventi calendariali: l'agenda del prototipo può quindi risultare vuota. La raccomandazione attuale riguarda il giorno, mentre la scelta della scrivania è manuale.

## Sviluppi futuri

- Database persistente e autenticazione aziendale.
- Integrazione con Microsoft 365 e Google Workspace.
- Raccomandazioni basate sulla presenza dei colleghi, sul team e sul ruolo aziendale.
- Suggerimento automatico della postazione in base alla vicinanza ai colleghi e alle opportunità di mentorship.
- Inviti proattivi ai membri del team.
- Applicazione mobile per Android e iOS.
- Analisi dell'occupazione degli uffici e ottimizzazione dei consumi energetici.

## Team

**Squadra 4 – Simple PlAIn**

| Area | Membri |
| --- | --- |
| Team Leader | Andrea Ciullo |
| Frontend | Samuele Piazzi |
| Database | Erika Parini, Filippo Granata, Andrea Ciullo |
| Core AI | Davide Damonti, Isabella Mesa |
| Backend | Davide Damonti |
| Business Model, Roadmap & Pitch Deck | Giorgia Zantedeschi, Fabio Brambilla |
| Tutor evento | Marta Bella |

## Pitch Deck

La presentazione ufficiale del progetto, realizzata per l'hackathon R-FACTOR, illustra la soluzione proposta, il modello di business, le proiezioni finanziarie, la roadmap di sviluppo e le prospettive future.

[Visualizza il Pitch Deck (PDF)](https://drive.google.com/file/d/1TzE2uddVwGy7OhAvrtsVGTTEGpJHM5OK/view?usp=sharing)

---

Progetto realizzato per **R-FACTOR 2026 – Randstad Digital × ITS TTF**.
