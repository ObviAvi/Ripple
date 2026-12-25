'use client';
import { useEffect, useState } from 'react';
import examples from '../data/examples.json';
import accuracy from '../data/accuracy.json';
import type { Plan } from '../lib/plan';
import type { Understanding } from '../lib/types';
import { Mark } from './logo';
import { humanize, Pond, type Calm } from './pond';
import { Shelf } from './shelf';
import { Timeline } from './timeline';

type StoreId = 'pawprint' | 'bikes';
type Result = { understanding: Understanding; plan: Plan | null; untouched: Calm[]; live: boolean; today: string; profileId: string };
const STORES = {
  pawprint: { label: 'Pawprint, a pet store', first: 'Sam', last: 'Rivera', things: 'Max and Bella', photos: { Max: '/photos/max.jpg', Bella: '/photos/bella.jpg' } as Record<string, string> },
  bikes: { label: 'Gearhouse, a bike shop', first: 'Jordan', last: 'Lee', things: 'a Domane road bike and a Roscoe mountain bike', photos: { Domane: '/photos/road-bike.jpg' } as Record<string, string> },
};
const STEPS = ['Message', 'Map', 'Review', 'Next 90 days'];
const value = (v: unknown) => (v == null ? 'removed' : Array.isArray(v) ? v.join(', ') : v === true ? 'yes' : v === false ? 'no' : String(v));

async function post(path: string, body: object) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}

