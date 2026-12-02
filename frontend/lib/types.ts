export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
}

export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
}

export interface Workstation {
  id: string;
  name: string;
  floor: number;
  site_id: string;
  site_name: string;
  area_id: string;
  nearby_workstations: string[];
  date: string;
  available: boolean;
}

export interface BestDayRecommendation {
  recommended: boolean;
  date: string | null;
  available_workstations: number;
  personal_events: number;
  reason: string;
  source: "ollama" | "azure_openai" | "heuristic" | string;
}

export interface Booking {
  id: string;
  user_id: string;
  workstation_id: string;
  date: string;
  status: string;
}
