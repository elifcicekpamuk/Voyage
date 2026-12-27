export interface User { id: string; name: string; email: string; created_at: string }
export interface Session { access_token: string; user: User }
export interface Place { id: string; user_id: string; title: string; city: string | null; category: string | null; latitude: number; longitude: number }
export interface Entry { id: string; user_id: string; location_id: string; content: string; date: string; mood: string | null; rating: number | null }
export interface EntryData { content: string; date: string; mood: string | null; rating: number | null }
export type PlaceData = Omit<Place, 'id' | 'user_id'>;
export interface MemoryData extends EntryData { location: PlaceData }
export interface Coordinates { lat: number; lng: number }
