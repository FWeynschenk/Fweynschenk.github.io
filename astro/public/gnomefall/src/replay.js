// Replay: a ring buffer of small frames. The best moment is kept, looped and exported as video.
const $ = id => document.getElementById(id);
export const rep = { ring: [], best: [], head: 0, acc: 0, score: 0, chain: 0, due: 0, w: 0, h: 0 };
export function repReset() { rep.w = innerWidth >= innerHeight ? 480 : 270; rep.h = innerWidth >= innerHeight ? 270 : 480; const mk = () => Array.from({ length: 66 }, () => { const c = document.createElement('canvas'); c.width = rep.w; c.height = rep.h; return { c, x: c.getContext('2d', { alpha: false }), ok: false }; }); rep.ring = mk(); rep.best = mk(); rep.head = rep.score = rep.due = rep.chain = 0; }
export function repGrab(real, gfx) {
  rep.acc += real; if (rep.due > 0 && (rep.due -= real) <= 0) { [rep.ring, rep.best] = [rep.best, rep.ring]; rep.bestHead = rep.head; rep.ring.forEach(f => { f.ok = false; }); rep.head = 0; }
  if (rep.acc < 1 / 15) return; rep.acc = Math.min(rep.acc - 1 / 15, 1 / 15); const f = rep.ring[rep.head], s = gfx.r.domElement, k = Math.max(rep.w / s.width, rep.h / s.height), w = rep.w / k, h = rep.h / k; f.x.drawImage(s, (s.width - w) / 2, (s.height - h) * 0.4, w, h, 0, 0, rep.w, rep.h); f.ok = true; rep.head = (rep.head + 1) % rep.ring.length;
}
export function repMark(score, chain, delay) { if (score <= rep.score) return; rep.score = score; rep.chain = chain; rep.due = delay; }
let clipT = 0, saver = null;
export const setSaver = s => { saver = s; };
// Called when the run ends: a marked moment may still be waiting for its last frames.
export function repFlush() { if (rep.due > 0) { [rep.ring, rep.best] = [rep.best, rep.ring]; rep.bestHead = rep.head; rep.due = 0; } }
export function repDraw(real) {
  const c = $('clip'); let fr = rep.due > 0 || !rep.score ? null : [...rep.best.slice(rep.bestHead), ...rep.best.slice(0, rep.bestHead)].filter(f => f.ok); if (!fr?.length) fr = [...rep.ring.slice(rep.head), ...rep.ring.slice(0, rep.head)].filter(f => f.ok); if (!fr.length) return;
  if (c.width !== rep.w * 2) { c.width = rep.w * 2; c.height = rep.h * 2; } clipT += real; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(fr[Math.floor(clipT * 15) % fr.length].c, 0, 0, c.width, c.height);
  x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.strokeStyle = '#0b3a44'; x.lineJoin = 'round'; x.lineWidth = 10; x.font = '800 64px "Grenze Gotisch",serif'; const t = (s, X, Y) => { x.strokeText(s, X, Y); x.fillText(s, X, Y); }; x.textAlign = 'left'; t('Gnomefall', 24, c.height - 28); if (rep.chain > 1) { x.textAlign = 'right'; t('Chain ' + rep.chain, c.width - 24, 68); }
}
export async function saveClip() {
  const b = $('bClip'), types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.find(t => MediaRecorder.isTypeSupported(t)); b.disabled = true; b.textContent = 'Recording'; clipT = 0;
  try {
    const rec = new MediaRecorder($('clip').captureStream(30), { mimeType: type, videoBitsPerSecond: 7e6 }), parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data); const done = new Promise(r => { rec.onstop = r; }); rec.start(); await new Promise(r => setTimeout(r, 4500)); rec.stop(); await done;
    const blob = new Blob(parts, { type: type.split(';')[0] }), name = 'gnomefall.' + (type.includes('mp4') ? 'mp4' : 'webm'), file = new File([blob], name, { type: blob.type });
    if (saver) await saver.save({ filename: name, data: blob }); else if (navigator.maxTouchPoints && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    b.textContent = 'Saved';
  } catch { b.textContent = 'Not saved'; } b.disabled = false; setTimeout(() => { b.textContent = 'Save clip'; }, 1800);
}