export default function Page() {
  const [storeId, setStoreId] = useState<StoreId>('pawprint');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [step, setStep] = useState(0);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { scrollTo(0, 0); }, [step]);
  const store = STORES[storeId];
  const plan = result?.plan;
  const name = plan?.gone.join(' and ') ?? '';

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const reset = (id = storeId) => { setStoreId(id); setMessage(''); setResult(null); setStep(0); setApproved(false); setError(''); };
  const read = () => run(async () => {
    setResult(null); setApproved(false);
    setResult(await post('/api/understand', { storeId, message }));
  });
  const approve = () => run(async () => {
    await post('/api/apply', { storeId, goneSlots: result!.understanding.goneSlots, summary: result!.understanding.summary });
    setApproved(true); setStep(3);
  });
  const undo = () => run(async () => { await post('/api/undo', { storeId, plan }); reset(); });

  return (
    <main className={`step-${step}`}>
      <nav>
        <button type="button" className="logo" onClick={() => reset()} aria-label="Ripple, start over"><Mark />Ripple</button>
        <ol>{STEPS.map((s, i) => <li key={s}><button type="button" disabled={!plan || (i === 3 && !approved)} aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}>{s}</button></li>)}</ol>
        <label className="switch"><span className="sr">Store</span><select value={storeId} onChange={(e) => reset(e.target.value as StoreId)}>{Object.entries(STORES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}</select></label>
      </nav>

      {step === 0 && (
        <section className="hello">
          <form onSubmit={(e) => { e.preventDefault(); read(); }}>
            <h1>What did {store.first} tell you?</h1>
            <p className="lead">{store.first} {store.last} has {store.things} on file. When that stops being true, Ripple finds everything in Klaviyo that still depends on it.</p>
            <textarea aria-label={`${store.first}'s message`} rows={2} value={message} placeholder="Paste the customer’s message" onChange={(e) => { setMessage(e.target.value); setResult(null); }} />
            {!result && <div className="examples">{examples[storeId].map((x) => <button type="button" key={x} onClick={() => { setMessage(x); setResult(null); }}>{x}</button>)}</div>}
            {!result && <button className="primary" disabled={busy || !message.trim()}>{busy ? 'Reading…' : 'Read the message'}</button>}
            {result && plan && (
              <div className="answer">
                <h2>{result.understanding.summary}</h2>
                <p>{plan.kept.length ? `${plan.kept.join(' and ')} ${plan.kept.length > 1 ? 'stay' : 'stays'} on file. ` : ''}Only that sentence is saved. {store.first}’s message and the reason are not.</p>
                <button type="button" className="primary" onClick={() => setStep(1)}>See what depends on {name}</button>
              </div>
            )}
            {result && !plan && (
              <div className="answer">
                <h2>{result.understanding.status === 'unclear' ? 'Ask first. Nothing changes yet.' : 'Nothing to change.'}</h2>
                <p>{result.understanding.question ? `You could reply: “${result.understanding.question}”` : result.understanding.summary}</p>
              </div>
            )}
          </form>
          <Shelf store={storeId} />
        </section>
      )}

      {step === 1 && plan && <Pond items={plan.items} calm={result!.untouched} name={name} photo={store.photos[name] ?? null} onNext={() => setStep(2)} />}

      {step === 2 && plan && (
        <section className="review">
          <header>
            <h1>{1 + Number(plan.leaveLists.length > 0) + Number(plan.pause.length > 0)} {plan.leaveLists.length || plan.pause.length ? 'changes fix' : 'change fixes'} all {plan.items.length} places</h1>
            {!approved && <button type="button" className="primary" disabled={busy} onClick={approve}>{busy ? 'Updating…' : result!.live ? 'Approve and update Klaviyo' : 'Approve'}</button>}
            {!approved && !result!.live && <p className="note">Sample data. This won’t change a Klaviyo account.</p>}
          </header>
          <div className="fixes">
            <article>
              <h2>Update {store.first}’s profile</h2>
              <table><tbody>{plan.changes.map((c) => <tr key={c.property}><th scope="row">{humanize(c.property)}</th><td><s>{value(c.before)}</s></td><td>{value(c.after)}</td></tr>)}</tbody></table>
            </article>
            <div>
              {plan.leaveLists.length > 0 && <article><h2>Leave a list</h2>{plan.items.filter((i) => i.kind === 'list').map((i) => <p key={i.id}><b>{i.name}</b>{i.why}</p>)}<p className="reason">Lists never update themselves.</p></article>}
              {plan.pause.length > 0 && <article><h2>Pause {plan.pause.length === 1 ? 'one flow' : `${plan.pause.length} flows`} for {store.first} only</h2>{plan.items.filter((i) => i.fix === 'pause').map((i) => <p key={i.id}><b>{i.name}</b>{i.why}</p>)}<p className="reason">{store.first} is already partway through, so a new profile alone wouldn’t stop these. Ripple adds a check to each email.</p></article>}
              {plan.warnings.map((w) => <article key={w} className="warn"><p>{w}</p></article>)}
            </div>
            <article className="self">
              <h2>These then fix themselves</h2>
              <ul>{plan.items.filter((i) => i.kind !== 'property' && i.kind !== 'list' && i.fix !== 'pause').map((i) => <li key={i.id}>{i.name}</li>)}</ul>
            </article>
          </div>
        </section>
      )}

      {step === 3 && plan && (
        <section className="after">
          <header>
            <h1>{plan.after.some((s) => s.outdated) ? 'Some emails need another look' : `Nothing about ${name}. ${plan.kept.length ? `Everything for ${plan.kept.join(' and ')}.` : ''}`}</h1>
            <p className="note">{result!.live ? 'Updated in Klaviyo.' : 'Sample data, so no account was changed.'} <button type="button" className="text" disabled={busy} onClick={undo}>{busy ? 'Undoing…' : 'Undo'}</button></p>
          </header>
          <Timeline before={plan.before} after={plan.after} today={result!.today} name={name} first={store.first} />
          {storeId === 'pawprint' && (
            <div className="proof">
              <h2>Tested on {accuracy.customers} sample customers</h2>
              <table>
                <thead><tr><td /><th scope="col">Wrong emails still sent, of {accuracy.wrongBefore}</th><th scope="col">Good emails lost, of {accuracy.rightBefore}</th></tr></thead>
                <tbody>{Object.entries(accuracy.approaches).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v.stillSent}</td><td>{v.lost}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}
