// The wall of tiles on the first screen: who the customer is, and what the store would still send them.
type Tile = { kind: 'photo'; src: string; name: string } | { kind: 'mail' | 'list' | 'segment' | 'flow'; title: string; note: string };

const ICONS = {
  mail: 'M4 7l8 6 8-6M4 6h16v12H4z', list: 'M9 7h11M9 12h11M9 17h11M4 7h.01M4 12h.01M4 17h.01',
  segment: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.500a9 9 0 0 1 5.500 5.500H15z', flow: 'M6 4v5a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v5M6 4L3.500 6.500M6 4l2.500 2.500M18 20l-2.500-2.500M18 20l2.500-2.500',
};

const SHELVES: Record<string, [Tile[], Tile[]]> = {
  pawprint: [
    [{ kind: 'photo', src: '/photos/max.jpg', name: 'Max' }, { kind: 'mail', title: 'Max’s birthday is a week away', note: 'Sends January 12' }, { kind: 'list', title: 'Big Dog Club', note: 'Sam is a member' }],
    [{ kind: 'mail', title: 'They take up the whole couch anyway', note: 'Sends January 20' }, { kind: 'photo', src: '/photos/bella.jpg', name: 'Bella' }, { kind: 'flow', title: 'Large breed food refill', note: 'Sam is partway through' }],
  ],
  bikes: [
    [{ kind: 'photo', src: '/photos/road-bike.jpg', name: 'Domane' }, { kind: 'mail', title: 'Those slicks are about done', note: 'Sends January 19' }, { kind: 'list', title: 'Coffee Ride Crew', note: 'Jordan is a member' }],
    [{ kind: 'mail', title: 'Free speed, 25% off', note: 'Sends January 22' }, { kind: 'photo', src: '/photos/bikes.jpg', name: 'Domane and Roscoe' }, { kind: 'segment', title: 'Road riders', note: 'Jordan is in it' }],
  ],
};

export function Shelf({ store }: { store: string }) {
  return (
    <div className="shelf">
      {SHELVES[store].map((column, i) => (
        <div key={i}>{column.map((t) => t.kind === 'photo'
          ? <figure key={t.src}><img src={t.src} alt={t.name} /><figcaption>{t.name}</figcaption></figure>
          : <div key={t.title} className="tile"><svg className={`badge badge-${t.kind}`} viewBox="-6 -6 36 36" aria-hidden="true"><path d={ICONS[t.kind]} /></svg><strong>{t.title}</strong><small>{t.note}</small></div>)}
        </div>
      ))}
    </div>
  );
}
