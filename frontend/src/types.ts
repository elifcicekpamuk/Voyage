export interface User { id: string; name: string; email: string; created_at: string }
export interface Session { access_token: string; user: User }
export interface Place { id: string; user_id: string; title: string; city: string | null; category: string | null; latitude: number; longitude: number }
export interface Entry { id: string; user_id: string; location_id: string; content: string; date: string; mood: string | null; rating: number | null; ai_consent: AIProvider | null; ai_status: "off" | "ready" | "failed"; ai_mood: string | null; tags: string[] }
export interface EntryData { content: string; date: string; mood: string | null; rating: number | null; ai_consent: AIProvider | null }
export type PlaceData = Omit<Place, 'id' | 'user_id'>;
export interface MemoryData extends EntryData { location: PlaceData }
export interface Coordinates { lat: number; lng: number }
export type AIProvider = 'ollama' | 'openai';
export interface AIStatus {
  provider: AIProvider | 'disabled'; configured: boolean; embedding_model: string | null; ready_memories: number;
}
export interface MemoryQuery { question: string; provider: AIProvider; date_from: string | null; date_to: string | null }
export interface MemorySource {
  entry_id: string; title: string; city: string | null; date: string; excerpt: string; similarity: number;
}
export interface MemoryAnswer { answer: string; sources: MemorySource[] }
