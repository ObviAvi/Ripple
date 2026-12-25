'use client';
import { useEffect, useState } from 'react';
import type { Send } from '../lib/types';

type Marked = Send & { outdated: boolean };
const ROW = 70, DAY = 864e5, DAYS = 90, CARD = 11.6; // card width, as a percent of the track
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });

function lanes(sends: Marked[], today: string) {
  const ends: number[] = [];
  return sends.map((s) => {
    const day = Math.round((Date.parse(s.date) - Date.parse(today)) / DAY);
    const x = (day / DAYS) * (100 - CARD);
    let row = ends.findIndex((e) => e <= x);
    if (row < 0) row = ends.length;
    ends[row] = x + CARD + 0.5;
    return { s, day, x, row };
  });
}

export function Timeline({ before, after, today, name, first }: { before: Marked[]; after: Marked[]; today: string; name: string; first: string }) {
  const [day, setDay] = useState(0);
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState<Marked | null>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setDay(DAYS);
    let frame = 0;
    const start = performance.now() + 500;
    const tick = (now: number) => {
      const d = Math.min(DAYS, Math.max(0, ((now - start) / 5500) * DAYS));
      setDay(d);
      if (d < DAYS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  const placed = lanes(before, today);
  const rows = Math.max(...placed.map((p) => p.row)) + 1;
  const kept = new Map(after.map((s) => [s.date + s.message, s]));
  const count = (list: Marked[], outdated: boolean) => list.filter((s) => s.outdated === outdated && (Date.parse(s.date) - Date.parse(today)) / DAY <= day).length;
  const months = Array.from({ length: DAYS }, (_, i) => new Date(Date.parse(today) + i * DAY).toISOString().slice(0, 10)).map((d, i) => ({ d, i })).filter(({ d, i }) => i === 0 || d.endsWith('-01'));

  const lane = (title: string, list: Marked[], isAfter: boolean) => (
    <div className="lane">
      <header>
        <h3>{title}</h3>
        <p><b className={count(list, true) ? 'stale' : ''}>{count(list, true)}</b> about {name}</p>
        <p><b>{count(list, false)}</b> still right</p>
      </header>
      <div className="track" style={{ height: `${rows * ROW}px` }}>
        {day < DAYS && <i className="playhead" style={{ left: `${(day / DAYS) * (100 - CARD)}%` }} />}
        {placed.map(({ s, day: at, x, row }) => {
          const now = isAfter ? kept.get(s.date + s.message) : s;
          const style = { left: `${x}%`, top: `${row * ROW}px`, width: `${CARD}%` };
          if (!now) return <span key={s.date + s.message} className={`mail gone ${at <= day ? 'in' : ''}`} style={style} aria-hidden="true" />;
          return (
            <button key={s.date + s.message} type="button" className={`mail ${now.outdated ? 'stale' : ''} ${at <= day ? 'in' : ''}`} style={style} onClick={() => setOpen(now)}>
              <small>{fmt(now.date, { month: 'short', day: 'numeric' })}</small><span>{now.subject}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="timeline">
      {lane(`${first}’s inbox before`, before, false)}
      <div className="months" aria-hidden="true">{months.map(({ d, i }) => <span key={d} style={{ left: `${(i / DAYS) * (100 - CARD)}%` }}>{fmt(d, i ? { month: 'long' } : { month: 'long', day: 'numeric' })}</span>)}</div>
      {lane(`${first}’s inbox now`, after, true)}
      <button type="button" className="quiet" onClick={() => setRun(run + 1)}>Replay the 90 days</button>
      {open && (
        <aside className="letter" role="dialog" aria-label="Email preview">
          <small>{fmt(open.date, { weekday: 'long', month: 'long', day: 'numeric' })}, from {open.from.kind} “{open.from.name}”</small>
          <h4>{open.subject}</h4><p>{open.text.replace(/^Pawprint /, '')}</p>
          <button type="button" className="quiet" onClick={() => setOpen(null)}>Close</button>
        </aside>
      )}
    </div>
  );
}
