'use client';
import { useState } from 'react';
import type { Item } from '../lib/plan';

export type Calm = { id: string; kind: string; name: string };
type Node = { id: string; kind: string; label: string; item?: Item; ring: number; x: number; y: number; angle: number };

const W = 1440, H = 780, CX = W / 2, CY = H / 2;
const RINGS = [[318, 158], [492, 256], [622, 346]];
const KIND: Record<string, string> = { property: 'Profile field', segment: 'Segment', list: 'List', flow: 'Flow', campaign: 'Campaign' };

export const humanize = (property: string) => {
  const words = property.replace(/^[a-z]+_\d+_/, '').replaceAll('_', ' ');
  return words[0].toUpperCase() + words.slice(1);
};

// Points spaced evenly along an ellipse, so labels don't bunch up at the ends.
function around(n: number, [rx, ry]: number[], start: number) {
  const steps = 720, at = (i: number) => (i / steps) * 2 * Math.PI + start;
  const lengths = [0];
  for (let i = 1; i <= steps; i++) lengths.push(lengths[i - 1] + Math.hypot(rx * (Math.cos(at(i)) - Math.cos(at(i - 1))), ry * (Math.sin(at(i)) - Math.sin(at(i - 1)))));
  return Array.from({ length: n }, (_, k) => {
    const angle = at(lengths.findIndex((l) => l >= (k / n) * lengths[steps]));
    return { angle, x: CX + rx * Math.cos(angle), y: CY + ry * Math.sin(angle) };
  });
}

const width = (label: string, ring: number) => label.length * (ring ? 8.6 : 8) + 36;
const clash = (a: Node, b: Node) => Math.max(0, (width(a.label, a.ring) + width(b.label, b.ring)) / 2 + 14 - Math.abs(a.x - b.x)) * Math.max(0, 46 - Math.abs(a.y - b.y));

function layout(items: Item[], calm: Calm[]): Node[] {
  const ringOf = (kind: string) => (kind === 'property' ? 0 : kind === 'segment' || kind === 'list' ? 1 : 2);
  const placed: Node[] = [];
  for (const ring of [0, 1, 2]) {
    const lit = items.filter((i) => ringOf(i.kind) === ring);
    const still = calm.filter((c) => ringOf(c.kind) === ring);
    const pull = (i: Item) => {
      const from = placed.filter((n) => i.from.includes(n.id));
      return from.length ? Math.atan2(from.reduce((s, n) => s + n.y - CY, 0), from.reduce((s, n) => s + n.x - CX, 0)) : -Math.PI / 2;
    };
    if (ring) lit.sort((a, b) => pull(a) - pull(b));
    // Spread the untouched items between the affected ones.
    const mixed: (Item | Calm)[] = [];
    const total = lit.length + still.length;
    for (let i = 0, a = 0, b = 0; i < total; i++) mixed.push(b >= still.length || (a < lit.length && a / lit.length <= b / still.length) ? lit[a++] : still[b++]);
    // Try a few rotations and keep the one with the least overlap and the shortest links.
    let best: Node[] = [], bestCost = Infinity;
    for (let k = 0; k < 48; k++) {
      const nodes = around(total, RINGS[ring], -Math.PI * 0.9 + ((k / 48) * 2 * Math.PI) / (ring ? 1 : total)).map((pos, i): Node => {
        const x = mixed[i];
        return { id: x.id, kind: x.kind, label: x.kind === 'property' ? humanize(x.name) : x.name, item: 'fix' in x ? x : undefined, ring, ...pos };
      });
      const all = [...placed, ...nodes];
      const overlap = nodes.reduce((sum, a, i) => sum + placed.reduce((s, b) => s + clash(a, b), 0) + nodes.slice(i + 1).reduce((s, b) => s + clash(a, b), 0), 0);
      const reach = nodes.reduce((sum, n) => sum + (n.item?.from ?? []).reduce((s, id) => { const f = all.find((x) => x.id === id)!; return s + Math.hypot(f.x - n.x, f.y - n.y); }, 0), 0);
      const edge = nodes.reduce((sum, n) => sum + Math.max(0, width(n.label, ring) / 2 - n.x, n.x + width(n.label, ring) / 2 - W), 0);
      const cost = overlap * 10 + edge * 100 + reach;
      if (cost < bestCost) { best = nodes; bestCost = cost; }
    }
    placed.push(...best);
  }
  return placed;
}

export function Pond({ items, calm, name, photo, onNext }: { items: Item[]; calm: Calm[]; name: string; photo: string | null; onNext: () => void }) {
  const [search, setSearch] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const nodes = layout(items, calm);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lit = (n: Node) => n.item && (!search || n.item.namesIt);
  const found = items.filter((i) => i.namesIt).length;
  const active = open ? byId.get(open) : undefined;

  return (
    <section className="pond" aria-label={`Everything that depends on ${name}`}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {RINGS.map(([rx, ry], i) => <ellipse key={i} className="ring" cx={CX} cy={CY} rx={rx} ry={ry} style={{ animationDelay: `${0.25 + i * 0.9}s` }} />)}
        {[0, 1, 2].map((i) => <ellipse key={`w${i}`} className="wave" cx={CX} cy={CY} rx={RINGS[2][0] * 1.12} ry={RINGS[2][1] * 1.12} style={{ animationDelay: `${i * 0.45}s` }} />)}
        {nodes.filter((n) => n.item && n.ring > 0).flatMap((n) => {
          const from = n.item!.from.map((id) => byId.get(id)).filter((x) => x !== undefined);
          return (from.length ? from : [{ id: 'center', x: CX, y: CY }]).map((s) => (
            <path key={`${s.id}-${n.id}`} className={`link ${lit(n) ? '' : 'dim'}`} pathLength={1} style={{ animationDelay: `${0.5 + n.ring * 0.9}s` }}
              d={`M${s.x} ${s.y} Q${(s.x + n.x) / 2 + (n.y - s.y) * 0.12} ${(s.y + n.y) / 2 - (n.x - s.x) * 0.06} ${n.x} ${n.y}`} />
          ));
        })}
      </svg>
      <div className="stone">{photo ? <img src={photo} alt={name} /> : <span>{name}</span>}</div>
      {nodes.map((n, i) => (
        <button key={n.id} type="button" className={`node ring-${n.ring} ${n.item ? (lit(n) ? 'lit' : 'missed') : 'calm'}`} aria-pressed={open === n.id}
          style={{ left: `${(n.x / W) * 100}%`, top: `${(n.y / H) * 100}%`, animationDelay: `${0.45 + n.ring * 0.9 + (i % 5) * 0.07}s` }}
          onClick={() => setOpen(open === n.id ? null : n.id)}>{n.label}</button>
      ))}
      <div className="pond-bar">
        <div className="pond-count" aria-live="polite">
          {active
            ? <><strong>{active.label}</strong><p>{KIND[active.kind]}. {active.item ? active.item.why : `Still right without ${name}, so it stays.`}{active.item?.sends[0] && <> Next email: “{active.item.sends[0].subject}”</>}</p></>
            : search
              ? <><strong>A search for “{name}” finds {found} of {items.length}.</strong><p>The other {items.length - found} never mention the name.</p></>
              : <><strong>{items.length} places still depend on {name}.</strong><p>{calm.length} others are still right and stay as they are.</p></>}
        </div>
        <button type="button" className="quiet" aria-pressed={search} onClick={() => { setOpen(null); setSearch(!search); }}>{search ? 'Show all of them' : `Try searching for “${name}”`}</button>
        <button type="button" className="primary" onClick={onNext}>Review the fixes</button>
      </div>
    </section>
  );
}
