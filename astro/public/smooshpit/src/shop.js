import * as D from './data.js';
import { S, save, give, claim, claimable, steps, dayKey, seasonEnd, starterOn, piggyOn, wipe } from './save.js';
import { buy, video, bind, track, LIVE } from './money.js';
import { open, ico, face, toast, span, num } from './ui.js';
import { sfx } from './audio.js';

export const loot = r => Object.entries(r).map(([k, v]) => k === 'coins' ? `${num(v)} ${ico('coin')}` : k === 'skin' ? `${D.SKINS.find(s => s.id === v).name} skin` : `${v} ${ico(k)}`).join(' ');
const row = (pic, name, text, btn) => `<div class="row">${pic}<div><b>${name}</b><span>${text}</span></div>${btn}</div>`;
const pay = (r, label, cls = '') => `<button class="go ${cls}" data-r="${r}">${label}</button>`;
const got = s => { sfx.coin(); toast(s); };

bind({
  note: (t, s) => open(t, `<p>${s}</p><button class="go" data-r="ok">OK</button>`),
  // Price on the button, same-size way out, nothing pre-selected.
  checkout: item => open(item.name, `
    <div class="sum total"><span>You pay once</span><span>${D.money(item.price)}</span></div>
    ${item.note ? `<p>${item.note}</p>` : ''}
    ${LIVE ? '' : '<p class="test">Test mode. No payment provider is connected, so no money is charged.</p>'}
    <button class="go" data-r="yes">Buy for ${D.money(item.price)}</button><button class="go plain" data-r="">Not now</button>`, { close: false }).then(r => r === 'yes'),
  video: kind => {
    const reward = kind !== 'break'; let full = false;
    return open(reward ? 'Video for a reward' : 'Ad break', `<div class="ad"><p>Your ad network plays here</p><b>5</b></div><button class="go plain" data-r="${reward ? 'skip' : 'done'}" ${reward ? '' : 'disabled'}>${reward ? 'Skip, no reward' : 'Continue'}</button>${reward ? '' : `<p class="note mid">Ad breaks stop for good with ${D.NOADS.name}, ${D.money(D.NOADS.price)} in the shop.</p>`}`, {
      close: false, setup(d, end) { let n = 5; const b = d.querySelector('.ad b'), g = d.querySelector('.go'); d.timer = setInterval(() => { if (--n > 0) { b.textContent = n; return; } clearInterval(d.timer); full = true; b.textContent = 'Done'; g.disabled = false; g.textContent = reward ? 'Take the reward' : 'Continue'; g.dataset.r = 'done'; }, 1000); },
    }).then(() => full);
  },
});

export const buyPack = p => buy({ ...p, name: `${num(p.coins)} coins` }, () => { give({ coins: p.coins }); got(`${num(p.coins)} coins added`); });
const buyStarter = () => buy({ ...D.STARTER, note: `${num(D.STARTER.coins)} coins, 3 of each booster, and no ad breaks.` }, () => { give({ coins: D.STARTER.coins, ...D.STARTER.tools }); S.noads = S.starterDone = true; got('Starter pack added'); });

// Spend coins, or offer the smallest pack that covers the gap.
export async function spend(cost, what) {
  while (S.coins < cost) {
    const gap = cost - S.coins, p = D.PACKS.find(p => p.coins >= gap);
    track('short', { what, gap });
    const r = await open('Not enough coins', `<p>${what} costs ${num(cost)} coins. You have ${num(S.coins)}.</p>${row(ico('coin'), `${num(p.coins)} coins`, 'The smallest pack that covers it', pay('buy', D.money(p.price)))}<button class="go plain" data-r="">Not now</button>`);
    if (r !== 'buy' || !await buyPack(p)) return false;
  }
  S.coins -= cost; save(); track('spend', { what, cost });
  return true;
}

