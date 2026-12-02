import type {
  BestDayRecommendation,
  Booking,
  CalendarEvent,
  UserProfile,
  Workstation,
} from "@/lib/types";

const API_BASE = (
  process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");
export const CURRENT_USER_ID = "user-1";
const bestDayRequests = new Map<string, Promise<BestDayRecommendation>>();

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Backend non raggiungibile. Verifica che FastAPI sia avviato su http://127.0.0.1:8000.",
    );
  }

  if (!response.ok) {
    let detail = `Richiesta non riuscita (${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep the HTTP status message when the server does not return JSON.
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export function getUser(userId = CURRENT_USER_ID) {
  return request<UserProfile>(`/users/${encodeURIComponent(userId)}`);
}

export function updateUser(
  userId: string,
  updates: Partial<Pick<UserProfile, "name" | "email">>,
) {
  return request<UserProfile>(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export function getCalendar(userId: string, startDate: string, endDate: string) {
  const query = new URLSearchParams({
    user_id: userId,
    start_date: startDate,
    end_date: endDate,
  });
  return request<CalendarEvent[]>(`/calendar?${query.toString()}`);
}

export function getBestDay(userId: string, startDate: string, endDate: string) {
  const query = new URLSearchParams({
    user_id: userId,
    start_date: startDate,
    end_date: endDate,
  });
  const path = `/recommendations/best-day?${query.toString()}`;
  const pendingRequest = bestDayRequests.get(path);
  if (pendingRequest) return pendingRequest;

  const requestPromise = request<BestDayRecommendation>(path);
  bestDayRequests.set(path, requestPromise);
  requestPromise.then(
    () => bestDayRequests.delete(path),
    () => bestDayRequests.delete(path),
  );
  return requestPromise;
}

export function getWorkstations(date: string) {
  const query = new URLSearchParams({ date });
  return request<Workstation[]>(`/workstations?${query.toString()}`);
}

export function bookWorkstation(workstationId: string, date: string) {
  return request<Booking>("/bookings", {
    method: "POST",
    body: JSON.stringify({
      user_id: CURRENT_USER_ID,
      workstation_id: workstationId,
      date,
    }),
  });
}
