// Everything that touches real money or an ad network goes through this file.
//
// checkout() and video() are test stand-ins: no money moves and no ad loads. To go live, replace them:
//   checkout(item)  open your payment provider and resolve true only after YOUR SERVER has confirmed the payment.
//                   This save lives in the browser, so a live shop also needs server-side balances.
//   video(kind)     call your ad network and resolve true only when a rewarded ad was watched to the end.
import { S, save, give } from './save.js';
import { money } from './data.js';

export const LIVE = false;
export const log = [];
export function track(event, data = {}) { log.push({ event, at: Date.now(), level: S.level, ...data }); (self.dataLayer ||= []).push({ event, ...data }); }

let ui;
export const bind = o => { ui = o; };

export async function buy(item, grant) {
  track('checkout_open', { item: item.id });
  if (S.cap && S.spent.sum + item.price > S.cap) {
    await ui.note('Over your limit', `This would pass the ${money(S.cap)} monthly limit you set. You can change it in settings.`);
    return false;
  }
  if (!await ui.checkout(item)) { track('checkout_cancel', { item: item.id }); return false; }
  grant();
  S.spent.sum += item.price;
  S.receipts.unshift({ name: item.name, price: item.price, at: Date.now() });
  S.receipts.length = Math.min(S.receipts.length, 30);
  save();
  track('purchase', { item: item.id, value: item.price });
  return true;
}
export const video = async kind => { track('ad_start', { kind }); const ok = await ui.video(kind); track(ok ? 'ad_done' : 'ad_skip', { kind }); return ok; };
export const grantPack = item => () => { give({ coins: item.coins }); };
