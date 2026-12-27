import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import Mascot from './Mascot';
import type { AIStatus, MemoryAnswer } from './types';

export function providerLabel(provider: AIStatus['provider']) {
  return provider === 'ollama' ? 'configured Ollama server' : provider === 'openai' ? 'OpenAI (external service)' : 'disabled';
}

export default function AskVoya({ token, status }: { token: string; status: AIStatus | null }) {
  const [question, setQuestion] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<MemoryAnswer | null>(null);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!status?.configured || status.provider === 'disabled' || !consent || busy) return;
    setBusy(true); setAnswer(null); setError('');
    try {
      const result = await api.ask(token, { question: question.trim(), provider: status.provider, date_from: from || null, date_to: to || null });
      setAnswer(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search memories. Please try again.');
    } finally {
      setBusy(false); setConsent(false);
    }
  }

  return <section className="ask-page">
    <div className="page-heading"><div><span className="eyebrow">Memory search</span><h1>Remember the little things.</h1><p className="muted">Ask about the places, people and moments you’ve written down.</p></div></div>
    {!status?.configured || status.provider === 'disabled' ? <div className="empty ask-mascot-empty"><Mascot className="ask-mascot" label="Voya, your memory assistant"/><h3>AI is not configured</h3><p>Enable Ollama or OpenAI in the backend settings. You can still use your map and journal normally.</p></div> :
      <div className="ask-layout">
        <form className="stat grid gap-4" onSubmit={submit}>
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="mascot-heading"><Mascot className="editor-mascot"/><h2>Ask Voya</h2></div><span className="pill">{status.ready_memories} indexed memories</span></div>
          <label>Your question<textarea autoFocus rows={4} required maxLength={1000} value={question} onChange={e => { setQuestion(e.target.value); setConsent(false); }} placeholder="Where did I spend time with friends last summer?"/></label>
          <div className="grid grid-cols-2 gap-3"><label>From (optional, UTC)<input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)}/></label><label>To (optional, UTC)<input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)}/></label></div>
          <label className="consent-box"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/><span>Allow my question and relevant AI-enabled memories to be processed by {providerLabel(status.provider)} for this search.</span></label>
          <button className="primary" disabled={!consent || !question.trim() || busy || status.ready_memories === 0}>{busy ? 'Searching your memories…' : 'Find memories'}</button>
          {status.ready_memories === 0 && <p className="muted text-sm">Enable AI on a memory in your <Link to="/timeline" className="text-link">timeline</Link> to get started.</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <div className="grid gap-4 content-start" aria-live="polite">
          {busy ? <div className="stat"><Mascot className="editor-mascot"/><h2>Looking through your atlas…</h2><p className="muted mt-2">Retrieving relevant memories and preparing an answer.</p></div> : answer ? <>
            <div className="stat"><div className="mascot-heading"><Mascot className="editor-mascot"/><span className="eyebrow">AI answer</span></div><p className="memory-content">{answer.answer}</p><p className="muted text-xs mt-4">AI can make mistakes. Check the original memories below.</p></div>
            {answer.sources.length > 0 && <div className="stat grid gap-3"><h2>Retrieved memories</h2>{answer.sources.map((source, index) => <article key={source.entry_id} className="memory-card">
              <div className="flex justify-between gap-2"><span className="eyebrow">[{index + 1}] · {source.date.slice(0, 10)}</span><span className="pill">{Math.round(source.similarity * 100)}% similarity</span></div>
              <h3>{source.title}</h3><p className="location-label">{source.city}</p><p className="memory-content">{source.excerpt}</p>
              <Link className="text-link block mt-3" to={'/timeline?memory=' + encodeURIComponent(source.entry_id)}>Read original memory →</Link>
            </article>)}</div>}
          </> : <div className="stat ask-placeholder"><Mascot className="ask-mascot"/><h2>Your memories, connected.</h2><p className="muted mt-2">Try a question about a trip, a favourite place or a moment from your past.</p></div>}
        </div>
      </div>}
  </section>;
}
