// Ten worlds of ten levels. Each has its own physics; scenery.js holds the look. No DOM: the bot uses this too.
export const SIZE = 10;
export const PHYS = { g: 1500, drag: 0, grip: 0.06, blast: 70, sway: 0, wind: 0 };
export const WORLDS = [
  { name: 'Sunny Dunes', beast: 'Gobb', pest: 'Grit', note: 'Warm sand and a hungry beast. Feed it.', phys: {} },
  { name: 'Mossy Wood', beast: 'Mulch', pest: 'Thorn', note: 'The mushrooms in here are bouncy.', phys: {}, mushrooms: true },
  { name: 'Soggy Reef', beast: 'Brine', pest: 'Barnacle', note: 'Underwater, so jellies sink slowly and drift.', phys: { g: 950, drag: 1.3, blast: 95 } },
  { name: 'Frosty Peaks', beast: 'Brr', pest: 'Icicle', note: 'Everything is slippery. Piles slide flat.', phys: { grip: 0.004 } },
  { name: 'Popcorn Volcano', beast: 'Scorch', pest: 'Cinder', note: 'Every smoosh goes off with a bang.', phys: { blast: 420 } },
  { name: 'Cheese Moon', beast: 'Luna', pest: 'Meteor', note: 'Low gravity. Jellies float and hop.', phys: { g: 620, blast: 130 } },
  { name: 'Salty Galleon', beast: 'Bosun', pest: 'Bilge', note: 'The ship rolls, and everything rolls with it.', phys: { sway: 520 } },
  { name: 'Ticking Works', beast: 'Cog', pest: 'Rust', note: 'Mind the turning paddles.', phys: {}, bars: true },
  { name: 'Spooky Manor', beast: 'Boo', pest: 'Wart', note: 'Small jellies that touch a portal come out of the other one.', phys: {}, portals: true },
  { name: 'Windy Fair', beast: 'Jester', pest: 'Fizzle', note: 'Gusts blow left, then right. Time your drops.', phys: { wind: 1000 } },
];