export async function shop() {
  track('shop_open');
  let top = 0, still = false;
  for (;;) {
    const st = D.STARTER, today = S.free.day === dayKey() ? S.free.n : 0, freeLeft = D.ADS.freePerDay - today;
    const r = await open('Shop', `
      ${starterOn() ? row(ico('gift'), st.name, `${num(st.coins)} coins, 3 of each booster, no ad breaks. One per player, gone in ${span(S.starterEnds - Date.now())}.`, pay('starter', D.money(st.price))) : ''}
      ${row(ico('video'), `${D.ADS.freeCoins} free coins`, freeLeft ? `Watch a video. ${freeLeft} left today.` : 'Back tomorrow.', freeLeft ? pay('free', 'Watch', 'alt') : '')}
      <h3>Coins</h3>
      ${D.PACKS.map(p => { const e = D.extra(p.coins, p.price); return row(ico('coin'), num(p.coins), `${p.name}${e ? `, ${e}% extra` : ''}`, pay(p.id, D.money(p.price))); }).join('')}
      <h3>Once and done</h3>
      ${S.season.paid ? '' : row(ico('flag'), D.PASS.name, `Until ${new Date(seasonEnd() - 1).toLocaleDateString('en', { day: 'numeric', month: 'long' })}. Does not renew.`, pay('pass', D.money(D.PASS.price)))}
      ${S.noads ? row(ico('noad'), D.NOADS.name, 'You own this.', '') : row(ico('noad'), D.NOADS.name, 'For good. Reward videos stay available.', pay('noads', D.money(D.NOADS.price)))}
      <h3>Boosters</h3>
      ${Object.entries(D.TOOLS).map(([k, t]) => row(ico(k), t.name, `${t.text} You have ${S.tools[k]}.`, pay('t-' + k, `${t.coins} ${ico('coin')}`, 'alt'))).join('')}
      <p class="note">${num(D.PACKS[0].coins)} coins cost ${D.money(D.PACKS[0].price)} in the smallest pack, so a ${D.TOOLS.pop.coins} coin booster is about ${D.worth(D.TOOLS.pop.coins)}. Extra is measured against that pack.</p>`, { still, top });
    top = open.top; still = true;
    if (!r) return;
    if (r === 'starter') await buyStarter();
    else if (r === 'free') { if (await video('coins')) { S.free = { day: dayKey(), n: today + 1 }; give({ coins: D.ADS.freeCoins }); got(`${D.ADS.freeCoins} coins added`); } }
    else if (r === 'pass') await buyPass();
    else if (r === 'noads') await buy(D.NOADS, () => { S.noads = true; got('Ad breaks are off'); });
    else if (r.startsWith('t-')) await buyTool(r.slice(2));
    else await buyPack(D.PACKS.find(p => p.id === r));
    save();
  }
}
export async function buyTool(k) { const t = D.TOOLS[k]; if (!await spend(t.coins, t.name)) return false; S.tools[k]++; save(); got(`${t.name} added`); return true; }
export const offerTool = async k => { const t = D.TOOLS[k]; return await open(t.name, `<p>${t.text}</p><button class="go" data-r="y">Get one for ${t.coins} ${ico('coin')}<small>about ${D.worth(t.coins)}</small></button><button class="go plain" data-r="">Not now</button>`) ? buyTool(k) : false; };

const buyPass = () => buy({ ...D.PASS, note: `Opens the second reward on all ${D.SEASON.length} steps. The season ends in ${span(seasonEnd() - Date.now())}. It does not renew.` }, () => { S.season.paid = true; got('Season pass is on'); });

export async function season() {
  let still = false, top = 0;
  for (;;) {
    const n = steps(), c = claimable(), has = (i, s) => c.some(([a, b]) => a === i && b === s), wait = D.SEASON.slice(0, n).length;
    const cell = (i, s) => { const own = s === 'free' || S.season.paid; return has(i, s) ? `<button data-r="${i}-${s}">Take ${loot(D.SEASON[i][s])}</button>` : `<div class="${i < n && own ? 'got' : own ? '' : 'shut'}"><span>${own ? '' : ico('lock') + ' '}${loot(D.SEASON[i][s])}</span></div>`; };
    const r = await open('Season', `
      <p>Each star you win is a step closer. Ends in ${span(seasonEnd() - Date.now())}. Rewards you have earned are paid out even if you forget them.</p>
      <div class="sum"><b>Step ${n} of ${D.SEASON.length}</b><span>${n < D.SEASON.length ? `${S.season.goo % D.PASS.step} of ${D.PASS.step} stars` : 'Finished'}</span></div>
      <div class="meter"><i style="width:${n < D.SEASON.length ? S.season.goo % D.PASS.step / D.PASS.step * 100 : 100}%"></i></div>
      ${S.season.paid ? '' : `<button class="go" data-r="pass">Get the pass, ${D.money(D.PASS.price)}</button>${wait ? `<p class="note mid">${wait} pass reward${wait > 1 ? 's' : ''} from steps you already finished would open right away.</p>` : ''}`}
      <div class="step"><b></b><b>Free</b><b>Pass</b></div>
      ${D.SEASON.map((_, i) => `<div class="step"><b>${i + 1}</b>${cell(i, 'free')}${cell(i, 'paid')}</div>`).join('')}`, { still, top });
    top = open.top; still = true;
    if (!r) return;
    if (r === 'pass') await buyPass(); else { const [i, s] = r.split('-'); claim(+i, s); got('Reward taken'); }
    save();
  }
}

