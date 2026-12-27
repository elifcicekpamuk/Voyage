import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from './api';
import MapView from './MapView';
import Mascot from './Mascot';
import Insights from './Insights';
import {demoSession, demoPlaces, demoEntries} from './demo';
import AskVoya, { providerLabel } from './AskVoya';
import type { AIStatus, Coordinates, Entry, EntryData, Place, Session } from './types';

const moods = ['Happy', 'Calm', 'Excited', 'Nostalgic', 'Sad', 'Tired', 'Anxious'];
function errorText(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Try again.'; }
function localDate(date = new Date()) { return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
function parseDate(date: string) { return new Date(/Z$|[+-]\d\d:\d\d$/.test(date) ? date : date + 'Z'); }
function dateLabel(date: string) { return parseDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); }
function readSession(): Session | null {
  try { const raw = sessionStorage.getItem('voya-session'); return raw ? JSON.parse(raw) as Session : null; } catch { return null; }
}
function Brand() { return <div className="brand"><Mascot className="brand-mascot"/> voya<span className="brand-dot">.</span></div>; }
function ErrorNotice({ children }: { children: ReactNode }) { return <p className="error" role="alert">{children}</p>; }

function Auth({ onLogin, onDemo }: { onLogin: (session: Session) => void; onDemo: () => void }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const values = new FormData(event.currentTarget);
    try {
      const email = String(values.get('email'));
      const password = String(values.get('password'));
      onLogin(await (register ? api.register(String(values.get('name')), email, password) : api.login(email, password)));
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  return <main className="auth"><div className="auth-intro"><Brand/><div className="auth-message"><span className="eyebrow">A personal atlas</span><h1>Every place<br/>has a story.</h1><p>Your places. Your stories. Your life.</p></div><div className="auth-mascot-scene"><Mascot className="auth-mascot" label="Voya, a cheerful blue explorer with a travel hat and backpack"/></div><div className="auth-contours" aria-hidden="true"/></div>
    <section className="auth-form"><div className="form-inner"><h2>{register ? 'Start your atlas' : 'Welcome back'}</h2><p className="muted">{register ? 'Make space for the memories that matter.' : 'Pick up where your memories left off.'}</p>
    <form className="grid gap-4 mt-8" onSubmit={submit}>
    {register && <label>Name<input name="name" required maxLength={100} autoComplete="name"/></label>}
    <label>Email<input name="email" type="email" required autoComplete="email"/></label>
    <label>Password<input name="password" required type="password" minLength={register ? 8 : 1} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'}/></label>
    {error && <ErrorNotice>{error}</ErrorNotice>}
    <button className="primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form><button className="text-link mt-5" onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
    <div className="mt-6 pt-5 border-t border-stone-200"><button className="text-link" onClick={onDemo}>Explore the demo without signing in →</button><p className="muted text-xs mt-2">Fictional sample memories, no database or AI required.</p></div></div></section></main>;
}
interface MemoryFormProps { aiStatus: AIStatus | null; point: Coordinates | null; entry?: Entry; onSave: (data: EntryData, place?: Omit<Place, 'id' | 'user_id'>) => Promise<void>; onCancel: () => void }
function MemoryForm({ aiStatus, point, entry, onSave, onCancel }: MemoryFormProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const values = new FormData(event.currentTarget);
    try {
      const data: EntryData = { content: String(values.get('content')).trim(), date: new Date(String(values.get('date'))).toISOString(), mood: String(values.get('mood')) || null, rating: Number(values.get('rating')) || null, ai_consent: values.get('ai') && aiStatus?.configured && aiStatus.provider !== 'disabled' ? aiStatus.provider : null };
      if (!data.content) throw new Error('Write a memory first.');
      const place = !entry && point ? { title: String(values.get('title')).trim(), city: String(values.get('city')).trim() || null, category: String(values.get('category')).trim() || null, latitude: point.lat, longitude: point.lng } : undefined;
      if (!entry && (!place || !place.title)) throw new Error('Choose a place and enter its name.');
      await onSave(data, place);
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="memory-form grid gap-3"><div className="flex justify-between items-center"><div className="mascot-heading"><Mascot className="editor-mascot"/><h2>{entry ? 'Edit memory' : 'New memory'}</h2></div><button type="button" onClick={onCancel} aria-label="Close editor" className="text-xl">×</button></div>
    {!entry && <><p className="muted text-xs">{point ? point.lat.toFixed(4) + '°, ' + point.lng.toFixed(4) + '°' : 'Click the map to choose a location.'}</p>
    <label>Place name<input name="title" required maxLength={180} placeholder="A little café, a mountain…" /></label>
    <div className="grid grid-cols-2 gap-3"><label>City<input name="city" maxLength={120}/></label><label>Category<input name="category" placeholder="Travel, food…" maxLength={80}/></label></div></>}
    <label>Date & time<input name="date" type="datetime-local" required defaultValue={localDate(entry ? parseDate(entry.date) : new Date())}/></label>
    <label>What happened?<textarea name="content" required rows={4} maxLength={20000} defaultValue={entry?.content} placeholder="Tell your future self about this moment…"/></label>
    <div className="grid grid-cols-2 gap-3"><label>Mood<select name="mood" defaultValue={entry?.mood || ''}><option value="">Not set</option>{moods.map(mood => <option key={mood}>{mood}</option>)}{entry?.mood && !moods.includes(entry.mood) && <option>{entry.mood}</option>}</select></label>
    <label>Rating<select name="rating" defaultValue={entry?.rating || ''}><option value="">Not set</option>{[1,2,3,4,5].map(rating => <option key={rating} value={rating}>{rating} / 5</option>)}</select></label></div>
    {aiStatus?.configured && aiStatus.provider !== 'disabled' ? <label className="consent-box"><input key={aiStatus.provider} type="checkbox" name="ai" defaultChecked={entry?.ai_consent === aiStatus.provider}/><span>Enable AI mood, tags and memory search for this entry. Its text, place and date may be processed by {providerLabel(aiStatus.provider)}. Uncheck to remove stored AI data.</span></label> : <p className="muted text-xs">AI is unavailable. Saving without AI clears any previous AI data for this entry.</p>}
    {error && <ErrorNotice>{error}</ErrorNotice>}<button className="primary" disabled={busy || (!entry && !point)}>{busy ? 'Saving…' : 'Save memory'}</button>
  </form>;
}
function MemoryCard({ entry, place, onView, onEdit, onDelete }: { entry: Entry; place?: Place; onView?: () => void; onEdit?: () => void; onDelete?: () => void }) {
  return <article className="memory-card"><div className="flex justify-between items-start gap-3"><span className="eyebrow">{dateLabel(entry.date)}</span>{(entry.mood || entry.ai_mood) && <span className="pill">{entry.mood || entry.ai_mood}{!entry.mood && entry.ai_mood ? " · AI" : ""}</span>}</div>
    <h3>{place?.title || 'Memory'}</h3><p className="location-label">{[place?.city, place?.category].filter(Boolean).join(' · ')}</p><p className="memory-content">{entry.content}</p>
    {entry.tags.length > 0 && <div className="flex flex-wrap gap-2 mt-3">{entry.tags.map(tag => <span className="pill" key={tag}>#{tag}</span>)}</div>}
    {entry.ai_status === 'failed' && <p className="muted text-xs mt-2">AI indexing failed. Your journal is saved; edit and save with AI enabled to retry.</p>}
    {entry.rating && <p className="rating" aria-label={entry.rating + ' out of 5 stars'}>{'★'.repeat(entry.rating)}{'☆'.repeat(5 - entry.rating)}</p>}
    <div className="flex flex-wrap gap-4 mt-3">{onView && <button onClick={onView} className="text-link">View on map</button>}{onEdit && <button onClick={onEdit} className="text-link">Edit</button>}{onDelete && <button onClick={onDelete} className="text-link danger">Delete</button>}</div>
  </article>;
}
function Dashboard({ session, onLogout, demo = false, standalone = false }: { session: Session; onLogout: () => void; demo?: boolean; standalone?: boolean }) {
  const [aiStatus, setAIStatus] = useState<AIStatus | null>(null);
  const [places, setPlaces] = useState<Place[]>(demo ? demoPlaces : []);
  const [entries, setEntries] = useState<Entry[]>(demo ? demoEntries : []);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!demo);
  const [point, setPoint] = useState<Coordinates | null>(null);
  const [focus, setFocus] = useState<Coordinates | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selectedMemory = params.get("memory");
  const load = useCallback(async () => {
    if (demo) { setLoading(false); return; }
    setLoading(true); setError('');
    try { const [p, e, ai] = await Promise.all([api.places(session.access_token), api.entries(session.access_token), api.aiStatus(session.access_token).catch(() => null)]); setPlaces(p); setEntries(e); setAIStatus(ai); }
    catch (err) { if (err instanceof ApiError && err.status === 401) onLogout(); else setError(errorText(err)); }
    finally { setLoading(false); }
  }, [session.access_token, onLogout, demo]);
  useEffect(() => { void load(); }, [load]);
  const placeMap = useMemo(() => new Map(places.map(place => [place.id, place])), [places]);
  const usedPlaces = places.filter(p => entries.some(e => e.location_id === p.id));
  const filtered = entries.filter(entry => (!selectedMemory || selectedMemory === entry.id) && (selectedMemory || (entry.content + ' ' + (placeMap.get(entry.location_id)?.title || '') + ' ' + (placeMap.get(entry.location_id)?.city || '') + ' ' + (entry.mood || entry.ai_mood || '') + ' ' + entry.tags.join(' ')).toLowerCase().includes(search.toLowerCase())));
  function view(entry: Entry) { const place = placeMap.get(entry.location_id); if (place) setFocus({ lat: place.latitude, lng: place.longitude }); navigate('/'); }
  async function save(data: EntryData, place?: Omit<Place, 'id' | 'user_id'>) {
    if (demo) {
      const order = (items: Entry[]) => items.sort((a,b) => b.date.localeCompare(a.date));
      if (editing) setEntries(old => order(old.map(e => e.id === editing.id ? {...e,...data} : e)));
      else if (place) {
        const id = crypto.randomUUID();
        setPlaces(old => [...old,{...place,id,user_id:session.user.id}]);
        setEntries(old => order([...old, {...data,id:crypto.randomUUID(),user_id:session.user.id,location_id:id,ai_status:'off',ai_mood:null,tags:[]}]));
      }
    } else if (editing) await api.update(session.access_token, editing.id, data);
    else if (place) await api.create(session.access_token, { ...data, location: place });
    setAdding(false); setEditing(null); setPoint(null); await load();
  }
  async function remove(entry: Entry) {
    if (!window.confirm('Delete this memory? This cannot be undone.')) return;
    if (demo) { setEntries(old => old.filter(e => e.id !== entry.id)); return; }
    try { await api.remove(session.access_token, entry.id); await load(); } catch (err) { setError(errorText(err)); }
  }
  return <div className="app-shell">
    <header className="topbar"><Brand/><nav aria-label="Main navigation"><NavLink to="/" end>Map</NavLink><NavLink to="/timeline">Timeline</NavLink><NavLink to="/insights">Insights</NavLink><NavLink to="/ask">Ask Voya</NavLink></nav><div className="user-menu"><span className="avatar">{session.user.name[0]?.toUpperCase()}</span><span className="hidden sm:block">{session.user.name}</span><button className="text-link" onClick={onLogout}>{standalone ? "Reset demo" : "Sign out"}</button></div></header>
    {demo && <div className="demo-banner" role="status">Demo · Fictional sample data. Changes reset when you reload; no account or database is connected.</div>}
    <main className="workspace">
      {error && <div className="mb-4"><ErrorNotice>{error}</ErrorNotice><button onClick={load} className="text-link">Retry</button></div>}
      <Routes>
        <Route path="/" element={<><section className="page-heading"><div><span className="eyebrow">Your personal atlas</span><h1>Places worth remembering.</h1><p className="muted">A map of the little and big moments that make up your life.</p></div><button className="primary" onClick={() => setAdding(true)}>+ New memory</button></section>
        <div className="map-layout"><section className="map-panel"><MapView demo={demo} places={usedPlaces} entries={entries} selected={point} focus={focus} onPick={p => { setPoint(p); setAdding(true); }} onView={id => { setSearch(''); navigate('/timeline?memory=' + encodeURIComponent(id)); }}/><div className="map-footer">Click anywhere on the map to save a memory. <span>{usedPlaces.length} saved places</span></div></section><aside className="side-panel">
        {adding ? <MemoryForm aiStatus={aiStatus} point={point} onSave={save} onCancel={() => { setAdding(false); setPoint(null); }}/> : <><div className="side-heading"><div className="mascot-heading"><Mascot className="editor-mascot"/><h2>Recent memories</h2></div><span className="pill">{entries.length}</span></div>{loading ? <p className="muted">Loading memories…</p> : entries.length === 0 ? <div className="empty"><Mascot className="empty-mascot"/><h3>Make your first memory.</h3><p>Choose a spot on the map and write a little about what happened.</p></div> : entries.slice(0, 4).map(entry => <MemoryCard key={entry.id} entry={entry} place={placeMap.get(entry.location_id)} onView={() => view(entry)}/>)}<NavLink className="text-link" to="/timeline">See your timeline →</NavLink></>}
        </aside></div></>}/>
        <Route path="/timeline" element={<><section className="page-heading"><div><span className="eyebrow">Your journal</span><h1>Life, one moment at a time.</h1><p className="muted">Revisit what you wrote and where it happened.</p></div><button className="primary" onClick={() => { setAdding(true); navigate('/'); }}>+ New memory</button></section>
        {selectedMemory && <button className="text-link block mb-3" onClick={() => setParams({})}>← All memories</button>}
        <input className="search mb-6" aria-label="Search memories" placeholder="Search by place, mood or words…" value={search} onChange={event => setSearch(event.target.value)}/>
        {editing && <div className="editor-panel"><MemoryForm aiStatus={aiStatus} key={editing.id} entry={editing} point={null} onSave={save} onCancel={() => setEditing(null)}/></div>}
        {loading ? <p>Loading memories…</p> : filtered.length === 0 ? <div className="empty"><Mascot className="empty-mascot"/><h3>No memories found.</h3><p>{entries.length ? 'Try different search words.' : 'Start by pinning a place on your map.'}</p></div> : <div className="timeline">{filtered.map(entry => <MemoryCard key={entry.id} entry={entry} place={placeMap.get(entry.location_id)} onView={() => view(entry)} onEdit={() => setEditing(entry)} onDelete={() => remove(entry)}/>)}</div>}</>}/>
        <Route path="/insights" element={<Insights token={session.access_token} demo={demo} entries={entries} places={places}/>}/>
        <Route path="/ask" element={<AskVoya key={aiStatus?.provider || "disabled"} token={session.access_token} status={aiStatus}/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </main></div>;
}
export default function App() {
  const [session, setSession] = useState<Session | null>(readSession);
  const [demo, setDemo] = useState(() => new URLSearchParams(window.location.search).get("demo") === "1");
  const navigate = useNavigate();
  const [previewVersion, setPreviewVersion] = useState(0);
  const standalone = window.location.protocol === "file:";
  const onLogin = (value: Session) => { sessionStorage.setItem('voya-session', JSON.stringify(value)); setSession(value); };
  const onLogout = useCallback(() => { sessionStorage.removeItem('voya-session'); setSession(null); }, []);
  const exitDemo = useCallback(() => {setDemo(false); navigate("/",{replace:true});}, [navigate]);
  if (standalone) return <Dashboard key={previewVersion} session={demoSession} demo standalone onLogout={() => { setPreviewVersion(v => v + 1); navigate("/", {replace:true}); }}/>;
  if (session) return <Dashboard session={session} onLogout={onLogout}/>;
  if (demo) return <Dashboard session={demoSession} demo onLogout={exitDemo}/>;
  return <Auth onLogin={onLogin} onDemo={() => {setDemo(true); navigate('/');}}/>;
}
