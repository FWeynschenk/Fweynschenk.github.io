// Six worlds of ten levels. Each has its own physics; scenery.js holds the look. No DOM: the bot uses this too.
export const SIZE = 10;
export const PHYS = { g: 1500, drag: 0, grip: 0.06, blast: 70 };
export const WORLDS = [
  { name: 'Sunny Dunes', beast: 'Gobb', note: 'Warm sand and a hungry beast. Feed it.', phys: {} },
  { name: 'Mossy Wood', beast: 'Mulch', note: 'The mushrooms in here are bouncy.', phys: {}, mushrooms: true },
  { name: 'Soggy Reef', beast: 'Brine', note: 'Underwater, so jellies sink slowly and drift.', phys: { g: 950, drag: 1.3, blast: 95 } },
  { name: 'Frosty Peaks', beast: 'Brr', note: 'Everything is slippery. Piles slide flat.', phys: { grip: 0.004 } },
  { name: 'Popcorn Volcano', beast: 'Scorch', note: 'Every smoosh goes off with a bang.', phys: { blast: 420 } },
  { name: 'Cheese Moon', beast: 'Luna', note: 'Low gravity. Jellies float and hop.', phys: { g: 620, blast: 130 } },
];
