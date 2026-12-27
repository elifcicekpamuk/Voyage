import type { Entry, Place, Session, YearInsight, CountItem } from './types';

// Fictional examples only. This mode neither authenticates nor calls the API.
const year = new Date().getUTCFullYear();
const demoUser = 'sample-user';
export const demoSession: Session = { access_token: '', user: { id: demoUser, name: 'Demo explorer', email: 'demo@example.invalid', created_at: year + '-01-01T00:00:00Z' } };
export const demoPlaces: Place[] = [
  { id: 'p1', user_id: demoUser, title: 'Old town walk', city: 'İstanbul', category: 'Culture', latitude: 41.0082, longitude: 28.9784 },
  { id: 'p2', user_id: demoUser, title: 'Sunset by the sea', city: 'İzmir', category: 'Travel', latitude: 38.4237, longitude: 27.1428 },
  { id: 'p3', user_id: demoUser, title: 'A quiet garden', city: 'Ankara', category: 'Nature', latitude: 39.9334, longitude: 32.8597 },
  { id: 'p4', user_id: demoUser, title: 'Mountain morning', city: 'Nevşehir', category: 'Travel', latitude: 38.6431, longitude: 34.8289 },
  { id: 'p5', user_id: demoUser, title: 'Coffee and books', city: 'Ankara', category: 'Everyday', latitude: 39.91, longitude: 32.85 },
];
const sample: [string, number, number, string, string, number][] = [
  ['p1', 1, 13, 'Happy', 'Found a little street full of bookstores and spent the afternoon exploring.', 5],
  ['p5', 2, 4, 'Calm', 'A slow morning with a good book and warm coffee.', 4],
  ['p3', 3, 18, 'Calm', 'Walked through the garden after a busy week. Spring was just beginning.', 4],
  ['p1', 4, 6, 'Excited', 'A spontaneous weekend trip and a lovely view over the city.', 5],
  ['p2', 6, 15, 'Happy', 'Watched the sun go down with friends by the water.', 5],
  ['p4', 7, 8, 'Excited', 'Woke up early to see the hills glowing in the morning light.', 5],
  ['p2', 7, 22, 'Nostalgic', 'Returned to the coast and remembered summers from long ago.', 4],
  ['p3', 8, 12, 'Calm', 'An afternoon outdoors, away from the rush of the city.', 4],
  ['p5', 9, 2, 'Tired', 'Finished a long day with a quiet moment to myself.', 3],
  ['p1', 10, 21, 'Happy', 'Explored an exhibition and found a new favourite artist.', 5],
  ['p5', 11, 5, 'Nostalgic', 'Revisited a familiar café and wrote down some thoughts.', 4],
  ['p3', 12, 10, 'Happy', 'A long walk and a good conversation with a friend.', 5],
];
export const demoEntries: Entry[] = [
  ...sample.map(([location_id, month, day, mood, content, rating], i): Entry => ({
    id: 'm' + i, user_id: demoUser, location_id, content, date: new Date(Date.UTC(year, month - 1, day, 12)).toISOString(),
    mood, rating, ai_consent: null, ai_status: 'off', ai_mood: null, tags: [],
  })),
  { id: 'old1', user_id: demoUser, location_id: 'p1', content: 'A fictional memory from last year.', date: new Date(Date.UTC(year - 1, 8, 12)).toISOString(), mood: 'Happy', rating: 4, ai_consent: null, ai_status: 'off' as const, ai_mood: null, tags: [] },
].sort((a, b) => b.date.localeCompare(a.date));

function counts(values: (string | null | undefined)[]): CountItem[] {
  const result = new Map<string, CountItem>();
  for (const value of values) {
    if (!value?.trim()) continue;
    const key = value.trim().toLowerCase();
    const found = result.get(key);
    result.set(key, { label: found?.label || value.trim(), count: (found?.count || 0) + 1 });
  }
  return [...result.values()].sort((a,b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function demoInsights(entries: Entry[], places: Place[], selectedYear: number): YearInsight {
  const placeMap = new Map(places.map(p => [p.id, p]));
  const utcYear = (entry: Entry) => Number(entry.date.slice(0, 4));
  const current = entries.filter(e => utcYear(e) === selectedYear && placeMap.has(e.location_id));
  const visited = current.map(e => placeMap.get(e.location_id)!);
  const ratings = current.map(e => e.rating).filter((r): r is number => r !== null);
  const named = new Map<string, {title: string; city: string | null; count: number}>();
  for (const place of visited) {
    const key = place.title.trim().toLowerCase() + '\u0000' + (place.city || '').trim().toLowerCase();
    named.set(key, { title: place.title, city: place.city, count: (named.get(key)?.count || 0) + 1 });
  }
  return {
    year: selectedYear, available_years: [...new Set(entries.map(utcYear))].sort((a,b) => b-a),
    memories: current.length, previous_year_memories: entries.filter(e => utcYear(e) === selectedYear - 1).length,
    places: new Set(visited.map(p => p.id)).size, cities: counts(visited.map(p => p.city)).length,
    average_rating: ratings.length ? Math.round(ratings.reduce((a,b) => a+b, 0) / ratings.length * 100) / 100 : null,
    months: Array.from({length: 12}, (_, i) => {
      const memories = current.filter(e => Number(e.date.slice(5,7)) === i + 1);
      return { month: i + 1, memories: memories.length, moods: counts(memories.map(e => e.mood || e.ai_mood)) };
    }),
    moods: counts(current.map(e => e.mood || e.ai_mood)),
    top_places: [...named.values()].sort((a,b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0,5),
    top_cities: counts(visited.map(p => p.city)).slice(0,5), categories: counts(visited.map(p => p.category)).slice(0,5),
  };
}
