// Two identical ripples on one grid, half a turn apart: what was true, and what is true now.
export const RIPPLE = ['M-5 0A4 4 0 0 1 3 0A2 2 0 0 1 -1 0', 'M5 0A4 4 0 0 1 -3 0A2 2 0 0 1 1 0'];

export function Mark() {
  return <svg className="mark" viewBox="-5.65 -4.65 11.3 9.3" aria-hidden="true">{RIPPLE.map((d) => <path key={d} d={d} />)}</svg>;
}
