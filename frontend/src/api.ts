import type { AIStatus, Entry, EntryData, MemoryAnswer, MemoryData, MemoryQuery, Place, Session, YearInsight } from './types';
const base = import.meta.env.VITE_API_URL || '/api';
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
async function request<T>(path: string, token?: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(base + path, {
    method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof payload?.detail === 'string' ? payload.detail : 'Request failed. Please check your input and try again.');
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
export const api = {
  login: (email: string, password: string) => request<Session>('/users/login', undefined, 'POST', { email, password }),
  register: (name: string, email: string, password: string) => request<Session>('/users', undefined, 'POST', { name, email, password }),
  insights: (token: string, year: number) => request<YearInsight>("/insights?year=" + year, token),
  aiStatus: (token: string) => request<AIStatus>("/ai/status", token),
  ask: (token: string, data: MemoryQuery) => request<MemoryAnswer>("/ai/ask", token, "POST", data),
  places: (token: string) => request<Place[]>('/locations', token),
  entries: (token: string) => request<Entry[]>('/journal-entries', token),
  create: (token: string, data: MemoryData) => request<Entry>('/journal-entries/with-location', token, 'POST', data),
  update: (token: string, id: string, data: EntryData) => request<Entry>('/journal-entries/' + id, token, 'PUT', data),
  remove: (token: string, id: string) => request<void>('/journal-entries/' + id, token, 'DELETE'),
};
