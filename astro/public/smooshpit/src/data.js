// The economy. Every price, reward and timer in the game is in this file.
export const CUR = '€';
export const money = n => CUR + n.toFixed(2);

export const LIVES = { max: 5, minutes: 25, refill: 900 };
export const CONTINUE = { drops: 5, coins: 900, adDrops: 3 };
export const WIN = { base: 40, star: 15, perDrop: 4, firstTryBonus: 25 };
export const STREAK = [0, 1, 2, 3];           // extra drops at a win streak of 0, 1, 2, 3+
export const MERCY = { after: 2, per: 2, max: 6 };   // extra drops from the third failed try on

export const TOOLS = {
  pop: { name: 'Pop', text: 'Remove any one jelly.', coins: 400, level: 4 },
  grow: { name: 'Grow', text: 'Make any jelly one size bigger.', coins: 700, level: 7 },
  shake: { name: 'Shake', text: 'Rattle the whole pit.', coins: 300, level: 9 },
};

export const PACKS = [
  { id: 'coins1', name: 'Handful', coins: 1000, price: 1.99 },
  { id: 'coins2', name: 'Bucket', coins: 2700, price: 4.99 },
  { id: 'coins3', name: 'Bathtub', coins: 5800, price: 9.99 },
  { id: 'coins4', name: 'Swimming pool', coins: 12500, price: 19.99 },
  { id: 'coins5', name: 'Lake', coins: 34000, price: 49.99 },
];
export const RATE = PACKS[0].price / PACKS[0].coins;
export const worth = coins => money(coins * RATE);
export const extra = (coins, price) => Math.round((coins * RATE / price - 1) * 100);

export const STARTER = { id: 'starter', name: 'Starter pack', price: 2.99, coins: 2500, tools: { pop: 3, grow: 3, shake: 3 }, noads: true, level: 6, hours: 48 };
export const NOADS = { id: 'noads', name: 'No ad breaks', price: 4.99 };
export const PIGGY = { id: 'piggy', name: 'Piggy bank', price: 3.99, perWin: 80, min: 2400, max: 4000, level: 8 };
export const PASS = { id: 'pass', name: 'Season pass', price: 6.99, step: 5, level: 5 };
export const ADS = { fromLevel: 10, every: 3, freeCoins: 60, freePerDay: 3 };

// Gifts on the map: halfway through each world and at its beast.
export const MILES = n => n % 10 ? { coins: 80, shake: 1 } : { coins: 250, pop: 1, grow: 1, shake: 1 };
export const REPLAY = 15;                      // coins per new star when replaying a level

export const DAILY = [{ coins: 50 }, { pop: 1 }, { coins: 80 }, { shake: 1 }, { coins: 120 }, { grow: 1 }, { coins: 300, pop: 1 }];

// 20 steps. free: everyone, paid: pass holders.
export const SEASON = Array.from({ length: 20 }, (_, i) => ({
  free: [{ coins: 40 }, { shake: 1 }, { coins: 60 }, { pop: 1 }][i % 4],
  paid: i === 19 ? { skin: 'royal' } : [{ coins: 200 }, { pop: 2 }, { coins: 250 }, { grow: 1 }, { shake: 2 }][i % 5],
}));

export const SKINS = [
  { id: 'classic', name: 'Classic', coins: 0 },
  { id: 'cyclops', name: 'Cyclops', coins: 2000 },
  { id: 'candy', name: 'Candy stripe', coins: 3500 },
  { id: 'space', name: 'Tiny planets', coins: 5000 },
  { id: 'royal', name: 'Royal court', coins: 9000 },
];

// [name, map icon, hint]
export const MODES = {
  make: ['Smoosh up', '', 'Smoosh your way up to what is shown.'],
  wild: ['Star power', 'star', 'Star jellies smoosh with any jelly they touch.'],
  score: ['Point hunt', 'target', 'Several smooshes from one drop make a combo, and combos multiply points.'],
  free: ['Rescue', 'lock', 'Smoosh right next to a shell to open it.'],
  rock: ['Rock breaker', 'rock', 'Smoosh right next to a rock to smash it. Bombs work too.'],
  egg: ['Egg run', 'egg', 'Smoosh away what is underneath. Eggs are safe on the floor.'],
  rush: ['Rush', 'clock', 'As many drops as you like, but the clock is ticking. It starts with your first drop.'],
  mix: ['Big mix', 'bomb', 'Stars smoosh with any jelly. Bombs clear rocks and small jellies.'],
  duo: ['Double job', 'two', ''],
  boss: ['Pest fight', 'pest', 'Smoosh right next to it to hurt it. Bigger smooshes and bombs hurt more.'],
};

export const NAMES = ['Pip', 'Nub', 'Bibble', 'Moss', 'Glug', 'Blub', 'Grump', 'Chonk', 'Brute', 'King Smoosh'];