export async function daily() {
  const can = S.daily.day !== dayKey(), at = S.daily.n % 7, done = can ? at : (at || 7);
  const r = await open('Daily gift', `<p>${can ? `Day ${at + 1} is ready.` : 'Come back tomorrow for the next one.'} Miss a day and you carry on where you left off.</p>
    <div class="days">${D.DAILY.map((g, i) => `<div class="${i < done ? 'got' : can && i === at ? 'now' : ''}">Day ${i + 1}<br>${loot(g)}</div>`).join('')}</div>
    ${can ? '<button class="go" data-r="y">Take it</button>' : ''}`);
  if (r) { give(D.DAILY[at]); S.daily = { day: dayKey(), n: S.daily.n + 1 }; save(); got('Gift taken'); track('daily', { day: at + 1 }); }
}

export async function piggy() {
  const p = D.PIGGY, ok = S.piggy >= p.min, full = S.piggy >= p.max;
  const r = await open(p.name, `<p>${full ? 'It is full.' : `Every win puts ${p.perWin} coins in here.`} These coins are only yours if you buy them.</p>
    <div class="sum"><b>${num(S.piggy)} ${ico('coin')}</b><span>holds ${num(p.max)}</span></div><div class="meter"><i style="width:${S.piggy / p.max * 100}%"></i></div>
    ${ok ? `<p>In the smallest coin pack, ${num(S.piggy)} coins would cost ${D.worth(S.piggy)}.</p><button class="go" data-r="y">Open for ${D.money(p.price)}</button>` : `<p>Can be opened from ${num(p.min)} coins. By then it beats the smallest coin pack.</p>`}<button class="go plain" data-r="">Not now</button>`);
  if (r) await buy({ ...p, note: `You get ${num(S.piggy)} coins and the piggy bank starts again.` }, () => { const n = S.piggy; give({ coins: n }); S.piggy = 0; got(`${num(n)} coins added`); });
}

export async function starter() {
  const t = D.STARTER, boosters = Object.entries(t.tools).reduce((a, [k, n]) => a + D.TOOLS[k].coins * n, 0);
  const r = await open(t.name, `<div class="row">${ico('coin')}<div><b>${num(t.coins)} coins</b></div></div><div class="row">${ico('pop')}${ico('grow')}${ico('shake')}<div><b>3 of each booster</b></div></div><div class="row">${ico('noad')}<div><b>No ad breaks, for good</b></div></div>
    <p>Bought apart, the coins and boosters alone are ${D.worth(t.coins + boosters)}. Offered once, for the next ${span(S.starterEnds - Date.now())}.</p>
    <button class="go" data-r="y">Get it for ${D.money(t.price)}</button><button class="go plain" data-r="">Not now</button>`);
  if (r) await buyStarter();
}

export async function skins() {
  let still = false, top = 0;
  for (;;) {
    const r = await open('Skins', D.SKINS.map(s => row(face(6, s.id), s.name, S.skin === s.id ? 'Wearing it' : S.skins.includes(s.id) ? 'Yours' : `About ${D.worth(s.coins)}${s.id === 'royal' ? ', or step 20 of the season pass' : ''}`, S.skin === s.id ? '' : S.skins.includes(s.id) ? pay(s.id, 'Wear', 'alt') : pay(s.id, `${num(s.coins)} ${ico('coin')}`))).join('') + '<p class="note">Looks only. Skins do not change how jellies behave.</p>', { still, top });
    top = open.top; still = true;
    if (!r) return;
    const s = D.SKINS.find(s => s.id === r);
    if (!S.skins.includes(r)) { if (!await spend(s.coins, `${s.name} skin`)) continue; S.skins.push(r); sfx.coin(); }
    S.skin = r; save();
  }
}

