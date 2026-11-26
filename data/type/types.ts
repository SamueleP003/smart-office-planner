export type posizione = {
  paese: string;
  regione: string;
  provincia: string;
  citta: string;
  CAP?: number;
  indirizzo: {
    via: string;
    numeroCivico: string;
  };
};

export type competenza = {
  nome: string;
  anniDiEsperienza: number;
};

export type dipendente = {
  idUnivoco: idDipendente; // alfanumerico
  idAziendale: string; // alfanumerico
  nome: string;
  cognome: string;
  domicilio: posizione;
  sedeAzienda: posizione;
  annoAssunzione: number;
  competenze: competenza[];
  numeroGiorniMaxSmart: number;
  mezzoDiTrasportoPreferito: string;
};

export type task = {
  idTask: string;
  description: string;
  idDipendenti: idDipendente[];
  priorità: priorità;
  stato: stato;
  deadline: string;
  taskCorrelati: string[];
};

export type priorità = "bassa" | "intermedia" | "alta";
export type stato = "in corso" | "da iniziare" | "completato" | "in pausa";

// #########################################

export type agenda = {
  idCalendario: string;
  idDipendenti: idDipendente[];
  descrizione: string;
  presenzaRichiesta: boolean;
  luogoMeeting: luogo;
};

export type luogo = {
  posizione: posizione;
  dettaglio: zona;
};

export type zona = {
  piano: number;
  zona: string;
  aula: string;
};

export type mappa = {
  sede: sede[];
};

export type sede = {
  posizione: posizione;
  piani: piani[];
};

export type piani = {
  piano: number;
  aree: aree[];
};

export type aree = {
  id: number;
  postazioni: postazioni[];
};

export type idDipendente = string;

export type postazioni = {
  idPostazione: number;
  assegnatario?: idDipendente;
  postazioniVicine: number[];
};

type calendarioPrenotazioni = {
  idDipendente: idDipendente;
  idPostazione: number;
  data: string;
};
