// What the seed script creates in Klaviyo: templates, segments, flows and draft campaigns.

type Ids = { metric: Record<string, string>; list: Record<string, string>; segment: Record<string, string>; template: Record<string, string> };

export const LISTS = ['Pawprint Newsletter', 'Big Dog Club'];
export const METRICS = ['Pawprint Order', 'Joint Care Quiz'];

const name = (slot: number) => `{{ person|lookup:'pet_${slot}_name' }}`;

export const EMAILS: Record<string, { subject: string; heading: string; body: string; button: string }> = {
  'Birthday, pet 1': { subject: `${name(1)}'s birthday is a week away`, heading: `Someone's turning a year older`, body: `${name(1)} deserves a party. Pick out a cake, a toy and a party hat, and we'll have it there in time.`, button: 'Plan the party' },
  'Birthday, pet 2': { subject: `${name(2)}'s birthday is a week away`, heading: `Someone's turning a year older`, body: `${name(2)} deserves a party. Pick out a cake, a toy and a party hat, and we'll have it there in time.`, button: 'Plan the party' },
  'Birthday, pet 3': { subject: `${name(3)}'s birthday is a week away`, heading: `Someone's turning a year older`, body: `${name(3)} deserves a party. Pick out a cake, a toy and a party hat, and we'll have it there in time.`, button: 'Plan the party' },
  'Large breed refill 1': { subject: 'Running low on the big bag?', heading: 'Time for another 40 lb bag', body: 'Your last bag of Large Breed Kibble should be nearly empty. Reorder today and it ships tomorrow.', button: 'Reorder' },
  'Large breed refill 2': { subject: 'That bowl must be empty by now', heading: 'Still need a refill?', body: 'It has been two months since your last bag of Large Breed Kibble. Here is 10% off the next one.', button: 'Reorder and save' },
  'Small breed refill 1': { subject: 'Little bites, running low?', heading: 'Time for another bag', body: 'Your last bag of Small Breed Kibble should be nearly empty. Reorder today and it ships tomorrow.', button: 'Reorder' },
  'Small breed refill 2': { subject: 'Your small breed refill is waiting', heading: 'Still need a refill?', body: 'It has been two months since your last bag of Small Breed Kibble. Here is 10% off the next one.', button: 'Reorder and save' },
  'Cat food refill 1': { subject: 'Your cat may have opinions about this', heading: 'Time for another bag', body: 'Your last bag of Indoor Cat Food should be nearly empty. Reorder today and it ships tomorrow.', button: 'Reorder' },
  'Joint care 1': { subject: `A gentler walk for {{ event|lookup:'Pet Name' }}`, heading: 'Shorter walks, happier hips', body: `You told us {{ event|lookup:'Pet Name' }} is slowing down. Here are five easy stretches to try this week.`, button: 'See the stretches' },
  'Joint care 2': { subject: `How is {{ event|lookup:'Pet Name' }} getting on?`, heading: 'One month in', body: `Most dogs move more easily by now. Tell us how {{ event|lookup:'Pet Name' }} is doing and we will adjust the plan.`, button: 'Update the plan' },
  'Orthopedic bed sale': { subject: 'They take up the whole couch anyway', heading: '30% off XL orthopedic beds', body: 'Extra-deep foam, made for dogs over 60 lb. This week only.', button: 'Shop XL beds' },
  'Small dog sweaters': { subject: 'Tiny sweaters are back', heading: 'Sizes XXS to S', body: 'Our small dog knits sold out in two days last winter. They are back in four colors.', button: 'Shop sweaters' },
  'Big Dog Club meetup': { subject: 'Saturday: the big dog meetup', heading: 'Bring your giant', body: 'Off-leash hour at Riverside Park for club members and their dogs. Coffee for you, water bowls for them.', button: 'Save a spot' },
  'Cat tree launch': { subject: 'A taller place to judge you from', heading: 'Meet the new cat tree', body: 'Six feet of perches, made for indoor cats.', button: 'See the cat tree' },
  'Two-pet bundle': { subject: 'Two pets, one discount', heading: 'Bundles for busy homes', body: 'Homes with more than one pet save 15% when they buy two of anything this week.', button: 'Build a bundle' },
  'Pack picks': { subject: `Spring picks for {{ person|lookup:'pet_names'|join:' and ' }}`, heading: 'Fresh for spring', body: `We picked a few new things for {{ person|lookup:'pet_names'|join:' and ' }}.`, button: 'See the picks' },
  'Loyalty points': { subject: 'Your points are about to double', heading: 'Double points weekend', body: 'Every order this weekend earns twice the points.', button: 'Shop now' },
  'Free shipping': { subject: 'Free shipping, no minimum', heading: 'Ships free until Sunday', body: 'Any order, any size.', button: 'Shop now' },
};