export async function lives() {
  while (S.lives < D.LIVES.max) {
    const r = await open(S.lives ? 'Lives' : 'Out of lives', `<p class="mid"><b>${S.lives} of ${D.LIVES.max}.</b> Next one in <b data-life></b>. Winning never costs a life, and endless mode is free.</p>
      <button class="go alt" data-r="ad">${ico('video')} Watch a video for 1 life</button><button class="go" data-r="fill">Refill for ${D.LIVES.refill} ${ico('coin')}<small>about ${D.worth(D.LIVES.refill)}</small></button><button class="go plain" data-r="">I'll wait</button>`, {
      setup(d, end) { const f = () => { if (!S.lifeAt) return end('ok'); d.querySelector('[data-life]').textContent = span(S.lifeAt - Date.now()); }; f(); d.timer = setInterval(f, 500); },
    });
    if (r === 'ad') { if (await video('life') && S.lives < D.LIVES.max) S.lives++; }
    else if (r === 'fill') { if (await spend(D.LIVES.refill, 'A refill')) S.lives = D.LIVES.max; }
    else return S.lives > 0;
    save();
    if (S.lives > 0) return true;
  }
  toast('Lives are full'); return true;
}

export async function settings() {
  let still = false, top = 0;
  for (;;) {
    const caps = [0, 10, 25, 50], on = (k, l) => `<div class="row"><div><b>${l}</b></div><div class="pick"><button class="${S[k] ? 'on' : ''}" data-r="${k}-1">On</button><button class="${S[k] ? '' : 'on'}" data-r="${k}-0">Off</button></div></div>`;
    const r = await open('Settings', `${on('sound', 'Sound')}${on('buzz', 'Vibration')}
      <h3>Monthly spending limit</h3><div class="pick">${caps.map(c => `<button class="${S.cap === c ? 'on' : ''}" data-r="cap-${c}">${c ? D.CUR + c : 'None'}</button>`).join('')}</div>
      <p>Spent this month: ${D.money(S.spent.sum)}</p>
      ${S.receipts.length ? `<details><summary>Purchases</summary>${S.receipts.map(x => `<div class="sum"><span>${x.name}, ${new Date(x.at).toLocaleDateString('en', { day: 'numeric', month: 'short' })}</span><b>${D.money(x.price)}</b></div>`).join('')}</details>` : ''}
      ${LIVE ? '' : `<details class="test"><summary>Test tools</summary><div class="pick"><button data-r="t-coins">Add 5,000 coins</button><button data-r="t-up">Skip 5 levels</button><button data-r="t-empty">Zero coins, 1 life</button><button data-r="t-wipe">Start over</button></div></details>`}`, { still, top });
    top = open.top; still = true;
    if (!r) return;
    const [k, v] = r.split('-');
    if (k === 'cap') S.cap = +v;
    else if (k !== 't') S[k] = v === '1';
    else if (v === 'coins') S.coins += 5000;
    else if (v === 'up') { S.level += 5; toast(`Level ${S.level}`); }
    else if (v === 'empty') { S.coins = 0; S.lives = 1; S.lifeAt = 0; }
    else { wipe(); toast('Progress cleared'); }
    save();
  }
}

export async function mile(n) {
  const got = S.miles.includes(n), ready = S.level > n;
  const r = await open(n % 10 ? 'Halfway gift' : 'Beast treasure', `<div class="big-loot">${loot(D.MILES(n)).replace(/(\d[\d,]* <svg.*?<\/svg>)/g, '<span>$1</span>')}</div>${got ? '<p class="mid">You already took this one.</p>' : ready ? '<button class="go" data-r="y">Take it</button>' : `<p class="mid">Win level ${n} to open it. ${n - S.level ? `${n - S.level + 1} levels to go.` : 'That is the level you are on.'}</p><button class="go" data-r="">OK</button>`}`);
  if (r) { give(D.MILES(n)); S.miles.push(n); save(); sfx.coin(); toast('Gift taken'); track('milestone', { n }); }
}

export function tiles() {
  const t = [['daily', 'gift', 'Daily gift', S.daily.day !== dayKey() ? 'Ready' : 'Tomorrow', S.daily.day !== dayKey()]];
  if (S.level >= D.PASS.level) t.push(['season', 'flag', 'Season', `Step ${steps()}`, claimable().length > 0]);
  if (piggyOn()) t.push(['piggy', 'pig', 'Piggy bank', num(S.piggy), false]);
  if (starterOn()) t.push(['starter', 'gift', 'Starter', span(S.starterEnds - Date.now()), false]);
  return t;
}
