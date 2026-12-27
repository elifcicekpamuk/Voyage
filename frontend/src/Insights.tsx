import {useEffect, useState} from 'react';
import type { CountItem, Entry, Place, YearInsight } from './types';
import { api } from './api';
import { demoInsights } from './demo';
import Mascot from './Mascot';

const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const colors = ['#467461','#cc906e','#899f80','#cbbe85','#8b91ad','#b47e92','#719eaa','#a8a49c'];
function CountBars({ items, empty }: {items: CountItem[]; empty: string}) {
  const max = Math.max(1, ...items.map(i => i.count));
  return items.length ? <div className="insight-ranks">{items.map(i => <div key={i.label} className="rank-row"><span>{i.label}</span><div className="bar-track"><div style={{width: 100*i.count/max + '%'}}/></div><strong>{i.count}</strong></div>)}</div> : <p className="muted mt-3">{empty}</p>;
}
export default function Insights({token, demo, entries, places}: {token: string; demo: boolean; entries: Entry[]; places: Place[]}) {
  const currentYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<YearInsight | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (demo) { setData(demoInsights(entries, places, year)); setBusy(false); return; }
    let active = true; setBusy(true); setError('');
    api.insights(token, year).then(result => { if(active) setData(result); }).catch(err => { if(active) setError(err instanceof Error ? err.message : 'Unable to load insights'); }).finally(() => { if(active) setBusy(false); });
    return () => { active = false; };
  }, [token, year, retry, demo, entries, places]);
  const years = [...new Set([currentYear, currentYear - 1, year, ...(data?.available_years || [])])].sort((a,b)=>b-a);
  const ready = !busy && !error && data?.year === year ? data : null;
  const max = Math.max(1, ...(ready?.months || []).map(m => m.memories));
  const moodColors = new Map((ready?.moods || []).map((m,i) => [m.label,colors[i % colors.length]]));
  const moodCount = ready?.moods.reduce((sum,m)=>sum+m.count,0) || 0;
  const topMonth = ready?.months.reduce((best, m) => m.memories > best.memories ? m : best);
  return <section className="insights-page">
    <div className="page-heading"><div><span className="eyebrow">Your year in review</span><h1>A year of little moments.</h1><p className="muted">Discover the places and feelings that shaped your {year}.</p></div><label className="year-picker">Calendar year (UTC)<select aria-label="Calendar year" value={year} onChange={e=>setYear(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></label></div>
    {busy && <div className="empty" role="status">Loading your year…</div>}
    {error && !busy && <div className="error" role="alert">{error} <button className="text-link" onClick={()=>setRetry(r=>r+1)}>Try again</button></div>}
    {ready && <>
      <div className="year-banner"><div><span className="eyebrow">Your {year} atlas</span><h2>{ready.memories ? 'Every memory counts.' : 'A new chapter awaits.'}</h2><p>{ready.memories ? (topMonth && topMonth.memories ? monthNames[topMonth.month-1]+' was your most active month, with '+topMonth.memories+' saved '+(topMonth.memories===1?'memory.':'memories.') : 'Your memories tell a unique story.') : 'There are no memories in this year yet. Add a pin to begin.'}</p></div><div className="year-banner-art"><Mascot className="year-mascot"/><div className="year-number" aria-hidden="true">{year}</div></div></div>
      <div className="year-kpis">{[[ready.memories, 'Memories'],[ready.places,'Saved places'],[ready.cities,'Cities'],[ready.average_rating === null ? '—' : ready.average_rating.toFixed(1), 'Average rating / 5']].map(([value,label]) => <div className="stat" key={label}><span>{value}</span><p>{label}</p></div>)}</div>
      <div className="insights-grid">
        <article className="stat activity-card"><div className="flex justify-between flex-wrap gap-2"><div><h2>Memory activity</h2><p className="muted text-sm">Memories saved each month</p></div><span className="pill">{year-1}: {ready.previous_year_memories} memories</span></div>
          <div className="activity-chart" role="img" aria-label={ready.months.map(m=>monthNames[m.month-1]+': '+m.memories).join(', ')}>{ready.months.map(m=><div className="month-column" key={m.month}><span className="month-value">{m.memories}</span><div className="month-track"><div style={{height:(m.memories/max*100)+'%'}} className={m.month===topMonth?.month && m.memories?'month-bar strongest':'month-bar'}/></div><span>{monthNames[m.month-1]}</span></div>)}</div>
        </article>
        <article className="stat"><h2>Mood overview</h2><p className="muted text-sm mt-1">{moodCount} of {ready.memories} memories have a mood.</p><CountBars items={ready.moods} empty="Add a mood to see your emotional patterns."/></article>
        <article className="stat activity-card"><h2>Mood by month</h2><p className="muted text-sm mt-1">Distribution of moods in each month, excluding unlabelled entries.</p>
          <div className="mood-calendar">{ready.months.map(m=>{const count=m.moods.reduce((sum,item)=>sum+item.count,0);return <div key={m.month} className="mood-month"><span>{monthNames[m.month-1]}</span><div className="mood-stack" aria-label={monthNames[m.month-1]+': '+(count?m.moods.map(i=>i.label+' '+i.count).join(', '):'no moods')}>{m.moods.map(i=><div key={i.label} title={i.label+': '+i.count} style={{background:moodColors.get(i.label),width:i.count/count*100+'%'}}/>)}</div><span>{count}</span></div>})}</div><div className="flex flex-wrap gap-3 mt-4">{ready.moods.map(m=><span className="mood-legend" key={m.label}><i style={{background:moodColors.get(m.label)}}/>{m.label}</span>)}</div>
        </article>
        <article className="stat"><h2>Favorite places</h2><p className="muted text-sm mt-1">Most memories by place name and city.</p>{ready.top_places.length? <ol className="favorite-places">{ready.top_places.map((p,i)=><li key={p.title+'|'+p.city}><span className="place-rank">{i+1}</span><div><strong>{p.title}</strong><p className="muted text-sm">{p.city || 'No city'}</p></div><span>{p.count}</span></li>)}</ol>:<p className="muted mt-3">No places saved this year.</p>}</article>
        <article className="stat"><h2>Cities visited</h2><CountBars items={ready.top_cities} empty="Add cities to your saved places."/></article>
        <article className="stat"><h2>Memory categories</h2><CountBars items={ready.categories} empty="Add categories to your saved places."/></article>
      </div>
    </>}
  </section>;
}