export function html(e: (typeof EMAILS)[string]) {
  return `<!DOCTYPE html><html><body style="margin:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#23201b"><table role="presentation" width="100%"><tr><td align="center" style="padding:32px"><table role="presentation" width="560" style="background:#fff;border-radius:16px"><tr><td style="padding:40px"><p style="margin:0 0 28px;font-weight:700">Pawprint</p><h1 style="margin:0 0 12px;font-size:30px">${e.heading}</h1><p style="margin:0 0 28px;font-size:17px;line-height:1.55">${e.body}</p><p><a href="https://pawprint-demo.com" style="background:#23201b;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none">${e.button}</a></p><p style="margin:32px 0 0;font-size:12px;color:#8a857b">{% unsubscribe %}</p></td></tr></table></td></tr></table></body></html>`;
}

const prop = (property: string, filter: object) => ({ type: 'profile-property', property: `properties['${property}']`, filter });
const where = (...conditions: object[]) => ({ condition_groups: conditions.map((c) => ({ conditions: [c] })) });
const has = (value: string) => ({ type: 'list', operator: 'contains', value });

export const SEGMENTS: Record<string, object> = {
  'Large dog owners': where(prop('dog_sizes', has('large'))),
  'Small dog owners': where(prop('dog_sizes', has('small'))),
  'Cat owners': where(prop('pet_types', has('cat'))),
  'Senior pet parents': where(prop('has_senior_pet', { type: 'boolean', operator: 'equals', value: true })),
  'Homes with 2+ pets': where(prop('pet_count', { type: 'numeric', operator: 'greater-than', value: 1 })),
};

const flow = (triggers: object[], steps: (number | string)[], ids: Ids) => ({
  triggers,
  entry_action_id: 'a0',
  actions: steps.map((s, i) => ({
    temporary_id: `a${i}`,
    links: { next: i + 1 < steps.length ? `a${i + 1}` : null },
    ...(s === 'on the date' ? { type: 'target-date', data: { timezone: 'US/Eastern', target_time: '10:00:00' } } : typeof s === 'number'
      ? { type: 'time-delay', data: { unit: 'days', value: s, timezone: 'profile' } }
      : { type: 'send-email', data: { status: 'draft', message: { name: s, subject_line: EMAILS[s].subject, preview_text: '', from_email: 'hello@pawprint-demo.com', reply_to_email: 'hello@pawprint-demo.com', from_label: 'Pawprint', template_id: ids.template[s], smart_sending_enabled: false } } }),
  })),
});
const birthday = (slot: number) => [{ type: 'date', date_field_type: 'profile-property', date_profile_property: `pet_${slot}_birthday`, timedelta_unit_before_date: 'days', timedelta_value_before_date: 7, recurrence_frequency: 'annually', timezone: 'US/Eastern', trigger_time: '10:00:00' }];
const ordered = (item: string, id: string) => [{ type: 'metric', id, trigger_filter: where({ type: 'metric-property', metric_id: id, field: 'Item', filter: { type: 'string', operator: 'equals', value: item } }) }];

export const FLOWS: Record<string, (ids: Ids) => object> = {
  'Birthday, first pet': (x) => flow(birthday(1), ['on the date', 'Birthday, pet 1'], x),
  'Birthday, second pet': (x) => flow(birthday(2), ['on the date', 'Birthday, pet 2'], x),
  'Birthday, third pet': (x) => flow(birthday(3), ['on the date', 'Birthday, pet 3'], x),
  'Large breed food refill': (x) => flow(ordered('Large Breed Kibble', x.metric['Pawprint Order']), [30, 'Large breed refill 1', 30, 'Large breed refill 2'], x),
  'Small breed food refill': (x) => flow(ordered('Small Breed Kibble', x.metric['Pawprint Order']), [30, 'Small breed refill 1', 30, 'Small breed refill 2'], x),
  'Cat food refill': (x) => flow(ordered('Indoor Cat Food', x.metric['Pawprint Order']), [45, 'Cat food refill 1'], x),
  'Joint care program': (x) => flow([{ type: 'metric', id: x.metric['Joint Care Quiz'] }], [30, 'Joint care 1', 30, 'Joint care 2'], x),
};

export const CAMPAIGNS: { email: string; date: string; to: ['segment' | 'list', string] }[] = [
  { email: 'Orthopedic bed sale', date: '2027-01-20', to: ['segment', 'Large dog owners'] },
  { email: 'Small dog sweaters', date: '2027-01-28', to: ['segment', 'Small dog owners'] },
  { email: 'Big Dog Club meetup', date: '2027-02-04', to: ['list', 'Big Dog Club'] },
  { email: 'Loyalty points', date: '2027-02-12', to: ['list', 'Pawprint Newsletter'] },
  { email: 'Cat tree launch', date: '2027-02-18', to: ['segment', 'Cat owners'] },
  { email: 'Two-pet bundle', date: '2027-02-24', to: ['segment', 'Homes with 2+ pets'] },
  { email: 'Pack picks', date: '2027-03-15', to: ['list', 'Pawprint Newsletter'] },
  { email: 'Free shipping', date: '2027-03-26', to: ['list', 'Pawprint Newsletter'] },
];
