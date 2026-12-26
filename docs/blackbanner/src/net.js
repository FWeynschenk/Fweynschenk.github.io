// Rooms. Browsers connect directly to each other over WebRTC; Trystero finds them through public relays.
// ?local in the address uses tabs of the same browser instead, for testing without a network.
const APP = 'blackbanner-flwe-1', LOCAL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('local');

// The library's default pick contained mostly dead or closed relays. These completed a full handshake between two peers (December 2026).
const RELAYS = ['relay.primal.net', 'nos.lol', 'nostr.mom', 'nostr.sathoarder.com', 'relay.binaryrobot.com', 'nostr.data.haus', 'relay.nostr.net', 'relay.mostro.network'].map(h => 'wss://' + h);

// room: { self, peers:Set, send(obj, to?), raw(buffer, to?), close(), onJoin, onLeave, onMsg, onRaw }
export async function openRoom(code) { return LOCAL ? localRoom(code) : peerRoom(code); }

async function peerRoom(code) {
  const { joinRoom, selfId } = await import('../vendor/trystero.js');
  const net = joinRoom({ appId: APP, relayUrls: RELAYS }, code), room = { self: selfId, peers: new Set(), onJoin() {}, onLeave() {}, onMsg() {}, onRaw() {} }, fast = new Map();
  const [send, get] = net.makeAction('m'), [sendRaw, getRaw] = net.makeAction('r'); get((d, id) => room.onMsg(d, id)); getRaw((d, id) => room.onRaw(d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), id));
  net.onPeerJoin(id => {
    // Snapshots and controls go over a second channel that may drop packets instead of stalling.
    try { const ch = net.getPeers()[id].createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); ch.binaryType = 'arraybuffer'; ch.onmessage = e => room.onRaw(e.data, id); fast.set(id, ch); } catch { /* the reliable channel still works */ }
    room.peers.add(id); room.onJoin(id);
  });
  net.onPeerLeave(id => { room.peers.delete(id); fast.delete(id); room.onLeave(id); });
  room.send = (o, to) => { if (room.peers.size) Promise.resolve(send(o, to)).catch(() => {}); };
  room.raw = (b, to) => { for (const id of to ? [to] : room.peers) { const c = fast.get(id); if (c?.readyState === 'open') { if (c.bufferedAmount < 60000) try { c.send(b); } catch { /* closing */ } } else Promise.resolve(sendRaw(b, id)).catch(() => {}); } };
  room.close = () => { for (const c of fast.values()) c.close(); return net.leave(); }; return room;
}

function localRoom(code) {
  const ch = new BroadcastChannel('blackbanner-' + code), self = Math.random().toString(36).slice(2, 12), seen = new Map(), room = { self, peers: new Set(), onJoin() {}, onLeave() {}, onMsg() {}, onRaw() {} };
  const post = (k, d, to) => ch.postMessage({ k, d, to, from: self }), drop = id => { if (room.peers.delete(id)) { seen.delete(id); room.onLeave(id); } };
  ch.onmessage = ({ data: { k, d, to, from } }) => { if (to && to !== self) return; if (k === 'bye') return drop(from); seen.set(from, performance.now()); if (!room.peers.has(from)) { room.peers.add(from); post('hi', 0, from); room.onJoin(from); } if (k === 'm') room.onMsg(d, from); if (k === 'r') room.onRaw(d, from); };
  const timer = setInterval(() => { post('hi'); for (const [id, t] of seen) if (performance.now() - t > 6000) drop(id); }, 1000); const bye = () => post('bye'); addEventListener('pagehide', bye); setTimeout(() => post('hi'), 50);
  room.send = (o, to) => post('m', o, to); room.raw = (b, to) => post('r', b, to); room.close = () => { bye(); clearInterval(timer); removeEventListener('pagehide', bye); setTimeout(() => ch.close(), 50); }; return room;
}
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
