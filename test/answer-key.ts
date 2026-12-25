// The answer key. It works from the original pet records, never from Ripple's AI reading or its plan.
import { FOOD, type Customer, type Pet } from '../data/customers.ts';

const some = (f: (p: Pet) => boolean) => (pets: Pet[]) => pets.some(f);
const RIGHT_FOR: Record<string, (pets: Pet[]) => boolean> = {
  'Large breed refill 1': some((p) => p.food === FOOD.large), 'Large breed refill 2': some((p) => p.food === FOOD.large),
  'Small breed refill 1': some((p) => p.food === FOOD.small), 'Small breed refill 2': some((p) => p.food === FOOD.small),
  'Cat food refill 1': some((p) => p.type === 'cat'), 'Cat tree launch': some((p) => p.type === 'cat'),
  'Orthopedic bed sale': some((p) => p.size === 'large'), 'Big Dog Club meetup': some((p) => p.size === 'large'),
  'Small dog sweaters': some((p) => p.size === 'small'), 'Two-pet bundle': (pets) => pets.length > 1,
  'Pack picks': (pets) => pets.length > 0, 'Loyalty points': () => true, 'Free shipping': () => true,
};

export function isWrong(message: string, c: Customer, gone: number[], text: string, quizPet?: string): boolean {
  const left = c.pets.filter((_, i) => !gone.includes(i));
  const birthday = /^Birthday, pet (\d)$/.exec(message);
  if (birthday) return gone.includes(Number(birthday[1]) - 1);
  if (message.startsWith('Joint care')) return gone.some((g) => c.pets[g].name === quizPet);
  if (message === 'Pack picks' && gone.some((g) => text.includes(c.pets[g].name))) return true;
  return !RIGHT_FOR[message](left);
}

// Every place in the store that rests on Max.
export const SAMS_PLACES = [
  'pet_1_name', 'pet_1_type', 'pet_1_size', 'pet_1_birthday', 'pet_1_food',
  'pet_names', 'dog_sizes', 'foods', 'pet_count', 'has_senior_pet',
  'Large dog owners', 'Senior pet parents', 'Homes with 2+ pets', 'Big Dog Club',
  'Birthday, first pet', 'Large breed food refill', 'Joint care program',
  'Orthopedic bed sale', 'Big Dog Club meetup', 'Two-pet bundle', 'Pack picks',
];
