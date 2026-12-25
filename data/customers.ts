// Made-up customers for the made-up store Pawprint. Seeded random, so every run is identical.

export type Pet = { name: string; type: 'dog' | 'cat'; size?: 'large' | 'small'; birthday: string; food: string };
export type Order = { item: string; time: string };
export type Customer = {
  id: string; first: string; last: string; email: string;
  pets: Pet[]; orders: Order[]; quiz: { pet: string; time: string }[]; bigDogClub: boolean;
};

export const STORE_TODAY = '2027-01-04';

export const FOOD = { large: 'Large Breed Kibble', small: 'Small Breed Kibble', cat: 'Indoor Cat Food' };

const SAM: Customer = {
  id: 'sam', first: 'Sam', last: 'Rivera', email: 'sam.rivera@pawprint-demo.com',
  pets: [
    { name: 'Max', type: 'dog', size: 'large', birthday: '2017-01-19', food: FOOD.large },
    { name: 'Bella', type: 'dog', size: 'small', birthday: '2021-03-08', food: FOOD.small },
  ],
  orders: [{ item: FOOD.large, time: '2026-12-12' }, { item: FOOD.small, time: '2026-12-18' }],
  quiz: [{ pet: 'Max', time: '2026-12-15' }],
  bigDogClub: true,
};

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = 'Ava Noah Mia Leo Zoe Eli Ivy Owen Nora Jude Ruby Theo Lena Omar Priya Kai Tess Ravi Anya Cole Maya Finn Jada Hugo Iris Dev Clara Nico Elsa Amir Joan Reid Vera Luis Dana Seth Kira Paul Gia Ben Lola Ian Faye Marc Rosa Tate Uma Wes Yuki Abe Beth Cruz Dora Evan Hana Jay Kate Liam Nell'.split(' ');
const LAST = 'Adler Brooks Chen Diaz Ellis Ford Grant Hayes Ito Jones Khan Lopez Moore Nash Ortiz Park Quinn Reyes Shah Tran'.split(' ');
const PETS = 'Luna Milo Daisy Rocky Coco Bear Willow Duke Rosie Tucker Olive Zeus Penny Murphy Hazel Gus Pepper Louie Maple Ollie Biscuit Finnegan Nala Archie Juniper Moose Poppy Scout Ziggy Clover'.split(' ');

export function customers(): Customer[] {
  const r = rng(7);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const day = (from: string, spread: number) =>
    new Date(Date.parse(from) + Math.floor(r() * spread) * 864e5).toISOString().slice(0, 10);

  const rest = FIRST.map((first, i): Customer => {
    const last = LAST[(i * 7) % LAST.length];
    const names = [...PETS].sort(() => r() - 0.5);
    const count = i % 5 === 0 ? 1 : i % 4 === 0 ? 3 : 2;
    const pets = Array.from({ length: count }, (_, n): Pet => {
      const kind = pick(['large', 'large', 'small', 'small', 'cat'] as const);
      return {
        name: names[n], type: kind === 'cat' ? 'cat' : 'dog', ...(kind === 'cat' ? {} : { size: kind }),
        birthday: `${2013 + Math.floor(r() * 12)}-${day('2020-01-01', 365).slice(5)}`, food: FOOD[kind],
      };
    });
    return {
      id: `c${i + 1}`, first, last, email: `${first}.${last}@pawprint-demo.com`.toLowerCase(), pets,
      orders: [...new Set(pets.map((p) => p.food))].map((item) => ({ item, time: day('2026-11-25', 26) })),
      quiz: pets.filter((p) => p.size === 'large' && isSenior(p.birthday)).map((p) => ({ pet: p.name, time: day('2026-12-01', 20) })),
      bigDogClub: pets.some((p) => p.size === 'large') && r() < 0.6,
    };
  });
  return [SAM, ...rest];
}

export function isSenior(birthday: string) {
  return Date.parse(STORE_TODAY) - Date.parse(birthday) >= 8 * 365.25 * 864e5;
}

// The flat properties a store would actually keep on a Klaviyo profile.
export function properties(c: Customer): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  c.pets.forEach((pet, i) => {
    for (const [k, v] of Object.entries(pet)) p[`pet_${i + 1}_${k}`] = v;
  });
  p.pet_names = c.pets.map((x) => x.name);
  const sizes = [...new Set(c.pets.flatMap((x) => x.size ?? []))];
  if (sizes.length) p.dog_sizes = sizes;
  p.pet_types = [...new Set(c.pets.map((x) => x.type))];
  p.foods = [...new Set(c.pets.map((x) => x.food))];
  p.pet_count = c.pets.length;
  p.has_senior_pet = c.pets.some((x) => isSenior(x.birthday));
  p.loyalty_tier = c.id === 'sam' ? 'Gold' : ['Bronze', 'Silver', 'Gold'][c.id.length % 3];
  return p;
}
